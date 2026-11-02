"use server";

import {
  getUserByUsernameOrEmail,
  updateUser,
  db,
  users,
} from "@/lib/db";
import { sql, or, eq } from "drizzle-orm";
import { headers } from "next/headers";
import bcrypt from "bcryptjs";
import { setSessionCookie } from "@/lib/session";
import { checkLoginRateLimit, resetLoginRateLimit } from "@/lib/rate-limit";

export interface LoginResult {
  success: boolean;
  error?: string;
  redirectTo?: string;
  user?: {
    id: string;
    username: string;
    email: string;
    role: string;
  };
}

export async function loginUser(formData: FormData): Promise<LoginResult> {
  const usernameInput = formData.get("username")?.toString().trim();
  const password = formData.get("password")?.toString();
  const planInput = formData.get("plan")?.toString().trim();

  if (!usernameInput || !password) {
    return { success: false, error: "Please enter both username and password." };
  }

  // 1. Protection against Bcrypt DoS (Bcrypt algorithm only processes up to 72 bytes)
  if (password.length > 72) {
    return {
      success: false,
      error: "Password exceeds maximum allowable length (72 characters).",
    };
  }

  // 2. Extract Client IP for brute-force rate limiting
  let clientIp = "127.0.0.1";
  try {
    const headerList = await headers();
    const forwarded = headerList.get("x-forwarded-for");
    clientIp = forwarded
      ? forwarded.split(",")[0].trim()
      : headerList.get("x-real-ip") || "127.0.0.1";
  } catch {
    // In testing or environments without request scope
  }

  // 3. Check brute-force rate limit by IP and username
  const ipRateLimit = checkLoginRateLimit(`ip:${clientIp}`);
  if (!ipRateLimit.allowed) {
    const waitMins = Math.max(1, Math.ceil(ipRateLimit.resetMs / 60000));
    return {
      success: false,
      error: `Too many login attempts from this network. Please try again in ${waitMins} minute${waitMins > 1 ? "s" : ""}.`,
    };
  }

  const userRateLimit = checkLoginRateLimit(`user:${usernameInput.toLowerCase()}`);
  if (!userRateLimit.allowed) {
    const waitMins = Math.max(1, Math.ceil(userRateLimit.resetMs / 60000));
    return {
      success: false,
      error: `Too many failed attempts for this account. Please wait ${waitMins} minute${waitMins > 1 ? "s" : ""} before trying again.`,
    };
  }

  try {
    // 4. Search in users table by username or email in a single query
    let user: typeof users.$inferSelect | undefined = await getUserByUsernameOrEmail(usernameInput);

    // 5. If not found in users table, check if this is an Agent in a single query
    if (!user) {
      const { agents } = await import("@/lib/db/schema/agents");
      const lowerInput = usernameInput.toLowerCase();
      const [agent] = await db
        .select()
        .from(agents)
        .where(
          or(
            eq(agents.email, lowerInput),
            sql`lower(${agents.name}) = ${lowerInput}`
          )
        )
        .limit(1);

      if (agent) {
        if (agent.status === "inactive") {
          return {
            success: false,
            error: "This agent account has been deactivated. Please contact your business administrator.",
          };
        }

        const isAgentPasswordValid = await bcrypt.compare(password, agent.password);
        if (!isAgentPasswordValid) {
          return {
            success: false,
            error: "Incorrect password. Please verify your password and try again.",
          };
        }

        resetLoginRateLimit(`ip:${clientIp}`);
        resetLoginRateLimit(`user:${usernameInput.toLowerCase()}`);

        const sessionUserData = {
          id: agent.id,
          username: agent.name,
          email: agent.email,
          role: "agent",
          tenantUserId: agent.userId,
        };

        try {
          await setSessionCookie(sessionUserData);
        } catch (cookieErr) {
          console.error("[loginUser] Failed to set agent session cookie:", cookieErr);
          return {
            success: false,
            error: "Unable to create secure session. Please check your browser cookie settings.",
          };
        }

        let agentRedirectTo = "/agent";
        try {
          const { getUserSubscriptionStatus } = await import("@/lib/billing/subscription-service");
          const tenantSub = await getUserSubscriptionStatus(agent.userId);
          if (!tenantSub.hasActiveSubscription || tenantSub.isTrialExpired) {
            agentRedirectTo = "/plans?expired=true";
          }
        } catch {
          // fallback to /agent
        }

        return {
          success: true,
          user: sessionUserData,
          redirectTo: agentRedirectTo,
        };
      }

      return {
        success: false,
        error: "Account not found. Please check your username or email.",
      };
    }

    // 7. Enforce active account status
    if (user.status === "inactive") {
      return {
        success: false,
        error: "This account has been deactivated. Please contact your administrator.",
      };
    }

    // 8. Verify password with bcrypt
    let isPasswordValid = await bcrypt.compare(password, user.password);

    // Fallback: If legacy plaintext password matches, upgrade it to bcrypt hash
    if (!isPasswordValid && user.password === password) {
      isPasswordValid = true;
      try {
        const upgradedHash = await bcrypt.hash(password, 10);
        await updateUser(user.id, { password: upgradedHash });
      } catch (migrateErr) {
        console.error("Password hash upgrade failed:", migrateErr);
      }
    }

    if (!isPasswordValid) {
      return {
        success: false,
        error: "Incorrect password. Please verify your password and try again.",
      };
    }

    // 9. Login success: Reset rate limit counters
    resetLoginRateLimit(`ip:${clientIp}`);
    resetLoginRateLimit(`user:${usernameInput.toLowerCase()}`);

    // 10. For business users: start free trial on initial login if not already started
    let redirectTo = user.role === "admin" ? "/admin" : "/dashboard";
    if (user.role === "admin" && user.mustChangePassword) {
      redirectTo = "/admin/change-password";
    }

    if (user.role === "business" || user.role === "user") {
      try {
        const { getUserSubscriptionStatus, startUserFreeTrial } = await import(
          "@/lib/billing/subscription-service"
        );
        let subStatus = await getUserSubscriptionStatus(user.id);

        // When the user initially logs in, start their free trial of which plans selected assign that plans free days.
        if (!subStatus.subscription) {
          subStatus = await startUserFreeTrial(user.id, planInput || user.planId || undefined);
        }

        // After free trial days, if they didn't subscribe to any plan, disallow everything.
        if (!subStatus.hasActiveSubscription || subStatus.isTrialExpired) {
          redirectTo = "/plans?expired=true";
        }
      } catch (subErr) {
        console.warn("[loginUser] Warning initializing free trial on login:", subErr);
      }
    }

    // 11. Set cryptographically signed HTTP-only session cookie
    const sessionUserData = {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      adminRole: user.role === "admin" ? (user.adminRole || "super_admin") : undefined,
      adminPermissions:
        user.role === "admin" && Array.isArray(user.adminPermissions)
          ? (user.adminPermissions as string[])
          : undefined,
      mustChangePassword:
        user.role === "admin" ? Boolean(user.mustChangePassword) : undefined,
    };

    try {
      await setSessionCookie(sessionUserData);
    } catch (cookieErr) {
      console.error("[loginUser] Failed to set user session cookie:", cookieErr);
      return {
        success: false,
        error: "Unable to create secure session. Please check your browser cookie settings.",
      };
    }

    return {
      success: true,
      user: sessionUserData,
      redirectTo,
    };
  } catch (err) {
    console.error("Login error:", err);
    return {
      success: false,
      error: "An unexpected error occurred. Please try again.",
    };
  }
}

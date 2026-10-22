import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifySessionToken, inspectSessionToken, clearSessionCookie } from "./session";
import { getUserById } from "./db/queries/users";

export interface SessionUser {
  id: string;
  username: string;
  email: string;
  role: string;
  tenantUserId?: string;
  planId?: string | null;
  hasActivePlan?: boolean;
  isTrial?: boolean;
  trialDaysRemaining?: number;
  isTrialExpired?: boolean;
  trialEndsAt?: string | null;
}

/**
 * Retrieve and verify the current session user from the signed HTTP cookie.
 * Cryptographically verifies the HMAC-SHA256 signature to guarantee integrity.
 * If the session is expired (30 minutes of inactivity), cleans up the session cookie.
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("portal_session");
  if (!sessionCookie?.value) return null;

  // Cryptographically verify session signature and expiration
  const inspection = inspectSessionToken(sessionCookie.value);
  if (inspection.status !== "valid" || !inspection.user) {
    if (inspection.status === "expired") {
      try {
        await clearSessionCookie();
      } catch (err) {
        console.warn("[getCurrentUser] Failed to clear expired session cookie:", err);
      }
    }
    return null;
  }

  const verifiedUser = inspection.user;

  // If user is an agent and tenantUserId is missing from token payload, resolve from database
  if (verifiedUser.role === "agent" && !verifiedUser.tenantUserId) {
    try {
      const { getAgentById } = await import("./db/queries/agents");
      const dbAgent = await getAgentById(verifiedUser.id);
      if (dbAgent) {
        verifiedUser.tenantUserId = dbAgent.userId;
      }
    } catch (e) {
      console.warn("[getCurrentUser] Failed to resolve agent tenantUserId:", e);
    }
  }

  return verifiedUser;
}

/**
 * Guard for authenticated routes.
 * 1. Cryptographically verifies session token.
 * 2. If session expired after 30 minutes of inactivity, cleans up and redirects to /login?expired=true.
 * 3. Verifies account actively exists in PostgreSQL with 'active' status.
 *    - For business/admin users: checks users table.
 *    - For agents: checks agents table.
 * 4. Resolves authoritative subscription and free trial validity.
 * 5. Immediately terminates session and redirects to /login if deactivated or deleted.
 */
export async function requireAuth(): Promise<SessionUser> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("portal_session");
  const hadCookie = Boolean(sessionCookie?.value);
  const isExpired = hadCookie && inspectSessionToken(sessionCookie!.value).status === "expired";

  const user = await getCurrentUser();
  if (!user) {
    if (isExpired) {
      await clearSessionCookie();
      redirect("/login?expired=true");
    }
    redirect("/login");
  }

  // If user is an agent, verify active status in agents table and check tenant's subscription
  if (user.role === "agent") {
    try {
      const { getAgentById } = await import("./db/queries/agents");
      const dbAgent = await getAgentById(user.id);
      if (!dbAgent || dbAgent.status !== "active") {
        await clearSessionCookie();
        redirect("/login");
      }

      let subStatus;
      try {
        const { getUserSubscriptionStatus } = await import("./billing/subscription-service");
        subStatus = await getUserSubscriptionStatus(dbAgent.userId);
      } catch {
        subStatus = null;
      }

      return {
        id: dbAgent.id,
        username: dbAgent.name,
        email: dbAgent.email,
        role: "agent",
        tenantUserId: dbAgent.userId,
        planId: subStatus?.plan?.id || null,
        hasActivePlan: subStatus ? subStatus.hasActiveSubscription : true,
        isTrial: subStatus?.isTrial,
        trialDaysRemaining: subStatus?.trialDaysRemaining,
        isTrialExpired: subStatus?.isTrialExpired,
        trialEndsAt: subStatus?.trialEndsAt?.toISOString() || null,
      };
    } catch (err: any) {
      if (err?.message === "NEXT_REDIRECT") throw err;
      console.warn("[requireAuth] Transient DB error verifying agent, falling back to verified JWT session:", err?.message);
      return user;
    }
  }

  // Database active status verification for business and admin users
  let dbUser;
  try {
    dbUser = await getUserById(user.id);
  } catch (err: any) {
    console.warn("[requireAuth] Transient DB error verifying user, falling back to verified JWT session:", err?.message);
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      tenantUserId: user.tenantUserId,
      planId: user.planId,
      hasActivePlan: user.hasActivePlan,
    };
  }

  if (!dbUser || dbUser.status !== "active") {
    await clearSessionCookie();
    redirect("/login");
  }

  // Super admins have full permanent access without subscription gating
  if (dbUser.role === "admin") {
    return {
      id: dbUser.id,
      username: dbUser.username,
      email: dbUser.email,
      role: dbUser.role,
      planId: dbUser.planId,
      hasActivePlan: true,
      isTrial: false,
      trialDaysRemaining: 9999,
      isTrialExpired: false,
    };
  }

  // Evaluate authoritative subscription and free trial state
  let subStatus;
  try {
    const { getUserSubscriptionStatus } = await import("./billing/subscription-service");
    subStatus = await getUserSubscriptionStatus(dbUser.id);
  } catch (e) {
    console.warn("[requireAuth] Error resolving subscription status:", e);
    subStatus = null;
  }

  return {
    id: dbUser.id,
    username: dbUser.username,
    email: dbUser.email,
    role: dbUser.role,
    planId: subStatus?.plan?.id || dbUser.planId,
    hasActivePlan: subStatus ? subStatus.hasActiveSubscription : Boolean(dbUser.planId),
    isTrial: subStatus?.isTrial,
    trialDaysRemaining: subStatus?.trialDaysRemaining,
    isTrialExpired: subStatus?.isTrialExpired,
    trialEndsAt: subStatus?.trialEndsAt?.toISOString() || null,
  };
}

/**
 * Guard for Super Admin routes (/admin and /api/admin/*)
 * Enforces admin role and active status against PostgreSQL.
 */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireAuth();
  if (user.role !== "admin") {
    if (user.role === "agent") {
      redirect("/agent");
    } else {
      redirect("/dashboard");
    }
  }
  return user;
}

/**
 * Guard for Business tenant routes (/agents, /broadcast, /settings, etc.)
 * Restricts agents from accessing business management pages.
 * Disallows access if the tenant's free trial has expired without an active subscription.
 */
export async function requireBusiness(options?: {
  allowExpiredTrial?: boolean;
}): Promise<SessionUser> {
  const user = await requireAuth();
  if (user.role === "agent") {
    redirect("/agent");
  }

  // Disallow everything if free trial has expired and user hasn't subscribed
  if (user.role !== "admin" && !options?.allowExpiredTrial) {
    if (user.isTrialExpired) {
      redirect("/plans?expired=true");
    }
    if (!user.hasActivePlan) {
      redirect("/plans");
    }
  }

  return user;
}

export type PortalPermission =
  | "live_chats"
  | "contacts"
  | "campaigns"
  | "templates"
  | "flows";

/**
 * Guard for Agent dashboard and agent-specific endpoints (/agent)
 */
export async function requireAgent() {
  const user = await requireAuth();
  if (user.role !== "agent") {
    if (user.role === "admin") {
      redirect("/admin");
    } else {
      redirect("/dashboard");
    }
  }

  const { getAgentWithTenantDetails } = await import("./db/queries/agents");
  const agentDetails = await getAgentWithTenantDetails(user.id);
  if (!agentDetails || agentDetails.agent.status !== "active") {
    await clearSessionCookie();
    redirect("/login");
  }

  return {
    user,
    agent: agentDetails.agent,
    tenant: agentDetails.tenant,
  };
}

/**
 * Require permission for a specific feature.
 * Authenticated business users have full access to their tenant resources.
 * Agents have access only if their permissions array includes the module.
 * Both are disallowed if tenant's free trial has expired without an active plan.
 */
export async function requirePermission(
  permission: PortalPermission
): Promise<{ user: SessionUser; tenantUserId: string }> {
  const user = await requireAuth();

  // Disallow everything if tenant's free trial has expired without an active plan
  if (user.role !== "admin") {
    if (!user.hasActivePlan || user.isTrialExpired) {
      redirect("/plans?expired=true");
    }
  }

  if (user.role === "agent") {
    const { getAgentById } = await import("./db/queries/agents");
    const dbAgent = await getAgentById(user.id);
    if (!dbAgent) {
      redirect("/login");
    }
    const permissions = Array.isArray(dbAgent.permissions)
      ? (dbAgent.permissions as string[])
      : [];
    if (!permissions.includes(permission)) {
      redirect("/agent");
    }
    return { user, tenantUserId: dbAgent.userId };
  }

  return { user, tenantUserId: user.id };
}

/**
 * Resolve the effective tenant user ID for database querying.
 * For agents, returns the parent business user's ID (tenantUserId).
 * For business/admin users, returns their own user ID.
 */
export function getEffectiveUserId(user: SessionUser): string {
  return user.role === "agent" && user.tenantUserId ? user.tenantUserId : user.id;
}


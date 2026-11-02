"use server";

import { getUserByUsername, getUserByEmail, createUser } from "@/lib/db";
import { type UserRole } from "@/lib/db/schema/enums";
import bcrypt from "bcryptjs";
import { setSessionCookie } from "@/lib/session";

export interface RegisterResult {
  success: boolean;
  error?: string;
  user?: {
    id: string;
    username: string;
    email: string;
    role: string;
  };
}

export async function registerUser(formData: FormData): Promise<RegisterResult> {
  const username = formData.get("username")?.toString().trim();
  const email = formData.get("email")?.toString().trim().toLowerCase();
  const phoneNumber = formData.get("phoneNumber")?.toString().trim();
  const password = formData.get("password")?.toString();
  const confirmPassword = formData.get("confirmPassword")?.toString();
  const roleInput = formData.get("role")?.toString().trim().toLowerCase();
  const planInput =
    formData.get("plan")?.toString().trim() ||
    formData.get("planSlug")?.toString().trim();

  // 1. Basic field presence validation
  if (!username) {
    return { success: false, error: "Please enter a username." };
  }
  if (!email) {
    return { success: false, error: "Please enter an email address." };
  }
  if (!phoneNumber) {
    return { success: false, error: "Please enter your phone number." };
  }
  if (!password) {
    return { success: false, error: "Please enter a password." };
  }
  if (!confirmPassword) {
    return { success: false, error: "Please confirm your password." };
  }

  // 2. Format and length validation
  if (username.length < 3) {
    return { success: false, error: "Username must be at least 3 characters long." };
  }
  if (username.length > 50) {
    return { success: false, error: "Username cannot exceed 50 characters." };
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(username)) {
    return {
      success: false,
      error: "Username can only contain letters, numbers, underscores, dashes, and periods.",
    };
  }

  // Email format validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { success: false, error: "Please enter a valid email address." };
  }

  // Phone number format validation
  const cleanPhone = phoneNumber.replace(/[\s\-().]/g, "");
  if (!/^\+?[0-9]{7,15}$/.test(cleanPhone)) {
    return {
      success: false,
      error: "Please enter a valid phone number (7 to 15 digits).",
    };
  }

  // Password hardening (production policy: min 8 characters, at least 1 letter and 1 number, max 72)
  if (password.length < 8) {
    return { success: false, error: "Password must be at least 8 characters long." };
  }
  if (password.length > 72) {
    return { success: false, error: "Password cannot exceed 72 characters." };
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      success: false,
      error: "Password must contain at least one letter and one number.",
    };
  }
  if (password !== confirmPassword) {
    return { success: false, error: "Passwords do not match." };
  }

  // Role validation (Allowed: 'user' or 'business')
  let role: UserRole = "business";
  if (roleInput === "user" || roleInput === "business") {
    role = roleInput as UserRole;
  }

  try {
    // 3. Uniqueness checks in database (in parallel)
    const [existingUserByUsername, existingUserByEmail] = await Promise.all([
      getUserByUsername(username),
      getUserByEmail(email),
    ]);

    if (existingUserByUsername) {
      return {
        success: false,
        error: "This username is already taken. Please choose another one.",
      };
    }

    if (existingUserByEmail) {
      return {
        success: false,
        error: "An account with this email already exists. Please sign in instead.",
      };
    }

    // 4. Hash password with bcrypt and create new user in PostgreSQL
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await createUser({
      username,
      email,
      phoneNumber: phoneNumber && phoneNumber.length > 0 ? phoneNumber : null,
      password: hashedPassword,
      role,
      status: "active",
    });

    // 5. Start free trial only if a plan was explicitly specified; otherwise leave unassigned so user selects plan on /plans
    let activePlanId: string | null = null;
    if (planInput) {
      try {
        const { startUserFreeTrial } = await import("@/lib/billing/subscription-service");
        const trialResult = await startUserFreeTrial(newUser.id, planInput);
        activePlanId = trialResult.plan?.id || null;
      } catch (trialErr) {
        console.warn("[registerUser] Warning starting free trial on registration:", trialErr);
      }
    }

    const sessionUserData = {
      id: newUser.id,
      username: newUser.username,
      email: newUser.email,
      role: newUser.role,
      planId: activePlanId,
      hasActivePlan: Boolean(activePlanId),
    };

    // 6. Establish cryptographically signed session cookie
    try {
      await setSessionCookie(sessionUserData);
    } catch (cookieErr) {
      console.warn("[registerUser] Cookie set skipped:", cookieErr);
    }

    return {
      success: true,
      user: sessionUserData,
    };
  } catch (err: unknown) {
    console.error("Registration error:", err);
    return {
      success: false,
      error: "An error occurred while creating your account. Please try again.",
    };
  }
}

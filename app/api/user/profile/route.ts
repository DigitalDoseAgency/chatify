import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getUserById,
  getUserByEmail,
  getUserByUsername,
  updateUser,
} from "@/lib/db/queries/users";
import {
  DEFAULT_OPT_OUT_KEYWORDS,
  DEFAULT_OPT_OUT_MESSAGE,
} from "@/lib/db/schema/users";
import bcrypt from "bcryptjs";
import { setSessionCookie } from "@/lib/session";

export const dynamic = "force-dynamic";

/**
 * GET /api/user/profile
 * Retrieves full details for the logged-in user
 */
export async function GET() {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Please log in." },
      { status: 401 }
    );
  }

  try {
    const user = await getUserById(currentUser.id);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "User account not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: user.id,
        username: user.username,
        email: user.email,
        phoneNumber: user.phoneNumber,
        role: user.role,
        status: user.status,
        planId: user.planId,
        optOutKeywords: user.optOutKeywords || DEFAULT_OPT_OUT_KEYWORDS,
        optOutMessage: user.optOutMessage || DEFAULT_OPT_OUT_MESSAGE,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });
  } catch (error) {
    console.error("Failed to fetch user profile:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/user/profile
 * Updates user username, email, phone number, and/or password
 */
export async function PATCH(request: Request) {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Please log in." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const {
      username,
      email,
      phoneNumber,
      currentPassword,
      newPassword,
      optOutKeywords,
      optOutMessage,
    } = body;

    const dbUser = await getUserById(currentUser.id);
    if (!dbUser) {
      return NextResponse.json(
        { success: false, error: "User account not found." },
        { status: 404 }
      );
    }

    const updatePayload: {
      username?: string;
      email?: string;
      phoneNumber?: string | null;
      password?: string;
      optOutKeywords?: string[];
      optOutMessage?: string;
    } = {};

    // 1. Validate and update Username
    if (username && username.trim() && username.trim() !== dbUser.username) {
      const cleanUsername = username.trim();
      const existing = await getUserByUsername(cleanUsername);
      if (existing && existing.id !== dbUser.id) {
        return NextResponse.json(
          { success: false, error: "Username is already taken by another account." },
          { status: 400 }
        );
      }
      updatePayload.username = cleanUsername;
    }

    // 2. Validate and update Email
    if (email && email.trim() && email.trim().toLowerCase() !== dbUser.email.toLowerCase()) {
      const cleanEmail = email.trim().toLowerCase();
      const existing = await getUserByEmail(cleanEmail);
      if (existing && existing.id !== dbUser.id) {
        return NextResponse.json(
          { success: false, error: "Email address is already in use by another account." },
          { status: 400 }
        );
      }
      updatePayload.email = cleanEmail;
    }

    // 3. Update Phone Number
    if (phoneNumber !== undefined) {
      updatePayload.phoneNumber = phoneNumber ? phoneNumber.trim() : null;
    }

    // 4. Validate and update Password if requested
    if (newPassword) {
      if (!currentPassword) {
        return NextResponse.json(
          { success: false, error: "Current password is required to change password." },
          { status: 400 }
        );
      }

      const isMatch = await bcrypt.compare(currentPassword, dbUser.password);
      if (!isMatch) {
        return NextResponse.json(
          { success: false, error: "Current password does not match." },
          { status: 400 }
        );
      }

      if (newPassword.length < 8) {
        return NextResponse.json(
          { success: false, error: "New password must be at least 8 characters long." },
          { status: 400 }
        );
      }

      if (newPassword.length > 72) {
        return NextResponse.json(
          { success: false, error: "New password exceeds 72 characters limit." },
          { status: 400 }
        );
      }

      updatePayload.password = await bcrypt.hash(newPassword, 10);
    }

    // 5. Validate and update Opt-out Keywords if provided
    if (optOutKeywords !== undefined) {
      if (Array.isArray(optOutKeywords)) {
        const cleaned = Array.from(
          new Set(
            optOutKeywords
              .map((k: unknown) => String(k || "").trim().toUpperCase())
              .filter((k: string) => k.length > 0)
          )
        );
        updatePayload.optOutKeywords = cleaned;
      }
    }

    // 6. Validate and update Opt-out Confirmation Message if provided
    if (optOutMessage !== undefined && typeof optOutMessage === "string") {
      updatePayload.optOutMessage = optOutMessage.trim();
    }

    if (Object.keys(updatePayload).length === 0) {
      return NextResponse.json({
        success: true,
        message: "No changes detected.",
        data: {
          id: dbUser.id,
          username: dbUser.username,
          email: dbUser.email,
          phoneNumber: dbUser.phoneNumber,
          role: dbUser.role,
          status: dbUser.status,
          optOutKeywords: dbUser.optOutKeywords || DEFAULT_OPT_OUT_KEYWORDS,
          optOutMessage: dbUser.optOutMessage || DEFAULT_OPT_OUT_MESSAGE,
        },
      });
    }

    const updated = await updateUser(dbUser.id, updatePayload);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Failed to update profile record." },
        { status: 500 }
      );
    }

    // If username or email changed, reissue fresh session cookie
    if (updatePayload.username || updatePayload.email) {
      await setSessionCookie({
        id: updated.id,
        username: updated.username,
        email: updated.email,
        role: updated.role,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Profile updated successfully.",
      data: {
        id: updated.id,
        username: updated.username,
        email: updated.email,
        phoneNumber: updated.phoneNumber,
        role: updated.role,
        status: updated.status,
        optOutKeywords: updated.optOutKeywords || DEFAULT_OPT_OUT_KEYWORDS,
        optOutMessage: updated.optOutMessage || DEFAULT_OPT_OUT_MESSAGE,
        updatedAt: updated.updatedAt,
      },
    });
  } catch (error) {
    console.error("Failed to update user profile:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update profile." },
      { status: 500 }
    );
  }
}

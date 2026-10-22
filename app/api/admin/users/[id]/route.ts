import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUserById, deleteUserWithCascade } from "@/lib/db/queries/users";
import { getUserSubscriptionDetailsForAdmin } from "@/lib/db/queries/subscriptions";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/users/[id]
 * Fetch user details along with full plan, subscription, and payment details for admin.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminUser = await getCurrentUser();

  if (!adminUser || adminUser.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin privileges required." },
      { status: 403 }
    );
  }

  try {
    const { id } = await Promise.resolve(params);
    if (!id) {
      return NextResponse.json(
        { success: false, error: "User ID is required." },
        { status: 400 }
      );
    }

    const targetUser = await getUserById(id);
    if (!targetUser) {
      return NextResponse.json(
        { success: false, error: "User not found." },
        { status: 404 }
      );
    }

    const subscriptionDetails = await getUserSubscriptionDetailsForAdmin(id);

    return NextResponse.json({
      success: true,
      data: {
        ...targetUser,
        subscriptionDetails,
      },
    });
  } catch (error) {
    console.error("[Admin API GET user] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch user details." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/users/[id]
 * Permanently deletes a user and cascades deletion across all associated records:
 * WhatsApp credentials, contacts, messages, conversations, campaigns, media,
 * flows, chatbot sessions, orders, and support tickets.
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminUser = await getCurrentUser();

  // 1. Authenticate admin user
  if (!adminUser || adminUser.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin privileges required." },
      { status: 403 }
    );
  }

  try {
    const { id } = await Promise.resolve(params);
    if (!id) {
      return NextResponse.json(
        { success: false, error: "User ID is required." },
        { status: 400 }
      );
    }

    // 2. Prevent admin from deleting their own account
    if (adminUser.id === id) {
      return NextResponse.json(
        {
          success: false,
          error: "You cannot delete your own admin account. Another administrator must perform this action.",
        },
        { status: 400 }
      );
    }

    // 3. Verify target user exists
    const targetUser = await getUserById(id);
    if (!targetUser) {
      return NextResponse.json(
        { success: false, error: "User not found." },
        { status: 404 }
      );
    }

    // 4. Perform atomic cascade deletion
    const deleted = await deleteUserWithCascade(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: "Failed to delete user." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `User ${targetUser.username || targetUser.email} and all associated data deleted successfully.`,
      deletedUserId: id,
    });
  } catch (error) {
    console.error("[Admin API DELETE user] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to delete user account.",
      },
      { status: 500 }
    );
  }
}

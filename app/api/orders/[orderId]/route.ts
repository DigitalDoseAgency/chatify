import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import { getOrderById, updateOrderStatus } from "@/lib/db/queries/orders";
import { emitOrderUpdated } from "@/lib/socket/server";

export const dynamic = "force-dynamic";

const VALID_STATUSES = ["pending", "confirmed", "fulfilled", "cancelled"];

/**
 * GET /api/orders/[orderId]
 * Retrieves details for a specific order.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ orderId: string }> | { orderId: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const tenantUserId = getEffectiveUserId(user);
    const resolvedParams = await Promise.resolve(context.params);
    const orderId = parseInt(resolvedParams.orderId, 10);

    if (isNaN(orderId)) {
      return NextResponse.json(
        { success: false, error: "Invalid order ID" },
        { status: 400 }
      );
    }

    const order = await getOrderById(orderId, tenantUserId);
    if (!order) {
      return NextResponse.json(
        { success: false, error: "Order not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      order,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to fetch order" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/orders/[orderId]
 * Updates order fulfillment status (pending, confirmed, fulfilled, cancelled).
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ orderId: string }> | { orderId: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const tenantUserId = getEffectiveUserId(user);
    const resolvedParams = await Promise.resolve(context.params);
    const orderId = parseInt(resolvedParams.orderId, 10);

    if (isNaN(orderId)) {
      return NextResponse.json(
        { success: false, error: "Invalid order ID" },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { status } = body;

    if (!status || !VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        {
          success: false,
          error: `Invalid status '${status}'. Must be one of: ${VALID_STATUSES.join(", ")}`,
        },
        { status: 400 }
      );
    }

    const updatedOrder = await updateOrderStatus(orderId, tenantUserId, status);
    if (!updatedOrder) {
      return NextResponse.json(
        { success: false, error: "Order not found or unauthorized" },
        { status: 404 }
      );
    }

    // Broadcast real-time order update event
    try {
      emitOrderUpdated(tenantUserId, updatedOrder);
    } catch (socketErr) {
      console.warn("[Socket emit order update warning]:", socketErr);
    }

    return NextResponse.json({
      success: true,
      order: updatedOrder,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to update order" },
      { status: 500 }
    );
  }
}

import { describe, it, expect, beforeEach, afterEach, spyOn } from "bun:test";
import { NextRequest } from "next/server";
import * as auth from "@/lib/auth";
import * as ordersQueries from "@/lib/db/queries/orders";
import * as socketServer from "@/lib/socket/server";

const mockOrdersDb: any[] = [];
let mockStatsDb = {
  totalOrders: 0,
  pendingOrders: 0,
  fulfilledOrders: 0,
  cancelledOrders: 0,
  totalRevenue: 0,
};

// Mock socket server
let emittedUpdatedOrder: any = null;

describe("Ticket 07: WhatsApp Order Management Dashboard API Seam", () => {
  let userSpy: any;
  let effectiveUserSpy: any;
  let getOrdersSpy: any;
  let getOrderByIdSpy: any;
  let updateStatusSpy: any;
  let getStatsSpy: any;
  let emitOrderUpdatedSpy: any;

  beforeEach(() => {
    mockOrdersDb.length = 0;
    emittedUpdatedOrder = null;

    userSpy = spyOn(auth, "getCurrentUser").mockResolvedValue({
      id: "tenant-user-123",
      email: "business@example.com",
      role: "business",
    } as any);

    effectiveUserSpy = spyOn(auth, "getEffectiveUserId").mockReturnValue("tenant-user-123");

    getOrdersSpy = spyOn(ordersQueries, "getOrdersByUserId").mockImplementation(
      async (
        userId: string,
        options?: { search?: string; status?: string; limit?: number; offset?: number }
      ) => {
        let filtered = mockOrdersDb.filter((o) => o.userId === userId);
        if (options?.status && options.status !== "all") {
          filtered = filtered.filter((o) => o.status === options.status);
        }
        if (options?.search) {
          const q = options.search.toLowerCase();
          filtered = filtered.filter(
            (o) =>
              o.customerPhone.includes(q) ||
              (o.customerName && o.customerName.toLowerCase().includes(q))
          );
        }
        return {
          orders: filtered,
          total: filtered.length,
        };
      }
    );

    getOrderByIdSpy = spyOn(ordersQueries, "getOrderById").mockImplementation(
      async (id: number, userId: string) => {
        return mockOrdersDb.find((o) => o.id === id && o.userId === userId) || null;
      }
    );

    updateStatusSpy = spyOn(ordersQueries, "updateOrderStatus").mockImplementation(
      async (id: number, userId: string, status: string) => {
        const idx = mockOrdersDb.findIndex((o) => o.id === id && o.userId === userId);
        if (idx >= 0) {
          mockOrdersDb[idx] = { ...mockOrdersDb[idx], status, updatedAt: new Date() };
          return mockOrdersDb[idx];
        }
        return null;
      }
    );

    getStatsSpy = spyOn(ordersQueries, "getOrderStats").mockImplementation(
      async (userId: string) => mockStatsDb
    );

    emitOrderUpdatedSpy = spyOn(socketServer, "emitOrderUpdated").mockImplementation(
      (userId: string, order: any) => {
        emittedUpdatedOrder = { userId, order };
      }
    );

    mockOrdersDb.push(
      {
        id: 1,
        userId: "tenant-user-123",
        customerPhone: "+15551234567",
        customerName: "Alice Smith",
        catalogId: "cat_100",
        items: [{ product_retailer_id: "SKU-A", quantity: 2, item_price: 20, currency: "USD" }],
        itemCount: 2,
        totalAmount: "40.00",
        currency: "USD",
        status: "pending",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 2,
        userId: "tenant-user-123",
        customerPhone: "+15559876543",
        customerName: "Bob Jones",
        catalogId: "cat_100",
        items: [{ product_retailer_id: "SKU-B", quantity: 1, item_price: 50, currency: "USD" }],
        itemCount: 1,
        totalAmount: "50.00",
        currency: "USD",
        status: "fulfilled",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 3,
        userId: "other-tenant-999", // Tenant isolation test
        customerPhone: "+15550009999",
        customerName: "Eve Intruder",
        catalogId: "cat_200",
        items: [{ product_retailer_id: "SKU-C", quantity: 1, item_price: 100, currency: "USD" }],
        itemCount: 1,
        totalAmount: "100.00",
        currency: "USD",
        status: "pending",
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    );

    mockStatsDb = {
      totalOrders: 2,
      pendingOrders: 1,
      fulfilledOrders: 1,
      cancelledOrders: 0,
      totalRevenue: 90.0,
    };
  });

  afterEach(() => {
    userSpy?.mockRestore?.();
    effectiveUserSpy?.mockRestore?.();
    getOrdersSpy?.mockRestore?.();
    getOrderByIdSpy?.mockRestore?.();
    updateStatusSpy?.mockRestore?.();
    getStatsSpy?.mockRestore?.();
    emitOrderUpdatedSpy?.mockRestore?.();
  });

  it("GET /api/orders returns tenant-isolated orders with filters and summary stats", async () => {
    const { GET } = await import("@/app/api/orders/route");

    // Request without filters
    const req = new NextRequest("http://localhost:3000/api/orders");
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.total).toBe(2);
    expect(json.orders.length).toBe(2);
    // Verifies tenant isolation: other-tenant-999 order is excluded
    expect(json.orders.some((o: any) => o.userId === "other-tenant-999")).toBe(false);
    expect(json.stats.totalRevenue).toBe(90.0);

    // Request with status filter
    const reqFiltered = new NextRequest("http://localhost:3000/api/orders?status=pending");
    const resFiltered = await GET(reqFiltered);
    const jsonFiltered = await resFiltered.json();

    expect(jsonFiltered.orders.length).toBe(1);
    expect(jsonFiltered.orders[0].id).toBe(1);
    expect(jsonFiltered.orders[0].status).toBe("pending");
  });

  it("PATCH /api/orders/[orderId] validates and updates order status with socket emission", async () => {
    const { PATCH } = await import("@/app/api/orders/[orderId]/route");

    // 1. Invalid status
    const reqInvalid = new NextRequest("http://localhost:3000/api/orders/1", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "invalid_status" }),
    });
    const resInvalid = await PATCH(reqInvalid, { params: { orderId: "1" } });
    expect(resInvalid.status).toBe(400);

    // 2. Successful status update
    const reqValid = new NextRequest("http://localhost:3000/api/orders/1", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "confirmed" }),
    });
    const resValid = await PATCH(reqValid, { params: { orderId: "1" } });
    const jsonValid = await resValid.json();

    expect(resValid.status).toBe(200);
    expect(jsonValid.success).toBe(true);
    expect(jsonValid.order.status).toBe("confirmed");
    expect(emittedUpdatedOrder).not.toBeNull();
    expect(emittedUpdatedOrder.userId).toBe("tenant-user-123");
    expect(emittedUpdatedOrder.order.id).toBe(1);
    expect(emittedUpdatedOrder.order.status).toBe("confirmed");

    // 3. Unauthorized access across tenant boundary
    const reqCrossTenant = new NextRequest("http://localhost:3000/api/orders/3", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "fulfilled" }),
    });
    const resCrossTenant = await PATCH(reqCrossTenant, { params: { orderId: "3" } });
    expect(resCrossTenant.status).toBe(404);
  });
});

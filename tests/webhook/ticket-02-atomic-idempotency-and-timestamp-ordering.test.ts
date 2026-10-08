import { describe, it, expect, spyOn, afterEach } from "bun:test";
import { createMessage, updateMessageStatus } from "@/lib/db/queries/messages";
import { db } from "@/lib/db";

describe("Ticket 02: Atomic Idempotent Ingestion & Timestamp Ordering (TDD)", () => {
  let selectSpy: any;
  let insertSpy: any;
  let updateSpy: any;

  afterEach(() => {
    selectSpy?.mockRestore?.();
    insertSpy?.mockRestore?.();
    updateSpy?.mockRestore?.();
  });

  describe("createMessage atomic conflict handling", () => {
    it("handles concurrent collision via onConflictDoNothing and returns existing message without crashing", async () => {
      const existingMessage = {
        id: "msg-existing-uuid",
        conversationId: 555,
        businessId: "user-123",
        direction: "inbound",
        messageType: "text",
        content: "Hello again",
        metaMessageId: "wamid.DUPLICATE_COLLISION",
        whatsappMessageId: "wamid.DUPLICATE_COLLISION",
        status: "delivered",
        createdAt: new Date(),
      };

      // Mock insert returning empty array (simulating onConflictDoNothing collision)
      insertSpy = spyOn(db, "insert").mockReturnValue({
        values: () => ({
          onConflictDoNothing: () => ({
            returning: () => Promise.resolve([]), // collision!
          }),
        }),
      } as any);

      // Mock getMessageByMetaId finding the already inserted message
      selectSpy = spyOn(db, "select").mockReturnValue({
        from: () => ({
          where: () => ({
            limit: () => Promise.resolve([existingMessage]),
          }),
        }),
      } as any);

      const result = await createMessage({
        conversationId: 555,
        businessId: "user-123",
        direction: "inbound",
        messageType: "text",
        content: "Hello again",
        metaMessageId: "wamid.DUPLICATE_COLLISION",
      });

      expect(result).toBeDefined();
      expect(result?.id).toBe("msg-existing-uuid");
      expect(result?.metaMessageId).toBe("wamid.DUPLICATE_COLLISION");
    });
  });

  describe("updateMessageStatus timestamp monotonicity", () => {
    it("rejects delayed webhook if its statusTimestamp is older than existing statusTimestamp", async () => {
      // Existing message has status 'delivered' recorded at epoch timestamp 1726358450
      selectSpy = spyOn(db, "select").mockReturnValue({
        from: () => ({
          where: () => ({
            limit: () =>
              Promise.resolve([
                {
                  id: "msg-timestamp-test",
                  conversationId: 101,
                  metaMessageId: "wamid.TIMESTAMP_ORDER_001",
                  status: "delivered",
                  metadata: {
                    statusTimestamp: 1726358450,
                  },
                },
              ]),
          }),
        }),
      } as any);

      let updateCalled = false;
      updateSpy = spyOn(db, "update").mockReturnValue({
        set: () => {
          updateCalled = true;
          return {
            where: () => ({
              returning: () => Promise.resolve([]),
            }),
          };
        },
      } as any);

      // Incoming late webhook with older epoch timestamp 1726358400 (e.g. late 'sent' or duplicate)
      const result = await updateMessageStatus(
        "wamid.TIMESTAMP_ORDER_001",
        "sent",
        undefined,
        undefined,
        { statusTimestamp: 1726358400 }
      );

      // Should return existing without mutating DB
      expect(result?.status).toBe("delivered");
      expect(updateCalled).toBe(false);
    });

    it("accepts incoming status update when statusTimestamp is newer or equal", async () => {
      // Existing message has status 'sent' at epoch 1726358400
      selectSpy = spyOn(db, "select").mockReturnValue({
        from: () => ({
          where: () => ({
            limit: () =>
              Promise.resolve([
                {
                  id: "msg-timestamp-test-2",
                  conversationId: 101,
                  metaMessageId: "wamid.TIMESTAMP_ORDER_002",
                  status: "sent",
                  metadata: {
                    statusTimestamp: 1726358400,
                  },
                },
              ]),
          }),
        }),
      } as any);

      let updatedData: any = null;
      updateSpy = spyOn(db, "update").mockReturnValue({
        set: (data: any) => {
          updatedData = data;
          return {
            where: () => ({
              returning: () =>
                Promise.resolve([
                  {
                    id: "msg-timestamp-test-2",
                    conversationId: 101,
                    metaMessageId: "wamid.TIMESTAMP_ORDER_002",
                    status: data.status,
                    metadata: data.metadata,
                  },
                ]),
            }),
          };
        },
      } as any);

      // Incoming newer webhook at epoch 1726358480 with 'delivered'
      const result = await updateMessageStatus(
        "wamid.TIMESTAMP_ORDER_002",
        "delivered",
        undefined,
        undefined,
        { statusTimestamp: 1726358480 }
      );

      expect(result?.status).toBe("delivered");
      expect(updatedData?.status).toBe("delivered");
      expect(updatedData?.metadata?.statusTimestamp).toBe(1726358480);
    });
  });
});

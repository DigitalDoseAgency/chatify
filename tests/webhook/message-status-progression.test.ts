import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { updateMessageStatus, getMessageByMetaId } from "@/lib/db/queries/messages";
import { db } from "@/lib/db";

describe("Message Status Monotonic State Machine (updateMessageStatus)", () => {
  let selectSpy: any;
  let updateSpy: any;

  afterEach(() => {
    selectSpy?.mockRestore();
    updateSpy?.mockRestore();
  });

  it("permits forward progression from sent to delivered", async () => {
    // Current state in DB: 'sent'
    selectSpy = spyOn(db, "select").mockReturnValue({
      from: () => ({
        where: () => ({
          limit: () =>
            Promise.resolve([
              {
                id: "msg-1",
                conversationId: 101,
                metaMessageId: "wamid.123",
                status: "sent",
                metadata: {},
              },
            ]),
        }),
      }),
    } as any);

    let updatedSet: any = null;
    updateSpy = spyOn(db, "update").mockReturnValue({
      set: (data: any) => {
        updatedSet = data;
        return {
          where: () => ({
            returning: () =>
              Promise.resolve([
                {
                  id: "msg-1",
                  conversationId: 101,
                  metaMessageId: "wamid.123",
                  status: data.status,
                  metadata: data.metadata,
                },
              ]),
          }),
        };
      },
    } as any);

    const result = await updateMessageStatus("wamid.123", "delivered");
    expect(result?.status).toBe("delivered");
    expect(updatedSet?.status).toBe("delivered");
  });

  it("permits forward progression from delivered to read", async () => {
    // Current state in DB: 'delivered'
    selectSpy = spyOn(db, "select").mockReturnValue({
      from: () => ({
        where: () => ({
          limit: () =>
            Promise.resolve([
              {
                id: "msg-1",
                conversationId: 101,
                metaMessageId: "wamid.123",
                status: "delivered",
                metadata: {},
              },
            ]),
        }),
      }),
    } as any);

    let updatedSet: any = null;
    updateSpy = spyOn(db, "update").mockReturnValue({
      set: (data: any) => {
        updatedSet = data;
        return {
          where: () => ({
            returning: () =>
              Promise.resolve([
                {
                  id: "msg-1",
                  conversationId: 101,
                  metaMessageId: "wamid.123",
                  status: data.status,
                  metadata: data.metadata,
                },
              ]),
          }),
        };
      },
    } as any);

    const result = await updateMessageStatus("wamid.123", "read");
    expect(result?.status).toBe("read");
    expect(updatedSet?.status).toBe("read");
  });

  it("prevents status regression: ignores late 'delivered' or 'sent' when already 'read'", async () => {
    // Current state in DB: 'read'
    selectSpy = spyOn(db, "select").mockReturnValue({
      from: () => ({
        where: () => ({
          limit: () =>
            Promise.resolve([
              {
                id: "msg-1",
                conversationId: 101,
                metaMessageId: "wamid.123",
                status: "read",
                metadata: {},
              },
            ]),
        }),
      }),
    } as any);

    let updateCalled = false;
    updateSpy = spyOn(db, "update").mockReturnValue({
      set: (data: any) => {
        updateCalled = true;
        return {
          where: () => ({
            returning: () =>
              Promise.resolve([
                {
                  id: "msg-1",
                  conversationId: 101,
                  metaMessageId: "wamid.123",
                  status: data.status,
                },
              ]),
          }),
        };
      },
    } as any);

    // Incoming late webhook with 'delivered'
    const resultDelivered = await updateMessageStatus("wamid.123", "delivered");
    expect(resultDelivered?.status).toBe("read");

    // Incoming late webhook with 'sent'
    const resultSent = await updateMessageStatus("wamid.123", "sent");
    expect(resultSent?.status).toBe("read");
  });

  it("prevents status regression: ignores late 'sent' when already 'delivered'", async () => {
    // Current state in DB: 'delivered'
    selectSpy = spyOn(db, "select").mockReturnValue({
      from: () => ({
        where: () => ({
          limit: () =>
            Promise.resolve([
              {
                id: "msg-1",
                conversationId: 101,
                metaMessageId: "wamid.123",
                status: "delivered",
                metadata: {},
              },
            ]),
        }),
      }),
    } as any);

    const result = await updateMessageStatus("wamid.123", "sent");
    expect(result?.status).toBe("delivered");
  });

  it("preserves delivered or read status when companion device error arrives", async () => {
    // Current state in DB: 'delivered'
    selectSpy = spyOn(db, "select").mockReturnValue({
      from: () => ({
        where: () => ({
          limit: () =>
            Promise.resolve([
              {
                id: "msg-1",
                conversationId: 101,
                metaMessageId: "wamid.123",
                status: "delivered",
                metadata: {},
              },
            ]),
        }),
      }),
    } as any);

    let updatedSet: any = null;
    updateSpy = spyOn(db, "update").mockReturnValue({
      set: (data: any) => {
        updatedSet = data;
        return {
          where: () => ({
            returning: () =>
              Promise.resolve([
                {
                  id: "msg-1",
                  conversationId: 101,
                  metaMessageId: "wamid.123",
                  status: data.status,
                  metadata: data.metadata,
                },
              ]),
          }),
        };
      },
    } as any);

    const result = await updateMessageStatus(
      "wamid.123",
      "failed",
      "131026",
      "Companion device unreachable"
    );

    // Message remains 'delivered', not downgraded to 'failed'
    expect(result?.status).toBe("delivered");
    // But companion error is preserved in metadata
    expect(updatedSet?.metadata?.companionError?.errorCode).toBe("131026");
  });
});

import { describe, it, expect } from "bun:test";

const STATUS_RANKS: Record<string, number> = {
  pending: 0,
  sent: 1,
  delivered: 2,
  read: 3,
};

export function getHigherStatus(currentStatus: string, incomingStatus: string): string {
  // If incoming is 'failed', never downgrade an already delivered or read message
  if (incomingStatus === "failed") {
    const currentRank = STATUS_RANKS[currentStatus] ?? 0;
    return currentRank >= 2 ? currentStatus : "failed";
  }

  const currentRank = STATUS_RANKS[currentStatus] ?? 0;
  const newRank = STATUS_RANKS[incomingStatus] ?? 0;
  return newRank > currentRank ? incomingStatus : currentStatus;
}

describe("Client Status Monotonic Reconciliation", () => {
  it("progresses status forward monotonically", () => {
    expect(getHigherStatus("pending", "sent")).toBe("sent");
    expect(getHigherStatus("sent", "delivered")).toBe("delivered");
    expect(getHigherStatus("delivered", "read")).toBe("read");
    expect(getHigherStatus("pending", "read")).toBe("read");
  });

  it("prevents status regression", () => {
    expect(getHigherStatus("read", "delivered")).toBe("read");
    expect(getHigherStatus("read", "sent")).toBe("read");
    expect(getHigherStatus("delivered", "sent")).toBe("delivered");
  });

  it("prevents companion error regression when already delivered or read", () => {
    expect(getHigherStatus("read", "failed")).toBe("read");
    expect(getHigherStatus("delivered", "failed")).toBe("delivered");
    expect(getHigherStatus("sent", "failed")).toBe("failed");
    expect(getHigherStatus("pending", "failed")).toBe("failed");
  });
});

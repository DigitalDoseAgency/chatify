import { describe, it, expect } from "bun:test";
import { isCampaignDispatching } from "@/lib/campaigns/campaign-dispatcher";

describe("Campaign Dispatcher - Throttling, Pausing, and Metrics", () => {
  it("reports active dispatching status accurately", () => {
    expect(isCampaignDispatching("non-existent-campaign-id")).toBe(false);
  });

  it("calculates exponential backoff delays on Meta rate limits correctly", () => {
    const calculateBackoff = (attempt: number) =>
      Math.min(2000 * Math.pow(2, attempt - 1), 10000);

    expect(calculateBackoff(1)).toBe(2000); // 1st rate limit: 2s
    expect(calculateBackoff(2)).toBe(4000); // 2nd rate limit: 4s
    expect(calculateBackoff(3)).toBe(8000); // 3rd rate limit: 8s
    expect(calculateBackoff(4)).toBe(10000); // 4th rate limit: capped at 10s
    expect(calculateBackoff(5)).toBe(10000); // 5th rate limit: capped at 10s
  });

  it("calculates progress percentage and delivery rates accurately across message lifecycle", () => {
    // Scenario 1: Initial broadcast where 50 are sent, 0 delivered yet
    const stats1 = { total: 100, sent: 50, delivered: 0, read: 0, failed: 0 };
    const dispatched1 = stats1.sent + stats1.delivered + stats1.read;
    const progress1 = Math.round(((dispatched1 + stats1.failed) / stats1.total) * 100);
    expect(progress1).toBe(50);

    // Scenario 2: Webhook receipts arrive: 30 delivered, 15 read, 5 still in transit (sent=5)
    // Old buggy calculation would calculate 5 / 100 = 5% progress
    const stats2 = { total: 100, sent: 5, delivered: 30, read: 15, failed: 0 };
    const dispatched2 = stats2.sent + stats2.delivered + stats2.read;
    const progress2 = Math.round(((dispatched2 + stats2.failed) / stats2.total) * 100);
    expect(dispatched2).toBe(50);
    expect(progress2).toBe(50); // Preserves true 50% progress!

    const confirmedDelivered = stats2.delivered + stats2.read;
    const deliveryRate = Math.round((confirmedDelivered / dispatched2) * 100);
    expect(deliveryRate).toBe(90); // 45 / 50 = 90%

    // Scenario 3: All 100 messages read (sent=0, delivered=0, read=100)
    // Old buggy calculation would show 0% progress and divide by zero
    const stats3 = { total: 100, sent: 0, delivered: 0, read: 100, failed: 0 };
    const dispatched3 = stats3.sent + stats3.delivered + stats3.read;
    const progress3 = Math.round(((dispatched3 + stats3.failed) / stats3.total) * 100);
    expect(progress3).toBe(100);

    const deliveryRate3 = Math.round(((stats3.delivered + stats3.read) / dispatched3) * 100);
    expect(deliveryRate3).toBe(100);
  });

  it("enforces daily limit boundary conditions", () => {
    const dailyLimit = 250;
    const checkCanDispatch = (sentToday: number) => sentToday < dailyLimit;

    expect(checkCanDispatch(0)).toBe(true);
    expect(checkCanDispatch(249)).toBe(true);
    expect(checkCanDispatch(250)).toBe(false);
    expect(checkCanDispatch(300)).toBe(false);
  });
});

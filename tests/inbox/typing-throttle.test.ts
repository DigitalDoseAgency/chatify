import { describe, it, expect, mock } from "bun:test";

export class TypingThrottleController {
  private lastSentAt = 0;
  private readonly cooldownMs: number;
  private readonly sendTypingFn: () => Promise<void>;

  constructor(sendTypingFn: () => Promise<void>, cooldownMs = 20000) {
    this.sendTypingFn = sendTypingFn;
    this.cooldownMs = cooldownMs;
  }

  handleKeystroke(now = Date.now()): boolean {
    if (this.lastSentAt === 0 || now - this.lastSentAt > this.cooldownMs) {
      this.lastSentAt = now;
      this.sendTypingFn().catch(() => {});
      return true;
    }
    return false;
  }

  reset(): void {
    this.lastSentAt = 0;
  }

  getLastSentAt(): number {
    return this.lastSentAt;
  }
}

describe("Agent Typing Throttle Controller", () => {
  it("should trigger typing dispatch on the first keystroke", () => {
    let callCount = 0;
    const controller = new TypingThrottleController(async () => {
      callCount++;
    }, 20000);

    const triggered = controller.handleKeystroke(1000);
    expect(triggered).toBe(true);
    expect(callCount).toBe(1);
  });

  it("should suppress subsequent keystrokes within 20-second cooldown", () => {
    let callCount = 0;
    const controller = new TypingThrottleController(async () => {
      callCount++;
    }, 20000);

    // Initial keystroke at t=1000
    controller.handleKeystroke(1000);
    expect(callCount).toBe(1);

    // Keystroke at t=2000 (1 second later)
    const triggered1 = controller.handleKeystroke(2000);
    expect(triggered1).toBe(false);
    expect(callCount).toBe(1);

    // Keystroke at t=15000 (14 seconds later)
    const triggered2 = controller.handleKeystroke(15000);
    expect(triggered2).toBe(false);
    expect(callCount).toBe(1);

    // Keystroke at t=20000 (19 seconds later)
    const triggered3 = controller.handleKeystroke(20000);
    expect(triggered3).toBe(false);
    expect(callCount).toBe(1);
  });

  it("should re-trigger typing after 20-second cooldown elapses (refresh for 25s Meta window)", () => {
    let callCount = 0;
    const controller = new TypingThrottleController(async () => {
      callCount++;
    }, 20000);

    controller.handleKeystroke(1000);
    expect(callCount).toBe(1);

    // Keystroke at t=21001 (20.001 seconds later)
    const triggered = controller.handleKeystroke(21001);
    expect(triggered).toBe(true);
    expect(callCount).toBe(2);
  });

  it("should immediately allow typing trigger after reset (message send)", () => {
    let callCount = 0;
    const controller = new TypingThrottleController(async () => {
      callCount++;
    }, 20000);

    controller.handleKeystroke(1000);
    expect(callCount).toBe(1);

    // Message sent! Reset controller:
    controller.reset();

    // Next keystroke at t=2000 should now trigger immediately
    const triggered = controller.handleKeystroke(2000);
    expect(triggered).toBe(true);
    expect(callCount).toBe(2);
  });
});

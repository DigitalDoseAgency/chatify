import { describe, it, expect, mock, beforeEach, afterEach } from "bun:test";

/**
 * Pure visibility-aware read manager extracted / mirrored for unit testing
 * the exact logic implemented in InboxPage.tsx.
 */
export class VisibilityReadManager {
  private pendingConvId: number | null = null;
  private readonly dispatchRead: (convId: number) => void;
  private readonly getVisibilityState: () => DocumentVisibilityState;

  constructor(options: {
    dispatchRead: (convId: number) => void;
    getVisibilityState: () => DocumentVisibilityState;
  }) {
    this.dispatchRead = options.dispatchRead;
    this.getVisibilityState = options.getVisibilityState;
  }

  public onNewMessageInActiveConversation(convId: number) {
    if (this.getVisibilityState() === "visible") {
      this.pendingConvId = null;
      this.dispatchRead(convId);
    } else {
      this.pendingConvId = convId;
    }
  }

  public onVisibilityChangeOrFocus() {
    if (this.getVisibilityState() === "visible" && this.pendingConvId !== null) {
      const convId = this.pendingConvId;
      this.pendingConvId = null;
      this.dispatchRead(convId);
    }
  }

  public getPendingConversationId(): number | null {
    return this.pendingConvId;
  }
}

describe("Inbox Visibility-Aware Read Manager", () => {
  let dispatchedIds: number[] = [];
  let currentVisibility: DocumentVisibilityState = "visible";

  beforeEach(() => {
    dispatchedIds = [];
    currentVisibility = "visible";
  });

  it("should immediately dispatch mark-as-read when document is visible", () => {
    currentVisibility = "visible";
    const manager = new VisibilityReadManager({
      dispatchRead: (id) => dispatchedIds.push(id),
      getVisibilityState: () => currentVisibility,
    });

    manager.onNewMessageInActiveConversation(42);

    expect(dispatchedIds).toEqual([42]);
    expect(manager.getPendingConversationId()).toBeNull();
  });

  it("should defer mark-as-read when document is hidden (background or minimized tab)", () => {
    currentVisibility = "hidden";
    const manager = new VisibilityReadManager({
      dispatchRead: (id) => dispatchedIds.push(id),
      getVisibilityState: () => currentVisibility,
    });

    manager.onNewMessageInActiveConversation(42);

    // Must NOT dispatch while hidden
    expect(dispatchedIds).toEqual([]);
    expect(manager.getPendingConversationId()).toBe(42);
  });

  it("should flush deferred mark-as-read as soon as document becomes visible", () => {
    currentVisibility = "hidden";
    const manager = new VisibilityReadManager({
      dispatchRead: (id) => dispatchedIds.push(id),
      getVisibilityState: () => currentVisibility,
    });

    manager.onNewMessageInActiveConversation(42);
    expect(dispatchedIds).toEqual([]);

    // Agent returns to window / tab
    currentVisibility = "visible";
    manager.onVisibilityChangeOrFocus();

    expect(dispatchedIds).toEqual([42]);
    expect(manager.getPendingConversationId()).toBeNull();
  });

  it("should not re-dispatch if there is no pending read when becoming visible", () => {
    currentVisibility = "visible";
    const manager = new VisibilityReadManager({
      dispatchRead: (id) => dispatchedIds.push(id),
      getVisibilityState: () => currentVisibility,
    });

    manager.onVisibilityChangeOrFocus();
    expect(dispatchedIds).toEqual([]);
  });
});

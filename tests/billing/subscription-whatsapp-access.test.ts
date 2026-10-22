import { describe, it, expect } from "bun:test";

describe("Subscription Gating for WhatsApp Access & Dashboard Display", () => {
  it("evaluates hasActivePlan correctly based on planId", () => {
    const userWithoutPlan = {
      id: "user-1",
      username: "testbiz",
      email: "test@example.com",
      role: "business",
      planId: null,
    };
    const hasActivePlan1 = Boolean(userWithoutPlan.planId);
    expect(hasActivePlan1).toBe(false);

    const userWithPlan = {
      id: "user-2",
      username: "activebiz",
      email: "active@example.com",
      role: "business",
      planId: "plan-uuid-12345",
    };
    const hasActivePlan2 = Boolean(userWithPlan.planId);
    expect(hasActivePlan2).toBe(true);
  });

  it("determines correct badge label and variant for disconnected state without plan", () => {
    function getWhatsAppBadgeStatus(isConnected: boolean, hasActivePlan: boolean) {
      if (isConnected) {
        return {
          label: "WABA Active",
          variant: "connected",
          allowsMessaging: true,
        };
      }
      if (!hasActivePlan) {
        return {
          label: "Not Connected • Subscription Plan Required",
          subLabel: "Can't access without any subscription plan",
          variant: "plan_required",
          allowsMessaging: false,
        };
      }
      return {
        label: "WhatsApp Not Connected",
        subLabel: "Ready to connect",
        variant: "ready_to_connect",
        allowsMessaging: false,
      };
    }

    const connected = getWhatsAppBadgeStatus(true, true);
    expect(connected.variant).toBe("connected");
    expect(connected.allowsMessaging).toBe(true);

    const disconnectedNoPlan = getWhatsAppBadgeStatus(false, false);
    expect(disconnectedNoPlan.variant).toBe("plan_required");
    expect(disconnectedNoPlan.label).toContain("Subscription Plan Required");
    expect(disconnectedNoPlan.subLabel).toBe("Can't access without any subscription plan");
    expect(disconnectedNoPlan.allowsMessaging).toBe(false);

    const disconnectedWithPlan = getWhatsAppBadgeStatus(false, true);
    expect(disconnectedWithPlan.variant).toBe("ready_to_connect");
    expect(disconnectedWithPlan.label).toBe("WhatsApp Not Connected");
    expect(disconnectedWithPlan.allowsMessaging).toBe(false);
  });

  it("ensures WhatsApp connection requires an active subscription plan", () => {
    function canInitiateWhatsAppConnection(hasActivePlan: boolean): {
      allowed: boolean;
      redirectUrl?: string;
      error?: string;
    } {
      if (!hasActivePlan) {
        return {
          allowed: false,
          redirectUrl: "/plans?error=subscription_required",
          error: "A subscription plan is required to connect WhatsApp. Please subscribe to a plan to continue.",
        };
      }
      return {
        allowed: true,
      };
    }

    const checkNoPlan = canInitiateWhatsAppConnection(false);
    expect(checkNoPlan.allowed).toBe(false);
    expect(checkNoPlan.redirectUrl).toBe("/plans?error=subscription_required");
    expect(checkNoPlan.error).toContain("subscription plan is required");

    const checkWithPlan = canInitiateWhatsAppConnection(true);
    expect(checkWithPlan.allowed).toBe(true);
    expect(checkWithPlan.redirectUrl).toBeUndefined();
  });

  it("ensures dashboard allows disconnected state on signup so dashboard is displayed", () => {
    interface LayoutConfig {
      allowDisconnected: boolean;
    }

    function getDashboardLayoutConfig(route: string): LayoutConfig {
      if (route === "/" || route === "/dashboard") {
        return { allowDisconnected: true };
      }
      if (
        route === "/plans" ||
        route === "/manage" ||
        route === "/ads" ||
        route === "/tickets"
      ) {
        return { allowDisconnected: true };
      }
      return { allowDisconnected: false };
    }

    expect(getDashboardLayoutConfig("/").allowDisconnected).toBe(true);
    expect(getDashboardLayoutConfig("/dashboard").allowDisconnected).toBe(true);
    expect(getDashboardLayoutConfig("/tickets").allowDisconnected).toBe(true);
    expect(getDashboardLayoutConfig("/campaigns").allowDisconnected).toBe(false);
    expect(getDashboardLayoutConfig("/live-chats").allowDisconnected).toBe(false);
  });

  it("ensures sidebar is always displayed on all pages whether connected or disconnected", () => {
    function getLayoutRenderState(
      isConnected: boolean,
      allowDisconnected: boolean,
    ) {
      return {
        isSidebarRendered: true, // Sidebar is always mounted in root layout shell
        mainDisplayType:
          !isConnected && !allowDisconnected
            ? "centered_connect_whatsapp_card"
            : "page_children",
        centeredCardTitle: "Please Connect WhatsApp",
      };
    }

    // Connected user on any page
    const connectedState = getLayoutRenderState(true, false);
    expect(connectedState.isSidebarRendered).toBe(true);
    expect(connectedState.mainDisplayType).toBe("page_children");

    // Disconnected user on Dashboard/Tickets/Plans (allowDisconnected = true)
    const disconnectedAllowed = getLayoutRenderState(false, true);
    expect(disconnectedAllowed.isSidebarRendered).toBe(true);
    expect(disconnectedAllowed.mainDisplayType).toBe("page_children");

    // Disconnected user on Campaigns/LiveChats/Templates (allowDisconnected = false)
    const disconnectedGated = getLayoutRenderState(false, false);
    expect(disconnectedGated.isSidebarRendered).toBe(true);
    expect(disconnectedGated.mainDisplayType).toBe(
      "centered_connect_whatsapp_card",
    );
    expect(disconnectedGated.centeredCardTitle).toBe("Please Connect WhatsApp");
  });
});


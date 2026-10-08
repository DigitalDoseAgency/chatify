# 02: 24-Hour Customer Care Window Live Indicator and Template Switcher UI

**What to build:**
Display a visual status badge in the live chat header showing whether the 24-hour customer care window is active and how many hours/minutes remain. When the customer care window is active, keep the standard message composer enabled for freeform text. When the 24-hour window has expired, lock the freeform text input, display a clear notice explaining that freeform messages cannot be delivered, and provide an inline action button to select and send an approved WhatsApp Message Template.

**Blocked by:** 01: Outbound Dispatch Bugfix and 24-Hour Service Window Enforcement

**Status:** resolved

- [x] Chat header displays a countdown indicator showing remaining time (e.g., "14.2h remaining" in green/amber) when the window is open.
- [x] Chat header displays an expired badge (e.g., "Window Closed - Template Required" in red/gray) when >24h has elapsed since last inbound message.
- [x] When the window is closed, freeform text entry in the composer is disabled or visually marked with a reminder.
- [x] An inline button or banner directs agents to switch to "Send Template" mode.
- [x] If a customer sends an inbound message while the window is closed, the window indicator dynamically refreshes and unlocks the composer immediately.

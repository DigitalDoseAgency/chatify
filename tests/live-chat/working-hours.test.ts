import { describe, it, expect } from "bun:test";
import {
  extractIanaTimezone,
  isWithinWorkingHours,
} from "@/lib/live-chat/working-hours";
import { DEFAULT_DAYS, DaySchedule } from "@/lib/db/schema/business-settings";

describe("Live Chat Working Hours & Timezone Evaluation", () => {
  describe("extractIanaTimezone", () => {
    it("normalizes dropdown labels to valid IANA timezone identifiers", () => {
      expect(extractIanaTimezone("Asia/Calcutta (+05:30)")).toBe("Asia/Kolkata");
      expect(extractIanaTimezone("UTC (00:00)")).toBe("UTC");
      expect(extractIanaTimezone("America/New_York (-05:00)")).toBe("America/New_York");
      expect(extractIanaTimezone("Europe/London (+00:00)")).toBe("Europe/London");
      expect(extractIanaTimezone("Asia/Dubai (+04:00)")).toBe("Asia/Dubai");
      expect(extractIanaTimezone("Asia/Singapore (+08:00)")).toBe("Asia/Singapore");
    });

    it("falls back safely to Asia/Kolkata on missing or invalid timezones", () => {
      expect(extractIanaTimezone(null)).toBe("Asia/Kolkata");
      expect(extractIanaTimezone("")).toBe("Asia/Kolkata");
      expect(extractIanaTimezone("Invalid/Unknown_Zone")).toBe("Asia/Kolkata");
    });
  });

  describe("isWithinWorkingHours", () => {
    // 2026-09-28 is a Monday.
    // In UTC: 2026-09-28T05:00:00.000Z is 10:30 AM in Asia/Kolkata (Mon 09:30 - 18:30)
    it("returns true when target time is within operational hours on an enabled day", () => {
      const mondayMiddayUtc = new Date("2026-09-28T05:00:00.000Z"); // 10:30 AM IST
      const isOpen = isWithinWorkingHours(
        "Asia/Calcutta (+05:30)",
        DEFAULT_DAYS,
        mondayMiddayUtc
      );
      expect(isOpen).toBe(true);
    });

    it("returns false before opening time on an enabled day", () => {
      // 2026-09-28T02:00:00.000Z is 07:30 AM in Asia/Kolkata (before 09:30 AM)
      const mondayEarlyUtc = new Date("2026-09-28T02:00:00.000Z");
      const isOpen = isWithinWorkingHours(
        "Asia/Calcutta (+05:30)",
        DEFAULT_DAYS,
        mondayEarlyUtc
      );
      expect(isOpen).toBe(false);
    });

    it("returns false after closing time on an enabled day", () => {
      // 2026-09-28T14:00:00.000Z is 19:30 PM in Asia/Kolkata (after 18:30 PM)
      const mondayLateUtc = new Date("2026-09-28T14:00:00.000Z");
      const isOpen = isWithinWorkingHours(
        "Asia/Calcutta (+05:30)",
        DEFAULT_DAYS,
        mondayLateUtc
      );
      expect(isOpen).toBe(false);
    });

    it("returns false all day on disabled days (such as Sunday)", () => {
      // 2026-09-27 is a Sunday. In DEFAULT_DAYS, Sunday enabled is false.
      const sundayMiddayUtc = new Date("2026-09-27T07:00:00.000Z"); // 12:30 PM IST
      const isOpen = isWithinWorkingHours(
        "Asia/Calcutta (+05:30)",
        DEFAULT_DAYS,
        sundayMiddayUtc
      );
      expect(isOpen).toBe(false);
    });

    it("evaluates correctly across different timezones", () => {
      // 2026-09-28T14:00:00.000Z:
      // In Asia/Kolkata: 19:30 PM (Closed, closes at 18:30)
      // In America/New_York: 10:00 AM (Open, 09:30 - 18:30)
      const testTime = new Date("2026-09-28T14:00:00.000Z");

      const isOpenInIndia = isWithinWorkingHours(
        "Asia/Calcutta (+05:30)",
        DEFAULT_DAYS,
        testTime
      );
      const isOpenInNewYork = isWithinWorkingHours(
        "America/New_York (-05:00)",
        DEFAULT_DAYS,
        testTime
      );

      expect(isOpenInIndia).toBe(false);
      expect(isOpenInNewYork).toBe(true);
    });

    it("handles custom schedules with overnight intervals", () => {
      const overnightSchedule: DaySchedule[] = [
        { day: "Monday", enabled: true, startTime: "21:00", endTime: "04:00" },
      ];

      // 2026-09-28T16:00:00.000Z is 21:30 PM in Asia/Kolkata -> should be true
      const overnightOpen = new Date("2026-09-28T16:00:00.000Z");
      expect(
        isWithinWorkingHours("Asia/Kolkata", overnightSchedule, overnightOpen)
      ).toBe(true);

      // 2026-09-28T09:00:00.000Z is 14:30 PM in Asia/Kolkata -> should be false
      const dayClosed = new Date("2026-09-28T09:00:00.000Z");
      expect(
        isWithinWorkingHours("Asia/Kolkata", overnightSchedule, dayClosed)
      ).toBe(false);
    });

    it("returns true if schedules array is empty (graceful fallback)", () => {
      expect(isWithinWorkingHours("Asia/Kolkata", [])).toBe(true);
    });
  });

  describe("Default Settings Consistency", () => {
    it("provides standard defaults matching portal specifications", () => {
      expect(DEFAULT_DAYS).toHaveLength(7);
      const monday = DEFAULT_DAYS.find((d) => d.day === "Monday");
      expect(monday?.enabled).toBe(true);
      expect(monday?.startTime).toBe("09:30");
      expect(monday?.endTime).toBe("18:30");

      const sunday = DEFAULT_DAYS.find((d) => d.day === "Sunday");
      expect(sunday?.enabled).toBe(false);
    });
  });
});


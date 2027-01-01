import { describe, expect, it } from "vitest";
import {
  appointmentsOnDay,
  formatDateInput,
  formatTimeInput,
  fromLocalInputs,
  getCalendarDays,
  getMonthRange,
  type CalendarAppointment,
} from "../client/src/lib/calendar";

const appointment = (id: string, startsAt: Date): CalendarAppointment => ({
  id,
  parentId: Number(id),
  startsAt,
  durationMinutes: 30,
  title: `Appointment ${id}`,
  location: null,
  url: null,
  recurrenceFrequency: "none",
  recurrenceUntil: null,
});

describe("calendar helpers", () => {
  it("computes month boundaries", () => {
    const range = getMonthRange(new Date(2026, 7, 15, 12, 30));
    expect(range.start).toEqual(new Date(2026, 7, 1, 0, 0, 0, 0));
    expect(range.end).toEqual(new Date(2026, 8, 1, 0, 0, 0, 0));
  });

  it("builds a Monday-first grid that covers the whole month", () => {
    const days = getCalendarDays(new Date(2026, 7, 1));
    expect(days).toHaveLength(42);
    expect(formatDateInput(days[0]!)).toBe("2026-07-27");
    expect(formatDateInput(days[days.length - 1]!)).toBe("2026-09-06");
    for (let i = 1; i < days.length; i += 1) {
      const difference = days[i]!.getTime() - days[i - 1]!.getTime();
      expect(difference).toBe(24 * 60 * 60 * 1000);
    }
  });

  it("formats dates and times for input controls", () => {
    const date = new Date(2026, 0, 5, 7, 8);
    expect(formatDateInput(date)).toBe("2026-01-05");
    expect(formatTimeInput(date)).toBe("07:08");
  });

  it("parses local date and time inputs", () => {
    expect(fromLocalInputs("2026-08-09", "09:05")).toEqual(
      new Date(2026, 7, 9, 9, 5, 0, 0)
    );
  });

  it("filters appointments to the selected day", () => {
    const items = [
      appointment("1", new Date(2026, 7, 9, 8, 0)),
      appointment("2", new Date(2026, 7, 10, 8, 0)),
      appointment("3", new Date(2026, 7, 9, 23, 59)),
    ];
    expect(
      appointmentsOnDay(items, new Date(2026, 7, 9, 15, 0)).map(item => item.id)
    ).toEqual(["1", "3"]);
  });
});

import { describe, expect, it } from "vitest";
import { expandAppointments } from "./recurrence";

const base = {
  id: 7,
  userId: 3,
  durationMinutes: 30,
  title: "Design review",
  location: null,
  url: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

const range = {
  start: new Date("2026-08-01T00:00:00.000Z"),
  end: new Date("2026-09-01T00:00:00.000Z"),
};

describe("expandAppointments", () => {
  it("keeps one-time appointments inside the requested range", () => {
    const occurrences = expandAppointments(
      [
        {
          ...base,
          startsAt: new Date("2026-08-10T09:00:00.000Z"),
          recurrenceFrequency: "none" as const,
          recurrenceUntil: null,
        },
      ],
      range
    );
    expect(occurrences).toHaveLength(1);
    expect(occurrences[0]).toMatchObject({
      parentId: 7,
      id: "7@1786352400000",
    });
  });

  it("expands weekly series from a start before the displayed month", () => {
    const occurrences = expandAppointments(
      [
        {
          ...base,
          startsAt: new Date("2026-07-27T09:00:00.000Z"),
          recurrenceFrequency: "weekly" as const,
          recurrenceUntil: null,
        },
      ],
      range
    );
    expect(occurrences).toHaveLength(5);
    expect(
      occurrences.map(item => item.startsAt.toISOString().slice(0, 10))
    ).toEqual([
      "2026-08-03",
      "2026-08-10",
      "2026-08-17",
      "2026-08-24",
      "2026-08-31",
    ]);
  });

  it("stops recurrence after its inclusive end date", () => {
    const occurrences = expandAppointments(
      [
        {
          ...base,
          startsAt: new Date("2026-08-01T09:00:00.000Z"),
          recurrenceFrequency: "daily" as const,
          recurrenceUntil: new Date("2026-08-03T23:59:00.000Z"),
        },
      ],
      range
    );
    expect(
      occurrences.map(item => item.startsAt.toISOString().slice(0, 10))
    ).toEqual(["2026-08-01", "2026-08-02", "2026-08-03"]);
  });

  it("expands monthly series on the same day of each month", () => {
    const occurrences = expandAppointments(
      [
        {
          ...base,
          startsAt: new Date("2026-07-15T09:00:00.000Z"),
          recurrenceFrequency: "monthly" as const,
          recurrenceUntil: null,
        },
      ],
      {
        start: new Date("2026-07-01T00:00:00.000Z"),
        end: new Date("2026-10-01T00:00:00.000Z"),
      }
    );
    expect(
      occurrences.map(item => item.startsAt.toISOString().slice(0, 10))
    ).toEqual(["2026-07-15", "2026-08-15", "2026-09-15"]);
  });

  it("omits one-time appointments outside the requested range", () => {
    const occurrences = expandAppointments(
      [
        {
          ...base,
          startsAt: new Date("2026-07-31T09:00:00.000Z"),
          recurrenceFrequency: "none" as const,
          recurrenceUntil: null,
        },
        {
          ...base,
          startsAt: new Date("2026-09-01T09:00:00.000Z"),
          recurrenceFrequency: "none" as const,
          recurrenceUntil: null,
        },
      ],
      range
    );
    expect(occurrences).toEqual([]);
  });

  it("drops series whose end date is before the displayed range", () => {
    const occurrences = expandAppointments(
      [
        {
          ...base,
          startsAt: new Date("2026-06-01T09:00:00.000Z"),
          recurrenceFrequency: "weekly" as const,
          recurrenceUntil: new Date("2026-06-30T23:59:00.000Z"),
        },
      ],
      range
    );
    expect(occurrences).toEqual([]);
  });

  it("sorts occurrences from multiple series chronologically", () => {
    const occurrences = expandAppointments(
      [
        {
          ...base,
          id: 1,
          startsAt: new Date("2026-08-20T09:00:00.000Z"),
          recurrenceFrequency: "none" as const,
          recurrenceUntil: null,
        },
        {
          ...base,
          id: 2,
          startsAt: new Date("2026-08-05T09:00:00.000Z"),
          recurrenceFrequency: "none" as const,
          recurrenceUntil: null,
        },
      ],
      range
    );
    expect(occurrences.map(item => item.parentId)).toEqual([2, 1]);
  });

  it("caps very long series at 512 occurrences", () => {
    const occurrences = expandAppointments(
      [
        {
          ...base,
          startsAt: new Date("2026-08-01T09:00:00.000Z"),
          recurrenceFrequency: "daily" as const,
          recurrenceUntil: null,
        },
      ],
      {
        start: new Date("2026-08-01T00:00:00.000Z"),
        end: new Date("2028-08-01T00:00:00.000Z"),
      }
    );
    expect(occurrences).toHaveLength(512);
  });
});

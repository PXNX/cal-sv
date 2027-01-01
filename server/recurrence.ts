import { addDays, addMonths, addWeeks } from "date-fns";
import type { Appointment } from "../drizzle/schema";

export type CalendarOccurrence = Omit<Appointment, "id" | "startsAt"> & {
  id: string;
  parentId: number;
  startsAt: Date;
};

const MAX_OCCURRENCES_PER_SERIES = 512;

function advance(date: Date, frequency: Appointment["recurrenceFrequency"]) {
  if (frequency === "daily") return addDays(date, 1);
  if (frequency === "weekly") return addWeeks(date, 1);
  if (frequency === "monthly") return addMonths(date, 1);
  return date;
}

/** Expands stored series inside a requested range without materializing extra database rows. */
export function expandAppointments(
  appointments: Appointment[],
  range: { start: Date; end: Date }
): CalendarOccurrence[] {
  const occurrences: CalendarOccurrence[] = [];

  for (const appointment of appointments) {
    const frequency = appointment.recurrenceFrequency;
    if (frequency === "none") {
      if (
        appointment.startsAt >= range.start &&
        appointment.startsAt < range.end
      ) {
        occurrences.push({
          ...appointment,
          id: `${appointment.id}@${appointment.startsAt.getTime()}`,
          parentId: appointment.id,
        });
      }
      continue;
    }

    let current = new Date(appointment.startsAt);
    let generated = 0;
    while (current < range.end && generated < MAX_OCCURRENCES_PER_SERIES) {
      if (appointment.recurrenceUntil && current > appointment.recurrenceUntil)
        break;
      if (current >= range.start) {
        occurrences.push({
          ...appointment,
          id: `${appointment.id}@${current.getTime()}`,
          parentId: appointment.id,
          startsAt: new Date(current),
        });
      }
      current = advance(current, frequency);
      generated += 1;
    }
  }

  return occurrences.sort(
    (left, right) => left.startsAt.getTime() - right.startsAt.getTime()
  );
}

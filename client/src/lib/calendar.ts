import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";

export type CalendarAppointment = {
  id: string;
  parentId: number;
  startsAt: Date;
  durationMinutes: number;
  title: string;
  location: string | null;
  url: string | null;
  recurrenceFrequency: "none" | "daily" | "weekly" | "monthly";
  recurrenceUntil: Date | null;
};

export function getMonthRange(date: Date) {
  return { start: startOfMonth(date), end: addMonths(startOfMonth(date), 1) };
}

export function getCalendarDays(month: Date) {
  const first = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const last = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const days: Date[] = [];
  let cursor = first;
  while (cursor <= last) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

export function formatDateInput(date: Date) {
  return format(date, "yyyy-MM-dd");
}

export function formatTimeInput(date: Date) {
  return format(date, "HH:mm");
}

export function fromLocalInputs(date: string, time: string) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute, 0, 0);
}

export function appointmentsOnDay(
  appointments: CalendarAppointment[],
  day: Date
) {
  return appointments.filter(appointment =>
    isSameDay(new Date(appointment.startsAt), day)
  );
}

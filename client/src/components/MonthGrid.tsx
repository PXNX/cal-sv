import { format, isSameDay, isSameMonth } from "date-fns";
import { ExternalLink, MapPin } from "lucide-react";
import {
  appointmentsOnDay,
  CalendarAppointment,
  getCalendarDays,
} from "@/lib/calendar";
import { cn } from "@/lib/utils";

const weekdayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type MonthGridProps = {
  month: Date;
  appointments: CalendarAppointment[];
  onSelectDay?: (day: Date) => void;
  onSelectAppointment?: (appointment: CalendarAppointment) => void;
  onBrowseDay?: (day: Date) => void;
  onOverflowClick?: (day: Date) => void;
  readOnly?: boolean;
};

export default function MonthGrid({
  month,
  appointments,
  onSelectDay,
  onSelectAppointment,
  onBrowseDay,
  onOverflowClick,
  readOnly = false,
}: MonthGridProps) {
  const days = getCalendarDays(month);
  const today = new Date();

  return (
    <section
      aria-label={`${format(month, "MMMM yyyy")} calendar`}
      className="calendar-surface overflow-hidden"
    >
      <div className="grid grid-cols-7 border-b border-[color:var(--line)] bg-[color:var(--ink)]/2">
        {weekdayNames.map(day => (
          <div
            key={day}
            className="px-2 py-3 text-center text-[10px] font-bold uppercase tracking-[0.16em] text-[color:var(--muted)] sm:px-4"
          >
            {day}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map(day => {
          const dayAppointments = appointmentsOnDay(appointments, day);
          const isCurrentMonth = isSameMonth(day, month);
          const isToday = isSameDay(day, today);
          return (
            <div
              key={day.toISOString()}
              className={cn(
                "min-h-27 border-b border-r border-[color:var(--line)] p-1.5 sm:min-h-35 sm:p-2.5",
                !isCurrentMonth && "bg-[color:var(--ink)]/[0.018]"
              )}
            >
              <div className="mb-1 flex items-center justify-between sm:mb-2">
                <button
                  type="button"
                  onClick={() =>
                    readOnly ? onBrowseDay?.(day) : onSelectDay?.(day)
                  }
                  disabled={readOnly ? !onBrowseDay : !onSelectDay}
                  aria-label={
                    readOnly
                      ? `View schedule for ${format(day, "d MMMM yyyy")}`
                      : `Add appointment on ${format(day, "d MMMM yyyy")}`
                  }
                  className={cn(
                    "grid h-6 w-6 place-items-center rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]",
                    isToday && "bg-[color:var(--ink)] text-white",
                    !isToday &&
                      isCurrentMonth &&
                      !readOnly &&
                      "hover:bg-[color:var(--accent-soft)]",
                    !isCurrentMonth && "text-[color:var(--muted)]",
                    readOnly &&
                      onBrowseDay &&
                      "hover:bg-[color:var(--accent-soft)]"
                  )}
                >
                  {format(day, "d")}
                </button>
              </div>
              <div className="space-y-1">
                {dayAppointments.slice(0, 3).map(appointment => (
                  <button
                    key={appointment.id}
                    type="button"
                    onClick={() => onSelectAppointment?.(appointment)}
                    className={cn(
                      "calendar-event group w-full rounded-md px-1.5 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] sm:px-2",
                      onSelectAppointment && "cursor-pointer"
                    )}
                    aria-label={`${format(new Date(appointment.startsAt), "HH:mm")}, ${appointment.title}`}
                  >
                    <span className="block truncate text-[9px] font-bold leading-3 text-[color:var(--accent-strong)] sm:text-[10px]">
                      {format(new Date(appointment.startsAt), "HH:mm")}
                      {appointment.recurrenceFrequency !== "none" ? " · ↻" : ""}
                    </span>
                    <span className="block truncate text-[9px] font-semibold leading-3 text-[color:var(--ink)] sm:text-[10px] sm:leading-3.5">
                      {appointment.title}
                    </span>
                  </button>
                ))}
                {dayAppointments.length > 3 ? (
                  <button
                    type="button"
                    onClick={() => onOverflowClick?.(day)}
                    className="px-1 text-[10px] font-semibold text-[color:var(--accent-strong)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]"
                    aria-label={`View all ${dayAppointments.length} appointments on ${format(day, "d MMMM")}`}
                  >
                    +{dayAppointments.length - 3} more
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
      {readOnly ? (
        <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-[color:var(--line)] bg-[color:var(--paper-deep)] px-4 py-3 text-xs text-[color:var(--muted)]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5" /> Location shown when available
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ExternalLink className="h-3.5 w-3.5" /> Links open in a new tab
          </span>
        </div>
      ) : null}
    </section>
  );
}

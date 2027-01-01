import { format } from "date-fns";
import { CalendarDays, Clock3, ExternalLink, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CalendarAppointment } from "@/lib/calendar";

type DayAppointmentsDialogProps = {
  day: Date | null;
  appointments: CalendarAppointment[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectAppointment?: (appointment: CalendarAppointment) => void;
  readOnly?: boolean;
};

export default function DayAppointmentsDialog({
  day,
  appointments,
  open,
  onOpenChange,
  onSelectAppointment,
  readOnly = false,
}: DayAppointmentsDialogProps) {
  const ordered = [...appointments].sort(
    (left, right) =>
      new Date(left.startsAt).getTime() - new Date(right.startsAt).getTime()
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto border-[color:var(--line)] bg-[color:var(--paper)] sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3 text-[color:var(--accent-strong)]">
            <CalendarDays className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-[0.16em]">
              Daily schedule
            </span>
          </div>
          <DialogTitle className="mt-2 font-serif text-3xl tracking-[-0.035em] text-[color:var(--ink)]">
            {day ? format(day, "EEEE, d MMMM") : "Appointments"}
          </DialogTitle>
          <DialogDescription>
            {readOnly
              ? "A read-only view of every appointment scheduled for this day."
              : "Select an appointment to review or edit its details."}
          </DialogDescription>
        </DialogHeader>
        {ordered.length ? (
          <ol className="mt-2 space-y-3">
            {ordered.map(appointment => (
              <li key={appointment.id}>
                <article className="rounded-xl border border-[color:var(--line)] bg-[color:var(--paper-deep)]/40 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.11em] text-[color:var(--accent-strong)]">
                        <Clock3 className="h-3.5 w-3.5" />
                        {format(new Date(appointment.startsAt), "HH:mm")} ·{" "}
                        {appointment.durationMinutes} min
                      </p>
                      <h3 className="mt-1 truncate font-semibold text-[color:var(--ink)]">
                        {appointment.title}
                      </h3>
                    </div>
                    {!readOnly && onSelectAppointment ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="shrink-0 border-[color:var(--line)]"
                        onClick={() => onSelectAppointment(appointment)}
                      >
                        Edit
                      </Button>
                    ) : null}
                  </div>
                  {appointment.location ? (
                    <p className="mt-3 flex items-center gap-1.5 text-xs text-[color:var(--muted)]">
                      <MapPin className="h-3.5 w-3.5" />
                      {appointment.location}
                    </p>
                  ) : null}
                  {appointment.url ? (
                    <a
                      href={appointment.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[color:var(--accent-strong)] hover:underline"
                    >
                      Open details <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                </article>
              </li>
            ))}
          </ol>
        ) : (
          <div className="mt-3 rounded-xl border border-dashed border-[color:var(--line)] p-6 text-center text-sm text-[color:var(--muted)]">
            No appointments are scheduled for this day.
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

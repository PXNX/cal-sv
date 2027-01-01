import { useMemo, useState } from "react";
import { addMonths, format } from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  ExternalLink,
  Link2,
  MapPin,
} from "lucide-react";
import { useRoute } from "wouter";
import DayAppointmentsDialog from "@/components/DayAppointmentsDialog";
import InstallAppButton from "@/components/InstallAppButton";
import MonthGrid from "@/components/MonthGrid";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CalendarAppointment, getMonthRange } from "@/lib/calendar";
import { trpc } from "@/lib/trpc";

export default function SharedCalendar() {
  const [, params] = useRoute("/share/:token");
  const token = params?.token ?? "";
  const [month, setMonth] = useState(() => new Date());
  const [detailDay, setDetailDay] = useState<Date | null>(null);
  const range = useMemo(() => getMonthRange(month), [month]);
  const sharedView = trpc.shareLink.publicView.useQuery(
    { token, range },
    { enabled: Boolean(token), retry: false }
  );
  const appointments = (sharedView.data?.appointments ??
    []) as CalendarAppointment[];

  if (sharedView.isLoading) return <SharedLoading />;
  if (sharedView.isError || !sharedView.data?.available) return <Unavailable />;

  return (
    <main className="paper-noise min-h-screen bg-[color:var(--paper)] px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex flex-col justify-between gap-5 border-b border-[color:var(--line)] pb-6 md:flex-row md:items-end">
          <div>
            <div className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[color:var(--accent-strong)]">
              <Eye className="h-4 w-4" /> Read-only calendar
            </div>
            <h1 className="font-serif text-4xl leading-none tracking-[-0.055em] text-[color:var(--ink)] sm:text-5xl">
              {sharedView.data?.label || "Shared calendar"}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[color:var(--muted)]">
              This view is shared for reference. Changes can only be made by the
              calendar owner.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <InstallAppButton />
            <div className="rounded-full border border-[color:var(--line)] bg-[color:var(--paper)] px-4 py-2 text-xs font-semibold text-[color:var(--muted)]">
              Secure link · Read-only access
            </div>
          </div>
        </header>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous month"
              onClick={() => setMonth(value => addMonths(value, -1))}
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next month"
              onClick={() => setMonth(value => addMonths(value, 1))}
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMonth(new Date())}
              className="ml-1 text-xs font-semibold text-[color:var(--accent-strong)]"
            >
              Today
            </Button>
          </div>
          <h2 className="font-serif text-2xl font-semibold tracking-[-0.035em] text-[color:var(--ink)] sm:text-3xl">
            {format(month, "MMMM yyyy")}
          </h2>
        </div>
        <MonthGrid
          month={month}
          appointments={appointments}
          onBrowseDay={day => setDetailDay(day)}
          onOverflowClick={day => setDetailDay(day)}
          readOnly
        />
        {appointments.length ? (
          <SharedAgenda appointments={appointments} />
        ) : (
          <div className="mt-5 rounded-2xl border border-dashed border-[color:var(--line)] bg-[color:var(--paper)]/60 p-8 text-center">
            <Eye className="mx-auto h-6 w-6 text-[color:var(--accent-strong)]" />
            <p className="mt-3 font-serif text-2xl tracking-[-0.03em]">
              No appointments this month.
            </p>
            <p className="mt-2 text-sm text-[color:var(--muted)]">
              Use the month controls to look ahead.
            </p>
          </div>
        )}
        <DayAppointmentsDialog
          open={Boolean(detailDay)}
          onOpenChange={open => {
            if (!open) setDetailDay(null);
          }}
          day={detailDay}
          appointments={
            detailDay
              ? appointments.filter(
                  appointment =>
                    new Date(appointment.startsAt).toDateString() ===
                    detailDay.toDateString()
                )
              : []
          }
          readOnly
        />
      </div>
    </main>
  );
}

function SharedAgenda({
  appointments,
}: {
  appointments: CalendarAppointment[];
}) {
  return (
    <section className="mt-8">
      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[color:var(--accent-strong)]">
        Month at a glance
      </p>
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {appointments.slice(0, 6).map(appointment => (
          <article
            key={appointment.id}
            className="rounded-xl border border-[color:var(--line)] bg-[color:var(--paper)] p-4"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[color:var(--accent-strong)]">
              {format(new Date(appointment.startsAt), "EEE, d MMM · HH:mm")}
            </p>
            <h3 className="mt-1 font-semibold">{appointment.title}</h3>
            {appointment.location ? (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-[color:var(--muted)]">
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
        ))}
      </div>
    </section>
  );
}
function SharedLoading() {
  return (
    <main className="paper-noise min-h-screen px-4 py-10">
      <div className="mx-auto max-w-6xl">
        <Skeleton className="h-32 w-full bg-[color:var(--paper-deep)]" />
        <Skeleton className="mt-6 h-120 w-full bg-[color:var(--paper-deep)]" />
      </div>
    </main>
  );
}
function Unavailable() {
  return (
    <main className="paper-noise grid min-h-screen place-items-center px-4">
      <div className="max-w-md rounded-2xl border border-[color:var(--line)] bg-[color:var(--paper)] p-8 text-center shadow-[0_16px_45px_oklch(0.24_0.03_160_/_0.08)]">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[color:var(--accent-soft)] text-[color:var(--accent-strong)]">
          <Link2 className="h-5 w-5" />
        </span>
        <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-[color:var(--accent-strong)]">
          Link unavailable
        </p>
        <h1 className="mt-2 font-serif text-3xl tracking-[-0.04em]">
          This calendar is no longer shared.
        </h1>
        <p className="mt-3 text-sm leading-6 text-[color:var(--muted)]">
          The link may have been revoked or copied incorrectly. Ask the calendar
          owner for a current link.
        </p>
      </div>
    </main>
  );
}

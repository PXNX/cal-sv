import { useMemo, useState } from "react";
import { addMonths, format, isAfter, startOfDay } from "date-fns";
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Pencil,
  Plus,
  Share2,
} from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import AppointmentDialog from "@/components/AppointmentDialog";
import DashboardLayout from "@/components/DashboardLayout";
import DayAppointmentsDialog from "@/components/DayAppointmentsDialog";
import InstallAppButton from "@/components/InstallAppButton";
import MonthGrid from "@/components/MonthGrid";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { CalendarAppointment, getMonthRange } from "@/lib/calendar";
import { trpc } from "@/lib/trpc";

function Workspace() {
  const { isAuthenticated, user } = useAuth();
  const [, setLocation] = useLocation();
  const [month, setMonth] = useState(() => new Date());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] =
    useState<CalendarAppointment | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [detailDay, setDetailDay] = useState<Date | null>(null);
  const range = useMemo(() => {
    const calendarMonth = getMonthRange(month);
    return {
      start: calendarMonth.start,
      end: addMonths(calendarMonth.start, 3),
    };
  }, [month]);
  const utils = trpc.useUtils();
  const appointmentsQuery = trpc.appointment.list.useQuery(range, {
    enabled: isAuthenticated,
  });
  const createAppointment = trpc.appointment.create.useMutation();
  const updateAppointment = trpc.appointment.update.useMutation();
  const deleteAppointment = trpc.appointment.delete.useMutation();

  const appointments = (appointmentsQuery.data ?? []) as CalendarAppointment[];
  const upcoming = appointments
    .filter(appointment =>
      isAfter(new Date(appointment.startsAt), startOfDay(new Date()))
    )
    .slice(0, 5);

  const invalidate = async () => {
    await utils.appointment.list.invalidate();
  };

  const openNew = (date = new Date()) => {
    setSelectedAppointment(null);
    setSelectedDate(date);
    setDialogOpen(true);
  };

  const saveAppointment = async (values: {
    startsAt: Date;
    durationMinutes: number;
    title: string;
    location: string;
    url: string;
    recurrenceFrequency: "none" | "daily" | "weekly" | "monthly";
    recurrenceUntil: Date | null;
  }) => {
    try {
      if (selectedAppointment) {
        await updateAppointment.mutateAsync({
          id: selectedAppointment.parentId,
          ...values,
        });
        toast.success("Appointment refined");
      } else {
        await createAppointment.mutateAsync(values);
        toast.success("Appointment added");
      }
      await invalidate();
      setDialogOpen(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save appointment"
      );
    }
  };

  const removeAppointment = async () => {
    if (!selectedAppointment) return;
    try {
      await deleteAppointment.mutateAsync({ id: selectedAppointment.parentId });
      await invalidate();
      toast.success("Appointment removed");
      setDialogOpen(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not remove appointment"
      );
    }
  };

  if (!isAuthenticated) return null;

  return (
    <div className="paper-noise min-h-full p-1 sm:p-4">
      <header className="mb-6 flex flex-col justify-between gap-5 border-b border-[color:var(--line)] pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[color:var(--accent-strong)]">
            Private workspace
          </p>
          <h1 className="font-serif text-4xl leading-none tracking-[-0.055em] text-[color:var(--ink)] sm:text-5xl">
            A considered calendar.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[color:var(--muted)]">
            Welcome back, {user?.name?.split(" ")[0] || "there"}. Keep your
            commitments clear, then share only what you choose.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <InstallAppButton />
          <Button
            variant="outline"
            onClick={() => setLocation("/sharing")}
            className="border-[color:var(--line)] bg-[color:var(--paper)]"
          >
            <Share2 className="mr-2 h-4 w-4" /> Share calendar
          </Button>
          <Button
            onClick={() => openNew()}
            className="bg-[color:var(--ink)] text-white hover:bg-[color:var(--ink)]/90"
          >
            <Plus className="mr-2 h-4 w-4" /> New appointment
          </Button>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0">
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
          {appointmentsQuery.isLoading ? (
            <CalendarSkeleton />
          ) : (
            <MonthGrid
              month={month}
              appointments={appointments}
              onSelectDay={openNew}
              onSelectAppointment={appointment => {
                setSelectedAppointment(appointment);
                setSelectedDate(new Date(appointment.startsAt));
                setDialogOpen(true);
              }}
              onOverflowClick={day => setDetailDay(day)}
            />
          )}
        </div>

        <aside className="rounded-2xl border border-[color:var(--line)] bg-[color:var(--paper-deep)]/55 p-5 shadow-[0_14px_40px_oklch(0.24_0.03_160_/_0.05)]">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[color:var(--accent-strong)]">
                On the horizon
              </p>
              <h2 className="mt-1 font-serif text-2xl tracking-[-0.035em]">
                Upcoming
              </h2>
            </div>
            <Clock3 className="h-5 w-5 text-[color:var(--accent-strong)]" />
          </div>
          {appointmentsQuery.isLoading ? (
            <AgendaSkeleton />
          ) : upcoming.length > 0 ? (
            <ol className="space-y-2">
              {upcoming.map(appointment => (
                <li key={appointment.id}>
                  <button
                    onClick={() => {
                      setSelectedAppointment(appointment);
                      setSelectedDate(new Date(appointment.startsAt));
                      setDialogOpen(true);
                    }}
                    className="group w-full rounded-xl border border-transparent p-3 text-left hover:border-[color:var(--line)] hover:bg-[color:var(--paper)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]"
                  >
                    <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[color:var(--accent-strong)]">
                      {format(
                        new Date(appointment.startsAt),
                        "EEE, d MMM · HH:mm"
                      )}
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-[color:var(--ink)]">
                      <span className="truncate">{appointment.title}</span>
                      <Pencil className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                    </p>
                    {appointment.location ? (
                      <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-[color:var(--muted)]">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {appointment.location}
                      </p>
                    ) : null}
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <div className="rounded-xl border border-dashed border-[color:var(--line)] bg-[color:var(--paper)]/65 p-5 text-center">
              <CalendarPlus className="mx-auto h-6 w-6 text-[color:var(--accent-strong)]" />
              <p className="mt-3 text-sm font-semibold">
                A little breathing room.
              </p>
              <p className="mt-1 text-xs leading-5 text-[color:var(--muted)]">
                Your next appointment will appear here.
              </p>
            </div>
          )}
          <Button
            variant="ghost"
            className="mt-5 w-full justify-start text-[color:var(--accent-strong)]"
            onClick={() => openNew()}
          >
            <Plus className="mr-2 h-4 w-4" /> Add to calendar
          </Button>
        </aside>
      </div>

      <AppointmentDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        appointment={selectedAppointment}
        defaultDate={selectedDate}
        onSave={saveAppointment}
        onDelete={selectedAppointment ? removeAppointment : undefined}
        saving={
          createAppointment.isPending ||
          updateAppointment.isPending ||
          deleteAppointment.isPending
        }
      />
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
        onSelectAppointment={appointment => {
          setDetailDay(null);
          setSelectedAppointment(appointment);
          setSelectedDate(new Date(appointment.startsAt));
          setDialogOpen(true);
        }}
      />
    </div>
  );
}

function CalendarSkeleton() {
  return (
    <div className="calendar-surface grid grid-cols-7 gap-px p-px">
      {Array.from({ length: 35 }, (_, index) => (
        <Skeleton
          key={index}
          className="h-28 rounded-none bg-[color:var(--paper-deep)]"
        />
      ))}
    </div>
  );
}

function AgendaSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-18 w-full bg-[color:var(--paper)]" />
      ))}
    </div>
  );
}

export default function Home() {
  return (
    <DashboardLayout>
      <Workspace />
    </DashboardLayout>
  );
}

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { CalendarClock, Link as LinkIcon, MapPin, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CalendarAppointment, formatDateInput, formatTimeInput, fromLocalInputs } from "@/lib/calendar";

type AppointmentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment?: CalendarAppointment | null;
  defaultDate?: Date;
  onSave: (values: {
    startsAt: Date;
    durationMinutes: number;
    title: string;
    location: string;
    url: string;
  }) => Promise<void>;
  onDelete?: () => Promise<void>;
  saving?: boolean;
};

export default function AppointmentDialog({
  open,
  onOpenChange,
  appointment,
  defaultDate = new Date(),
  onSave,
  onDelete,
  saving = false,
}: AppointmentDialogProps) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("30");
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [url, setUrl] = useState("");

  useEffect(() => {
    const source = appointment ? new Date(appointment.startsAt) : defaultDate;
    setDate(formatDateInput(source));
    setTime(appointment ? formatTimeInput(source) : "09:00");
    setDurationMinutes(String(appointment?.durationMinutes ?? 30));
    setTitle(appointment?.title ?? "");
    setLocation(appointment?.location ?? "");
    setUrl(appointment?.url ?? "");
  }, [appointment, defaultDate, open]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await onSave({
      startsAt: fromLocalInputs(date, time),
      durationMinutes: Number(durationMinutes),
      title: title.trim(),
      location: location.trim(),
      url: url.trim(),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto border-[color:var(--line)] bg-[color:var(--paper)] sm:max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-3 text-[color:var(--accent-strong)]">
            <CalendarClock className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-[0.16em]">Calendar entry</span>
          </div>
          <DialogTitle className="mt-2 font-serif text-3xl tracking-[-0.035em] text-[color:var(--ink)]">
            {appointment ? "Refine appointment" : "Reserve a moment"}
          </DialogTitle>
          <DialogDescription>
            {appointment ? "Update the details or remove this appointment." : `Add a commitment for ${format(defaultDate, "EEEE, d MMMM")}.`}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5 pt-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="appointment-date">Date</Label>
              <Input id="appointment-date" type="date" value={date} onChange={event => setDate(event.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="appointment-time">Start time</Label>
              <Input id="appointment-time" type="time" value={time} onChange={event => setTime(event.target.value)} required />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
            <div className="space-y-2">
              <Label htmlFor="appointment-title">Title</Label>
              <Input id="appointment-title" value={title} onChange={event => setTitle(event.target.value)} maxLength={240} placeholder="A concise title" required autoFocus />
            </div>
            <div className="space-y-2">
              <Label htmlFor="appointment-duration">Duration</Label>
              <div className="relative">
                <Input id="appointment-duration" type="number" min={1} max={1440} value={durationMinutes} onChange={event => setDurationMinutes(event.target.value)} required className="pr-11" />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">min</span>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="appointment-location" className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" /> Location <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input id="appointment-location" value={location} onChange={event => setLocation(event.target.value)} maxLength={320} placeholder="Studio, address, or video call" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="appointment-url" className="flex items-center gap-2"><LinkIcon className="h-3.5 w-3.5" /> URL <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Input id="appointment-url" type="url" value={url} onChange={event => setUrl(event.target.value)} maxLength={2048} placeholder="https://" />
          </div>
          <DialogFooter className="gap-3 border-t border-[color:var(--line)] pt-5 sm:justify-between">
            {appointment && onDelete ? (
              <Button type="button" variant="ghost" onClick={() => void onDelete()} disabled={saving} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
                <Trash2 className="mr-2 h-4 w-4" /> Delete
              </Button>
            ) : <span />}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
              <Button type="submit" disabled={saving} className="bg-[color:var(--ink)] text-white hover:bg-[color:var(--ink)]/90">
                {saving ? "Saving…" : appointment ? "Save changes" : "Add appointment"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

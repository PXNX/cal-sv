import { useMemo, useState } from "react";
import { format } from "date-fns";
import { Check, Copy, Link2, Plus, ShieldCheck, Trash2 } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import InstallAppButton from "@/components/InstallAppButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

function SharingWorkspace() {
  const [label, setLabel] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const utils = trpc.useUtils();
  const linksQuery = trpc.shareLink.list.useQuery();
  const createLink = trpc.shareLink.create.useMutation();
  const revokeLink = trpc.shareLink.revoke.useMutation();

  const activeLinks = useMemo(
    () => (linksQuery.data ?? []).filter(link => !link.revokedAt),
    [linksQuery.data]
  );
  const revokedLinks = useMemo(
    () => (linksQuery.data ?? []).filter(link => link.revokedAt),
    [linksQuery.data]
  );

  const makeLink = async () => {
    try {
      await createLink.mutateAsync({ label: label.trim() || undefined });
      setLabel("");
      await utils.shareLink.list.invalidate();
      toast.success("A read-only link is ready to share");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not create the sharing link"
      );
    }
  };

  const copyLink = async (token: string) => {
    const shareUrl = `${window.location.origin}/share/${token}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(token);
      window.setTimeout(() => setCopied(null), 1800);
      toast.success("Sharing link copied");
    } catch {
      toast.error("Copy failed. Please copy the link from the address bar.");
    }
  };

  const revoke = async (token: string) => {
    try {
      await revokeLink.mutateAsync({ token });
      await utils.shareLink.list.invalidate();
      toast.success("The sharing link has been revoked");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not revoke this link"
      );
    }
  };

  return (
    <div className="paper-noise min-h-full p-1 sm:p-4">
      <header className="mb-8 max-w-3xl border-b border-[color:var(--line)] pb-6">
        <div className="mb-5">
          <InstallAppButton />
        </div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[color:var(--accent-strong)]">
          Bounded access
        </p>
        <h1 className="font-serif text-4xl leading-none tracking-[-0.055em] text-[color:var(--ink)] sm:text-5xl">
          Share the view, not the pen.
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-[color:var(--muted)]">
          Each link is a unique, read-only doorway to your calendar. Anyone with
          a live link can see appointments; you can close that doorway at any
          moment.
        </p>
      </header>
      <section className="mb-8 max-w-3xl rounded-2xl border border-[color:var(--line)] bg-[color:var(--paper-deep)]/55 p-5 sm:p-6">
        <div className="flex gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[color:var(--accent-soft)] text-[color:var(--accent-strong)]">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-serif text-2xl tracking-[-0.035em]">
              Create a secure view
            </h2>
            <p className="mt-1 text-sm text-[color:var(--muted)]">
              A descriptive label helps you remember why you issued it.
            </p>
          </div>
        </div>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1 space-y-2">
            <Label htmlFor="share-label">Label</Label>
            <Input
              id="share-label"
              value={label}
              onChange={event => setLabel(event.target.value)}
              maxLength={120}
              placeholder="e.g. Family, event guests, project team"
            />
          </div>
          <Button
            onClick={makeLink}
            disabled={createLink.isPending}
            className="mt-auto bg-[color:var(--ink)] text-white hover:bg-[color:var(--ink)]/90"
          >
            <Plus className="mr-2 h-4 w-4" /> Create link
          </Button>
        </div>
      </section>
      <section className="max-w-4xl">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[color:var(--accent-strong)]">
              Live access
            </p>
            <h2 className="mt-1 font-serif text-3xl tracking-[-0.04em]">
              Active links
            </h2>
          </div>
          <span className="rounded-full bg-[color:var(--accent-soft)] px-3 py-1 text-xs font-bold text-[color:var(--accent-strong)]">
            {activeLinks.length} active
          </span>
        </div>
        {linksQuery.isLoading ? (
          <LinksSkeleton />
        ) : activeLinks.length ? (
          <div className="space-y-3">
            {activeLinks.map(link => (
              <article
                key={link.id}
                className="rounded-xl border border-[color:var(--line)] bg-[color:var(--paper)] p-4 shadow-[0_12px_30px_oklch(0.24_0.03_160_/_0.04)] sm:flex sm:items-center sm:justify-between sm:gap-6"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Link2 className="h-4 w-4 text-[color:var(--accent-strong)]" />
                    <h3 className="font-semibold">{link.label}</h3>
                  </div>
                  <p className="mt-1 text-xs text-[color:var(--muted)]">
                    Created {format(new Date(link.createdAt), "d MMM yyyy")} ·
                    Read-only
                  </p>
                  <p className="mt-3 truncate font-mono text-[11px] text-[color:var(--muted)]">
                    {window.location.origin}/share/{link.token}
                  </p>
                </div>
                <div className="mt-4 flex shrink-0 gap-2 sm:mt-0">
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-[color:var(--line)]"
                    onClick={() => void copyLink(link.token)}
                  >
                    {copied === link.token ? (
                      <Check className="mr-2 h-3.5 w-3.5" />
                    ) : (
                      <Copy className="mr-2 h-3.5 w-3.5" />
                    )}
                    {copied === link.token ? "Copied" : "Copy"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void revoke(link.token)}
                    disabled={revokeLink.isPending}
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="mr-2 h-3.5 w-3.5" /> Revoke
                  </Button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyLinks />
        )}
        {revokedLinks.length ? (
          <p className="mt-6 text-xs text-[color:var(--muted)]">
            {revokedLinks.length} revoked link
            {revokedLinks.length === 1 ? "" : "s"} retained for your records.
          </p>
        ) : null}
      </section>
    </div>
  );
}

function EmptyLinks() {
  return (
    <div className="rounded-2xl border border-dashed border-[color:var(--line)] bg-[color:var(--paper)]/60 p-8 text-center">
      <Link2 className="mx-auto h-7 w-7 text-[color:var(--accent-strong)]" />
      <h3 className="mt-3 font-serif text-2xl tracking-[-0.03em]">
        Nothing shared yet.
      </h3>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[color:var(--muted)]">
        Create a distinct read-only link whenever someone needs to see your
        schedule.
      </p>
    </div>
  );
}
function LinksSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 2 }, (_, index) => (
        <Skeleton
          key={index}
          className="h-28 w-full bg-[color:var(--paper-deep)]"
        />
      ))}
    </div>
  );
}

export default function Sharing() {
  return (
    <DashboardLayout>
      <SharingWorkspace />
    </DashboardLayout>
  );
}

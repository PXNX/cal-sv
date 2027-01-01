import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({
  createAppointmentForUser: vi.fn(),
  createShareLinkForUser: vi.fn(),
  deleteAppointmentForUser: vi.fn(),
  getActiveShareLinkByToken: vi.fn(),
  listAppointmentsForUser: vi.fn(),
  listShareLinksForUser: vi.fn(),
  revokeShareLinkForUser: vi.fn(),
  updateAppointmentForUser: vi.fn(),
}));

import * as db from "./db";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

const owner = {
  id: 27,
  openId: "calendar-owner",
  name: "Calendar owner",
  email: "owner@example.test",
  loginMethod: "manus",
  role: "user" as const,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};

function context(user: TrpcContext["user"] = owner): TrpcContext {
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as TrpcContext["res"],
  };
}

const startsAt = new Date("2026-08-12T09:00:00.000Z");
const range = {
  start: new Date("2026-08-01T00:00:00.000Z"),
  end: new Date("2026-08-31T00:00:00.000Z"),
};

describe("calendar router validation and share links", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the current user from auth.me", async () => {
    await expect(appRouter.createCaller(context()).auth.me()).resolves.toEqual(
      owner
    );
    await expect(
      appRouter.createCaller(context(null)).auth.me()
    ).resolves.toBeNull();
  });

  it("validates appointment date ranges", async () => {
    const caller = appRouter.createCaller(context());

    await expect(
      caller.appointment.list({ start: range.end, end: range.start })
    ).rejects.toBeDefined();
    await expect(
      caller.appointment.list({
        start: range.start,
        end: new Date(range.start.getTime() + 367 * 24 * 60 * 60 * 1000),
      })
    ).rejects.toBeDefined();

    vi.mocked(db.listAppointmentsForUser).mockResolvedValue([]);
    await expect(
      caller.appointment.list({
        start: range.start,
        end: new Date(range.start.getTime() + 366 * 24 * 60 * 60 * 1000),
      })
    ).resolves.toEqual([]);
    expect(db.listAppointmentsForUser).toHaveBeenCalledWith(owner.id, {
      start: range.start,
      end: new Date(range.start.getTime() + 366 * 24 * 60 * 60 * 1000),
    });
  });

  it("validates appointment fields", async () => {
    const caller = appRouter.createCaller(context());

    await expect(
      caller.appointment.create({
        startsAt,
        durationMinutes: 0,
        title: "Invalid duration",
      })
    ).rejects.toBeDefined();
    await expect(
      caller.appointment.create({
        startsAt,
        durationMinutes: 1_441,
        title: "Invalid duration",
      })
    ).rejects.toBeDefined();
    await expect(
      caller.appointment.create({
        startsAt,
        durationMinutes: 30,
        title: "   ",
      })
    ).rejects.toBeDefined();
    await expect(
      caller.appointment.create({
        startsAt,
        durationMinutes: 30,
        title: "Bad URL",
        url: "not-a-url",
      })
    ).rejects.toBeDefined();
    await expect(
      caller.appointment.create({
        startsAt,
        durationMinutes: 30,
        title: "Bad recurrence",
        recurrenceFrequency: "yearly" as never,
      })
    ).rejects.toBeDefined();
    await expect(
      caller.appointment.create({
        startsAt,
        durationMinutes: 30,
        title: "Bad end date",
        recurrenceFrequency: "weekly",
        recurrenceUntil: new Date(startsAt.getTime() - 1),
      })
    ).rejects.toBeDefined();
  });

  it("normalizes appointment input before saving", async () => {
    vi.mocked(db.createAppointmentForUser).mockResolvedValue({ success: true });
    const caller = appRouter.createCaller(context());

    await caller.appointment.create({
      startsAt,
      durationMinutes: 45,
      title: "  Project review  ",
      location: "  Studio 4  ",
      url: "  https://example.test/meeting  ",
      recurrenceFrequency: "none",
      recurrenceUntil: new Date(startsAt.getTime() - 1),
    });

    expect(db.createAppointmentForUser).toHaveBeenCalledWith(owner.id, {
      startsAt,
      durationMinutes: 45,
      title: "Project review",
      location: "Studio 4",
      url: "https://example.test/meeting",
      recurrenceFrequency: "none",
      recurrenceUntil: null,
    });
  });

  it("stores empty optional fields as null and keeps recurrence dates", async () => {
    vi.mocked(db.createAppointmentForUser).mockResolvedValue({ success: true });
    const caller = appRouter.createCaller(context());
    const recurrenceUntil = new Date("2026-09-12T09:00:00.000Z");

    await caller.appointment.create({
      startsAt,
      durationMinutes: 30,
      title: "Weekly sync",
      location: "",
      url: "",
      recurrenceFrequency: "weekly",
      recurrenceUntil,
    });

    expect(db.createAppointmentForUser).toHaveBeenCalledWith(
      owner.id,
      expect.objectContaining({
        location: null,
        url: null,
        recurrenceFrequency: "weekly",
        recurrenceUntil,
      })
    );
  });

  it("updates appointments with normalized fields and recurrence", async () => {
    vi.mocked(db.updateAppointmentForUser).mockResolvedValue({ success: true });
    const caller = appRouter.createCaller(context());
    const recurrenceUntil = new Date("2026-10-01T09:00:00.000Z");

    await caller.appointment.update({
      id: 12,
      startsAt,
      durationMinutes: 60,
      title: "Updated review",
      location: "",
      url: "",
      recurrenceFrequency: "daily",
      recurrenceUntil,
    });

    expect(db.updateAppointmentForUser).toHaveBeenCalledWith(owner.id, 12, {
      startsAt,
      durationMinutes: 60,
      title: "Updated review",
      location: null,
      url: null,
      recurrenceFrequency: "daily",
      recurrenceUntil,
    });
  });

  it("rejects updates whose recurrence ends before the start", async () => {
    const caller = appRouter.createCaller(context());
    await expect(
      caller.appointment.update({
        id: 12,
        startsAt,
        durationMinutes: 30,
        title: "Bad range",
        recurrenceFrequency: "monthly",
        recurrenceUntil: new Date(startsAt.getTime() - 1000),
      })
    ).rejects.toBeDefined();
    expect(db.updateAppointmentForUser).not.toHaveBeenCalled();
  });

  it("returns success when deleting an existing appointment", async () => {
    vi.mocked(db.deleteAppointmentForUser).mockResolvedValue({ success: true });
    const caller = appRouter.createCaller(context());
    await expect(caller.appointment.delete({ id: 9 })).resolves.toEqual({
      success: true,
    });
  });

  it("lists share links for the signed-in owner", async () => {
    const links = [
      { id: 1, userId: owner.id, token: "a".repeat(32), label: "Team" },
    ];
    vi.mocked(db.listShareLinksForUser).mockResolvedValue(links as never);
    const caller = appRouter.createCaller(context());
    await expect(caller.shareLink.list()).resolves.toEqual(links);
    expect(db.listShareLinksForUser).toHaveBeenCalledWith(owner.id);
  });

  it("creates share links with a generated token and default label", async () => {
    vi.mocked(db.createShareLinkForUser).mockImplementation(
      async (_userId, token, label) => ({ token, label })
    );
    const caller = appRouter.createCaller(context());

    const created = await caller.shareLink.create({});
    expect(created).toEqual({
      token: expect.stringMatching(/^[0-9a-f]{32}$/),
      label: "Shared calendar",
    });
    expect(db.createShareLinkForUser).toHaveBeenCalledWith(
      owner.id,
      created.token,
      "Shared calendar"
    );

    const custom = await caller.shareLink.create({ label: "  Team  " });
    expect(custom.label).toBe("Team");
    expect(db.createShareLinkForUser).toHaveBeenLastCalledWith(
      owner.id,
      custom.token,
      "Team"
    );
  });

  it("rejects empty share link labels", async () => {
    const caller = appRouter.createCaller(context());
    await expect(
      caller.shareLink.create({ label: "   " })
    ).rejects.toBeDefined();
    expect(db.createShareLinkForUser).not.toHaveBeenCalled();
  });

  it("reports a missing share link on revoke", async () => {
    vi.mocked(db.revokeShareLinkForUser).mockResolvedValue({ success: false });
    const caller = appRouter.createCaller(context());
    await expect(
      caller.shareLink.revoke({ token: "b".repeat(32) })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("validates public sharing input", async () => {
    const caller = appRouter.createCaller(context(null));
    await expect(
      caller.shareLink.publicView({ token: "short", range })
    ).rejects.toBeDefined();
    await expect(
      caller.shareLink.publicView({
        token: "a".repeat(32),
        range: { start: range.end, end: range.start },
      })
    ).rejects.toBeDefined();
  });
});

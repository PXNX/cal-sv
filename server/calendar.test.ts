import { describe, expect, it, vi } from "vitest";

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

const range = {
  start: new Date("2026-08-01T00:00:00.000Z"),
  end: new Date("2026-09-01T00:00:00.000Z"),
};

describe("calendar routers", () => {
  it("requires authentication before listing an owner's appointments", async () => {
    const caller = appRouter.createCaller(context(null));
    await expect(caller.appointment.list(range)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    expect(db.listAppointmentsForUser).not.toHaveBeenCalled();
  });

  it("writes a new appointment only for the signed-in owner", async () => {
    vi.mocked(db.createAppointmentForUser).mockResolvedValue({ success: true });
    const caller = appRouter.createCaller(context());

    await caller.appointment.create({
      startsAt: new Date("2026-08-12T09:00:00.000Z"),
      durationMinutes: 45,
      title: "Project review",
      location: "Studio 4",
      url: "https://example.test/meeting",
    });

    expect(db.createAppointmentForUser).toHaveBeenCalledWith(
      owner.id,
      expect.objectContaining({ title: "Project review" })
    );
  });

  it("updates an appointment only through its signed-in owner", async () => {
    vi.mocked(db.updateAppointmentForUser).mockResolvedValue({ success: true });
    const caller = appRouter.createCaller(context());
    await caller.appointment.update({
      id: 12,
      startsAt: new Date("2026-08-12T10:00:00.000Z"),
      durationMinutes: 60,
      title: "Updated review",
      location: "Studio 5",
      url: "https://example.test/updated",
    });
    expect(db.updateAppointmentForUser).toHaveBeenCalledWith(
      owner.id,
      12,
      expect.objectContaining({ title: "Updated review" })
    );
  });

  it("reports a missing appointment when deletion is not scoped to the owner", async () => {
    vi.mocked(db.deleteAppointmentForUser).mockResolvedValue({
      success: false,
    });
    const caller = appRouter.createCaller(context());
    await expect(caller.appointment.delete({ id: 99 })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(db.deleteAppointmentForUser).toHaveBeenCalledWith(owner.id, 99);
  });

  it("does not expose appointments through a revoked sharing link", async () => {
    vi.mocked(db.getActiveShareLinkByToken).mockResolvedValue(undefined);
    const caller = appRouter.createCaller(context(null));

    await expect(
      caller.shareLink.publicView({ token: "z".repeat(32), range })
    ).resolves.toEqual({
      available: false,
      label: null,
      appointments: [],
    });
    expect(db.listAppointmentsForUser).not.toHaveBeenCalled();
  });

  it("returns a read-only appointment list for an active sharing link", async () => {
    vi.mocked(db.getActiveShareLinkByToken).mockResolvedValue({
      id: 3,
      userId: owner.id,
      token: "a".repeat(32),
      label: "Travel availability",
      revokedAt: null,
      createdAt: new Date(),
    });
    vi.mocked(db.listAppointmentsForUser).mockResolvedValue([]);
    const caller = appRouter.createCaller(context(null));

    const result = await caller.shareLink.publicView({
      token: "a".repeat(32),
      range,
    });

    expect(result).toEqual({
      available: true,
      label: "Travel availability",
      appointments: [],
    });
    expect(db.listAppointmentsForUser).toHaveBeenCalledWith(owner.id, range);
  });

  it("revokes a sharing token only in its owner's workspace", async () => {
    vi.mocked(db.revokeShareLinkForUser).mockResolvedValue({ success: true });
    const caller = appRouter.createCaller(context());

    await caller.shareLink.revoke({ token: "b".repeat(32) });

    expect(db.revokeShareLinkForUser).toHaveBeenCalledWith(
      owner.id,
      "b".repeat(32)
    );
  });
});

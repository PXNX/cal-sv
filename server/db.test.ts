import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { drizzleMock } = vi.hoisted(() => ({ drizzleMock: vi.fn() }));

vi.mock("drizzle-orm/mysql2", () => ({ drizzle: drizzleMock }));

type FakeOptions = {
  selectRows?: unknown[];
  updateAffectedRows?: number;
  deleteAffectedRows?: number;
  insertFailure?: Error;
};

function makeFakeDb(options: FakeOptions = {}) {
  const calls = {
    inserts: [] as Array<{
      table: unknown;
      values: unknown;
      duplicateUpdate?: unknown;
    }>,
    updates: [] as Array<{ table: unknown; values: unknown; where: unknown }>,
    deletes: [] as Array<{ table: unknown; where: unknown }>,
    selects: [] as Array<Record<string, unknown>>,
  };

  const db = {
    insert: vi.fn((table: unknown) => ({
      values: vi.fn((values: unknown) => {
        const entry: (typeof calls.inserts)[number] = { table, values };
        calls.inserts.push(entry);
        return {
          onDuplicateKeyUpdate: vi.fn(async (update: unknown) => {
            entry.duplicateUpdate = update;
            if (options.insertFailure) throw options.insertFailure;
            return [];
          }),
        };
      }),
    })),
    select: vi.fn(() => ({
      from: vi.fn((table: unknown) => {
        const entry: Record<string, unknown> = { table };
        let recorded = false;
        const record = () => {
          if (recorded) return;
          recorded = true;
          calls.selects.push(entry);
        };
        const chain: any = {
          where: vi.fn((where: unknown) => {
            entry.where = where;
            return chain;
          }),
          orderBy: vi.fn(async (orderBy: unknown) => {
            entry.orderBy = orderBy;
            record();
            return options.selectRows ?? [];
          }),
          limit: vi.fn(async (limit: number) => {
            entry.limit = limit;
            record();
            return options.selectRows ?? [];
          }),
          then: (
            resolve: (value: unknown) => unknown,
            reject: (reason: unknown) => unknown
          ) => {
            record();
            return Promise.resolve(options.selectRows ?? []).then(
              resolve,
              reject
            );
          },
        };
        return chain;
      }),
    })),
    update: vi.fn((table: unknown) => ({
      set: vi.fn((values: unknown) => ({
        where: vi.fn(async (where: unknown) => {
          calls.updates.push({ table, values, where });
          return [{ affectedRows: options.updateAffectedRows ?? 1 }];
        }),
      })),
    })),
    delete: vi.fn((table: unknown) => ({
      where: vi.fn(async (where: unknown) => {
        calls.deletes.push({ table, where });
        return [{ affectedRows: options.deleteAffectedRows ?? 1 }];
      }),
    })),
  };

  return { db, calls };
}

async function setupDb(
  options: FakeOptions = {},
  env: { databaseUrl?: string; ownerOpenId?: string } = {}
) {
  vi.resetModules();
  vi.stubEnv("DATABASE_URL", env.databaseUrl ?? "mysql://test");
  vi.stubEnv("OWNER_OPEN_ID", env.ownerOpenId ?? "");
  const fake = makeFakeDb(options);
  drizzleMock.mockReset();
  drizzleMock.mockReturnValue(fake.db);
  const mod = await import("./db");
  return { ...fake, ...mod };
}

const baseAppointment = {
  id: 7,
  userId: 3,
  startsAt: new Date("2026-08-10T09:00:00.000Z"),
  durationMinutes: 30,
  title: "Design review",
  location: null,
  url: null,
  recurrenceFrequency: "none" as const,
  recurrenceUntil: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
};

const range = {
  start: new Date("2026-08-01T00:00:00.000Z"),
  end: new Date("2026-09-01T00:00:00.000Z"),
};

describe("database helpers", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("returns null when no database URL is configured", async () => {
    const { getDb } = await setupDb({}, { databaseUrl: "" });
    await expect(getDb()).resolves.toBeNull();
    expect(drizzleMock).not.toHaveBeenCalled();
  });

  it("logs and retries when the drizzle client cannot be created", async () => {
    vi.resetModules();
    vi.stubEnv("DATABASE_URL", "mysql://broken");
    drizzleMock.mockReset();
    drizzleMock.mockImplementation(() => {
      throw new Error("connection failed");
    });
    const { getDb } = await import("./db");

    await expect(getDb()).resolves.toBeNull();
    await expect(getDb()).resolves.toBeNull();
    expect(drizzleMock).toHaveBeenCalledTimes(2);
    expect(console.warn).toHaveBeenCalledWith(
      "[Database] Failed to connect:",
      expect.any(Error)
    );
  });

  it("caches the drizzle instance after a successful connection", async () => {
    const { getDb, db } = await setupDb();
    await expect(getDb()).resolves.toBe(db);
    await expect(getDb()).resolves.toBe(db);
    expect(drizzleMock).toHaveBeenCalledTimes(1);
  });

  it("rejects upserts without an openId", async () => {
    const { upsertUser } = await setupDb();
    await expect(upsertUser({ openId: "" })).rejects.toThrow(
      "User openId is required for upsert"
    );
    expect(drizzleMock).not.toHaveBeenCalled();
  });

  it("skips upserts when no database is available", async () => {
    const { upsertUser } = await setupDb({}, { databaseUrl: "" });
    await expect(upsertUser({ openId: "user-1" })).resolves.toBeUndefined();
    expect(console.warn).toHaveBeenCalledWith(
      "[Database] Cannot upsert user: database not available"
    );
  });

  it("inserts new users and updates only the supplied fields", async () => {
    const { upsertUser, calls } = await setupDb();
    const signedIn = new Date("2026-08-01T10:00:00.000Z");

    await upsertUser({
      openId: "user-1",
      name: "Alice",
      email: null,
      loginMethod: "email",
      role: "user",
      lastSignedIn: signedIn,
    });

    expect(calls.inserts).toHaveLength(1);
    expect(calls.inserts[0]?.values).toEqual({
      openId: "user-1",
      name: "Alice",
      email: null,
      loginMethod: "email",
      role: "user",
      lastSignedIn: signedIn,
    });
    expect(calls.inserts[0]?.duplicateUpdate).toEqual({
      set: {
        name: "Alice",
        email: null,
        loginMethod: "email",
        role: "user",
        lastSignedIn: signedIn,
      },
    });
  });

  it("defaults the owner to admin and fills in a timestamp", async () => {
    const { upsertUser, calls } = await setupDb({}, { ownerOpenId: "owner-1" });

    await upsertUser({ openId: "owner-1" });

    const values = calls.inserts[0]?.values as Record<string, unknown>;
    expect(values.role).toBe("admin");
    expect(values.lastSignedIn).toBeInstanceOf(Date);
    expect(calls.inserts[0]?.duplicateUpdate).toEqual({
      set: { role: "admin" },
    });
  });

  it("still updates lastSignedIn when no other fields change", async () => {
    const { upsertUser, calls } = await setupDb();
    await upsertUser({ openId: "user-2" });
    expect(calls.inserts[0]?.duplicateUpdate).toEqual({
      set: { lastSignedIn: expect.any(Date) },
    });
  });

  it("rethrows and logs database failures during upsert", async () => {
    const error = new Error("write failed");
    const { upsertUser } = await setupDb({ insertFailure: error });
    await expect(upsertUser({ openId: "user-1" })).rejects.toBe(error);
    expect(console.error).toHaveBeenCalledWith(
      "[Database] Failed to upsert user:",
      error
    );
  });

  it("returns undefined when user lookup has no database", async () => {
    const { getUserByOpenId } = await setupDb({}, { databaseUrl: "" });
    await expect(getUserByOpenId("user-1")).resolves.toBeUndefined();
    expect(console.warn).toHaveBeenCalledWith(
      "[Database] Cannot get user: database not available"
    );
  });

  it("returns a user when found and undefined when missing", async () => {
    const user = { id: 1, openId: "user-1", name: "Alice" };

    const found = await setupDb({ selectRows: [user] });
    await expect(found.getUserByOpenId("user-1")).resolves.toEqual(user);
    expect(found.calls.selects[0]).toMatchObject({ limit: 1 });

    const missing = await setupDb({ selectRows: [] });
    await expect(missing.getUserByOpenId("missing")).resolves.toBeUndefined();
  });

  it("fails database operations when the database is unavailable", async () => {
    const { listAppointmentsForUser } = await setupDb({}, { databaseUrl: "" });
    await expect(listAppointmentsForUser(3, range)).rejects.toThrow(
      "The database is not available. Please try again shortly."
    );
  });

  it("lists and expands appointments for the owner", async () => {
    const { listAppointmentsForUser, calls } = await setupDb({
      selectRows: [baseAppointment],
    });
    const result = await listAppointmentsForUser(3, range);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      parentId: 7,
      title: "Design review",
    });
    expect(calls.selects[0]).toMatchObject({ orderBy: expect.anything() });
    expect(calls.selects[0]?.where).toBeDefined();
  });

  it("creates an appointment scoped to the signed-in owner", async () => {
    const { createAppointmentForUser, calls } = await setupDb();
    const result = await createAppointmentForUser(5, {
      startsAt: new Date("2026-08-10T09:00:00.000Z"),
      durationMinutes: 30,
      title: "Review",
    });
    expect(result).toEqual({ success: true });
    expect(calls.inserts[0]?.values).toMatchObject({
      userId: 5,
      title: "Review",
    });
  });

  it("updates an appointment only when a row matched", async () => {
    const values = {
      startsAt: new Date("2026-08-10T09:00:00.000Z"),
      durationMinutes: 45,
      title: "Updated",
      location: null,
      url: null,
      recurrenceFrequency: "none" as const,
      recurrenceUntil: null,
    };

    const ok = await setupDb({ updateAffectedRows: 1 });
    await expect(ok.updateAppointmentForUser(3, 9, values)).resolves.toEqual({
      success: true,
    });
    expect(ok.calls.updates[0]?.values).toBe(values);

    const missing = await setupDb({ updateAffectedRows: 0 });
    await expect(
      missing.updateAppointmentForUser(3, 9, values)
    ).resolves.toEqual({
      success: false,
    });
  });

  it("deletes an appointment only when a row matched", async () => {
    const ok = await setupDb({ deleteAffectedRows: 1 });
    await expect(ok.deleteAppointmentForUser(3, 9)).resolves.toEqual({
      success: true,
    });

    const missing = await setupDb({ deleteAffectedRows: 0 });
    await expect(missing.deleteAppointmentForUser(3, 9)).resolves.toEqual({
      success: false,
    });
  });

  it("lists, creates and revokes share links", async () => {
    const links = [{ id: 1, userId: 3, token: "a".repeat(32), label: "Work" }];
    const listed = await setupDb({ selectRows: links });
    await expect(listed.listShareLinksForUser(3)).resolves.toEqual(links);
    expect(listed.calls.selects[0]).toMatchObject({
      orderBy: expect.anything(),
    });

    const created = await setupDb();
    await expect(
      created.createShareLinkForUser(3, "token", "Work")
    ).resolves.toEqual({
      token: "token",
      label: "Work",
    });
    expect(created.calls.inserts[0]?.values).toMatchObject({
      userId: 3,
      token: "token",
      label: "Work",
    });

    const revoked = await setupDb({ updateAffectedRows: 1 });
    await expect(revoked.revokeShareLinkForUser(3, "token")).resolves.toEqual({
      success: true,
    });
    expect(revoked.calls.updates[0]?.values).toMatchObject({
      revokedAt: expect.any(Date),
    });

    const missing = await setupDb({ updateAffectedRows: 0 });
    await expect(missing.revokeShareLinkForUser(3, "token")).resolves.toEqual({
      success: false,
    });
  });

  it("finds active share links by token", async () => {
    const link = { id: 2, userId: 3, token: "b".repeat(32), label: "Team" };
    const found = await setupDb({ selectRows: [link] });
    await expect(
      found.getActiveShareLinkByToken("b".repeat(32))
    ).resolves.toEqual(link);
    expect(found.calls.selects[0]).toMatchObject({ limit: 1 });

    const missing = await setupDb({ selectRows: [] });
    await expect(
      missing.getActiveShareLinkByToken("missing")
    ).resolves.toBeUndefined();
  });
});

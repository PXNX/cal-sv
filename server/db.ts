import { and, asc, eq, gte, isNull, lt, ne, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  calendarShareLinks,
  InsertAppointment,
  InsertUser,
  appointments,
  users,
} from "../drizzle/schema";
import { expandAppointments } from "./recurrence";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

function requireDatabase<T>(db: T | null): T {
  if (!db) {
    throw new Error("The database is not available. Please try again shortly.");
  }
  return db;
}

export async function listAppointmentsForUser(
  userId: number,
  range: { start: Date; end: Date }
) {
  const db = requireDatabase(await getDb());
  const series = await db
    .select()
    .from(appointments)
    .where(
      and(
        eq(appointments.userId, userId),
        lt(appointments.startsAt, range.end),
        or(
          gte(appointments.startsAt, range.start),
          ne(appointments.recurrenceFrequency, "none")
        ),
        or(
          isNull(appointments.recurrenceUntil),
          gte(appointments.recurrenceUntil, range.start)
        )
      )
    )
    .orderBy(asc(appointments.startsAt));

  return expandAppointments(series, range);
}

export async function createAppointmentForUser(
  userId: number,
  values: Omit<InsertAppointment, "id" | "userId" | "createdAt" | "updatedAt">
) {
  const db = requireDatabase(await getDb());
  await db.insert(appointments).values({ ...values, userId });
  return { success: true } as const;
}

export async function updateAppointmentForUser(
  userId: number,
  appointmentId: number,
  values: Pick<
    InsertAppointment,
    | "startsAt"
    | "durationMinutes"
    | "title"
    | "location"
    | "url"
    | "recurrenceFrequency"
    | "recurrenceUntil"
  >
) {
  const db = requireDatabase(await getDb());
  const result = await db
    .update(appointments)
    .set(values)
    .where(
      and(eq(appointments.id, appointmentId), eq(appointments.userId, userId))
    );

  return { success: result[0].affectedRows > 0 } as const;
}

export async function deleteAppointmentForUser(
  userId: number,
  appointmentId: number
) {
  const db = requireDatabase(await getDb());
  const result = await db
    .delete(appointments)
    .where(
      and(eq(appointments.id, appointmentId), eq(appointments.userId, userId))
    );

  return { success: result[0].affectedRows > 0 } as const;
}

export async function listShareLinksForUser(userId: number) {
  const db = requireDatabase(await getDb());
  return db
    .select()
    .from(calendarShareLinks)
    .where(eq(calendarShareLinks.userId, userId))
    .orderBy(asc(calendarShareLinks.createdAt));
}

export async function createShareLinkForUser(
  userId: number,
  token: string,
  label: string
) {
  const db = requireDatabase(await getDb());
  await db.insert(calendarShareLinks).values({ userId, token, label });
  return { token, label };
}

export async function revokeShareLinkForUser(userId: number, token: string) {
  const db = requireDatabase(await getDb());
  const result = await db
    .update(calendarShareLinks)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(calendarShareLinks.userId, userId),
        eq(calendarShareLinks.token, token),
        isNull(calendarShareLinks.revokedAt)
      )
    );

  return { success: result[0].affectedRows > 0 } as const;
}

export async function getActiveShareLinkByToken(token: string) {
  const db = requireDatabase(await getDb());
  const result = await db
    .select()
    .from(calendarShareLinks)
    .where(
      and(
        eq(calendarShareLinks.token, token),
        isNull(calendarShareLinks.revokedAt)
      )
    )
    .limit(1);

  return result[0];
}

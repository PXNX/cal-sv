import {
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/** A private appointment that belongs to exactly one signed-in owner. */
export const appointments = mysqlTable(
  "appointments",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    startsAt: timestamp("startsAt").notNull(),
    durationMinutes: int("durationMinutes").notNull(),
    title: varchar("title", { length: 240 }).notNull(),
    location: varchar("location", { length: 320 }),
    url: varchar("url", { length: 2048 }),
    recurrenceFrequency: mysqlEnum("recurrenceFrequency", [
      "none",
      "daily",
      "weekly",
      "monthly",
    ])
      .notNull()
      .default("none"),
    recurrenceUntil: timestamp("recurrenceUntil"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("appointments_user_start_idx").on(table.userId, table.startsAt),
  ]
);

/** An unguessable, revocable public token granting read-only access to one owner's calendar. */
export const calendarShareLinks = mysqlTable(
  "calendarShareLinks",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: varchar("token", { length: 64 }).notNull().unique(),
    label: varchar("label", { length: 120 })
      .notNull()
      .default("Shared calendar"),
    revokedAt: timestamp("revokedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("calendar_share_links_user_idx").on(table.userId)]
);

export type Appointment = typeof appointments.$inferSelect;
export type InsertAppointment = typeof appointments.$inferInsert;
export type CalendarShareLink = typeof calendarShareLinks.$inferSelect;

import { COOKIE_NAME } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  createAppointmentForUser,
  createShareLinkForUser,
  deleteAppointmentForUser,
  getActiveShareLinkByToken,
  listAppointmentsForUser,
  listShareLinksForUser,
  revokeShareLinkForUser,
  updateAppointmentForUser,
} from "./db";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";

const appointmentFieldObject = z.object({
  startsAt: z.date(),
  durationMinutes: z.number().int().min(1).max(1_440),
  title: z.string().trim().min(1).max(240),
  location: z.string().trim().max(320).optional().or(z.literal("")),
  url: z.string().trim().url().max(2048).optional().or(z.literal("")),
  recurrenceFrequency: z
    .enum(["none", "daily", "weekly", "monthly"])
    .default("none"),
  recurrenceUntil: z.date().nullable().optional(),
});

const validateAppointmentRecurrence = (
  values: z.infer<typeof appointmentFieldObject>,
  context: z.RefinementCtx
) => {
  if (
    values.recurrenceFrequency !== "none" &&
    values.recurrenceUntil &&
    values.recurrenceUntil < values.startsAt
  ) {
    context.addIssue({
      code: "custom",
      message: "The repeat end date must be after the first appointment.",
      path: ["recurrenceUntil"],
    });
  }
};

const appointmentFields = appointmentFieldObject.superRefine(
  validateAppointmentRecurrence
);

const rangeFields = z
  .object({ start: z.date(), end: z.date() })
  .refine(({ start, end }) => end > start, {
    message: "End must be after start",
  })
  .refine(
    ({ start, end }) =>
      end.getTime() - start.getTime() <= 366 * 24 * 60 * 60 * 1000,
    { message: "Calendar ranges are limited to one year." }
  );

function optionalText(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export const appRouter = router({
  // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),
  appointment: router({
    list: protectedProcedure
      .input(rangeFields)
      .query(({ ctx, input }) => listAppointmentsForUser(ctx.user.id, input)),
    create: protectedProcedure
      .input(appointmentFields)
      .mutation(({ ctx, input }) =>
        createAppointmentForUser(ctx.user.id, {
          ...input,
          location: optionalText(input.location),
          url: optionalText(input.url),
          recurrenceUntil:
            input.recurrenceFrequency === "none"
              ? null
              : (input.recurrenceUntil ?? null),
        })
      ),
    update: protectedProcedure
      .input(
        appointmentFieldObject
          .extend({ id: z.number().int().positive() })
          .superRefine(validateAppointmentRecurrence)
      )
      .mutation(({ ctx, input }) =>
        updateAppointmentForUser(ctx.user.id, input.id, {
          startsAt: input.startsAt,
          durationMinutes: input.durationMinutes,
          title: input.title,
          location: optionalText(input.location),
          url: optionalText(input.url),
          recurrenceFrequency: input.recurrenceFrequency,
          recurrenceUntil:
            input.recurrenceFrequency === "none"
              ? null
              : (input.recurrenceUntil ?? null),
        })
      ),
    delete: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const result = await deleteAppointmentForUser(ctx.user.id, input.id);
        if (!result.success) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Appointment not found",
          });
        }
        return result;
      }),
  }),
  shareLink: router({
    list: protectedProcedure.query(({ ctx }) =>
      listShareLinksForUser(ctx.user.id)
    ),
    create: protectedProcedure
      .input(z.object({ label: z.string().trim().min(1).max(120).optional() }))
      .mutation(({ ctx, input }) =>
        createShareLinkForUser(
          ctx.user.id,
          crypto.randomUUID().replaceAll("-", ""),
          input.label || "Shared calendar"
        )
      ),
    revoke: protectedProcedure
      .input(z.object({ token: z.string().min(16).max(64) }))
      .mutation(async ({ ctx, input }) => {
        const result = await revokeShareLinkForUser(ctx.user.id, input.token);
        if (!result.success) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Active sharing link not found",
          });
        }
        return result;
      }),
    publicView: publicProcedure
      .input(
        z.object({ token: z.string().min(16).max(64), range: rangeFields })
      )
      .query(async ({ input }) => {
        const link = await getActiveShareLinkByToken(input.token);
        if (!link) {
          return { available: false as const, label: null, appointments: [] };
        }

        const appointments = await listAppointmentsForUser(
          link.userId,
          input.range
        );
        return { available: true as const, label: link.label, appointments };
      }),
  }),
});

export type AppRouter = typeof appRouter;

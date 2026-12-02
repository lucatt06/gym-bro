import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, lt, lte, or } from "drizzle-orm";
import { db } from "@/db";
import {
  programs,
  programDays,
  programExercises,
  exercises,
  workoutSessions,
  setLogs,
  bodyMeasurements,
  sportActivities,
  sports,
} from "@/db/schema";
import { daysBetween, weekday } from "@/lib/dates";

export type Exercise = typeof exercises.$inferSelect;
export type SetLog = typeof setLogs.$inferSelect;

export async function getActiveProgram(userId: string) {
  const [p] = await db
    .select()
    .from(programs)
    .where(and(eq(programs.userId, userId), eq(programs.active, true)))
    .orderBy(desc(programs.createdAt))
    .limit(1);
  return p ?? null;
}

export async function getProgramDays(programId: string) {
  const days = await db.select().from(programDays).where(eq(programDays.programId, programId)).orderBy(asc(programDays.weekday));
  if (!days.length) return [];
  const items = await db
    .select({ pe: programExercises, exercise: exercises })
    .from(programExercises)
    .innerJoin(exercises, eq(exercises.id, programExercises.exerciseId))
    .where(inArray(programExercises.programDayId, days.map((d) => d.id)))
    .orderBy(asc(programExercises.position));
  return days.map((d) => ({ ...d, items: items.filter((i) => i.pe.programDayId === d.id) }));
}

export type DayPlan = Awaited<ReturnType<typeof getProgramDays>>[number];

/** Qué toca entrenar en una fecha según la rutina activa */
export async function getPlanForDate(userId: string, date: string) {
  const program = await getActiveProgram(userId);
  if (!program) return { program: null, day: null, weekNumber: null, status: "sin_rutina" as const };
  const start = program.startDate ?? date;
  const diff = daysBetween(start, date);
  if (diff < 0) return { program, day: null, weekNumber: null, status: "no_empieza" as const };
  const weekNumber = Math.floor(diff / 7) + 1;
  if (program.weeks && weekNumber > program.weeks) {
    return { program, day: null, weekNumber, status: "terminada" as const };
  }
  const days = await getProgramDays(program.id);
  const day = days.find((d) => d.weekday === weekday(date)) ?? null;
  return { program, day, weekNumber, status: day ? ("entrenamiento" as const) : ("descanso" as const), days };
}

export async function getSessionForDate(userId: string, date: string) {
  const [session] = await db
    .select()
    .from(workoutSessions)
    .where(and(eq(workoutSessions.userId, userId), eq(workoutSessions.date, date)));
  if (!session) return null;
  const logs = await db.select().from(setLogs).where(eq(setLogs.sessionId, session.id)).orderBy(asc(setLogs.setNumber));
  return { session, logs };
}

/** Las series de la última vez que se hizo cada ejercicio (antes de la fecha) */
export async function getLastTime(userId: string, exerciseIds: string[], beforeDate: string) {
  const result = new Map<string, { date: string; sets: SetLog[] }>();
  if (!exerciseIds.length) return result;
  const rows = await db
    .select({ log: setLogs, date: workoutSessions.date })
    .from(setLogs)
    .innerJoin(workoutSessions, eq(workoutSessions.id, setLogs.sessionId))
    .where(
      and(eq(workoutSessions.userId, userId), inArray(setLogs.exerciseId, exerciseIds), lt(workoutSessions.date, beforeDate)),
    )
    .orderBy(desc(workoutSessions.date), asc(setLogs.setNumber));
  for (const { log, date } of rows) {
    const cur = result.get(log.exerciseId);
    if (!cur) result.set(log.exerciseId, { date, sets: [log] });
    else if (cur.date === date) cur.sets.push(log);
  }
  return result;
}

export async function getWeekActivity(userId: string, from: string, to: string) {
  const [sessions, acts] = await Promise.all([
    db
      .select({ date: workoutSessions.date })
      .from(workoutSessions)
      .where(and(eq(workoutSessions.userId, userId), gte(workoutSessions.date, from), lte(workoutSessions.date, to))),
    db
      .select({ date: sportActivities.date })
      .from(sportActivities)
      .where(and(eq(sportActivities.userId, userId), gte(sportActivities.date, from), lte(sportActivities.date, to))),
  ]);
  return { trained: new Set(sessions.map((s) => s.date)), sport: new Set(acts.map((a) => a.date)) };
}

export async function getSportActivities(userId: string, opts: { date?: string; limit?: number } = {}) {
  const where = opts.date
    ? and(eq(sportActivities.userId, userId), eq(sportActivities.date, opts.date))
    : eq(sportActivities.userId, userId);
  return db
    .select({ activity: sportActivities, sport: sports })
    .from(sportActivities)
    .innerJoin(sports, eq(sports.id, sportActivities.sportId))
    .where(where)
    .orderBy(desc(sportActivities.date), desc(sportActivities.id))
    .limit(opts.limit ?? 100);
}

export async function getMeasurements(userId: string) {
  return db
    .select()
    .from(bodyMeasurements)
    .where(eq(bodyMeasurements.userId, userId))
    .orderBy(desc(bodyMeasurements.measuredOn), desc(bodyMeasurements.id));
}

export async function getLatestWeightKg(userId: string) {
  const rows = await getMeasurements(userId);
  return rows.find((r) => r.weightKg !== null)?.weightKg ?? null;
}

/** Ejercicios globales + los creados por el usuario */
export async function getExerciseLibrary(userId: string) {
  const rows = await db
    .select()
    .from(exercises)
    .where(or(isNull(exercises.ownerId), eq(exercises.ownerId, userId)))
    .orderBy(asc(exercises.name));
  return rows.map((e) => ({
    id: e.id,
    name: e.name,
    category: e.category,
    trackingMode: e.trackingMode,
    muscles: e.primaryMuscles,
    equipment: e.equipment,
    custom: e.ownerId !== null,
  }));
}

export async function getUserPrograms(userId: string) {
  return db.select().from(programs).where(eq(programs.userId, userId)).orderBy(desc(programs.active), desc(programs.createdAt));
}

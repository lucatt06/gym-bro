"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  users,
  profiles,
  bodyMeasurements,
  exercises,
  programs,
  programDays,
  programExercises,
  workoutSessions,
  setLogs,
  sports,
  sportActivities,
} from "@/db/schema";
import { hashPassword, verifyPassword, startSession, endSession, getUser, requireUser } from "@/lib/auth";
import { todayISO, isISODate } from "@/lib/dates";

export type FormState = { error?: string; ok?: string } | undefined;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => {
  const v = str(fd, k).replace(",", ".");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const LB = 0.45359237;

/* ───────────── Cuenta ───────────── */

export async function signup(_: FormState, fd: FormData): Promise<FormState> {
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!name) return { error: "Escribe tu nombre." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Ese correo no parece válido." };
  if (password.length < 8) return { error: "La contraseña debe tener al menos 8 caracteres." };

  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (exists) return { error: "Ya existe una cuenta con ese correo. Inicia sesión." };

  const [user] = await db
    .insert(users)
    .values({ name, email, passwordHash: await hashPassword(password) })
    .returning({ id: users.id });
  await startSession(user.id);
  redirect("/bienvenida/perfil");
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "Correo o contraseña incorrectos." };
  }
  await startSession(user.id);
  redirect("/hoy");
}

export async function logout() {
  await endSession();
  redirect("/");
}

/* ───────────── Perfil y medidas ───────────── */

export async function saveProfile(_: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/");
  const onboarding = fd.get("mode") === "onboarding";
  const unitSystem = fd.get("unitSystem") === "imperial" ? "imperial" : "metrico";

  const name = str(fd, "name");
  const birthDate = str(fd, "birthDate");
  const sex = str(fd, "sex");
  const heightCm = num(fd, "heightCm");
  const level = str(fd, "level");
  const daysPerWeek = num(fd, "daysPerWeek");

  if (!name) return { error: "Escribe tu nombre." };
  if (birthDate && !isISODate(birthDate)) return { error: "Revisa la fecha de nacimiento." };
  if (heightCm !== null && (heightCm < 100 || heightCm > 250)) return { error: "La estatura debe estar en centímetros (ej. 165)." };

  const values = {
    birthDate: birthDate || null,
    sex: (["femenino", "masculino", "otro", "prefiero_no_decir"].includes(sex) ? sex : null) as
      | "femenino" | "masculino" | "otro" | "prefiero_no_decir" | null,
    heightCm,
    level: (["principiante", "intermedio", "avanzado"].includes(level) ? level : null) as
      | "principiante" | "intermedio" | "avanzado" | null,
    goals: fd.getAll("goals").map(String),
    daysPerWeek: daysPerWeek ? Math.min(7, Math.max(1, Math.round(daysPerWeek))) : null,
    equipment: fd.getAll("equipment").map(String),
    injuries: str(fd, "injuries") || null,
    unitSystem: unitSystem as "metrico" | "imperial",
    updatedAt: new Date(),
  };

  await db.update(users).set({ name }).where(eq(users.id, user.id));
  await db
    .insert(profiles)
    .values({ userId: user.id, ...values })
    .onConflictDoUpdate({ target: profiles.userId, set: values });

  if (onboarding) {
    let weight = num(fd, "weight");
    if (weight !== null) {
      if (unitSystem === "imperial") weight *= LB;
      await db.insert(bodyMeasurements).values({ userId: user.id, measuredOn: await todayISO(), weightKg: weight });
    }
    redirect("/hoy");
  }
  revalidatePath("/perfil");
  return { ok: "Datos guardados." };
}

export async function addMeasurement(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const measuredOn = str(fd, "measuredOn") || (await todayISO());
  if (!isISODate(measuredOn)) return { error: "Revisa la fecha." };
  let weightKg = num(fd, "weight");
  if (weightKg !== null && user.profile.unitSystem === "imperial") weightKg *= LB;
  const row = {
    weightKg,
    waistCm: num(fd, "waistCm"),
    hipCm: num(fd, "hipCm"),
    armCm: num(fd, "armCm"),
    thighCm: num(fd, "thighCm"),
    bodyFatPct: num(fd, "bodyFatPct"),
    notes: str(fd, "notes") || null,
  };
  if (Object.entries(row).every(([k, v]) => k === "notes" || v === null)) {
    return { error: "Escribe al menos una medida." };
  }
  await db.insert(bodyMeasurements).values({ userId: user.id, measuredOn, ...row });
  revalidatePath("/perfil");
  return { ok: "Medidas registradas." };
}

export async function deleteMeasurement(id: string) {
  const user = await requireUser();
  await db.delete(bodyMeasurements).where(and(eq(bodyMeasurements.id, id), eq(bodyMeasurements.userId, user.id)));
  revalidatePath("/perfil");
}

/* ───────────── Ejercicios ───────────── */

const CATEGORIES = ["fuerza", "movilidad", "flexibilidad", "equilibrio_coordinacion", "pliometria", "cardio"] as const;
const MODES = ["reps_peso", "reps", "tiempo", "reps_por_lado", "tiempo_por_lado", "distancia_tiempo"] as const;

export async function createExercise(input: {
  name: string;
  category: string;
  trackingMode: string;
  muscle?: string;
  equipment?: string;
}) {
  const user = await requireUser();
  const name = input.name.trim();
  if (!name) return { error: "Escribe el nombre del ejercicio." };
  const category = (CATEGORIES as readonly string[]).includes(input.category) ? input.category : "fuerza";
  const trackingMode = (MODES as readonly string[]).includes(input.trackingMode) ? input.trackingMode : "reps_peso";
  const [ex] = await db
    .insert(exercises)
    .values({
      ownerId: user.id,
      name,
      category: category as (typeof CATEGORIES)[number],
      trackingMode: trackingMode as (typeof MODES)[number],
      primaryMuscles: input.muscle?.trim() ? [input.muscle.trim()] : [],
      equipment: input.equipment?.trim() || null,
    })
    .returning();
  return { exercise: ex };
}

/* ───────────── Rutinas ───────────── */

export type ProgramInput = {
  id?: string;
  source?: "manual" | "pdf" | "generado";
  name: string;
  startDate: string;
  weeks: number | null;
  coachName: string;
  notes: string;
  days: {
    weekday: number;
    title: string;
    exercises: {
      exerciseId: string;
      targetSets: number | null;
      targetReps: string;
      targetWeight: number | null;
      targetSeconds: number | null;
      restSeconds: number | null;
      notes: string;
    }[];
  }[];
};

export async function saveProgram(input: ProgramInput) {
  const user = await requireUser();
  if (!input.name.trim()) return { error: "Ponle un nombre a la rutina." };
  if (!isISODate(input.startDate)) return { error: "Elige la fecha de inicio." };
  const days = input.days.filter((d) => d.weekday >= 1 && d.weekday <= 7);
  if (days.length === 0) return { error: "Elige al menos un día de entrenamiento." };
  if (days.some((d) => d.exercises.length === 0)) return { error: "Cada día necesita al menos un ejercicio." };
  const toKg = (w: number | null) => (w === null ? null : user.profile.unitSystem === "imperial" ? w * LB : w);

  await db.transaction(async (tx) => {
    let programId = input.id;
    const values = {
      name: input.name.trim(),
      startDate: input.startDate,
      weeks: input.weeks && input.weeks > 0 ? Math.round(input.weeks) : null,
      coachName: input.coachName.trim() || null,
      notes: input.notes.trim() || null,
    };
    if (programId) {
      const [own] = await tx
        .select({ id: programs.id })
        .from(programs)
        .where(and(eq(programs.id, programId), eq(programs.userId, user.id)));
      if (!own) throw new Error("Rutina no encontrada");
      await tx.update(programs).set(values).where(eq(programs.id, programId));
      await tx.delete(programDays).where(eq(programDays.programId, programId));
    } else {
      // La nueva rutina pasa a ser la activa
      await tx.update(programs).set({ active: false }).where(eq(programs.userId, user.id));
      const source = input.source === "pdf" || input.source === "generado" ? input.source : "manual";
      const [p] = await tx.insert(programs).values({ userId: user.id, source, ...values }).returning();
      programId = p.id;
    }

    for (const [i, day] of days.entries()) {
      const [pd] = await tx
        .insert(programDays)
        .values({ programId: programId!, weekday: day.weekday, title: day.title.trim() || null, position: i })
        .returning();
      await tx.insert(programExercises).values(
        day.exercises.map((e, j) => ({
          programDayId: pd.id,
          exerciseId: e.exerciseId,
          position: j,
          targetSets: e.targetSets,
          targetReps: e.targetReps.trim() || null,
          targetWeightKg: toKg(e.targetWeight),
          targetSeconds: e.targetSeconds,
          restSeconds: e.restSeconds,
          notes: e.notes.trim() || null,
        })),
      );
    }
  });

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function activateProgram(id: string) {
  const user = await requireUser();
  await db.update(programs).set({ active: false }).where(eq(programs.userId, user.id));
  await db.update(programs).set({ active: true }).where(and(eq(programs.id, id), eq(programs.userId, user.id)));
  revalidatePath("/", "layout");
}

export async function deleteProgram(id: string) {
  const user = await requireUser();
  await db.delete(programs).where(and(eq(programs.id, id), eq(programs.userId, user.id)));
  revalidatePath("/", "layout");
}

/* ───────────── Registro de entrenamiento ───────────── */

export type WorkoutInput = {
  date: string;
  programDayId: string | null;
  notes: string;
  feeling: number | null;
  exercises: {
    exerciseId: string;
    programExerciseId: string | null;
    notes: string;
    sets: {
      reps: number | null;
      weight: number | null;
      seconds: number | null;
      distanceKm: number | null;
    }[];
  }[];
};

export async function saveWorkout(input: WorkoutInput) {
  const user = await requireUser();
  if (!isISODate(input.date)) return { error: "Fecha inválida." };
  const toKg = (w: number | null) => (w === null ? null : user.profile.unitSystem === "imperial" ? w * LB : w);

  // Notas por ejercicio se guardan en la primera serie de ese ejercicio
  const rows = input.exercises.flatMap((ex) =>
    ex.sets
      .filter((s) => s.reps !== null || s.weight !== null || s.seconds !== null || s.distanceKm !== null)
      .map((s, i) => ({
        exerciseId: ex.exerciseId,
        programExerciseId: ex.programExerciseId,
        setNumber: i + 1,
        reps: s.reps === null ? null : Math.round(s.reps),
        weightKg: toKg(s.weight),
        seconds: s.seconds === null ? null : Math.round(s.seconds),
        distanceM: s.distanceKm === null ? null : s.distanceKm * 1000,
        notes: i === 0 ? ex.notes.trim() || null : null,
      })),
  );

  await db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: workoutSessions.id })
      .from(workoutSessions)
      .where(and(eq(workoutSessions.userId, user.id), eq(workoutSessions.date, input.date)));
    if (existing.length) {
      await tx.delete(workoutSessions).where(inArray(workoutSessions.id, existing.map((e) => e.id)));
    }
    if (rows.length === 0 && !input.notes.trim()) return;
    const [session] = await tx
      .insert(workoutSessions)
      .values({
        userId: user.id,
        date: input.date,
        finishedAt: new Date(),
        feeling: input.feeling,
        notes: input.notes.trim() || null,
      })
      .returning();
    if (rows.length) await tx.insert(setLogs).values(rows.map((r) => ({ ...r, sessionId: session.id })));
  });

  revalidatePath("/", "layout");
  return { ok: true };
}

/* ───────────── Deportes ───────────── */

export async function addSportActivity(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  let sportId = str(fd, "sportId");
  const customName = str(fd, "customSport");
  const date = str(fd, "date");
  const durationMin = num(fd, "durationMin");
  const intensity = str(fd, "intensity");
  const calories = num(fd, "calories");

  if (!isISODate(date)) return { error: "Elige la fecha." };
  if (!durationMin || durationMin <= 0) return { error: "¿Cuántos minutos duró?" };

  if (sportId === "otro") {
    if (!customName) return { error: "Escribe el nombre del deporte." };
    const [s] = await db
      .insert(sports)
      .values({ ownerId: user.id, name: customName, met: { baja: 4, media: 6, alta: 8 } })
      .returning();
    sportId = s.id;
  }
  if (!sportId) return { error: "Elige el deporte." };

  await db.insert(sportActivities).values({
    userId: user.id,
    sportId,
    date,
    durationMin: Math.round(durationMin),
    intensity: (["baja", "media", "alta"].includes(intensity) ? intensity : "media") as "baja" | "media" | "alta",
    calories: calories === null ? null : Math.round(calories),
    caloriesEstimated: fd.get("caloriesEdited") !== "1",
    notes: str(fd, "notes") || null,
  });
  revalidatePath("/", "layout");
  return { ok: "Actividad registrada." };
}

export async function deleteSportActivity(id: string) {
  const user = await requireUser();
  await db.delete(sportActivities).where(and(eq(sportActivities.id, id), eq(sportActivities.userId, user.id)));
  revalidatePath("/", "layout");
}

"use server";

import Anthropic from "@anthropic-ai/sdk";
import { db } from "@/db";
import { exercises, bodyMeasurements } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getExerciseLibrary } from "@/lib/queries";
import { todayISO, ageFrom } from "@/lib/dates";
import { fromKg, weightUnit } from "@/lib/units";
import { extractProgram, generateProgram, AIUnavailableError, AIResultError, type ProgramDraft } from "@/lib/ai";
import type { BuilderInitial, PickerExercise } from "@/components/program-builder";

export type DraftResult =
  | { ok: true; initial: BuilderInitial; warnings: string[]; newExercises: PickerExercise[] }
  | { ok: false; error: string };

const MAX_FILE_MB = 10;
const ALLOWED = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const LABELS: Record<string, string> = {
  perder_grasa: "perder grasa", ganar_musculo: "ganar músculo", fuerza: "ganar fuerza", tonificar: "tonificar",
  resistencia: "resistencia", movilidad: "movilidad y flexibilidad", salud: "salud general", deporte: "rendimiento en un deporte",
  gimnasio: "gimnasio completo", mancuernas: "mancuernas", bandas: "bandas elásticas", kettlebell: "kettlebell",
  barra_dominadas: "barra de dominadas", peso_corporal: "solo peso corporal",
};

function friendlyError(e: unknown): string {
  if (e instanceof AIUnavailableError) return "La función de IA todavía no está activada en el servidor.";
  if (e instanceof AIResultError) return e.message;
  if (e instanceof Anthropic.RateLimitError) return "Hay mucha demanda en este momento. Intenta de nuevo en un minuto.";
  if (e instanceof Anthropic.BadRequestError) return "No se pudo leer el archivo. Prueba con otro PDF o con fotos más claras.";
  if (e instanceof Anthropic.AuthenticationError) return "La clave de IA del servidor no es válida.";
  if (e instanceof Anthropic.APIError) return "El servicio de IA no respondió. Intenta de nuevo.";
  console.error(e);
  return "Algo salió mal. Intenta de nuevo.";
}

/** Convierte el borrador de la IA en el estado inicial del constructor de rutinas */
async function draftToBuilder(
  draft: ProgramDraft,
  userId: string,
  unitSystem: "metrico" | "imperial",
  startDate: string,
  allowNew: boolean,
): Promise<{ initial: BuilderInitial; newExercises: PickerExercise[]; warnings: string[] }> {
  const library = await getExerciseLibrary(userId);
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
  const byName = new Map(library.map((e) => [norm(e.name), e]));
  const created = new Map<string, PickerExercise>();
  const warnings = [...draft.warnings];
  const s = (v: number | null) => (v === null || v === undefined ? "" : String(v));

  const resolve = async (ex: ProgramDraft["days"][number]["exercises"][number]) => {
    const fromList = ex.libraryNumber ? library[ex.libraryNumber - 1] : undefined;
    const match = fromList ?? byName.get(norm(ex.name)) ?? created.get(norm(ex.name));
    if (match) return match;
    if (!allowNew || !ex.name.trim()) return null;
    const [row] = await db
      .insert(exercises)
      .values({ ownerId: userId, name: ex.name.trim(), category: ex.category, trackingMode: ex.trackingMode })
      .returning();
    const pe: PickerExercise = { id: row.id, name: row.name, category: row.category, trackingMode: row.trackingMode, muscles: [], equipment: null, custom: true };
    created.set(norm(ex.name), pe);
    return pe;
  };

  const usedWeekdays = new Set<number>();
  const days: BuilderInitial["days"] = [];
  for (const day of draft.days) {
    let wd = Math.min(7, Math.max(1, Math.round(day.weekday)));
    while (usedWeekdays.has(wd) && usedWeekdays.size < 7) wd = (wd % 7) + 1;
    if (usedWeekdays.has(wd)) continue;
    usedWeekdays.add(wd);

    const items: BuilderInitial["days"][number]["items"] = [];
    const seen = new Set<string>();
    for (const ex of day.exercises) {
      const match = await resolve(ex);
      if (!match || seen.has(match.id)) continue;
      seen.add(match.id);
      const mode = match.trackingMode;
      const timed = mode === "tiempo" || mode === "tiempo_por_lado";
      items.push({
        key: Math.random().toString(36).slice(2),
        exerciseId: match.id,
        targetSets: s(ex.sets ?? (mode === "distancia_tiempo" ? 1 : null)),
        targetReps: timed || mode === "distancia_tiempo" ? "" : ex.reps ?? "",
        targetWeight: s(fromKg(ex.weightKg, unitSystem)),
        targetSeconds: mode === "distancia_tiempo" ? s(ex.minutes ?? (ex.seconds ? Math.round(ex.seconds / 60) : null)) : timed ? s(ex.seconds) : "",
        restSeconds: s(ex.restSeconds),
        notes: ex.notes ?? "",
      });
    }
    if (items.length) days.push({ weekday: wd, title: day.title, items });
  }
  if (created.size) {
    warnings.push(
      `Agregué ${created.size === 1 ? "1 ejercicio nuevo" : `${created.size} ejercicios nuevos`} a tus ejercicios: ${[...created.values()].map((e) => e.name).join(", ")}.`,
    );
  }

  return {
    initial: {
      name: draft.name,
      startDate,
      weeks: s(draft.weeks),
      coachName: draft.coachName ?? "",
      notes: "",
      days,
      source: allowNew ? "pdf" : "generado",
    },
    newExercises: [...created.values()],
    warnings,
  };
}

/* ───────────── Importar PDF o fotos ───────────── */

export async function importProgramDraft(fd: FormData): Promise<DraftResult> {
  const user = await requireUser();
  const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { ok: false, error: "Elige un PDF o al menos una foto de tu rutina." };
  if (files.length > 6) return { ok: false, error: "Sube máximo 6 archivos a la vez." };
  for (const f of files) {
    if (!ALLOWED.includes(f.type)) return { ok: false, error: `“${f.name}” no es un PDF ni una foto JPG/PNG.` };
    if (f.size > MAX_FILE_MB * 1024 * 1024) return { ok: false, error: `“${f.name}” pesa más de ${MAX_FILE_MB} MB.` };
  }
  const weekdays = fd.getAll("weekdays").map(Number).filter((n) => n >= 1 && n <= 7).sort();

  try {
    const library = await getExerciseLibrary(user.id);
    const draft = await extractProgram({
      files: await Promise.all(files.map(async (f) => ({ mediaType: f.type, base64: Buffer.from(await f.arrayBuffer()).toString("base64") }))),
      library,
      preferredWeekdays: weekdays.length ? weekdays : [1, 3, 5],
    });
    if (!draft.isWorkoutProgram) return { ok: false, error: "No encontré una rutina de ejercicios en ese archivo." };
    const res = await draftToBuilder(draft, user.id, user.profile.unitSystem, await todayISO(), true);
    if (!res.initial.days.length) return { ok: false, error: "No pude identificar los ejercicios. Prueba con fotos más claras." };
    return { ok: true, ...res };
  } catch (e) {
    return { ok: false, error: friendlyError(e) };
  }
}

/* ───────────── Generar según objetivos ───────────── */

export async function generateProgramDraft(fd: FormData): Promise<DraftResult> {
  const user = await requireUser();
  const p = user.profile;
  const weekdays = fd.getAll("weekdays").map(Number).filter((n) => n >= 1 && n <= 7).sort();
  if (!weekdays.length) return { ok: false, error: "Elige qué días vas a entrenar." };
  const goals = fd.getAll("goals").map(String);
  if (!goals.length) return { ok: false, error: "Elige al menos un objetivo." };
  const equipment = fd.getAll("equipment").map(String);
  const minutes = Number(fd.get("minutes")) || 60;
  const level = String(fd.get("level") || p.level || "principiante");
  const focus = String(fd.get("focus") ?? "").trim().slice(0, 500);
  const injuries = String(fd.get("injuries") ?? "").trim().slice(0, 500);

  const today = await todayISO();
  const [lastWeight] = await db
    .select({ w: bodyMeasurements.weightKg })
    .from(bodyMeasurements)
    .where(eq(bodyMeasurements.userId, user.id))
    .orderBy(desc(bodyMeasurements.measuredOn))
    .limit(1);
  const age = ageFrom(p.birthDate, today);
  const names = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

  const person = [
    age !== null && `Edad: ${age} años`,
    p.sex && `Sexo: ${p.sex.replace("_", " ")}`,
    p.heightCm && `Estatura: ${p.heightCm} cm`,
    lastWeight?.w && `Peso: ${fromKg(lastWeight.w, p.unitSystem)} ${weightUnit(p.unitSystem)}`,
    `Nivel: ${level}`,
    injuries && `Lesiones o limitaciones: ${injuries}`,
  ].filter(Boolean).join("\n");

  const request = [
    `Objetivos: ${goals.map((g) => LABELS[g] ?? g).join(", ")}`,
    `Días de entrenamiento (weekday): ${weekdays.map((d) => `${d} (${names[d - 1]})`).join(", ")}. Usa exactamente estos días.`,
    `Duración por sesión: ${minutes} minutos`,
    `Equipo disponible: ${equipment.length ? equipment.map((e) => LABELS[e] ?? e).join(", ") : "gimnasio completo"}`,
    focus && `Preferencias o enfoque: ${focus}`,
  ].filter(Boolean).join("\n");

  try {
    const library = await getExerciseLibrary(user.id);
    const draft = await generateProgram({ library, person, request });
    const res = await draftToBuilder(draft, user.id, p.unitSystem, today, false);
    if (!res.initial.days.length) return { ok: false, error: "No se pudo generar la rutina. Intenta de nuevo." };
    return { ok: true, ...res };
  } catch (e) {
    return { ok: false, error: friendlyError(e) };
  }
}

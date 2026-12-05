import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";

const MODEL = "claude-opus-5-5";

/* ───────────── Formato que devuelve la IA ───────────── */

const ExerciseDraft = z.object({
  /** Número del ejercicio en la lista de la biblioteca (E12 → 12), o null si no está */
  libraryNumber: z.number().int().nullable(),
  /** Nombre tal como aparece en la rutina (o el de la biblioteca) */
  name: z.string(),
  category: z.enum(["fuerza", "movilidad", "flexibilidad", "equilibrio_coordinacion", "pliometria", "cardio"]),
  trackingMode: z.enum(["reps_peso", "reps", "tiempo", "reps_por_lado", "tiempo_por_lado", "distancia_tiempo"]),
  sets: z.number().int().nullable(),
  reps: z.string().nullable(),
  weightKg: z.number().nullable(),
  seconds: z.number().int().nullable(),
  minutes: z.number().nullable(),
  restSeconds: z.number().int().nullable(),
  notes: z.string(),
});

const ProgramDraftSchema = z.object({
  isWorkoutProgram: z.boolean(),
  name: z.string(),
  coachName: z.string().nullable(),
  weeks: z.number().int().nullable(),
  days: z.array(
    z.object({
      weekday: z.number().int(),
      title: z.string(),
      exercises: z.array(ExerciseDraft),
    }),
  ),
  warnings: z.array(z.string()),
});

export type ProgramDraft = z.infer<typeof ProgramDraftSchema>;
export type LibraryEntry = { id: string; name: string; category: string; trackingMode: string; muscles: string[]; equipment: string | null };

export class AIUnavailableError extends Error {}
export class AIResultError extends Error {}

function client() {
  if (!process.env.ANTHROPIC_API_KEY) throw new AIUnavailableError("Falta ANTHROPIC_API_KEY");
  return new Anthropic();
}

const libraryText = (lib: LibraryEntry[]) =>
  lib
    .map((e, i) => `E${i + 1}: ${e.name} · ${e.category} · registro ${e.trackingMode}${e.muscles.length ? ` · ${e.muscles.join(", ")}` : ""}${e.equipment ? ` · ${e.equipment}` : ""}`)
    .join("\n");

const FORMAT_RULES = `Reglas del formato de salida:
- weekday: 1 = lunes … 7 = domingo. Un mismo weekday no puede repetirse.
- libraryNumber: el número de la biblioteca (E12 → 12) del ejercicio equivalente, o null si no hay uno equivalente.
- trackingMode según cómo se mide: reps_peso (series × reps con carga), reps (sin carga), tiempo (segundos, ej. plancha), reps_por_lado / tiempo_por_lado (unilaterales), distancia_tiempo (cardio continuo; usa minutes).
- reps es texto: "12", "8-10", "AMRAP". seconds solo para ejercicios de tiempo; minutes solo para cardio continuo.
- weightKg solo si la rutina indica una carga concreta; convierte libras a kg.
- restSeconds: descanso entre series en segundos, si se indica o es razonable.
- notes: indicaciones útiles en español (tempo, técnica, RIR/RPE, superseries), breves. Cadena vacía si no hay.
- warnings: avisos breves en español para la persona (algo ilegible, semanas distintas resumidas, ejercicios que no estaban en la biblioteca). Lista vacía si no hay.
- Todo el texto en español.`;

/** Solo para pruebas locales sin clave (GYMBRO_AI_MOCK=1) */
function mockDraft(): ProgramDraft {
  const ex = (libraryNumber: number | null, name: string, reps: string, notes = "") => ({
    libraryNumber, name, category: "fuerza" as const, trackingMode: "reps_peso" as const,
    sets: 3, reps, weightKg: null, seconds: null, minutes: null, restSeconds: 90, notes,
  });
  return {
    isWorkoutProgram: true, name: "Rutina de prueba", coachName: "Coach Prueba", weeks: 6,
    days: [
      { weekday: 1, title: "Pierna", exercises: [ex(null, "Sentadilla búlgara con salto", "10"), ex(1, "x", "8-10", "Baja controlado")] },
      { weekday: 3, title: "Torso", exercises: [ex(2, "x", "12"), ex(3, "x", "10")] },
    ],
    warnings: ["Esto es una respuesta de prueba."],
  };
}

async function run(system: string, content: Anthropic.Beta.BetaContentBlockParam[]) {
  if (process.env.GYMBRO_AI_MOCK === "1" && process.env.NODE_ENV !== "production") return mockDraft();
  const response = await client().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: "medium", format: betaZodOutputFormat(ProgramDraftSchema) },
    system,
    messages: [{ role: "user", content }],
  });
  if (response.stop_reason === "refusal") throw new AIResultError("No se pudo procesar esta solicitud.");
  if (response.stop_reason === "max_tokens") throw new AIResultError("La rutina es demasiado larga para procesarla de una vez.");
  const draft = response.parsed_output;
  if (!draft) throw new AIResultError("No se pudo interpretar la respuesta.");
  return draft;
}

/* ───────────── Leer la rutina de un PDF o foto ───────────── */

export async function extractProgram(opts: {
  files: { mediaType: string; base64: string }[];
  library: LibraryEntry[];
  preferredWeekdays: number[];
}) {
  const system = `Eres un asistente que transcribe rutinas de entrenamiento hechas por entrenadores (PDF o fotos) a un formato estructurado para una app de registro de entrenamientos en español.

Transcribe fielmente lo que dice la rutina: no inventes ejercicios, series ni cargas que no estén. Si algo es ilegible, omítelo y avísalo en warnings.

Biblioteca de ejercicios de la app. Relaciona cada ejercicio de la rutina con su equivalente aquí cuando sea el mismo movimiento (aunque el nombre esté en inglés o escrito distinto); si no hay equivalente, libraryNumber = null y usa el nombre de la rutina en español:
${libraryText(opts.library)}

Días: si la rutina nombra días de la semana, úsalos. Si solo dice "Día 1, Día 2…", asígnalos a estos días de la semana en orden: ${opts.preferredWeekdays.join(", ")}. Si la rutina cambia semana a semana, transcribe la primera semana y explica en warnings cómo progresa.

Si el documento no es una rutina de ejercicio, responde isWorkoutProgram = false con days vacío.

name: un nombre corto para la rutina (el título del documento si lo tiene). coachName: el entrenador si aparece. weeks: duración en semanas si se indica.

${FORMAT_RULES}`;

  const content: Anthropic.Beta.BetaContentBlockParam[] = opts.files.map((f) =>
    f.mediaType === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: f.base64 } }
      : {
          type: "image",
          source: { type: "base64", media_type: f.mediaType as "image/jpeg" | "image/png" | "image/webp" | "image/gif", data: f.base64 },
        },
  );
  content.push({ type: "text", text: "Transcribe esta rutina." });
  return run(system, content);
}

/* ───────────── Generar una rutina según objetivos ───────────── */

export async function generateProgram(opts: {
  library: LibraryEntry[];
  person: string;
  request: string;
}) {
  const system = `Eres un entrenador personal certificado que diseña rutinas de gimnasio seguras, eficaces y realistas, en español.

Usa EXCLUSIVAMENTE ejercicios de esta biblioteca (libraryNumber nunca puede ser null en este caso; name = el nombre de la biblioteca):
${libraryText(opts.library)}

Criterios:
- Ajusta volumen, intensidad y selección a los objetivos, el nivel, el equipo disponible y las lesiones de la persona. Evita ejercicios que comprometan una lesión indicada y explícalo en warnings.
- Reparte los grupos musculares con lógica (descanso entre sesiones que trabajan lo mismo), 4 a 7 ejercicios por día según la duración disponible, compuestos primero.
- Principiantes: técnica y rangos moderados (10-15 reps), 2-3 series. Intermedios/avanzados: más volumen y rangos variados.
- No pongas weightKg: la persona elegirá sus cargas.
- notes: una indicación breve y útil por ejercicio (técnica o esfuerzo, ej. "deja 2 repeticiones en reserva").
- name: un nombre motivador y claro para la rutina. coachName: null. weeks: una duración razonable (normalmente 4-8).
- warnings: recomendaciones generales breves (calentamiento, progresión, consultar a un profesional si hay lesión). Máximo 3.
- isWorkoutProgram = true.

${FORMAT_RULES}`;

  return run(system, [{ type: "text", text: `Datos de la persona:\n${opts.person}\n\nLo que pide:\n${opts.request}` }]);
}

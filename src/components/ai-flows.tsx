"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { importProgramDraft, generateProgramDraft, type DraftResult } from "@/app/ai-actions";
import { ProgramBuilder, type PickerExercise } from "./program-builder";

const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

/** Días sugeridos según cuántos entrena por semana */
export function defaultWeekdays(n: number | null) {
  const map: Record<number, number[]> = { 1: [1], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7] };
  return map[n ?? 3] ?? [1, 3, 5];
}

function WeekdayPicker({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {WEEKDAYS.map((w, i) => {
        const on = value.includes(i + 1);
        return (
          <label key={w} className={`cursor-pointer rounded-2xl border py-3 text-center text-sm font-semibold ${on ? "border-oliva bg-oliva text-crema" : "border-line text-muted"}`}>
            <input
              type="checkbox"
              name="weekdays"
              value={i + 1}
              checked={on}
              onChange={() => onChange(on ? value.filter((d) => d !== i + 1) : [...value, i + 1].sort())}
              className="sr-only"
            />
            <span aria-label={w}>{w.slice(0, 2)}</span>
          </label>
        );
      })}
    </div>
  );
}

function Working({ messages }: { messages: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % messages.length), 3500);
    return () => clearInterval(t);
  }, [messages.length]);
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center text-center" role="status" aria-live="polite">
      <div className="relative h-20 w-20">
        <div className="absolute inset-0 rounded-full border-[10px] border-salvia" />
        <div className="absolute inset-0 animate-spin rounded-full border-[10px] border-transparent border-t-oliva" />
        <div className="absolute inset-[38%] rounded-full bg-terracota" />
      </div>
      <p className="mt-8 font-display text-2xl">{messages[i]}</p>
      <p className="mt-2 text-sm text-muted">Puede tardar hasta un minuto. No cierres esta pantalla.</p>
    </div>
  );
}

function useDraftFlow(action: (fd: FormData) => Promise<DraftResult>, library: PickerExercise[]) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Extract<DraftResult, { ok: true }> | null>(null);
  async function submit(fd: FormData) {
    setWorking(true);
    setError("");
    try {
      const res = await action(fd);
      if (res.ok) setResult(res);
      else setError(res.error);
    } catch {
      setError("Se perdió la conexión. Intenta de nuevo.");
    } finally {
      setWorking(false);
    }
  }
  const fullLibrary = result ? [...result.newExercises, ...library] : library;
  return { working, error, result, setResult, submit, fullLibrary };
}

/* ───────────── Subir PDF o fotos ───────────── */

export function ImportFlow({ library, unit, daysPerWeek }: { library: PickerExercise[]; unit: string; daysPerWeek: number | null }) {
  const router = useRouter();
  const { working, error, result, setResult, submit, fullLibrary } = useDraftFlow(importProgramDraft, library);
  const [files, setFiles] = useState<File[]>([]);
  const [weekdays, setWeekdays] = useState(defaultWeekdays(daysPerWeek));
  const inputRef = useRef<HTMLInputElement>(null);

  if (result) {
    return (
      <ProgramBuilder
        initial={result.initial}
        library={fullLibrary}
        unit={unit}
        warnings={result.warnings}
        title="Revisa tu rutina"
        onBack={() => setResult(null)}
      />
    );
  }
  if (working) return <Working messages={["Leyendo tu rutina…", "Identificando los ejercicios…", "Ordenando series y repeticiones…", "Ya casi…"]} />;

  return (
    <main>
      <button onClick={() => router.back()} className="text-sm text-muted">← Volver</button>
      <p className="eyebrow mt-4">Rutina de tu entrenador(a)</p>
      <h1 className="mt-2 font-display text-4xl leading-tight tracking-tight">Súbela y la <em className="font-normal text-terracota">leemos</em> por ti</h1>
      <p className="mt-3 text-muted">Sube el PDF o tómale fotos a la rutina. La pasamos a la app y tú revisas todo antes de guardar.</p>

      <form
        className="mt-6 flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData();
          files.forEach((f) => fd.append("files", f));
          weekdays.forEach((d) => fd.append("weekdays", String(d)));
          submit(fd);
        }}
      >
        <div>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            id="files"
            onChange={(e) => setFiles((prev) => [...prev, ...Array.from(e.target.files ?? [])].slice(0, 6))}
          />
          <label htmlFor="files" className="card flex cursor-pointer flex-col items-center gap-2 border-2 border-dashed py-10 text-center">
            <svg viewBox="0 0 24 24" className="h-10 w-10 text-oliva" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 16V4m0 0-4 4m4-4 4 4M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3" />
            </svg>
            <span className="font-semibold">Elegir PDF o fotos</span>
            <span className="text-sm text-muted">PDF, JPG o PNG · hasta 6 archivos de 10 MB</span>
          </label>
          {files.length > 0 && (
            <ul className="mt-3 flex flex-col gap-2">
              {files.map((f, i) => (
                <li key={i} className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-2.5 text-sm">
                  <span className="truncate">{f.type === "application/pdf" ? "📄" : "🖼️"} {f.name}</span>
                  <button type="button" aria-label={`Quitar ${f.name}`} className="ml-3 text-muted" onClick={() => setFiles(files.filter((_, j) => j !== i))}>×</button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <span className="label">¿Qué días vas a entrenar?</span>
          <WeekdayPicker value={weekdays} onChange={setWeekdays} />
          <p className="mt-1.5 text-xs text-muted">Si la rutina dice “Día 1, Día 2…”, los pondremos en estos días. Puedes moverlos después.</p>
        </div>

        {error && <p role="alert" className="rounded-xl bg-terracota/10 px-4 py-3 text-sm">{error}</p>}
        <button className="btn-primary w-full text-lg" disabled={!files.length}>Leer mi rutina</button>
      </form>
    </main>
  );
}

/* ───────────── Generar según objetivos ───────────── */

const GOALS = [
  ["perder_grasa", "Perder grasa"], ["ganar_musculo", "Ganar músculo"], ["fuerza", "Ganar fuerza"], ["tonificar", "Tonificar"],
  ["resistencia", "Resistencia"], ["movilidad", "Movilidad"], ["salud", "Salud general"], ["deporte", "Rendimiento en un deporte"],
] as const;
const EQUIPMENT = [
  ["gimnasio", "Gimnasio completo"], ["mancuernas", "Mancuernas"], ["bandas", "Bandas"], ["kettlebell", "Kettlebell"],
  ["barra_dominadas", "Barra de dominadas"], ["peso_corporal", "Solo peso corporal"],
] as const;

function ChipGroup({ name, options, value, onChange, single }: { name: string; options: readonly (readonly [string, string])[]; value: string[]; onChange: (v: string[]) => void; single?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, label]) => {
        const on = value.includes(v);
        return (
          <label key={v} className="chip cursor-pointer select-none" data-on={on}>
            <input type={single ? "radio" : "checkbox"} name={name} value={v} checked={on} className="sr-only"
              onChange={() => onChange(single ? [v] : on ? value.filter((x) => x !== v) : [...value, v])} />
            {label}
          </label>
        );
      })}
    </div>
  );
}

export function GenerateFlow({ library, unit, profile }: {
  library: PickerExercise[];
  unit: string;
  profile: { goals: string[]; equipment: string[]; level: string | null; daysPerWeek: number | null; injuries: string | null };
}) {
  const router = useRouter();
  const { working, error, result, setResult, submit, fullLibrary } = useDraftFlow(generateProgramDraft, library);
  const [weekdays, setWeekdays] = useState(defaultWeekdays(profile.daysPerWeek));
  const [goals, setGoals] = useState<string[]>(profile.goals.filter((g) => GOALS.some(([v]) => v === g)));
  const [equipment, setEquipment] = useState<string[]>(profile.equipment.length ? profile.equipment : ["gimnasio"]);
  const [level, setLevel] = useState<string[]>([profile.level ?? "principiante"]);
  const [minutes, setMinutes] = useState<string[]>(["60"]);

  if (result) {
    return (
      <ProgramBuilder initial={result.initial} library={fullLibrary} unit={unit} warnings={result.warnings} title="Tu rutina sugerida" onBack={() => setResult(null)} />
    );
  }
  if (working) return <Working messages={["Pensando en tus objetivos…", "Eligiendo los ejercicios…", "Repartiendo la semana…", "Ajustando series y descansos…"]} />;

  return (
    <main>
      <button onClick={() => router.back()} className="text-sm text-muted">← Volver</button>
      <p className="eyebrow mt-4">Rutina a tu medida</p>
      <h1 className="mt-2 font-display text-4xl leading-tight tracking-tight">Te armamos <em className="font-normal text-terracota">una rutina</em></h1>
      <p className="mt-3 text-muted">Usamos los datos de tu perfil. Ajusta lo que quieras y luego podrás editar cada ejercicio.</p>

      <form className="mt-6 flex flex-col gap-6" action={(fd) => submit(fd)}>
        <div>
          <span className="label">Objetivos</span>
          <ChipGroup name="goals" options={GOALS} value={goals} onChange={setGoals} />
        </div>
        <div>
          <span className="label">¿Qué días vas a entrenar?</span>
          <WeekdayPicker value={weekdays} onChange={setWeekdays} />
        </div>
        <div>
          <span className="label">Tiempo por sesión</span>
          <ChipGroup name="minutes" single options={[["30", "30 min"], ["45", "45 min"], ["60", "1 hora"], ["75", "1 h 15"], ["90", "1 h 30"]]} value={minutes} onChange={setMinutes} />
        </div>
        <div>
          <span className="label">Tu experiencia</span>
          <ChipGroup name="level" single options={[["principiante", "Principiante"], ["intermedio", "Intermedio"], ["avanzado", "Avanzado"]]} value={level} onChange={setLevel} />
        </div>
        <div>
          <span className="label">Equipo disponible</span>
          <ChipGroup name="equipment" options={EQUIPMENT} value={equipment} onChange={setEquipment} />
        </div>
        <div>
          <label className="label" htmlFor="focus">¿Algo en especial? (opcional)</label>
          <textarea id="focus" name="focus" rows={2} className="input" placeholder="Ej. más enfoque en glúteo, nada de saltos, quiero incluir cardio" />
        </div>
        <div>
          <label className="label" htmlFor="injuries">Lesiones o limitaciones</label>
          <textarea id="injuries" name="injuries" rows={2} className="input" defaultValue={profile.injuries ?? ""} placeholder="Ninguna" />
        </div>
        {error && <p role="alert" className="rounded-xl bg-terracota/10 px-4 py-3 text-sm">{error}</p>}
        <button className="btn-primary w-full text-lg" disabled={!goals.length || !weekdays.length}>Generar mi rutina</button>
        <p className="-mt-3 text-center text-xs text-muted">Es una sugerencia general, no reemplaza la guía de un profesional.</p>
      </form>
    </main>
  );
}

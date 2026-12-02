"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { saveWorkout, type WorkoutInput } from "@/app/actions";

type Mode = "reps_peso" | "reps" | "tiempo" | "reps_por_lado" | "tiempo_por_lado" | "distancia_tiempo";

export type LoggerExercise = {
  programExerciseId: string | null;
  exerciseId: string;
  name: string;
  mode: Mode;
  targetSets: number | null;
  targetReps: string | null;
  targetWeight: number | null;
  targetSeconds: number | null;
  restSeconds: number | null;
  coachNotes: string | null;
  lastSummary: string | null;
  lastSets: SetValues[];
};

export type SetValues = { reps: string; weight: string; seconds: string; distanceKm: string };
type SetRow = SetValues & { done: boolean };
type ExState = { sets: SetRow[]; notes: string; showNotes: boolean };

const empty: SetValues = { reps: "", weight: "", seconds: "", distanceKm: "" };
const hasValue = (s: SetValues) => !!(s.reps || s.weight || s.seconds || s.distanceKm);
const toNum = (v: string) => {
  const n = Number(v.replace(",", "."));
  return v.trim() && Number.isFinite(n) ? n : null;
};

function fieldsFor(mode: Mode, unit: string) {
  const side = mode.endsWith("por_lado") ? " c/lado" : "";
  switch (mode) {
    case "reps_peso":
    case "reps_por_lado":
      return [{ key: "reps", label: `Reps${side}` }, { key: "weight", label: unit }] as const;
    case "reps":
      return [{ key: "reps", label: "Reps" }] as const;
    case "tiempo":
    case "tiempo_por_lado":
      return [{ key: "seconds", label: `Seg${side}` }] as const;
    case "distancia_tiempo":
      return [{ key: "distanceKm", label: "Km" }, { key: "seconds", label: "Min" }] as const;
  }
}

export function WorkoutLogger(props: {
  date: string;
  dateLabel: string;
  title: string;
  programDayId: string | null;
  unit: "kg" | "lb";
  exercises: LoggerExercise[];
  initial: Record<string, { sets: SetValues[]; notes: string }>;
  sessionNotes: string;
  feeling: number | null;
}) {
  const router = useRouter();
  const draftKey = `gb-draft-${props.date}`;

  // Valor sugerido (placeholder) para cada serie: la última vez, si no el objetivo
  const suggestion = (ex: LoggerExercise, i: number, rows?: SetRow[]): SetValues => {
    // Primero: lo que anotaste en la serie anterior de hoy
    const prev = rows?.slice(0, i).reverse().find(hasValue);
    if (prev) return { reps: prev.reps, weight: prev.weight, seconds: prev.seconds, distanceKm: prev.distanceKm };
    const last = ex.lastSets[i] ?? ex.lastSets[ex.lastSets.length - 1];
    const targetReps = ex.targetReps?.match(/\d+/g)?.pop() ?? "";
    return {
      reps: last?.reps || targetReps,
      weight: ex.targetWeight !== null ? String(ex.targetWeight) : last?.weight || "",
      seconds: ex.mode === "distancia_tiempo" ? last?.seconds || (ex.targetSeconds ? String(Math.round(ex.targetSeconds / 60)) : "") : last?.seconds || (ex.targetSeconds ? String(ex.targetSeconds) : ""),
      distanceKm: last?.distanceKm || "",
    };
  };

  const initialState = (): Record<string, ExState> =>
    Object.fromEntries(
      props.exercises.map((ex) => {
        const saved = props.initial[ex.exerciseId];
        const n = Math.max(ex.targetSets ?? 1, saved?.sets.length ?? 0, 1);
        const sets: SetRow[] = Array.from({ length: n }, (_, i) => {
          const s = saved?.sets[i];
          return s ? { ...s, done: true } : { ...empty, done: false };
        });
        return [ex.exerciseId, { sets, notes: saved?.notes ?? "", showNotes: !!saved?.notes }];
      }),
    );

  const [state, setState] = useState<Record<string, ExState>>(initialState);
  const [notes, setNotes] = useState(props.sessionNotes);
  const [feeling, setFeeling] = useState<number | null>(props.feeling);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [rest, setRest] = useState<{ endsAt: number; total: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const restored = useRef(false);

  // Borrador local: no se pierde lo anotado si se cierra la app
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    if (Object.keys(props.initial).length) return;
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.state) setState((s) => ({ ...s, ...d.state }));
        if (d.notes) setNotes(d.notes);
      }
    } catch {}
  }, [draftKey, props.initial]);

  useEffect(() => {
    try {
      localStorage.setItem(draftKey, JSON.stringify({ state, notes }));
    } catch {}
  }, [state, notes, draftKey]);

  useEffect(() => {
    if (!rest) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [rest]);
  const restLeft = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;
  useEffect(() => {
    if (rest && restLeft === 0) {
      try {
        navigator.vibrate?.([200, 100, 200]);
      } catch {}
      const t = setTimeout(() => setRest(null), 1500);
      return () => clearTimeout(t);
    }
  }, [rest, restLeft]);

  const update = (exId: string, fn: (s: ExState) => ExState) => setState((all) => ({ ...all, [exId]: fn(all[exId]) }));

  const setField = (exId: string, i: number, key: keyof SetValues, value: string) =>
    update(exId, (s) => ({ ...s, sets: s.sets.map((row, j) => (j === i ? { ...row, [key]: value } : row)) }));

  const toggleDone = (ex: LoggerExercise, i: number) => {
    const row = state[ex.exerciseId].sets[i];
    const willBeDone = !row.done;
    update(ex.exerciseId, (s) => ({
      ...s,
      sets: s.sets.map((r, j) => {
        if (j !== i) return r;
        // Al marcar una serie, los campos vacíos se completan con el valor sugerido
        const sug = suggestion(ex, i, s.sets);
        const filled = willBeDone
          ? { reps: r.reps || sug.reps, weight: r.weight || sug.weight, seconds: r.seconds || sug.seconds, distanceKm: r.distanceKm || sug.distanceKm }
          : r;
        return { ...r, ...filled, done: willBeDone };
      }),
    }));
    if (willBeDone) {
      const secs = ex.restSeconds ?? 90;
      setNow(Date.now());
      setRest({ endsAt: Date.now() + secs * 1000, total: secs });
    }
  };

  const progress = useMemo(() => {
    const all = Object.values(state).flatMap((s) => s.sets);
    return { done: all.filter((s) => s.done).length, total: all.length };
  }, [state]);

  async function save() {
    setSaving(true);
    setError("");
    const input: WorkoutInput = {
      date: props.date,
      programDayId: props.programDayId,
      notes,
      feeling,
      exercises: props.exercises.map((ex) => {
        const s = state[ex.exerciseId];
        return {
          exerciseId: ex.exerciseId,
          programExerciseId: ex.programExerciseId,
          notes: s.notes,
          sets: s.sets
            .filter((r) => r.done || hasValue(r))
            .map((r) => ({
              reps: toNum(r.reps),
              weight: toNum(r.weight),
              seconds: ex.mode === "distancia_tiempo" ? (toNum(r.seconds) === null ? null : toNum(r.seconds)! * 60) : toNum(r.seconds),
              distanceKm: toNum(r.distanceKm),
            })),
        };
      }),
    };
    const res = await saveWorkout(input);
    if (res?.error) {
      setError(res.error);
      setSaving(false);
      return;
    }
    try {
      localStorage.removeItem(draftKey);
    } catch {}
    router.push(`/hoy?fecha=${props.date}`);
    router.refresh();
  }

  return (
    <main className="pb-40">
      <header className="flex items-center justify-between">
        <button onClick={() => router.back()} className="text-sm text-muted">
          ← Volver
        </button>
        <span className="num text-sm text-muted">
          {progress.done}/{progress.total} series
        </span>
      </header>
      <p className="eyebrow mt-4">{props.dateLabel}</p>
      <h1 className="mt-1 font-display text-4xl leading-tight tracking-tight">{props.title}</h1>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-salvia">
        <div className="h-full rounded-full bg-terracota transition-all" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
      </div>

      <ol className="mt-6 flex flex-col gap-5">
        {props.exercises.map((ex, idx) => {
          const s = state[ex.exerciseId];
          const fields = fieldsFor(ex.mode, props.unit);
          const target =
            ex.mode === "tiempo" || ex.mode === "tiempo_por_lado"
              ? `${ex.targetSets ?? 1} × ${ex.targetSeconds ?? "?"} s`
              : ex.mode === "distancia_tiempo"
                ? ex.targetSeconds ? `${Math.round(ex.targetSeconds / 60)} min` : ""
                : `${ex.targetSets ?? "?"} × ${ex.targetReps ?? "?"}`;
          return (
            <li key={ex.exerciseId} className="card p-4">
              <div className="flex items-start gap-3">
                <span className="num mt-0.5 text-2xl text-muted">{idx + 1}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-semibold leading-snug">{ex.name}</h2>
                  <p className="text-sm text-muted">
                    Objetivo: <span className="text-foreground">{target}{ex.targetWeight !== null ? ` · ${ex.targetWeight} ${props.unit}` : ""}</span>
                  </p>
                  <p className="text-sm text-muted">
                    La última vez: <span className="text-foreground">{ex.lastSummary || "—"}</span>
                  </p>
                  {ex.coachNotes && <p className="mt-1.5 rounded-lg bg-salvia/60 px-2.5 py-1.5 text-sm">{ex.coachNotes}</p>}
                </div>
              </div>

              {/* Series */}
              <div className="mt-4">
                <div className={`grid items-center gap-2 px-1 pb-1 text-[0.7rem] font-bold uppercase tracking-wider text-muted ${fields.length === 2 ? "grid-cols-[2rem_1fr_1fr_3rem]" : "grid-cols-[2rem_1fr_3rem]"}`}>
                  <span>Serie</span>
                  {fields.map((f) => (
                    <span key={f.key} className="text-center">{f.label}</span>
                  ))}
                  <span />
                </div>
                {s.sets.map((row, i) => {
                  const sug = suggestion(ex, i, s.sets);
                  return (
                    <div
                      key={i}
                      className={`grid items-center gap-2 rounded-xl px-1 py-1 transition ${row.done ? "bg-oliva/10" : ""} ${fields.length === 2 ? "grid-cols-[2rem_1fr_1fr_3rem]" : "grid-cols-[2rem_1fr_3rem]"}`}
                    >
                      <span className="num pl-1 text-lg text-muted">{i + 1}</span>
                      {fields.map((f) => (
                        <input
                          key={f.key}
                          aria-label={`${f.label} serie ${i + 1}`}
                          inputMode="decimal"
                          value={row[f.key]}
                          placeholder={sug[f.key] || "–"}
                          onChange={(e) => setField(ex.exerciseId, i, f.key, e.target.value)}
                          className="num w-full rounded-xl border border-line bg-background py-2.5 text-center text-xl outline-none placeholder:text-muted/50 focus:border-oliva"
                        />
                      ))}
                      <button
                        type="button"
                        onClick={() => toggleDone(ex, i)}
                        aria-label={row.done ? "Desmarcar serie" : "Marcar serie hecha"}
                        className={`mx-auto grid h-10 w-10 place-items-center rounded-full border-2 transition ${row.done ? "border-oliva bg-oliva text-crema" : "border-line text-transparent"}`}
                      >
                        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                <button type="button" className="chip" onClick={() => update(ex.exerciseId, (st) => ({ ...st, sets: [...st.sets, { ...empty, done: false }] }))}>
                  + Serie
                </button>
                {s.sets.length > 1 && (
                  <button type="button" className="chip" onClick={() => update(ex.exerciseId, (st) => ({ ...st, sets: st.sets.slice(0, -1) }))}>
                    − Serie
                  </button>
                )}
                <button type="button" className="chip" data-on={s.showNotes} onClick={() => update(ex.exerciseId, (st) => ({ ...st, showNotes: !st.showNotes }))}>
                  {s.notes ? "Nota ✓" : "+ Nota"}
                </button>
              </div>
              {s.showNotes && (
                <textarea
                  className="input mt-3"
                  rows={2}
                  placeholder="Ej. la última serie me costó, subir peso la próxima"
                  value={s.notes}
                  onChange={(e) => update(ex.exerciseId, (st) => ({ ...st, notes: e.target.value }))}
                />
              )}
            </li>
          );
        })}
      </ol>

      {/* Cierre de la sesión */}
      <section className="card mt-5">
        <h2 className="font-display text-xl">¿Cómo te sentiste?</h2>
        <div className="mt-3 flex justify-between gap-2">
          {["Muy mal", "Mal", "Normal", "Bien", "Excelente"].map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => setFeeling(feeling === i + 1 ? null : i + 1)}
              className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${feeling === i + 1 ? "border-oliva bg-oliva text-crema" : "border-line text-muted"}`}
            >
              <span className="num block text-lg">{i + 1}</span>
              {label}
            </button>
          ))}
        </div>
        <label className="label mt-4" htmlFor="session-notes">Notas del entrenamiento</label>
        <textarea id="session-notes" className="input" rows={3} placeholder="Cómo dormiste, energía, molestias…" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </section>

      {/* Barra inferior: descanso + guardar */}
      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-background via-background to-transparent px-5 pb-[max(env(safe-area-inset-bottom),1rem)] pt-6">
        <div className="mx-auto flex max-w-md flex-col gap-2">
          {rest && (
            <div className="flex items-center gap-3 rounded-full bg-caoba px-5 py-3 text-crema">
              <span className="text-sm">{restLeft > 0 ? "Descanso" : "¡A la siguiente!"}</span>
              <span className="num text-xl">
                {Math.floor(restLeft / 60)}:{String(restLeft % 60).padStart(2, "0")}
              </span>
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-crema/20">
                <div className="h-full bg-terracota" style={{ width: `${(restLeft / rest.total) * 100}%` }} />
              </div>
              <button className="text-sm font-semibold underline-offset-2 hover:underline" onClick={() => setRest({ ...rest, endsAt: rest.endsAt + 30000, total: rest.total + 30 })}>+30s</button>
              <button className="text-sm font-semibold" onClick={() => setRest(null)}>Saltar</button>
            </div>
          )}
          {error && <p className="rounded-xl bg-terracota/15 px-4 py-2 text-sm">{error}</p>}
          <button onClick={save} disabled={saving} className="btn-primary w-full text-lg shadow-[0_8px_24px_-12px_var(--caoba)]">
            {saving ? "Guardando…" : "Guardar entrenamiento"}
          </button>
        </div>
      </div>
    </main>
  );
}

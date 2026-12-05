"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { saveProgram, createExercise, type ProgramInput } from "@/app/actions";
import { CATEGORY_LABELS, MODE_LABELS } from "@/lib/format";

type Mode = keyof typeof MODE_LABELS;
export type PickerExercise = { id: string; name: string; category: string; trackingMode: Mode; muscles: string[]; equipment: string | null; custom: boolean };

type ItemState = {
  key: string;
  exerciseId: string;
  targetSets: string;
  targetReps: string;
  targetWeight: string;
  targetSeconds: string;
  restSeconds: string;
  notes: string;
};
type DayState = { weekday: number; title: string; items: ItemState[] };

export type BuilderInitial = {
  id?: string;
  name: string;
  startDate: string;
  weeks: string;
  coachName: string;
  notes: string;
  days: DayState[];
  source?: "manual" | "pdf" | "generado";
};

const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const uid = () => Math.random().toString(36).slice(2);
const n = (v: string) => {
  const x = Number(v.replace(",", "."));
  return v.trim() && Number.isFinite(x) ? x : null;
};

export function ProgramBuilder({
  initial,
  library: initialLibrary,
  unit,
  warnings = [],
  title,
  onBack,
}: {
  initial: BuilderInitial;
  library: PickerExercise[];
  unit: string;
  warnings?: string[];
  title?: string;
  onBack?: () => void;
}) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [library, setLibrary] = useState(initialLibrary);
  const [pickerFor, setPickerFor] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const byId = useMemo(() => new Map(library.map((e) => [e.id, e])), [library]);

  const days = [...form.days].sort((a, b) => a.weekday - b.weekday);
  const setDay = (wd: number, fn: (d: DayState) => DayState) =>
    setForm((f) => ({ ...f, days: f.days.map((d) => (d.weekday === wd ? fn(d) : d)) }));

  const toggleWeekday = (wd: number) =>
    setForm((f) => ({
      ...f,
      days: f.days.some((d) => d.weekday === wd) ? f.days.filter((d) => d.weekday !== wd) : [...f.days, { weekday: wd, title: "", items: [] }],
    }));

  const addExercise = (wd: number, ex: PickerExercise) => {
    const timed = ex.trackingMode === "tiempo" || ex.trackingMode === "tiempo_por_lado";
    setDay(wd, (d) => ({
      ...d,
      items: [
        ...d.items,
        {
          key: uid(),
          exerciseId: ex.id,
          targetSets: ex.trackingMode === "distancia_tiempo" ? "1" : "3",
          targetReps: timed || ex.trackingMode === "distancia_tiempo" ? "" : "12",
          targetWeight: "",
          targetSeconds: timed ? "30" : "",
          restSeconds: "90",
          notes: "",
        },
      ],
    }));
    setPickerFor(null);
  };

  const moveItem = (wd: number, i: number, dir: -1 | 1) =>
    setDay(wd, (d) => {
      const items = [...d.items];
      const j = i + dir;
      if (j < 0 || j >= items.length) return d;
      [items[i], items[j]] = [items[j], items[i]];
      return { ...d, items };
    });

  async function save() {
    setSaving(true);
    setError("");
    const input: ProgramInput = {
      id: form.id,
      source: form.source ?? "manual",
      name: form.name,
      startDate: form.startDate,
      weeks: n(form.weeks),
      coachName: form.coachName,
      notes: form.notes,
      days: days.map((d) => ({
        weekday: d.weekday,
        title: d.title,
        exercises: d.items.map((it) => {
          const mode = byId.get(it.exerciseId)?.trackingMode;
          return {
            exerciseId: it.exerciseId,
            targetSets: n(it.targetSets),
            targetReps: it.targetReps,
            targetWeight: n(it.targetWeight),
            // Para cardio el tiempo se escribe en minutos
            targetSeconds: mode === "distancia_tiempo" ? (n(it.targetSeconds) === null ? null : n(it.targetSeconds)! * 60) : n(it.targetSeconds),
            restSeconds: n(it.restSeconds),
            notes: it.notes,
          };
        }),
      })),
    };
    const res = await saveProgram(input);
    if (res?.error) {
      setError(res.error);
      setSaving(false);
      return;
    }
    router.push("/hoy");
    router.refresh();
  }

  return (
    <main className="pb-32">
      <button onClick={() => (onBack ? onBack() : router.back())} className="text-sm text-muted">← Volver</button>
      <h1 className="mt-4 font-display text-4xl tracking-tight">{title ?? (form.id ? "Editar rutina" : "Nueva rutina")}</h1>
      {warnings.length > 0 && (
        <ul className="mt-4 flex flex-col gap-1.5 rounded-2xl bg-salvia/60 p-4 text-sm">
          {warnings.map((w, i) => (
            <li key={i} className="flex gap-2"><span aria-hidden className="text-oliva">•</span>{w}</li>
          ))}
        </ul>
      )}

      <section className="mt-6 flex flex-col gap-4">
        <div>
          <label className="label" htmlFor="pname">Nombre de la rutina</label>
          <input id="pname" className="input" placeholder="Ej. Bloque de fuerza — diciembre" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="start">Empieza el</label>
            <input id="start" type="date" className="input" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="weeks">Duración (semanas)</label>
            <input id="weeks" inputMode="numeric" className="input" placeholder="Opcional" value={form.weeks} onChange={(e) => setForm({ ...form, weeks: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="coach">Entrenador(a) (opcional)</label>
          <input id="coach" className="input" value={form.coachName} onChange={(e) => setForm({ ...form, coachName: e.target.value })} />
        </div>
      </section>

      <section className="mt-8">
        <h2 className="font-display text-2xl">¿Qué días entrenas?</h2>
        <div className="mt-3 grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((w, i) => {
            const on = form.days.some((d) => d.weekday === i + 1);
            return (
              <button key={w} type="button" onClick={() => toggleWeekday(i + 1)} aria-pressed={on} aria-label={w}
                className={`rounded-2xl border py-3 text-sm font-semibold ${on ? "border-oliva bg-oliva text-crema" : "border-line text-muted"}`}>
                {w.slice(0, 2)}
              </button>
            );
          })}
        </div>
      </section>

      {days.map((day) => (
        <section key={day.weekday} className="mt-8">
          <div className="flex items-baseline gap-3 border-b border-line pb-2">
            <select
              aria-label="Día de la semana"
              className="-ml-1 appearance-none rounded-lg bg-transparent px-1 font-display text-2xl outline-none focus:ring-2 focus:ring-oliva/30"
              value={day.weekday}
              onChange={(e) => {
                const to = Number(e.target.value);
                // Mover el día; si el destino ya tiene entrenamiento, se intercambian
                setForm((f) => ({
                  ...f,
                  days: f.days.map((d) => (d.weekday === day.weekday ? { ...d, weekday: to } : d.weekday === to ? { ...d, weekday: day.weekday } : d)),
                }));
              }}
            >
              {WEEKDAYS.map((w, i) => (
                <option key={w} value={i + 1}>{w}</option>
              ))}
            </select>
            <input
              className="min-w-0 flex-1 bg-transparent text-right text-sm text-muted outline-none placeholder:text-muted/60"
              placeholder="Nombre del día (ej. Pierna)"
              value={day.title}
              onChange={(e) => setDay(day.weekday, (d) => ({ ...d, title: e.target.value }))}
            />
          </div>

          <ol className="mt-3 flex flex-col gap-3">
            {day.items.map((it, i) => {
              const ex = byId.get(it.exerciseId);
              const mode = ex?.trackingMode ?? "reps_peso";
              const timed = mode === "tiempo" || mode === "tiempo_por_lado";
              const upd = (k: keyof ItemState, v: string) => setDay(day.weekday, (d) => ({ ...d, items: d.items.map((x) => (x.key === it.key ? { ...x, [k]: v } : x)) }));
              const small = "input px-2 py-2 text-center num text-lg";
              return (
                <li key={it.key} className="card p-4">
                  <div className="flex items-start gap-2">
                    <span className="num text-xl text-muted">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold leading-snug">{ex?.name}</p>
                      <p className="text-xs text-muted">{MODE_LABELS[mode]}</p>
                    </div>
                    <div className="flex gap-1 text-muted">
                      <button type="button" aria-label="Subir" className="h-8 w-8 rounded-full border border-line" onClick={() => moveItem(day.weekday, i, -1)}>↑</button>
                      <button type="button" aria-label="Bajar" className="h-8 w-8 rounded-full border border-line" onClick={() => moveItem(day.weekday, i, 1)}>↓</button>
                      <button type="button" aria-label="Quitar" className="h-8 w-8 rounded-full border border-line" onClick={() => setDay(day.weekday, (d) => ({ ...d, items: d.items.filter((x) => x.key !== it.key) }))}>×</button>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                    {mode !== "distancia_tiempo" && (
                      <label className="text-[0.68rem] font-bold uppercase tracking-wide text-muted">Series
                        <input className={small} inputMode="numeric" value={it.targetSets} onChange={(e) => upd("targetSets", e.target.value)} />
                      </label>
                    )}
                    {timed || mode === "distancia_tiempo" ? (
                      <label className="text-[0.68rem] font-bold uppercase tracking-wide text-muted">{mode === "distancia_tiempo" ? "Min" : "Seg"}
                        <input className={small} inputMode="numeric" value={it.targetSeconds} onChange={(e) => upd("targetSeconds", e.target.value)} />
                      </label>
                    ) : (
                      <label className="text-[0.68rem] font-bold uppercase tracking-wide text-muted">Reps
                        <input className={small} placeholder="8-10" value={it.targetReps} onChange={(e) => upd("targetReps", e.target.value)} />
                      </label>
                    )}
                    {(mode === "reps_peso" || mode === "reps_por_lado") && (
                      <label className="text-[0.68rem] font-bold uppercase tracking-wide text-muted">{unit}
                        <input className={small} inputMode="decimal" placeholder="–" value={it.targetWeight} onChange={(e) => upd("targetWeight", e.target.value)} />
                      </label>
                    )}
                    <label className="text-[0.68rem] font-bold uppercase tracking-wide text-muted">Desc. s
                      <input className={small} inputMode="numeric" value={it.restSeconds} onChange={(e) => upd("restSeconds", e.target.value)} />
                    </label>
                  </div>
                  <input className="input mt-2 py-2 text-sm" placeholder="Indicaciones (opcional): tempo, técnica…" value={it.notes} onChange={(e) => upd("notes", e.target.value)} />
                </li>
              );
            })}
          </ol>
          <button type="button" className="btn-ghost mt-3 w-full border-dashed" onClick={() => setPickerFor(day.weekday)}>
            + Agregar ejercicio
          </button>
        </section>
      ))}

      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-background via-background to-transparent px-5 pb-[max(env(safe-area-inset-bottom),1rem)] pt-6">
        <div className="mx-auto max-w-md">
          {error && <p className="mb-2 rounded-xl bg-terracota/15 px-4 py-2 text-sm">{error}</p>}
          <button onClick={save} disabled={saving} className="btn-primary w-full text-lg">
            {saving ? "Guardando…" : "Guardar rutina"}
          </button>
        </div>
      </div>

      {pickerFor !== null && (
        <ExercisePicker
          library={library}
          exclude={new Set(form.days.find((d) => d.weekday === pickerFor)?.items.map((i) => i.exerciseId))}
          onClose={() => setPickerFor(null)}
          onPick={(ex) => addExercise(pickerFor, ex)}
          onCreated={(ex) => {
            setLibrary((l) => [ex, ...l]);
            addExercise(pickerFor, ex);
          }}
        />
      )}
    </main>
  );
}

function ExercisePicker({ library, exclude, onClose, onPick, onCreated }: {
  library: PickerExercise[];
  exclude: Set<string>;
  onClose: () => void;
  onPick: (e: PickerExercise) => void;
  onCreated: (e: PickerExercise) => void;
}) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("");
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({ name: "", category: "fuerza", trackingMode: "reps_peso", muscle: "", equipment: "" });
  const [err, setErr] = useState("");

  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const words = norm(q).split(/\s+/).filter(Boolean);
  const list = library.filter((e) => {
    if (cat && e.category !== cat) return false;
    const hay = norm(`${e.name} ${e.muscles.join(" ")} ${e.equipment ?? ""}`);
    return words.every((w) => hay.includes(w));
  });
  const cats = [...new Set(library.map((e) => e.category))];

  async function create() {
    setErr("");
    const res = await createExercise(draft);
    if ("error" in res && res.error) return setErr(res.error);
    if ("exercise" in res && res.exercise) {
      const e = res.exercise;
      onCreated({ id: e.id, name: e.name, category: e.category, trackingMode: e.trackingMode, muscles: e.primaryMuscles, equipment: e.equipment, custom: true });
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-background" role="dialog" aria-modal="true" aria-label="Elegir ejercicio">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col overflow-hidden px-5 pt-[max(env(safe-area-inset-top),1rem)]">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl">{creating ? "Nuevo ejercicio" : "Elegir ejercicio"}</h2>
          <button onClick={creating ? () => setCreating(false) : onClose} className="text-sm font-semibold text-muted">{creating ? "← Lista" : "Cerrar"}</button>
        </div>

        {creating ? (
          <div className="mt-4 flex flex-col gap-4 overflow-y-auto pb-8">
            <div>
              <label className="label" htmlFor="nx">Nombre</label>
              <input id="nx" className="input" autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
            <div>
              <span className="label">Tipo</span>
              <div className="flex flex-wrap gap-2">
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <button key={k} type="button" className="chip" data-on={draft.category === k} onClick={() => setDraft({ ...draft, category: k })}>{v}</button>
                ))}
              </div>
            </div>
            <div>
              <span className="label">¿Qué vas a anotar?</span>
              <div className="flex flex-wrap gap-2">
                {Object.entries(MODE_LABELS).map(([k, v]) => (
                  <button key={k} type="button" className="chip" data-on={draft.trackingMode === k} onClick={() => setDraft({ ...draft, trackingMode: k })}>{v}</button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="mx">Músculo (opcional)</label>
                <input id="mx" className="input" value={draft.muscle} onChange={(e) => setDraft({ ...draft, muscle: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="eqx">Equipo (opcional)</label>
                <input id="eqx" className="input" value={draft.equipment} onChange={(e) => setDraft({ ...draft, equipment: e.target.value })} />
              </div>
            </div>
            {err && <p className="text-sm text-terracota">{err}</p>}
            <button className="btn-primary w-full" onClick={create}>Crear y agregar</button>
          </div>
        ) : (
          <>
            <input className="input mt-4" placeholder="Buscar: sentadilla, glúteo, mancuerna…" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1">
              <button className="chip shrink-0" data-on={!cat} onClick={() => setCat("")}>Todos</button>
              {cats.map((c) => (
                <button key={c} className="chip shrink-0" data-on={cat === c} onClick={() => setCat(c)}>{CATEGORY_LABELS[c] ?? c}</button>
              ))}
            </div>
            <button className="btn-ghost mt-3 w-full border-dashed" onClick={() => { setDraft((d) => ({ ...d, name: q })); setCreating(true); }}>
              + Crear ejercicio nuevo{q ? `: “${q}”` : ""}
            </button>
            <ul className="mt-2 flex-1 overflow-y-auto pb-8">
              {list.map((e) => {
                const added = exclude.has(e.id);
                return (
                  <li key={e.id}>
                    <button disabled={added} onClick={() => onPick(e)} className="flex w-full items-center justify-between border-b border-line py-3.5 text-left disabled:opacity-40">
                      <span>
                        <span className="block font-semibold">{e.name}{e.custom && <span className="ml-2 rounded-full bg-salvia px-2 py-0.5 text-[0.65rem] font-bold uppercase">Mío</span>}</span>
                        <span className="text-sm text-muted">{[e.muscles.join(", "), e.equipment].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className="text-oliva">{added ? "✓" : "+"}</span>
                    </button>
                  </li>
                );
              })}
              {list.length === 0 && <li className="py-6 text-center text-muted">No encontramos ese ejercicio. Créalo arriba.</li>}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

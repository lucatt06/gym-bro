"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { addSportActivity, type FormState } from "@/app/actions";

type Sport = { id: string; name: string; met: { baja: number; media: number; alta: number } };

export function SportForm({ sports, weightKg, defaultDate }: { sports: Sport[]; weightKg: number | null; defaultDate: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addSportActivity, undefined);
  const [sportId, setSportId] = useState(sports[0]?.id ?? "");
  const [minutes, setMinutes] = useState("");
  const [intensity, setIntensity] = useState<"baja" | "media" | "alta">("media");
  const [calories, setCalories] = useState("");
  const [edited, setEdited] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  // calorías ≈ MET × peso (kg) × horas
  const sport = sports.find((s) => s.id === sportId);
  const met = sport ? sport.met[intensity] : { baja: 4, media: 6, alta: 8 }[intensity];
  const mins = Number(minutes);
  const estimate = weightKg && mins > 0 ? Math.round(met * weightKg * (mins / 60)) : null;

  useEffect(() => {
    if (!edited) setCalories(estimate ? String(estimate) : "");
  }, [estimate, edited]);

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      setMinutes("");
      setEdited(false);
      setCalories("");
    }
  }, [state]);

  return (
    <form ref={formRef} action={action} className="card flex flex-col gap-4">
      <div>
        <label className="label" htmlFor="sportId">Deporte</label>
        <select id="sportId" name="sportId" className="input" value={sportId} onChange={(e) => setSportId(e.target.value)}>
          {sports.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
          <option value="otro">Otro…</option>
        </select>
      </div>
      {sportId === "otro" && (
        <div>
          <label className="label" htmlFor="customSport">¿Cuál?</label>
          <input id="customSport" name="customSport" className="input" placeholder="Ej. Ultimate frisbee" />
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="date">Día</label>
          <input id="date" name="date" type="date" className="input" defaultValue={defaultDate} />
        </div>
        <div>
          <label className="label" htmlFor="durationMin">Duración (min)</label>
          <input id="durationMin" name="durationMin" inputMode="numeric" className="input num text-lg" placeholder="60" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </div>
      </div>
      <div>
        <span className="label">Intensidad</span>
        <input type="hidden" name="intensity" value={intensity} />
        <div className="grid grid-cols-3 gap-2">
          {(["baja", "media", "alta"] as const).map((i) => (
            <button key={i} type="button" className="chip justify-center capitalize" data-on={intensity === i} onClick={() => setIntensity(i)}>{i}</button>
          ))}
        </div>
      </div>
      <div>
        <label className="label" htmlFor="calories">Calorías aproximadas</label>
        <div className="flex items-center gap-3">
          <input
            id="calories"
            name="calories"
            inputMode="numeric"
            className="input num text-lg"
            placeholder="—"
            value={calories}
            onChange={(e) => { setCalories(e.target.value); setEdited(true); }}
          />
          <span className="shrink-0 text-sm text-muted">kcal</span>
        </div>
        <input type="hidden" name="caloriesEdited" value={edited ? "1" : "0"} />
        <p className="mt-1.5 text-xs text-muted">
          {weightKg
            ? edited ? "Usando tu valor. " : "Estimado según tu peso, la duración y la intensidad. Puedes cambiarlo si tu reloj marca otra cifra."
            : "Registra tu peso en el perfil para calcularlas automáticamente."}
          {edited && estimate && (
            <button type="button" className="font-semibold text-oliva" onClick={() => setEdited(false)}>Volver al estimado ({estimate})</button>
          )}
        </p>
      </div>
      <div>
        <label className="label" htmlFor="notes">Notas (opcional)</label>
        <input id="notes" name="notes" className="input" placeholder="Ej. partido con amigos" />
      </div>
      {state?.error && <p role="alert" className="rounded-xl bg-terracota/10 px-4 py-3 text-sm">{state.error}</p>}
      {state?.ok && <p className="rounded-xl bg-oliva/10 px-4 py-3 text-sm text-oliva">{state.ok}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Guardando…" : "Registrar actividad"}</button>
    </form>
  );
}

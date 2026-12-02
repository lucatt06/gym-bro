"use client";

import { useActionState, useState } from "react";
import { saveProfile, type FormState } from "@/app/actions";

export const GOALS = [
  ["perder_grasa", "Perder grasa"],
  ["ganar_musculo", "Ganar músculo"],
  ["fuerza", "Ganar fuerza"],
  ["tonificar", "Tonificar"],
  ["resistencia", "Resistencia"],
  ["movilidad", "Movilidad y flexibilidad"],
  ["salud", "Salud general"],
  ["deporte", "Rendimiento en un deporte"],
] as const;

export const EQUIPMENT = [
  ["gimnasio", "Gimnasio completo"],
  ["mancuernas", "Mancuernas"],
  ["bandas", "Bandas elásticas"],
  ["kettlebell", "Kettlebell"],
  ["barra_dominadas", "Barra de dominadas"],
  ["peso_corporal", "Solo peso corporal"],
] as const;

export type ProfileDefaults = {
  name: string;
  birthDate: string;
  sex: string;
  heightCm: string;
  level: string;
  goals: string[];
  daysPerWeek: string;
  equipment: string[];
  injuries: string;
  unitSystem: "metrico" | "imperial";
};

function Chips({ name, options, defaults, single }: { name: string; options: readonly (readonly [string, string])[]; defaults: string[]; single?: boolean }) {
  const [sel, setSel] = useState<string[]>(defaults);
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([value, label]) => {
        const on = sel.includes(value);
        return (
          <label key={value} className="chip cursor-pointer select-none" data-on={on}>
            <input
              type={single ? "radio" : "checkbox"}
              name={name}
              value={value}
              checked={on}
              onChange={() => setSel(single ? [value] : on ? sel.filter((v) => v !== value) : [...sel, value])}
              className="sr-only"
            />
            {label}
          </label>
        );
      })}
    </div>
  );
}

export function ProfileForm({ mode, defaults }: { mode: "onboarding" | "edit"; defaults: ProfileDefaults }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProfile, undefined);
  const onboarding = mode === "onboarding";
  const [step, setStep] = useState(0);
  const [unit, setUnit] = useState(defaults.unitSystem);
  const steps = ["Sobre ti", "Tu cuerpo", "Tus objetivos", "Tu semana"];
  const show = (i: number) => (!onboarding || step === i ? "" : "hidden");

  return (
    <form
      action={action}
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        // En la bienvenida, Enter o un toque temprano solo avanza de paso
        if (onboarding && step < steps.length - 1) {
          e.preventDefault();
          setStep(step + 1);
        }
      }}
    >
      <input type="hidden" name="mode" value={mode} />

      {onboarding && (
        <div>
          <div className="flex gap-1.5" aria-hidden>
            {steps.map((_, i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-oliva" : "bg-salvia"}`} />
            ))}
          </div>
          <p className="eyebrow mt-5">
            Paso {step + 1} de {steps.length}
          </p>
          <h1 className="mt-2 font-display text-4xl leading-tight tracking-tight">{steps[step]}</h1>
        </div>
      )}

      {/* Paso 1 */}
      <fieldset className={`flex flex-col gap-4 ${show(0)}`}>
        {!onboarding && <legend className="mb-3 font-display text-xl">Sobre ti</legend>}
        <div>
          <label className="label" htmlFor="name">Nombre</label>
          <input id="name" name="name" className="input" defaultValue={defaults.name} required />
        </div>
        <div>
          <label className="label" htmlFor="birthDate">Fecha de nacimiento</label>
          <input id="birthDate" name="birthDate" type="date" className="input" defaultValue={defaults.birthDate} />
        </div>
        <div>
          <span className="label">Sexo</span>
          <Chips
            name="sex"
            single
            defaults={defaults.sex ? [defaults.sex] : []}
            options={[["femenino", "Femenino"], ["masculino", "Masculino"], ["otro", "Otro"], ["prefiero_no_decir", "Prefiero no decir"]]}
          />
        </div>
      </fieldset>

      {/* Paso 2 */}
      <fieldset className={`flex flex-col gap-4 ${show(1)}`}>
        {!onboarding && <legend className="mb-3 font-display text-xl">Tu cuerpo</legend>}
        <div>
          <span className="label">Unidades de peso</span>
          <div className="flex gap-2">
            {(["metrico", "imperial"] as const).map((u) => (
              <label key={u} className="chip cursor-pointer" data-on={unit === u}>
                <input type="radio" name="unitSystem" value={u} checked={unit === u} onChange={() => setUnit(u)} className="sr-only" />
                {u === "metrico" ? "Kilos (kg)" : "Libras (lb)"}
              </label>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="heightCm">Estatura (cm)</label>
            <input id="heightCm" name="heightCm" className="input" inputMode="decimal" placeholder="165" defaultValue={defaults.heightCm} />
          </div>
          {onboarding && (
            <div>
              <label className="label" htmlFor="weight">Peso ({unit === "imperial" ? "lb" : "kg"})</label>
              <input id="weight" name="weight" className="input" inputMode="decimal" placeholder={unit === "imperial" ? "140" : "62"} />
            </div>
          )}
        </div>
        {onboarding && <p className="text-sm text-muted">Tu peso se guarda con fecha para que veas tu progreso. Puedes actualizarlo cuando quieras desde tu perfil.</p>}
      </fieldset>

      {/* Paso 3 */}
      <fieldset className={`flex flex-col gap-5 ${show(2)}`}>
        {!onboarding && <legend className="mb-3 font-display text-xl">Tus objetivos</legend>}
        <div>
          <span className="label">¿Qué quieres lograr? Elige los que quieras</span>
          <Chips name="goals" options={GOALS} defaults={defaults.goals} />
        </div>
        <div>
          <span className="label">Tu experiencia entrenando</span>
          <Chips
            name="level"
            single
            defaults={defaults.level ? [defaults.level] : []}
            options={[["principiante", "Principiante"], ["intermedio", "Intermedio"], ["avanzado", "Avanzado"]]}
          />
        </div>
      </fieldset>

      {/* Paso 4 */}
      <fieldset className={`flex flex-col gap-5 ${show(3)}`}>
        {!onboarding && <legend className="mb-3 font-display text-xl">Tu semana</legend>}
        <div>
          <span className="label">¿Cuántos días a la semana puedes entrenar?</span>
          <Chips name="daysPerWeek" single defaults={defaults.daysPerWeek ? [defaults.daysPerWeek] : []} options={[1, 2, 3, 4, 5, 6, 7].map((n) => [String(n), String(n)] as const)} />
        </div>
        <div>
          <span className="label">¿Con qué equipo cuentas?</span>
          <Chips name="equipment" options={EQUIPMENT} defaults={defaults.equipment} />
        </div>
        <div>
          <label className="label" htmlFor="injuries">Lesiones o limitaciones (opcional)</label>
          <textarea id="injuries" name="injuries" rows={3} className="input" placeholder="Ej. molestia en la rodilla derecha" defaultValue={defaults.injuries} />
        </div>
      </fieldset>

      {state?.error && <p role="alert" className="rounded-xl bg-terracota/10 px-4 py-3 text-sm">{state.error}</p>}
      {state?.ok && <p className="rounded-xl bg-oliva/10 px-4 py-3 text-sm text-oliva">{state.ok}</p>}

      {onboarding ? (
        <div className="flex gap-3">
          {step > 0 && (
            <button type="button" className="btn-ghost" onClick={() => setStep(step - 1)}>
              Atrás
            </button>
          )}
          {step < steps.length - 1 ? (
            <button key="next" type="button" className="btn-oliva flex-1" onClick={() => setStep(step + 1)}>
              Siguiente
            </button>
          ) : (
            <button key="submit" type="submit" className="btn-primary flex-1" disabled={pending}>
              {pending ? "Guardando…" : "Listo, empezar"}
            </button>
          )}
        </div>
      ) : (
        <button className="btn-oliva w-full" disabled={pending}>
          {pending ? "Guardando…" : "Guardar cambios"}
        </button>
      )}
    </form>
  );
}

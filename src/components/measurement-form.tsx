"use client";

import { useActionState, useEffect, useRef } from "react";
import { addMeasurement, type FormState } from "@/app/actions";

export function MeasurementForm({ unit, defaultDate }: { unit: string; defaultDate: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addMeasurement, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);

  const field = (name: string, label: string, ph: string) => (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} inputMode="decimal" className="input num text-lg" placeholder={ph} />
    </div>
  );

  return (
    <form ref={ref} action={action} className="card flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="measuredOn">Fecha</label>
          <input id="measuredOn" name="measuredOn" type="date" className="input" defaultValue={defaultDate} />
        </div>
        {field("weight", `Peso (${unit})`, unit === "lb" ? "140" : "62")}
      </div>
      <details className="group">
        <summary className="cursor-pointer list-none text-sm font-semibold text-oliva">
          <span className="group-open:hidden">+ Agregar medidas corporales</span>
          <span className="hidden group-open:inline">− Medidas corporales</span>
        </summary>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {field("waistCm", "Cintura (cm)", "70")}
          {field("hipCm", "Cadera (cm)", "98")}
          {field("armCm", "Brazo (cm)", "28")}
          {field("thighCm", "Muslo (cm)", "55")}
          {field("bodyFatPct", "% de grasa", "24")}
        </div>
      </details>
      <input name="notes" className="input" placeholder="Nota (opcional)" />
      {state?.error && <p role="alert" className="rounded-xl bg-terracota/10 px-4 py-3 text-sm">{state.error}</p>}
      {state?.ok && <p className="rounded-xl bg-oliva/10 px-4 py-3 text-sm text-oliva">{state.ok}</p>}
      <button className="btn-oliva w-full" disabled={pending}>{pending ? "Guardando…" : "Registrar"}</button>
    </form>
  );
}

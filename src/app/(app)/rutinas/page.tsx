import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getUserPrograms } from "@/lib/queries";
import { formatShort } from "@/lib/dates";
import { activateProgram, deleteProgram } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";

export default async function Rutinas() {
  const user = await requireUser();
  const list = await getUserPrograms(user.id);

  return (
    <main>
      <p className="eyebrow">Tus programas</p>
      <h1 className="mt-2 font-display text-4xl tracking-tight">Rutinas</h1>

      <ul className="mt-6 flex flex-col gap-3">
        {list.map((p) => (
          <li key={p.id} className={`card ${p.active ? "border-oliva" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-xl leading-tight">{p.name}</p>
                <p className="mt-1 text-sm text-muted">
                  {p.startDate ? `Desde el ${formatShort(p.startDate)}` : ""}
                  {p.weeks ? ` · ${p.weeks} semanas` : ""}
                  {p.coachName ? ` · ${p.coachName}` : ""}
                </p>
              </div>
              {p.active && <span className="rounded-full bg-oliva px-2.5 py-1 text-[0.7rem] font-bold uppercase tracking-wide text-crema">Activa</span>}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/rutinas/${p.id}`} className="chip">Editar</Link>
              {!p.active && (
                <form action={activateProgram.bind(null, p.id)}>
                  <button className="chip">Usar esta</button>
                </form>
              )}
              <ConfirmButton action={deleteProgram.bind(null, p.id)} message={`¿Eliminar “${p.name}”? Tus registros de series se conservan.`} className="chip text-terracota">
                Eliminar
              </ConfirmButton>
            </div>
          </li>
        ))}
        {list.length === 0 && <li className="text-muted">Todavía no tienes rutinas.</li>}
      </ul>

      <h2 className="mt-10 font-display text-2xl">Crear una rutina</h2>
      <div className="mt-3 flex flex-col gap-3">
        <Link href="/rutinas/nueva" className="btn-primary w-full">Armarla yo</Link>
        <div className="btn-ghost w-full justify-between opacity-60">Subir PDF o foto de mi entrenadora <span className="text-xs">Pronto</span></div>
        <div className="btn-ghost w-full justify-between opacity-60">Generarla según mis objetivos <span className="text-xs">Pronto</span></div>
      </div>
    </main>
  );
}

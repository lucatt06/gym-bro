import { isNull, or, eq, asc } from "drizzle-orm";
import { db } from "@/db";
import { sports } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { todayISO, isISODate, formatShort } from "@/lib/dates";
import { getSportActivities, getLatestWeightKg } from "@/lib/queries";
import { deleteSportActivity } from "@/app/actions";
import { SportForm } from "@/components/sport-form";
import { ConfirmButton } from "@/components/confirm-button";

export default async function Deportes({ searchParams }: { searchParams: Promise<{ fecha?: string }> }) {
  const user = await requireUser();
  const { fecha } = await searchParams;
  const date = isISODate(fecha) ? fecha : await todayISO();
  const [list, history, weightKg] = await Promise.all([
    db.select().from(sports).where(or(isNull(sports.ownerId), eq(sports.ownerId, user.id))).orderBy(asc(sports.name)),
    getSportActivities(user.id, { limit: 50 }),
    getLatestWeightKg(user.id),
  ]);
  const totalKcal = history.slice(0, 50).reduce((a, h) => a + (h.activity.calories ?? 0), 0);

  return (
    <main>
      <p className="eyebrow">Fuera del gimnasio</p>
      <h1 className="mt-2 font-display text-4xl tracking-tight">Deportes</h1>
      <p className="mt-2 text-muted">Registra cualquier deporte o actividad que hagas aparte de tu rutina.</p>

      <div className="mt-6">
        <SportForm sports={list.map((s) => ({ id: s.id, name: s.name, met: s.met }))} weightKg={weightKg} defaultDate={date} />
      </div>

      <section className="mt-10">
        <div className="flex items-baseline justify-between border-b border-line pb-2">
          <h2 className="font-display text-2xl">Historial</h2>
          {history.length > 0 && <span className="text-sm text-muted">{history.length} {history.length === 1 ? "actividad" : "actividades"} · ~{totalKcal.toLocaleString("es")} kcal</span>}
        </div>
        <ul>
          {history.map(({ activity: a, sport }) => (
            <li key={a.id} className="flex items-center gap-3 border-b border-line py-3.5">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{sport.name}</p>
                <p className="text-sm text-muted">
                  {formatShort(a.date)} · {a.durationMin} min · intensidad {a.intensity}
                  {a.notes ? ` · ${a.notes}` : ""}
                </p>
              </div>
              {a.calories !== null && <span className="num text-lg">{a.calories}<span className="ml-0.5 font-sans text-xs text-muted">kcal</span></span>}
              <ConfirmButton action={deleteSportActivity.bind(null, a.id)} message="¿Eliminar esta actividad?" className="h-8 w-8 rounded-full border border-line text-muted">
                ×
              </ConfirmButton>
            </li>
          ))}
          {history.length === 0 && <li className="py-4 text-muted">Aún no has registrado deportes.</li>}
        </ul>
      </section>
    </main>
  );
}

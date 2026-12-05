import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { todayISO, isISODate, weekDates, formatLong, weekday, WEEKDAY_LETTERS } from "@/lib/dates";
import { getPlanForDate, getSessionForDate, getLastTime, getWeekActivity, getSportActivities } from "@/lib/queries";
import { formatTarget, summarizeSets } from "@/lib/format";

export default async function Hoy({ searchParams }: { searchParams: Promise<{ fecha?: string }> }) {
  const user = await requireUser();
  const u = user.profile.unitSystem;
  const today = await todayISO();
  const { fecha } = await searchParams;
  const date = isISODate(fecha) ? fecha : today;
  const isToday = date === today;

  const week = weekDates(date);
  const [plan, logged, activity, sportsToday] = await Promise.all([
    getPlanForDate(user.id, date),
    getSessionForDate(user.id, date),
    getWeekActivity(user.id, week[0], week[6]),
    getSportActivities(user.id, { date }),
  ]);
  const items = plan.day?.items ?? [];
  const lastTime = await getLastTime(user.id, items.map((i) => i.exercise.id), date);
  const trainingWeekdays = new Set((plan.days ?? []).map((d) => d.weekday));

  const loggedCount = (exerciseId: string) => logged?.logs.filter((l) => l.exerciseId === exerciseId).length ?? 0;
  const anyLogged = (logged?.logs.length ?? 0) > 0;

  return (
    <main>
      <header className="flex items-baseline justify-between">
        <p className="eyebrow">{isToday ? "Hoy · " : ""}{formatLong(date)}</p>
        {plan.weekNumber && plan.program && (
          <span className="text-sm text-muted">
            Semana {plan.weekNumber}
            {plan.program.weeks ? ` de ${plan.program.weeks}` : ""}
          </span>
        )}
      </header>

      <h1 className="mt-2 font-display text-[2.4rem] leading-[1.05] tracking-tight">
        {plan.status === "entrenamiento"
          ? plan.day?.title || "Entrenamiento"
          : plan.status === "descanso"
            ? <>Día de <em className="font-normal text-terracota">descanso</em></>
            : plan.status === "sin_rutina"
              ? <>Hola, {user.name?.split(" ")[0]}</>
              : plan.status === "no_empieza"
                ? "Tu rutina aún no empieza"
                : "Rutina terminada"}
      </h1>

      {/* Semana */}
      <ol className="mt-6 grid grid-cols-7 gap-1.5" aria-label="Esta semana">
        {week.map((d, i) => {
          const sel = d === date;
          const dot = activity.trained.has(d) ? "bg-oliva" : activity.sport.has(d) ? "bg-terracota" : trainingWeekdays.has(weekday(d)) ? "border border-muted/50" : "";
          return (
            <li key={d}>
              <Link
                href={d === today ? "/hoy" : `/hoy?fecha=${d}`}
                className={`flex flex-col items-center rounded-2xl py-2 text-sm ${sel ? "bg-oliva text-crema" : d === today ? "ring-1 ring-oliva" : ""}`}
              >
                <span className={sel ? "opacity-80" : "text-muted"}>{WEEKDAY_LETTERS[i]}</span>
                <span className="num text-lg">{Number(d.slice(8))}</span>
                <span className={`mt-1 h-1.5 w-1.5 rounded-full ${dot} ${sel && dot ? "!bg-crema/70 !border-0" : ""}`} />
              </Link>
            </li>
          );
        })}
      </ol>

      {/* Sin rutina: las 3 formas de crearla */}
      {plan.status === "sin_rutina" && (
        <section className="mt-8">
          <p className="text-muted">Aún no tienes una rutina. ¿Cómo quieres empezar?</p>
          <div className="mt-4 flex flex-col gap-3">
            <Link href="/rutinas/nueva" className="card flex items-center gap-4 border-oliva">
              <span className="num grid h-11 w-11 place-items-center rounded-full bg-oliva text-xl text-crema">1</span>
              <span className="flex-1">
                <span className="block font-semibold">Armarla yo</span>
                <span className="text-sm text-muted">Elige ejercicios, series y repeticiones</span>
              </span>
              <span aria-hidden className="text-oliva">→</span>
            </Link>
            {[
              ["2", "Subir la rutina de mi entrenador(a)", "PDF o foto", "/rutinas/importar", "bg-terracota text-crema", "text-terracota"],
              ["3", "Generarla automáticamente", "Según tus objetivos", "/rutinas/generar", "bg-caoba text-crema", "text-caoba"],
            ].map(([n, t, s, href, badge, arrow]) => (
              <Link key={n} href={href} className="card flex items-center gap-4">
                <span className={`num grid h-11 w-11 place-items-center rounded-full text-xl ${badge}`}>{n}</span>
                <span className="flex-1">
                  <span className="block font-semibold">{t}</span>
                  <span className="text-sm text-muted">{s}</span>
                </span>
                <span aria-hidden className={arrow}>→</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Rutina del día */}
      {plan.status === "entrenamiento" && (
        <section className="mt-8">
          <div className="flex items-baseline justify-between border-b border-line pb-2">
            <h2 className="font-display text-xl">Rutina</h2>
            <span className="text-sm text-muted">{items.length} ejercicios</span>
          </div>
          <ul>
            {items.map(({ pe, exercise }, i) => {
              const t = formatTarget(pe, exercise.trackingMode, u);
              const last = lastTime.get(exercise.id);
              const done = loggedCount(exercise.id);
              const total = Math.max(pe.targetSets ?? 1, done);
              return (
                <li key={pe.id} className="flex items-center gap-4 border-b border-line py-4">
                  <span className="num w-6 text-2xl text-muted">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">{exercise.name}</p>
                    <p className="text-sm text-muted">
                      {last ? <>La última vez: <span className="text-foreground">{summarizeSets(last.sets, exercise.trackingMode, u)}</span></> : "Primera vez"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="num text-lg leading-none">{t.main}</p>
                    {t.weight && <p className="mt-1 text-xs text-muted">{t.weight}</p>}
                    <div className="mt-2 flex justify-end gap-1" aria-label={`${done} de ${total} series`}>
                      {Array.from({ length: total }).map((_, s) => (
                        <span key={s} className={`h-2 w-3.5 rounded-full ${s < done ? "bg-terracota" : "bg-salvia"}`} />
                      ))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {plan.status === "descanso" && (
        <p className="mt-6 text-muted">Hoy no hay entrenamiento en tu rutina. Si hiciste algún deporte, regístralo.</p>
      )}
      {plan.status === "no_empieza" && plan.program && (
        <p className="mt-6 text-muted">“{plan.program.name}” empieza el {plan.program.startDate}.</p>
      )}

      {/* Deportes del día */}
      {sportsToday.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-xl">Deportes</h2>
          <ul className="mt-2">
            {sportsToday.map(({ activity: a, sport }) => (
              <li key={a.id} className="flex items-center justify-between border-b border-line py-3">
                <span className="font-semibold">{sport.name}</span>
                <span className="text-sm text-muted">
                  {a.durationMin} min{a.calories ? ` · ~${a.calories} kcal` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {logged?.session.notes && (
        <p className="mt-6 rounded-2xl bg-salvia/60 p-4 text-sm"><span className="font-semibold">Notas: </span>{logged.session.notes}</p>
      )}

      {/* Acciones */}
      <div className="mt-8 flex flex-col gap-3">
        {plan.status === "entrenamiento" && (
          <Link href={`/entrenar?fecha=${date}`} className="btn-primary w-full text-lg">
            {anyLogged ? "Ver / editar registro" : isToday ? "Empezar entrenamiento" : "Registrar este día"}
          </Link>
        )}
        <Link href={`/deportes?fecha=${date}`} className="btn-ghost w-full">
          + Registrar un deporte
        </Link>
      </div>
    </main>
  );
}

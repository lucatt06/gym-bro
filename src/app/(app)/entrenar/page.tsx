import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { todayISO, isISODate, formatLong } from "@/lib/dates";
import { getPlanForDate, getSessionForDate, getLastTime, type SetLog } from "@/lib/queries";
import { summarizeSets } from "@/lib/format";
import { fromKg, weightUnit } from "@/lib/units";
import { WorkoutLogger, type SetValues } from "@/components/workout-logger";

export default async function Entrenar({ searchParams }: { searchParams: Promise<{ fecha?: string }> }) {
  const user = await requireUser();
  const u = user.profile.unitSystem;
  const { fecha } = await searchParams;
  const date = isISODate(fecha) ? fecha : await todayISO();

  const plan = await getPlanForDate(user.id, date);
  if (plan.status !== "entrenamiento" || !plan.day) redirect(`/hoy?fecha=${date}`);
  const items = plan.day.items;

  const [logged, lastTime] = await Promise.all([
    getSessionForDate(user.id, date),
    getLastTime(user.id, items.map((i) => i.exercise.id), date),
  ]);

  const toValues = (l: SetLog, mode: string): SetValues => ({
    reps: l.reps?.toString() ?? "",
    weight: fromKg(l.weightKg, u)?.toString() ?? "",
    seconds: l.seconds === null ? "" : mode === "distancia_tiempo" ? String(Math.round(l.seconds / 60)) : String(l.seconds),
    distanceKm: l.distanceM === null ? "" : String(l.distanceM / 1000),
  });

  const initial: Record<string, { sets: SetValues[]; notes: string }> = {};
  for (const { exercise } of items) {
    const logs = logged?.logs.filter((l) => l.exerciseId === exercise.id) ?? [];
    if (logs.length) initial[exercise.id] = { sets: logs.map((l) => toValues(l, exercise.trackingMode)), notes: logs.find((l) => l.notes)?.notes ?? "" };
  }

  return (
    <WorkoutLogger
      date={date}
      dateLabel={formatLong(date)}
      title={plan.day.title || "Entrenamiento"}
      programDayId={plan.day.id}
      unit={weightUnit(u)}
      initial={initial}
      sessionNotes={logged?.session.notes ?? ""}
      feeling={logged?.session.feeling ?? null}
      exercises={items.map(({ pe, exercise }) => {
        const last = lastTime.get(exercise.id);
        return {
          programExerciseId: pe.id,
          exerciseId: exercise.id,
          name: exercise.name,
          mode: exercise.trackingMode,
          targetSets: pe.targetSets,
          targetReps: pe.targetReps,
          targetWeight: fromKg(pe.targetWeightKg, u),
          targetSeconds: pe.targetSeconds,
          restSeconds: pe.restSeconds,
          coachNotes: pe.notes,
          lastSummary: last ? summarizeSets(last.sets, exercise.trackingMode, u) : null,
          lastSets: last ? last.sets.map((l) => toValues(l, exercise.trackingMode)) : [],
        };
      })}
    />
  );
}

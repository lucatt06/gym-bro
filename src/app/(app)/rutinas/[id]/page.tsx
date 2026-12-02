import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { programs } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { getExerciseLibrary, getProgramDays } from "@/lib/queries";
import { fromKg, weightUnit } from "@/lib/units";
import { ProgramBuilder } from "@/components/program-builder";

export default async function EditarRutina({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [program] = await db.select().from(programs).where(and(eq(programs.id, id), eq(programs.userId, user.id)));
  if (!program) notFound();
  const [library, days] = await Promise.all([getExerciseLibrary(user.id), getProgramDays(program.id)]);
  const u = user.profile.unitSystem;
  const s = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));

  return (
    <ProgramBuilder
      library={library}
      unit={weightUnit(u)}
      initial={{
        id: program.id,
        name: program.name,
        startDate: program.startDate ?? "",
        weeks: s(program.weeks),
        coachName: program.coachName ?? "",
        notes: program.notes ?? "",
        days: days.map((d) => ({
          weekday: d.weekday,
          title: d.title ?? "",
          items: d.items.map(({ pe, exercise }) => ({
            key: pe.id,
            exerciseId: pe.exerciseId,
            targetSets: s(pe.targetSets),
            targetReps: pe.targetReps ?? "",
            targetWeight: s(fromKg(pe.targetWeightKg, u)),
            targetSeconds: exercise.trackingMode === "distancia_tiempo" && pe.targetSeconds ? String(Math.round(pe.targetSeconds / 60)) : s(pe.targetSeconds),
            restSeconds: s(pe.restSeconds),
            notes: pe.notes ?? "",
          })),
        })),
      }}
    />
  );
}

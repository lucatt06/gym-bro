import { requireUser } from "@/lib/auth";
import { todayISO } from "@/lib/dates";
import { getExerciseLibrary } from "@/lib/queries";
import { weightUnit } from "@/lib/units";
import { ProgramBuilder } from "@/components/program-builder";

export default async function NuevaRutina() {
  const user = await requireUser();
  const library = await getExerciseLibrary(user.id);
  return (
    <ProgramBuilder
      library={library}
      unit={weightUnit(user.profile.unitSystem)}
      initial={{ name: "", startDate: await todayISO(), weeks: "", coachName: "", notes: "", days: [] }}
    />
  );
}

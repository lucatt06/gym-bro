import { requireUser } from "@/lib/auth";
import { getExerciseLibrary } from "@/lib/queries";
import { weightUnit } from "@/lib/units";
import { GenerateFlow } from "@/components/ai-flows";

export default async function Generar() {
  const user = await requireUser();
  const library = await getExerciseLibrary(user.id);
  const p = user.profile;
  return (
    <GenerateFlow
      library={library}
      unit={weightUnit(p.unitSystem)}
      profile={{ goals: p.goals, equipment: p.equipment, level: p.level, daysPerWeek: p.daysPerWeek, injuries: p.injuries }}
    />
  );
}

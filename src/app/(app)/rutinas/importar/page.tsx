import { requireUser } from "@/lib/auth";
import { getExerciseLibrary } from "@/lib/queries";
import { weightUnit } from "@/lib/units";
import { ImportFlow } from "@/components/ai-flows";

export default async function Importar() {
  const user = await requireUser();
  const library = await getExerciseLibrary(user.id);
  return <ImportFlow library={library} unit={weightUnit(user.profile.unitSystem)} daysPerWeek={user.profile.daysPerWeek} />;
}

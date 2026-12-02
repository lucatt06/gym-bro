import { fromKg, weightUnit, type UnitSystem } from "./units";

type Mode = "reps_peso" | "reps" | "tiempo" | "reps_por_lado" | "tiempo_por_lado" | "distancia_tiempo";

export const MODE_LABELS: Record<Mode, string> = {
  reps_peso: "Repeticiones + peso",
  reps: "Solo repeticiones",
  tiempo: "Tiempo",
  reps_por_lado: "Repeticiones por lado",
  tiempo_por_lado: "Tiempo por lado",
  distancia_tiempo: "Distancia + tiempo",
};

export const CATEGORY_LABELS: Record<string, string> = {
  fuerza: "Fuerza",
  movilidad: "Movilidad",
  flexibilidad: "Flexibilidad",
  equilibrio_coordinacion: "Equilibrio y coordinación",
  pliometria: "Pliometría",
  cardio: "Cardio",
};

const usesTime = (m: Mode) => m === "tiempo" || m === "tiempo_por_lado";

export function formatTarget(
  pe: { targetSets: number | null; targetReps: string | null; targetSeconds: number | null; targetWeightKg: number | null },
  mode: Mode,
  u: UnitSystem,
) {
  const side = mode.endsWith("por_lado") ? " c/lado" : "";
  let main = "";
  if (mode === "distancia_tiempo") main = pe.targetSeconds ? `${Math.round(pe.targetSeconds / 60)} min` : "";
  else if (usesTime(mode)) main = `${pe.targetSets ?? 1} × ${pe.targetSeconds ?? "?"} s${side}`;
  else main = `${pe.targetSets ?? "?"} × ${pe.targetReps ?? "?"}${side}`;
  const w = fromKg(pe.targetWeightKg, u);
  return { main, weight: w !== null ? `${w.toLocaleString("es")} ${weightUnit(u)}` : null };
}

type LoggedSet = { reps: number | null; weightKg: number | null; seconds: number | null; distanceM: number | null };

export function summarizeSets(sets: LoggedSet[], mode: Mode, u: UnitSystem) {
  if (!sets.length) return "";
  if (mode === "distancia_tiempo") {
    const km = sets.reduce((a, s) => a + (s.distanceM ?? 0), 0) / 1000;
    const min = Math.round(sets.reduce((a, s) => a + (s.seconds ?? 0), 0) / 60);
    return [km ? `${km.toLocaleString("es", { maximumFractionDigits: 2 })} km` : "", min ? `${min} min` : ""].filter(Boolean).join(" · ");
  }
  const vals = sets.map((s) => (usesTime(mode) ? s.seconds : s.reps));
  const same = vals.every((v) => v === vals[0]);
  const core = same ? `${sets.length} × ${vals[0] ?? "–"}${usesTime(mode) ? " s" : ""}` : vals.map((v) => v ?? "–").join(" / ");
  const weights = sets.map((s) => fromKg(s.weightKg, u)).filter((w): w is number => w !== null);
  if (!weights.length) return core;
  const max = Math.max(...weights);
  return `${core} · ${max.toLocaleString("es")} ${weightUnit(u)}`;
}

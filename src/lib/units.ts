export type UnitSystem = "metrico" | "imperial";
const LB = 0.45359237;

export const weightUnit = (u: UnitSystem) => (u === "imperial" ? "lb" : "kg");

/** kg guardados → número en la unidad del usuario. step 0.5 para pesas, 0.1 para peso corporal */
export function fromKg(kg: number | null | undefined, u: UnitSystem, step = 0.5) {
  if (kg === null || kg === undefined) return null;
  const v = u === "imperial" ? kg / LB : kg;
  return Number((Math.round(v / step) * step).toFixed(1));
}

export const fromKgBody = (kg: number | null | undefined, u: UnitSystem) => fromKg(kg, u, 0.1);

export function fmtWeight(kg: number | null | undefined, u: UnitSystem) {
  const v = fromKg(kg, u);
  return v === null ? "" : `${v.toLocaleString("es")} ${weightUnit(u)}`;
}

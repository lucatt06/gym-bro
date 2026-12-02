/** calorías ≈ MET × peso (kg) × horas */
export function estimateCalories(met: number, weightKg: number, durationMin: number): number {
  return Math.round(met * weightKg * (durationMin / 60));
}

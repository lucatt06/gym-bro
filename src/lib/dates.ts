import { cookies } from "next/headers";

/** Zona horaria del dispositivo (cookie que pone el navegador), por defecto Bogotá. */
export async function userTimeZone() {
  const tz = (await cookies()).get("tz")?.value;
  try {
    if (tz) {
      new Intl.DateTimeFormat("es", { timeZone: tz });
      return tz;
    }
  } catch {}
  return "America/Bogota";
}

/** Fecha de hoy como YYYY-MM-DD en la zona del usuario */
export async function todayISO() {
  const tz = await userTimeZone();
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
}

export const isISODate = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));

/** Trabajamos fechas como mediodía UTC para evitar saltos por zona horaria */
const at = (iso: string) => new Date(`${iso}T12:00:00Z`);
export const toISO = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(iso: string, n: number) {
  const d = at(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toISO(d);
}

/** 1 = lunes … 7 = domingo */
export function weekday(iso: string) {
  const d = at(iso).getUTCDay();
  return d === 0 ? 7 : d;
}

export function weekDates(iso: string) {
  const monday = addDays(iso, 1 - weekday(iso));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export const daysBetween = (a: string, b: string) => Math.round((at(b).getTime() - at(a).getTime()) / 864e5);

export function formatLong(iso: string) {
  return new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" }).format(at(iso));
}

export function formatShort(iso: string) {
  return new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(at(iso));
}

export const WEEKDAY_LETTERS = ["L", "M", "M", "J", "V", "S", "D"];
export const WEEKDAY_NAMES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export function ageFrom(birthDate: string | null, today: string) {
  if (!birthDate) return null;
  const [y, m, d] = birthDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

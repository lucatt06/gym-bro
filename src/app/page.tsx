import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { Logo } from "@/components/logo";

export default async function Bienvenida() {
  if (await getUser()) redirect("/hoy");

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col overflow-hidden px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-[max(env(safe-area-inset-top),1.5rem)]">
      {/* Forma decorativa: un disco de pesa recortado en la esquina */}
      <div aria-hidden className="pointer-events-none absolute -right-28 top-24 h-72 w-72 rounded-full border-[28px] border-oliva/90">
        <div className="absolute inset-[38%] rounded-full bg-terracota" />
      </div>

      <header className="relative flex items-center gap-2.5">
        <Logo className="h-9 w-9" />
        <span className="font-display text-xl font-semibold tracking-tight">Gym Bro</span>
      </header>

      <section className="relative mt-auto pt-56">
        <p className="eyebrow">Tu cuaderno de entrenamiento</p>
        <h1 className="mt-3 font-display text-[3.1rem] leading-[0.98] tracking-tight">
          Cada serie
          <br />
          <em className="font-normal text-terracota">cuenta.</em>
        </h1>
        <p className="mt-5 max-w-[22rem] text-[1.05rem] leading-relaxed text-muted">
          Sube la rutina de tu entrenadora o ármala tú. Anota tus series, repeticiones y peso, y mira cómo avanzas semana a
          semana.
        </p>

        {/* Mini página de cuaderno: muestra cómo se registra */}
        <div className="mt-8 -rotate-1 rounded-2xl border border-line bg-surface p-4 shadow-[0_18px_40px_-28px_var(--caoba)]">
          <div className="flex items-baseline justify-between">
            <p className="font-semibold">Hip thrust</p>
            <p className="text-xs text-muted">La última vez: 4 × 10 · 55 kg</p>
          </div>
          <ul className="mt-3 space-y-1.5 text-sm">
            {[
              ["1", "10", "60", true],
              ["2", "10", "60", true],
              ["3", "9", "60", false],
            ].map(([n, r, w, done]) => (
              <li key={n as string} className="grid grid-cols-[2rem_1fr_1fr_1.5rem] items-center">
                <span className="num text-muted">{n}</span>
                <span>
                  <span className="num text-base">{r}</span> reps
                </span>
                <span>
                  <span className="num text-base">{w}</span> kg
                </span>
                <span
                  className={`h-5 w-5 rounded-full border-2 ${done ? "border-oliva bg-oliva" : "border-line"}`}
                  aria-label={done ? "hecha" : "pendiente"}
                />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="relative mt-10 flex flex-col gap-3">
        <Link href="/registro" className="btn-primary w-full text-lg">
          Crear mi cuenta
        </Link>
        <Link href="/entrar" className="btn-ghost w-full">
          Ya tengo cuenta
        </Link>
      </div>
    </main>
  );
}

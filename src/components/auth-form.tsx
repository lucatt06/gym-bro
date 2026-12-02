"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signup, login, type FormState } from "@/app/actions";
import { Logo } from "./logo";

export function AuthForm({ mode }: { mode: "registro" | "entrar" }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === "registro" ? signup : login, undefined);
  const isSignup = mode === "registro";

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-8 pt-[max(env(safe-area-inset-top),1.5rem)]">
      <Link href="/" className="flex items-center gap-2 self-start text-sm text-muted">
        <span aria-hidden>←</span> Volver
      </Link>

      <div className="mt-10">
        <Logo className="h-12 w-12" />
        <h1 className="mt-6 font-display text-4xl leading-tight tracking-tight">
          {isSignup ? (
            <>
              Empecemos <em className="font-normal text-terracota">bien.</em>
            </>
          ) : (
            <>
              Qué bueno <em className="font-normal text-terracota">verte.</em>
            </>
          )}
        </h1>
        <p className="mt-2 text-muted">
          {isSignup ? "Crea tu cuenta para guardar tus rutinas y tu progreso." : "Inicia sesión para seguir entrenando."}
        </p>
      </div>

      <form action={action} className="mt-8 flex flex-col gap-4">
        {isSignup && (
          <div>
            <label className="label" htmlFor="name">
              Tu nombre
            </label>
            <input id="name" name="name" className="input" autoComplete="given-name" required />
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">
            Correo
          </label>
          <input id="email" name="email" type="email" className="input" autoComplete="email" inputMode="email" required />
        </div>
        <div>
          <label className="label" htmlFor="password">
            Contraseña
          </label>
          <input
            id="password"
            name="password"
            type="password"
            className="input"
            autoComplete={isSignup ? "new-password" : "current-password"}
            minLength={isSignup ? 8 : undefined}
            required
          />
          {isSignup && <p className="mt-1.5 text-xs text-muted">Mínimo 8 caracteres.</p>}
        </div>

        {state?.error && (
          <p role="alert" className="rounded-xl bg-terracota/10 px-4 py-3 text-sm text-caoba dark:text-crema">
            {state.error}
          </p>
        )}

        <button className="btn-primary mt-2 w-full text-lg" disabled={pending}>
          {pending ? "Un momento…" : isSignup ? "Crear cuenta" : "Entrar"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {isSignup ? "¿Ya tienes cuenta? " : "¿Primera vez aquí? "}
        <Link href={isSignup ? "/entrar" : "/registro"} className="font-semibold text-oliva underline-offset-4 hover:underline">
          {isSignup ? "Inicia sesión" : "Crea tu cuenta"}
        </Link>
      </p>
    </main>
  );
}

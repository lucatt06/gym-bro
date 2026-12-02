// Pantalla "Hoy" con datos de ejemplo: muestra la dirección visual.
// Se conectará a la base de datos en la siguiente etapa.

const week = [
  { d: "L", n: 30, done: true },
  { d: "M", n: 1, done: true },
  { d: "M", n: 2, today: true },
  { d: "J", n: 3 },
  { d: "V", n: 4, sport: true },
  { d: "S", n: 5 },
  { d: "D", n: 6 },
];

const plan = [
  { name: "Sentadilla búlgara", target: "4 × 12", last: "3 × 12 · 10 kg", done: 2, sets: 4 },
  { name: "Hip thrust", target: "4 × 10", last: "4 × 10 · 60 kg", done: 0, sets: 4 },
  { name: "Peso muerto rumano", target: "3 × 12", last: "3 × 12 · 30 kg", done: 0, sets: 3 },
  { name: "Abducción en máquina", target: "3 × 15", last: "3 × 15 · 35 kg", done: 0, sets: 3 },
  { name: "Plancha", target: "3 × 45 s", last: "3 × 40 s", done: 0, sets: 3 },
];

export default function Hoy() {
  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pb-28 pt-[max(env(safe-area-inset-top),1.5rem)]">
      <header className="flex items-baseline justify-between">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-oliva">Miércoles 2 dic</p>
        <span className="text-sm text-muted">Semana 3 de 8</span>
      </header>

      <h1 className="mt-2 font-display text-[2.6rem] leading-[1.05] tracking-tight">
        Pierna <em className="font-normal text-terracota">&</em> glúteo
      </h1>

      <ol className="mt-6 grid grid-cols-7 gap-1.5" aria-label="Esta semana">
        {week.map((day, i) => (
          <li
            key={i}
            className={`flex flex-col items-center rounded-2xl py-2 text-sm ${
              day.today ? "bg-oliva text-crema" : "text-foreground"
            }`}
          >
            <span className={day.today ? "opacity-80" : "text-muted"}>{day.d}</span>
            <span className="num text-lg">{day.n}</span>
            <span
              className={`mt-1 h-1.5 w-1.5 rounded-full ${
                day.done ? "bg-oliva" : day.sport ? "bg-terracota" : "bg-transparent"
              } ${day.today ? "bg-crema/60" : ""}`}
            />
          </li>
        ))}
      </ol>

      <section className="mt-8">
        <div className="flex items-baseline justify-between border-b border-line pb-2">
          <h2 className="font-display text-xl">Rutina</h2>
          <span className="text-sm text-muted">5 ejercicios · ~55 min</span>
        </div>

        <ul>
          {plan.map((ex, i) => (
            <li key={ex.name} className="flex items-center gap-4 border-b border-line py-4">
              <span className="num w-6 text-2xl text-muted">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{ex.name}</p>
                <p className="text-sm text-muted">
                  La última vez: <span className="text-foreground">{ex.last}</span>
                </p>
              </div>
              <div className="text-right">
                <p className="num text-lg leading-none">{ex.target}</p>
                <div className="mt-2 flex justify-end gap-1" aria-label={`${ex.done} de ${ex.sets} series`}>
                  {Array.from({ length: ex.sets }).map((_, s) => (
                    <span
                      key={s}
                      className={`h-2 w-4 rounded-full ${s < ex.done ? "bg-terracota" : "bg-salvia"}`}
                    />
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="fixed inset-x-0 bottom-0 bg-gradient-to-t from-background via-background to-transparent px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-6">
        <button className="mx-auto block w-full max-w-md rounded-full bg-terracota py-4 text-lg font-semibold text-crema shadow-[0_8px_24px_-12px_var(--caoba)] active:scale-[0.99]">
          Continuar entrenamiento
        </button>
      </div>
    </main>
  );
}

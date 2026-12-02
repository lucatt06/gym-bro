import { requireUser } from "@/lib/auth";
import { todayISO, ageFrom, formatShort } from "@/lib/dates";
import { getMeasurements } from "@/lib/queries";
import { fromKgBody as fromKg, weightUnit } from "@/lib/units";
import { deleteMeasurement, logout } from "@/app/actions";
import { ProfileForm } from "@/components/profile-form";
import { MeasurementForm } from "@/components/measurement-form";
import { ConfirmButton } from "@/components/confirm-button";

function WeightChart({ points, unit }: { points: { date: string; v: number }[]; unit: string }) {
  if (points.length < 2) {
    return <p className="text-sm text-muted">Registra tu peso al menos dos veces para ver tu evolución.</p>;
  }
  const W = 320, H = 120, P = 8;
  const vs = points.map((p) => p.v);
  const min = Math.min(...vs), max = Math.max(...vs);
  const span = max - min || 1;
  const xy = points.map((p, i) => [P + (i / (points.length - 1)) * (W - 2 * P), P + (1 - (p.v - min) / span) * (H - 2 * P)] as const);
  const d = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const diff = vs[vs.length - 1] - vs[0];
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Peso de ${vs[0]} a ${vs[vs.length - 1]} ${unit}`}>
        <path d={`${d} L${xy[xy.length - 1][0]},${H} L${xy[0][0]},${H} Z`} fill="var(--oliva)" opacity="0.1" />
        <path d={d} fill="none" stroke="var(--oliva)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {xy.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i === xy.length - 1 ? 4.5 : 2.5} fill={i === xy.length - 1 ? "var(--terracota)" : "var(--oliva)"} />
        ))}
      </svg>
      <figcaption className="mt-2 flex justify-between text-xs text-muted">
        <span>{formatShort(points[0].date)}</span>
        <span className="font-semibold text-foreground">
          {diff > 0 ? "+" : ""}{diff.toLocaleString("es", { maximumFractionDigits: 1 })} {unit}
        </span>
        <span>{formatShort(points[points.length - 1].date)}</span>
      </figcaption>
    </figure>
  );
}

export default async function Perfil() {
  const user = await requireUser();
  const p = user.profile;
  const u = p.unitSystem;
  const unit = weightUnit(u);
  const today = await todayISO();
  const measurements = await getMeasurements(user.id);
  const latestKg = measurements.find((m) => m.weightKg !== null)?.weightKg ?? null;
  const age = ageFrom(p.birthDate, today);
  const bmi = latestKg && p.heightCm ? latestKg / (p.heightCm / 100) ** 2 : null;
  const weightPoints = measurements
    .filter((m) => m.weightKg !== null)
    .map((m) => ({ date: m.measuredOn, v: fromKg(m.weightKg, u)! }))
    .reverse();

  const stats = [
    ["Edad", age !== null ? `${age}` : "—", "años"],
    ["Estatura", p.heightCm ? p.heightCm.toLocaleString("es") : "—", "cm"],
    ["Peso", latestKg ? `${fromKg(latestKg, u)?.toLocaleString("es")}` : "—", unit],
    ["IMC", bmi ? bmi.toLocaleString("es", { maximumFractionDigits: 1 }) : "—", ""],
  ];

  return (
    <main>
      <p className="eyebrow">Tu perfil</p>
      <h1 className="mt-2 font-display text-4xl tracking-tight">{user.name}</h1>
      <p className="text-sm text-muted">{user.email}</p>

      <dl className="mt-6 grid grid-cols-4 gap-2">
        {stats.map(([k, v, s]) => (
          <div key={k} className="rounded-2xl bg-surface px-2 py-3 text-center ring-1 ring-line">
            <dt className="text-[0.68rem] font-bold uppercase tracking-wider text-muted">{k}</dt>
            <dd className="num mt-1 text-2xl leading-none">{v}</dd>
            <dd className="mt-0.5 text-[0.7rem] text-muted">{s}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-8">
        <h2 className="font-display text-2xl">Progreso de peso</h2>
        <div className="card mt-3">
          <WeightChart points={weightPoints} unit={unit} />
        </div>
      </section>

      <section className="mt-8">
        <h2 className="font-display text-2xl">Registrar peso y medidas</h2>
        <div className="mt-3">
          <MeasurementForm unit={unit} defaultDate={today} />
        </div>
      </section>

      {measurements.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-2xl">Historial</h2>
          <ul className="mt-2">
            {measurements.map((m) => {
              const parts = [
                m.weightKg !== null && `${fromKg(m.weightKg, u)?.toLocaleString("es")} ${unit}`,
                m.waistCm && `cintura ${m.waistCm}`,
                m.hipCm && `cadera ${m.hipCm}`,
                m.armCm && `brazo ${m.armCm}`,
                m.thighCm && `muslo ${m.thighCm}`,
                m.bodyFatPct && `${m.bodyFatPct}% grasa`,
              ].filter(Boolean);
              return (
                <li key={m.id} className="flex items-center gap-3 border-b border-line py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-muted">{formatShort(m.measuredOn)}</p>
                    <p className="font-semibold">{parts.join(" · ")}</p>
                    {m.notes && <p className="text-sm text-muted">{m.notes}</p>}
                  </div>
                  <ConfirmButton action={deleteMeasurement.bind(null, m.id)} message="¿Eliminar este registro?" className="h-8 w-8 rounded-full border border-line text-muted">×</ConfirmButton>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="mb-4 font-display text-2xl">Mis datos</h2>
        <ProfileForm
          mode="edit"
          defaults={{
            name: user.name ?? "",
            birthDate: p.birthDate ?? "",
            sex: p.sex ?? "",
            heightCm: p.heightCm ? String(p.heightCm) : "",
            level: p.level ?? "",
            goals: p.goals,
            daysPerWeek: p.daysPerWeek ? String(p.daysPerWeek) : "",
            equipment: p.equipment,
            injuries: p.injuries ?? "",
            unitSystem: u,
          }}
        />
      </section>

      <form action={logout} className="mt-10">
        <button className="btn-ghost w-full">Cerrar sesión</button>
      </form>
    </main>
  );
}

// Aplica migraciones y siembra ejercicios y deportes (idempotente).
// Se ejecuta antes de cada despliegue en Railway (preDeployCommand).
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { exercises, sports } from "./seed-data.mjs";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Falta DATABASE_URL");

const sql = postgres(url, { max: 1, onnotice: () => {} });
await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });

for (const [slug, name, category, mode, muscles, equipment] of exercises) {
  await sql`
    insert into exercises (slug, name, category, tracking_mode, primary_muscles, equipment)
    values (${slug}, ${name}, ${category}, ${mode}, ${sql.array(muscles)}, ${equipment})
    on conflict (slug) do update set
      name = excluded.name, category = excluded.category,
      tracking_mode = excluded.tracking_mode,
      primary_muscles = excluded.primary_muscles, equipment = excluded.equipment`;
}

for (const [slug, name, baja, media, alta] of sports) {
  await sql`
    insert into sports (slug, name, met) values (${slug}, ${name}, ${JSON.stringify({ baja, media, alta })}::jsonb)
    on conflict (slug) do update set name = excluded.name, met = excluded.met`;
}

console.log(`Migración lista · ${exercises.length} ejercicios · ${sports.length} deportes`);
await sql.end();

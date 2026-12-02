import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

// Railway usa esta ruta para verificar cada despliegue: falla si la base de datos
// no responde o si las migraciones no crearon las tablas con sus datos iniciales.
export async function GET() {
  try {
    const [row] = await db.execute<{ n: number }>(sql`select count(*)::int as n from exercises where owner_id is null`);
    if (!row || row.n === 0) return Response.json({ ok: false, error: "sin ejercicios" }, { status: 503 });
    return Response.json({ ok: true, exercises: row.n });
  } catch {
    return Response.json({ ok: false, error: "base de datos no disponible" }, { status: 503 });
  }
}

# Gym Bro

App web instalable (PWA) para ver tu rutina del día, registrar series, repeticiones y peso, llevar tu perfil y progreso, y registrar deportes.

## Stack
- Next.js 15 + TypeScript + Tailwind CSS 4
- PostgreSQL + Drizzle ORM
- Railway (app, Postgres y bucket de archivos)

## Desarrollo
```bash
npm install
cp .env.example .env   # agrega DATABASE_URL
npm run dev
```

Base de datos:
```bash
npm run db:generate   # genera migraciones desde src/db/schema.ts
npm run db:migrate    # aplica migraciones
```

## Diseño
Paleta: crema `#F3EDE0` (fondo), verde oliva `#5F6638` (principal), terracota `#C0603C` (acción), caoba `#5A2418` (texto / modo oscuro).
Tipografías: Fraunces (títulos y números) y Manrope (texto).

## Hoja de ruta
1. MVP: login, perfil con historial de peso y medidas, base de ejercicios, programa manual, calendario, registro de series, temporizador, PWA
2. Registro de deportes con estimado de calorías e importación de PDF con IA
3. Generación de rutinas con IA
4. Progreso: gráficas, récords, compartir con la entrenadora, notificaciones
5. Ejercicios de movilidad, flexibilidad, equilibrio y pliometría

import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  real,
  boolean,
  date,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

/* ───────────── Enums ───────────── */

export const sexEnum = pgEnum("sex", ["femenino", "masculino", "otro", "prefiero_no_decir"]);
export const levelEnum = pgEnum("level", ["principiante", "intermedio", "avanzado"]);
export const unitSystemEnum = pgEnum("unit_system", ["metrico", "imperial"]);

export const exerciseCategoryEnum = pgEnum("exercise_category", [
  "fuerza",
  "movilidad",
  "flexibilidad",
  "equilibrio_coordinacion",
  "pliometria",
  "cardio",
]);

/** Define qué campos se muestran al registrar una serie */
export const trackingModeEnum = pgEnum("tracking_mode", [
  "reps_peso", // sentadilla: reps + kg
  "reps", // burpees: solo reps
  "tiempo", // plancha: segundos
  "reps_por_lado", // zancada unilateral
  "tiempo_por_lado", // equilibrio en una pierna
  "distancia_tiempo", // correr, remo
]);

export const programSourceEnum = pgEnum("program_source", ["manual", "pdf", "generado"]);
export const intensityEnum = pgEnum("intensity", ["baja", "media", "alta"]);

/* ───────────── Usuarios y perfil ───────────── */

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name"),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // hash del token de la cookie
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/** Datos que cambian poco. Peso y medidas van en body_measurements (historial). */
export const profiles = pgTable("profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  birthDate: date("birth_date"),
  sex: sexEnum("sex"),
  heightCm: real("height_cm"),
  level: levelEnum("level"),
  goals: text("goals").array().notNull().default([]),
  daysPerWeek: integer("days_per_week"),
  equipment: text("equipment").array().notNull().default([]),
  injuries: text("injuries"),
  unitSystem: unitSystemEnum("unit_system").notNull().default("metrico"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const bodyMeasurements = pgTable(
  "body_measurements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    measuredOn: date("measured_on").notNull(),
    weightKg: real("weight_kg"),
    waistCm: real("waist_cm"),
    hipCm: real("hip_cm"),
    armCm: real("arm_cm"),
    thighCm: real("thigh_cm"),
    bodyFatPct: real("body_fat_pct"),
    photoKey: text("photo_key"), // ruta en el bucket
    notes: text("notes"),
  },
  (t) => [index("body_measurements_user_date_idx").on(t.userId, t.measuredOn)],
);

/* ───────────── Ejercicios ───────────── */

export const exercises = pgTable(
  "exercises",
  {
    /** Identificador estable para ejercicios globales sembrados */
    slug: text("slug").unique(),
    id: uuid("id").primaryKey().defaultRandom(),
    /** null = ejercicio global; con valor = creado por ese usuario */
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    aliases: text("aliases").array().notNull().default([]),
    category: exerciseCategoryEnum("category").notNull().default("fuerza"),
    trackingMode: trackingModeEnum("tracking_mode").notNull().default("reps_peso"),
    primaryMuscles: text("primary_muscles").array().notNull().default([]),
    secondaryMuscles: text("secondary_muscles").array().notNull().default([]),
    equipment: text("equipment"),
    instructions: text("instructions"),
    imageUrls: text("image_urls").array().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("exercises_owner_idx").on(t.ownerId)],
);

/* ───────────── Programas ───────────── */

export const programs = pgTable("programs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  source: programSourceEnum("source").notNull().default("manual"),
  sourceFileKey: text("source_file_key"), // PDF original en el bucket
  coachName: text("coach_name"),
  startDate: date("start_date"),
  weeks: integer("weeks"),
  active: boolean("active").notNull().default(true),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const programDays = pgTable("program_days", {
  id: uuid("id").primaryKey().defaultRandom(),
  programId: uuid("program_id")
    .notNull()
    .references(() => programs.id, { onDelete: "cascade" }),
  week: integer("week").notNull().default(1),
  /** 1 = lunes … 7 = domingo */
  weekday: integer("weekday").notNull(),
  title: text("title"), // "Pierna y glúteo"
  position: integer("position").notNull().default(0),
});

export const programExercises = pgTable("program_exercises", {
  id: uuid("id").primaryKey().defaultRandom(),
  programDayId: uuid("program_day_id")
    .notNull()
    .references(() => programDays.id, { onDelete: "cascade" }),
  exerciseId: uuid("exercise_id")
    .notNull()
    .references(() => exercises.id),
  position: integer("position").notNull().default(0),
  /** Ejercicios con el mismo grupo forman una superserie/circuito */
  supersetGroup: text("superset_group"),
  targetSets: integer("target_sets"),
  targetReps: text("target_reps"), // "12" o "8-10"
  targetWeightKg: real("target_weight_kg"),
  targetSeconds: integer("target_seconds"),
  targetDistanceM: real("target_distance_m"),
  restSeconds: integer("rest_seconds"),
  tempo: text("tempo"),
  targetRpe: real("target_rpe"),
  notes: text("notes"),
});

/* ───────────── Calendario y registros ───────────── */

export const scheduledWorkouts = pgTable(
  "scheduled_workouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    programDayId: uuid("program_day_id").references(() => programDays.id, { onDelete: "set null" }),
    date: date("date").notNull(),
    skipped: boolean("skipped").notNull().default(false),
  },
  (t) => [index("scheduled_user_date_idx").on(t.userId, t.date)],
);

export const workoutSessions = pgTable(
  "workout_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scheduledWorkoutId: uuid("scheduled_workout_id").references(() => scheduledWorkouts.id, {
      onDelete: "set null",
    }),
    date: date("date").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    feeling: integer("feeling"), // 1-5
    notes: text("notes"),
  },
  (t) => [index("sessions_user_date_idx").on(t.userId, t.date)],
);

export const setLogs = pgTable(
  "set_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => workoutSessions.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id),
    programExerciseId: uuid("program_exercise_id").references(() => programExercises.id, {
      onDelete: "set null",
    }),
    setNumber: integer("set_number").notNull(),
    side: text("side"), // "izq" | "der" para ejercicios por lado
    reps: integer("reps"),
    weightKg: real("weight_kg"),
    seconds: integer("seconds"),
    distanceM: real("distance_m"),
    rpe: real("rpe"),
    isWarmup: boolean("is_warmup").notNull().default(false),
    notes: text("notes"),
    loggedAt: timestamp("logged_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("set_logs_exercise_idx").on(t.exerciseId, t.loggedAt)],
);

/* ───────────── Deportes ───────────── */

export const sports = pgTable("sports", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").references(() => users.id, { onDelete: "cascade" }),
  slug: text("slug").unique(),
  name: text("name").notNull(),
  /** Valor MET para estimar calorías por intensidad */
  met: jsonb("met").$type<{ baja: number; media: number; alta: number }>().notNull(),
});

export const sportActivities = pgTable(
  "sport_activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sportId: uuid("sport_id")
      .notNull()
      .references(() => sports.id),
    date: date("date").notNull(),
    durationMin: integer("duration_min").notNull(),
    intensity: intensityEnum("intensity").notNull().default("media"),
    /** Estimado con MET × peso × horas; editable por el usuario */
    calories: integer("calories"),
    caloriesEstimated: boolean("calories_estimated").notNull().default(true),
    notes: text("notes"),
  },
  (t) => [index("sport_activities_user_date_idx").on(t.userId, t.date)],
);

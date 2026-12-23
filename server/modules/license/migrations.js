// Additive, idempotent migrations (guide §12, §17). Never drop or rewrite existing tables:
// the old SpeakQuest tables (sq_*) are left untouched.
export const MIGRATIONS = [
  [
    '001_license_core',
    [
      `CREATE TABLE IF NOT EXISTS license_schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`,
      `CREATE TABLE IF NOT EXISTS license_learners (
         id uuid PRIMARY KEY,
         token_hash text NOT NULL UNIQUE,
         license_type text NOT NULL DEFAULT 'KR_CLASS_2_ORDINARY',
         created_at timestamptz NOT NULL DEFAULT now(),
         last_seen_at timestamptz NOT NULL DEFAULT now()
       )`,
      `CREATE TABLE IF NOT EXISTS license_sessions (
         id uuid PRIMARY KEY,
         learner_id uuid NOT NULL REFERENCES license_learners(id) ON DELETE CASCADE,
         mode text NOT NULL,
         zone_id text,
         content_version text NOT NULL,
         status text NOT NULL,
         target_count integer NOT NULL,
         active_seconds integer NOT NULL DEFAULT 0,
         data jsonb NOT NULL,
         created_at timestamptz NOT NULL DEFAULT now(),
         updated_at timestamptz NOT NULL DEFAULT now()
       )`,
      `CREATE INDEX IF NOT EXISTS license_sessions_learner ON license_sessions (learner_id, created_at)`,
      `CREATE TABLE IF NOT EXISTS license_attempts (
         learner_id uuid NOT NULL REFERENCES license_learners(id) ON DELETE CASCADE,
         event_id text NOT NULL,
         session_id uuid NOT NULL,
         item_kind text NOT NULL,
         item_id text NOT NULL,
         item_revision integer NOT NULL,
         family_id text NOT NULL,
         answers jsonb NOT NULL,
         result jsonb NOT NULL,
         correct boolean NOT NULL,
         hint_used boolean NOT NULL DEFAULT false,
         certainty text NOT NULL DEFAULT 'sure',
         after_wrong boolean NOT NULL DEFAULT false,
         active_ms integer NOT NULL DEFAULT 0,
         created_at timestamptz NOT NULL DEFAULT now(),
         PRIMARY KEY (learner_id, event_id)
       )`,
      `CREATE INDEX IF NOT EXISTS license_attempts_learner_time ON license_attempts (learner_id, created_at)`,
      `CREATE TABLE IF NOT EXISTS license_concept_progress (
         learner_id uuid NOT NULL REFERENCES license_learners(id) ON DELETE CASCADE,
         concept_id text NOT NULL,
         state text NOT NULL,
         evidence jsonb NOT NULL,
         next_review_at timestamptz,
         updated_at timestamptz NOT NULL DEFAULT now(),
         PRIMARY KEY (learner_id, concept_id)
       )`,
      `CREATE TABLE IF NOT EXISTS license_exams (
         id uuid PRIMARY KEY,
         learner_id uuid NOT NULL REFERENCES license_learners(id) ON DELETE CASCADE,
         mode text NOT NULL,
         blueprint_id text NOT NULL,
         content_version text NOT NULL,
         started_at timestamptz NOT NULL,
         expires_at timestamptz NOT NULL,
         submitted_at timestamptz,
         items jsonb NOT NULL,
         answers jsonb NOT NULL DEFAULT '{}'::jsonb,
         result jsonb
       )`,
      `CREATE INDEX IF NOT EXISTS license_exams_learner ON license_exams (learner_id, started_at)`,
      `CREATE TABLE IF NOT EXISTS license_content_reports (
         id uuid PRIMARY KEY,
         learner_id uuid,
         item_kind text NOT NULL,
         item_id text NOT NULL,
         item_revision integer NOT NULL,
         reason text NOT NULL,
         note text,
         created_at timestamptz NOT NULL DEFAULT now()
       )`,
    ],
  ],
  [
    '002_license_diagnosis',
    [
      `CREATE TABLE IF NOT EXISTS license_diagnoses (
         learner_id uuid PRIMARY KEY REFERENCES license_learners(id) ON DELETE CASCADE,
         answers jsonb NOT NULL,
         result jsonb NOT NULL,
         created_at timestamptz NOT NULL DEFAULT now(),
         updated_at timestamptz NOT NULL DEFAULT now()
       )`,
    ],
  ],
];

/** @param {{ query: (sql: string, params?: unknown[]) => Promise<{ rows: any[] }> }} db */
export async function migrate(db) {
  const applied = [];
  for (const [id, statements] of MIGRATIONS) {
    for (const sql of statements) await db.query(sql);
    const r = await db.query(`INSERT INTO license_schema_migrations (id) VALUES ($1) ON CONFLICT (id) DO NOTHING RETURNING id`, [id]);
    if (r.rows.length) applied.push(id);
  }
  return applied;
}

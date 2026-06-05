-- Second Mind — SQLite schema (the source of truth; also the backbone exported
-- to Parquet for the `second_mind` Coral file-source).
--
-- Conventions:
--   * Timestamps are ISO-8601 strings in UTC unless a column is explicitly *_local.
--   * JSON blobs are stored as TEXT and parsed in the repository layer.
--   * Single-user for now: user_id defaults to "default".

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id          TEXT PRIMARY KEY,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- The onboarding seed. Regenerated only when the user retakes onboarding.
CREATE TABLE IF NOT EXISTS mind_maps (
    id                       TEXT PRIMARY KEY,
    user_id                  TEXT NOT NULL REFERENCES users(id),
    personality_json         TEXT NOT NULL,   -- {trait: score 0-100}
    shadow_traits_json       TEXT NOT NULL,   -- ["conscientiousness:low:Drift...", ...]
    values_json              TEXT NOT NULL,   -- [{value_name, rank, score, description}, ...]
    identity_json            TEXT NOT NULL,   -- {best, present, shadow}
    identity_embeddings_json TEXT NOT NULL DEFAULT '{}',  -- {best:[...], present:[...], shadow:[...]}
    demographics_json        TEXT NOT NULL DEFAULT '{}',  -- {name, dob, age, gender, occupation, location}
    created_at               TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Raw captured thoughts. content is private; never sent wholesale to the LLM.
CREATE TABLE IF NOT EXISTS thoughts (
    id                  TEXT PRIMARY KEY,
    user_id             TEXT NOT NULL,
    content             TEXT NOT NULL,
    witness_only        INTEGER NOT NULL DEFAULT 0,   -- 1 => no twin response generated
    mood_tag            TEXT,
    classification_json TEXT,                          -- silent-witness classifier output
    embedding_json      TEXT,                          -- cached thought embedding
    created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Intentions extracted from thoughts (and onboarding) by the LLM. These are the
-- "stated" side of the gap that synthesis JOINs against lived behavior.
CREATE TABLE IF NOT EXISTS intentions (
    id          TEXT PRIMARY KEY,
    thought_id  TEXT REFERENCES thoughts(id),
    user_id     TEXT NOT NULL,
    intention   TEXT NOT NULL,
    domain      TEXT,                                  -- "sleep" | "fitness" | "writing" | ...
    created_at  TIMESTAMP NOT NULL
);

-- One row per twin per synthesis cycle (history is the 7-day trajectory).
CREATE TABLE IF NOT EXISTS twin_states (
    id                  TEXT PRIMARY KEY,
    user_id             TEXT NOT NULL,
    twin_name           TEXT NOT NULL,                 -- "best" | "present" | "shadow"
    weight              REAL NOT NULL,                 -- 0..1
    momentum            REAL NOT NULL,                 -- -1..1 (delta vs previous)
    todays_message      TEXT NOT NULL,
    cited_row_ids_json  TEXT NOT NULL DEFAULT '[]',
    citations_json      TEXT NOT NULL DEFAULT '[]',    -- [{source, table, row_id, summary}]
    signal_counts_json  TEXT NOT NULL DEFAULT '{}',    -- {signal_kind: count}
    synthesis_run_id    TEXT,
    synthesized_at      TIMESTAMP NOT NULL
);

-- One row per synthesis run. The transparency API reads from here.
CREATE TABLE IF NOT EXISTS synthesis_runs (
    id                 TEXT PRIMARY KEY,
    user_id            TEXT NOT NULL,
    window_start       TIMESTAMP NOT NULL,
    window_end         TIMESTAMP NOT NULL,
    queries_json       TEXT NOT NULL,                  -- {twin: {sql, row_count, duration_ms}}
    sources_used_json  TEXT NOT NULL,                  -- ["github", "spotify", ...]
    evidence_json      TEXT NOT NULL DEFAULT '{}',     -- {twin: [evidence rows]}
    duration_ms        INTEGER NOT NULL,
    error              TEXT,
    created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Daily check-in conversations with the Best Self twin (grounded in real rows).
CREATE TABLE IF NOT EXISTS checkin_sessions (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS checkin_messages (
    id              TEXT PRIMARY KEY,
    session_id      TEXT NOT NULL REFERENCES checkin_sessions(id),
    role            TEXT NOT NULL,                     -- "user" | "twin"
    content         TEXT NOT NULL,
    cited_rows_json TEXT NOT NULL DEFAULT '[]',
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_thoughts_user_created   ON thoughts(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_intentions_user_created ON intentions(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_twin_states_user_synth  ON twin_states(user_id, synthesized_at DESC);
CREATE INDEX IF NOT EXISTS idx_twin_states_name        ON twin_states(user_id, twin_name, synthesized_at DESC);
CREATE INDEX IF NOT EXISTS idx_synthesis_runs_user     ON synthesis_runs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_checkin_messages_sess   ON checkin_messages(session_id, created_at);

-- Transient onboarding accumulator (personality + values scored in separate steps
-- before the mind map is created at the identity step).
CREATE TABLE IF NOT EXISTS onboarding_drafts (
    user_id            TEXT PRIMARY KEY,
    personality_json   TEXT,
    shadow_traits_json TEXT,
    values_json        TEXT,
    demographics_json  TEXT,
    updated_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

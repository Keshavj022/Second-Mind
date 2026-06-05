-- BEST SELF evidence: where lived behavior ALIGNS with stated values/intentions.
-- One statement spanning many Coral schemas (UNION ALL across sources).
-- Optional source blocks are gated by the query builder; the window is bound at runtime.
-- @requires source:second_mind

SELECT
  i.id AS id,
  'intention_stated' AS signal_kind,
  'second_mind' AS source,
  'intentions' AS table_name,
  'You set an intention: ' || i.intention AS summary,
  i.created_at AS occurred_at
FROM second_mind.intentions i
WHERE i.created_at <= CAST('{{window_end}}' AS TIMESTAMP)
-- @if source:apple_health
UNION ALL
SELECT
  'ah_workout_' || CAST(w.start_date AS VARCHAR) AS id,
  'workout_completed' AS signal_kind,
  'apple_health' AS source,
  'workouts' AS table_name,
  'You completed a ' || COALESCE(w.workout_type, 'workout') || ' (' || CAST(ROUND(w.duration_minutes) AS VARCHAR) || ' min)' AS summary,
  w.start_date AS occurred_at
FROM apple_health.workouts w
WHERE w.start_date >= CAST('{{window_start}}' AS TIMESTAMP)
  AND w.start_date <= CAST('{{window_end}}' AS TIMESTAMP)
-- @endif
-- @if source:apple_health
UNION ALL
SELECT
  'sleep_aligned' AS id,
  'sleep_aligned_with_intention' AS signal_kind,
  'apple_health' AS source,
  'sleep' AS table_name,
  'You wanted to sleep more, and slept ~' || CAST(ROUND(SUM(s.duration_minutes) / 60.0, 1) AS VARCHAR) || 'h' AS summary,
  MAX(s.end_date) AS occurred_at
FROM apple_health.sleep s
CROSS JOIN (SELECT COUNT(*) AS n FROM second_mind.intentions WHERE domain = 'sleep') intent
WHERE intent.n > 0
  AND s.value LIKE 'HKCategoryValueSleepAnalysisAsleep%'
  AND s.start_date >= CAST('{{window_start}}' AS TIMESTAMP)
  AND s.start_date <= CAST('{{window_end}}' AS TIMESTAMP)
HAVING SUM(s.duration_minutes) / 60.0 >= 7
-- @endif
-- @if source:strava
UNION ALL
SELECT
  CAST(a.id AS VARCHAR) AS id,
  'training_session' AS signal_kind,
  'strava' AS source,
  'activities' AS table_name,
  'You logged a ' || COALESCE(a.type, 'activity') || ' of ' || CAST(ROUND(a.distance / 1000.0, 1) AS VARCHAR) || ' km' AS summary,
  a.start_date_local AS occurred_at
FROM strava.activities a
WHERE a.start_date_local >= CAST('{{window_start}}' AS TIMESTAMP)
  AND a.start_date_local <= CAST('{{window_end}}' AS TIMESTAMP)
-- @endif
-- @if source:github
UNION ALL
SELECT
  'github_commits' AS id,
  'commit_made' AS signal_kind,
  'github' AS source,
  'repositories' AS table_name,
  'You pushed code to ' || CAST(COUNT(*) AS VARCHAR) || ' repo(s)' AS summary,
  CAST(MAX(r.pushed_at) AS TIMESTAMP) AS occurred_at
-- RESEARCH: github.commits REQUIRES owner+repo filters (cannot scan all repos in one
-- call), so we revive the commit_made signal via github.repositories.pushed_at (all
-- filters optional) — a push in the window is the alignment proxy for shipping code.
-- pushed_at is Utf8 (ISO 8601) in the github spec, so CAST it to TIMESTAMP here AND in
-- the WHERE to stay union-compatible with the other arms' Timestamp occurred_at.
FROM github.repositories r
WHERE CAST(r.pushed_at AS TIMESTAMP) >= CAST('{{window_start}}' AS TIMESTAMP)
  AND CAST(r.pushed_at AS TIMESTAMP) <= CAST('{{window_end}}' AS TIMESTAMP)
HAVING COUNT(*) > 0
-- @endif
-- @if source:notion
UNION ALL
SELECT
  CAST(n.id AS VARCHAR) AS id,
  'journal_entry_written' AS signal_kind,
  'notion' AS source,
  'search' AS table_name,
  'You edited a Notion page (journaling/writing follow-through)' AS summary,
  n.last_edited_time AS occurred_at
FROM notion.search n
WHERE n.object = 'page'
  AND n.last_edited_time >= CAST('{{window_start}}' AS TIMESTAMP)
  AND n.last_edited_time <= CAST('{{window_end}}' AS TIMESTAMP)
-- @endif
-- @if source:todoist
UNION ALL
SELECT
  CAST(tt.id AS VARCHAR) AS id,
  'task_completed_as_promised' AS signal_kind,
  'todoist' AS source,
  'tasks' AS table_name,
  'You completed a task you promised yourself: ' || COALESCE(tt.content, 'a task') AS summary,
  tt.added_at AS occurred_at
FROM todoist.tasks tt
WHERE tt.checked = true
  AND tt.added_at >= CAST('{{window_start}}' AS TIMESTAMP)
  AND tt.added_at <= CAST('{{window_end}}' AS TIMESTAMP)
-- @endif
-- @if source:cal
UNION ALL
SELECT
  CAST(b.id AS VARCHAR) AS id,
  'meeting_kept' AS signal_kind,
  'cal' AS source,
  'bookings' AS table_name,
  'You kept a meeting that mattered: ' || COALESCE(b.title, 'a meeting') AS summary,
  b.start AS occurred_at
FROM cal.bookings b
WHERE b.status = 'accepted'
  AND b.start >= CAST('{{window_start}}' AS TIMESTAMP)
  AND b.start <= CAST('{{window_end}}' AS TIMESTAMP)
-- @endif
-- @if source:google_calendar
UNION ALL
SELECT
  CAST(e.id AS VARCHAR) AS id,
  'deep_work_block_held' AS signal_kind,
  'google_calendar' AS source,
  'events' AS table_name,
  'You held a focus block: ' || COALESCE(e.summary, 'an event') AS summary,
  e.start_date_time AS occurred_at
FROM google_calendar.events e
WHERE e.calendar_id = 'primary'
  AND e.status = 'confirmed'
  AND LOWER(COALESCE(e.summary, '')) LIKE '%deep work%'
  AND e.start_date_time >= CAST('{{window_start}}' AS TIMESTAMP)
  AND e.start_date_time <= CAST('{{window_end}}' AS TIMESTAMP)
-- @endif
-- @if source:hn
UNION ALL
SELECT
  CAST(h.object_id AS VARCHAR) AS id,
  'wrote_publicly' AS signal_kind,
  'hn' AS source,
  'search_by_date' AS table_name,
  'You posted/commented publicly: ' || COALESCE(h.title, h.story_title, 'an HN item') AS summary,
  h.created_at AS occurred_at
-- RESEARCH: hn.search_by_date has no per-user filter we can bind generically; scoping
-- to the user's own activity needs tags='author_<username>'. We window-filter created_at
-- here so the block runs; wire the username into the `tags` filter for true per-user scope.
FROM hn.search_by_date h
WHERE h.created_at >= CAST('{{window_start}}' AS TIMESTAMP)
  AND h.created_at <= CAST('{{window_end}}' AS TIMESTAMP)
-- @endif

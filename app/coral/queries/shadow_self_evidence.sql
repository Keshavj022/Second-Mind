-- SHADOW SELF evidence: where behavior DRIFTS from stated values/intentions.
-- @requires source:second_mind

SELECT
  i.id AS id,
  'intention_at_risk' AS signal_kind,
  'second_mind' AS source,
  'intentions' AS table_name,
  'You said you wanted to: ' || i.intention AS summary,
  i.created_at AS occurred_at
FROM second_mind.intentions i
WHERE i.domain IN ('sleep', 'fitness', 'reading', 'mindfulness')
  AND i.created_at <= CAST('{{window_end}}' AS TIMESTAMP)
-- @if source:apple_health
UNION ALL
SELECT
  'sleep_below_intention' AS id,
  'sleep_below_intention' AS signal_kind,
  'apple_health' AS source,
  'sleep' AS table_name,
  'You wanted to sleep more, but slept ~' || CAST(ROUND(SUM(s.duration_minutes) / 60.0, 1) AS VARCHAR) || 'h' AS summary,
  MAX(s.end_date) AS occurred_at
FROM apple_health.sleep s
CROSS JOIN (SELECT COUNT(*) AS n FROM second_mind.intentions WHERE domain = 'sleep') intent
WHERE intent.n > 0
  AND s.value LIKE 'HKCategoryValueSleepAnalysisAsleep%'
  AND s.start_date >= CAST('{{window_start}}' AS TIMESTAMP)
  AND s.start_date <= CAST('{{window_end}}' AS TIMESTAMP)
HAVING SUM(s.duration_minutes) / 60.0 < 6.5
-- @endif
-- @if source:spotify
UNION ALL
SELECT
  'spotify_late_' || CAST(rp.played_at AS VARCHAR) AS id,
  'late_night_listening' AS signal_kind,
  'spotify' AS source,
  'recently_played' AS table_name,
  'Late-night listening: ' || COALESCE(rp.track__name, 'a track') || ' at ' || CAST(rp.played_at AS VARCHAR) AS summary,
  rp.played_at AS occurred_at
FROM spotify.recently_played rp
WHERE rp.played_at >= CAST('{{window_start}}' AS TIMESTAMP)
  AND rp.played_at <= CAST('{{window_end}}' AS TIMESTAMP)
  AND (EXTRACT(hour FROM rp.played_at) >= 23 OR EXTRACT(hour FROM rp.played_at) < 5)
-- @endif
-- @if source:reddit
UNION ALL
SELECT
  CAST(rc.data__id AS VARCHAR) AS id,
  'late_night_reddit' AS signal_kind,
  'reddit' AS source,
  'comments' AS table_name,
  'Late-night Reddit in r/' || COALESCE(rc.data__subreddit, 'reddit') || ': ' || SUBSTR(COALESCE(rc.data__body, ''), 1, 80) AS summary,
  CAST(to_timestamp(rc.data__created_utc) AS TIMESTAMP) AS occurred_at
-- RESEARCH: reddit.comments.data__created_utc is Float64 epoch SECONDS; convert with
-- to_timestamp() before extracting the hour / windowing.
FROM reddit.comments rc
WHERE CAST(to_timestamp(rc.data__created_utc) AS TIMESTAMP) >= CAST('{{window_start}}' AS TIMESTAMP)
  AND CAST(to_timestamp(rc.data__created_utc) AS TIMESTAMP) <= CAST('{{window_end}}' AS TIMESTAMP)
  AND (EXTRACT(hour FROM to_timestamp(rc.data__created_utc)) >= 23
       OR EXTRACT(hour FROM to_timestamp(rc.data__created_utc)) < 5)
-- @endif
-- @if source:youtube
UNION ALL
SELECT
  'youtube_consumption' AS id,
  'youtube_consumption_drift' AS signal_kind,
  'youtube' AS source,
  'activity' AS table_name,
  'YouTube consumption activity recorded ' || CAST(COUNT(*) AS VARCHAR) || ' times while you said you wanted to read more' AS summary,
  MAX(y.snippet__published_at) AS occurred_at
-- RESEARCH: live YouTube API no longer exposes watch history; the canonical
-- "watch time >> reading" comparison needs the file-backed youtube_history.watch_history
-- schema (Takeout). We proxy consumption via youtube.activity volume in the window.
FROM youtube.activity y
WHERE y.snippet__published_at >= CAST('{{window_start}}' AS TIMESTAMP)
  AND y.snippet__published_at <= CAST('{{window_end}}' AS TIMESTAMP)
HAVING COUNT(*) > 0
-- @endif
-- @if source:todoist
UNION ALL
SELECT
  CAST(ft.id AS VARCHAR) AS id,
  'task_overdue' AS signal_kind,
  'todoist' AS source,
  'filtered_tasks' AS table_name,
  'Overdue, still unfinished: ' || COALESCE(ft.content, 'a task') AS summary,
  ft.added_at AS occurred_at
-- RESEARCH: todoist.filtered_tasks REQUIRES the `query` filter; we bind query='overdue'
-- (Todoist filter syntax) to surface promised-by-date tasks not yet done.
FROM todoist.filtered_tasks ft
WHERE ft.query = 'overdue'
  AND ft.checked = false
-- @endif
-- @if source:gmail
UNION ALL
SELECT
  'gmail_unread' AS id,
  'unread_email_drift' AS signal_kind,
  'gmail' AS source,
  'messages' AS table_name,
  'You left ' || CAST(COUNT(*) AS VARCHAR) || ' emails unread' AS summary,
  CAST('{{window_end}}' AS TIMESTAMP) AS occurred_at
-- RESEARCH: gmail.messages.list returns only id/thread_id; we scope via the Gmail `q`
-- search operator (is:unread + window) since per-message label state needs message_detail.
-- email_to_priority_person_delayed (JOIN second_mind.values) needs From/To headers from
-- message_detail and is left for a richer cross-source block.
FROM gmail.messages m
WHERE m.q = 'is:unread after:{{window_start}} before:{{window_end}}'
HAVING COUNT(*) > 0
-- @endif
-- @if source:google_calendar
UNION ALL
SELECT
  CAST(e.id AS VARCHAR) AS id,
  'meeting_skipped' AS signal_kind,
  'google_calendar' AS source,
  'events' AS table_name,
  'A meeting was cancelled/skipped: ' || COALESCE(e.summary, 'an event') AS summary,
  e.start_date_time AS occurred_at
FROM google_calendar.events e
WHERE e.calendar_id = 'primary'
  AND e.status = 'cancelled'
  AND e.start_date_time >= CAST('{{window_start}}' AS TIMESTAMP)
  AND e.start_date_time <= CAST('{{window_end}}' AS TIMESTAMP)
-- @endif
-- @if source:cal
UNION ALL
SELECT
  CAST(b.id AS VARCHAR) AS id,
  'meeting_cancelled' AS signal_kind,
  'cal' AS source,
  'bookings' AS table_name,
  'A booked meeting fell through: ' || COALESCE(b.title, 'a meeting') AS summary,
  b.start AS occurred_at
FROM cal.bookings b
WHERE b.status = 'cancelled'
  AND b.start >= CAST('{{window_start}}' AS TIMESTAMP)
  AND b.start <= CAST('{{window_end}}' AS TIMESTAMP)
-- @endif

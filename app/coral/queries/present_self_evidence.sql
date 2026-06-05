-- PRESENT SELF evidence: a neutral mirror of what actually happened in the window.
-- @requires source:second_mind

SELECT
  t.id AS id,
  'thought_written' AS signal_kind,
  'second_mind' AS source,
  'thoughts' AS table_name,
  'You wrote a thought' AS summary,
  t.created_at AS occurred_at
FROM second_mind.thoughts t
WHERE t.created_at >= CAST('{{window_start}}' AS TIMESTAMP)
  AND t.created_at <= CAST('{{window_end}}' AS TIMESTAMP)
-- @if source:apple_health
UNION ALL
SELECT
  'steps_total' AS id,
  'steps_recorded' AS signal_kind,
  'apple_health' AS source,
  'steps' AS table_name,
  'You took about ' || CAST(ROUND(SUM(s.value)) AS VARCHAR) || ' steps' AS summary,
  MAX(s.end_date) AS occurred_at
FROM apple_health.steps s
WHERE s.start_date >= CAST('{{window_start}}' AS TIMESTAMP)
  AND s.start_date <= CAST('{{window_end}}' AS TIMESTAMP)
HAVING SUM(s.value) > 0
-- @endif
-- @if source:apple_health
UNION ALL
SELECT
  'sleep_total' AS id,
  'sleep_recorded' AS signal_kind,
  'apple_health' AS source,
  'sleep' AS table_name,
  'You slept about ' || CAST(ROUND(SUM(s.duration_minutes) / 60.0, 1) AS VARCHAR) || 'h' AS summary,
  MAX(s.end_date) AS occurred_at
FROM apple_health.sleep s
WHERE s.value LIKE 'HKCategoryValueSleepAnalysisAsleep%'
  AND s.start_date >= CAST('{{window_start}}' AS TIMESTAMP)
  AND s.start_date <= CAST('{{window_end}}' AS TIMESTAMP)
HAVING SUM(s.duration_minutes) > 0
-- @endif
-- @if source:spotify
UNION ALL
SELECT
  'spotify_plays' AS id,
  'tracks_played' AS signal_kind,
  'spotify' AS source,
  'recently_played' AS table_name,
  'You played ' || CAST(COUNT(*) AS VARCHAR) || ' tracks' AS summary,
  MAX(rp.played_at) AS occurred_at
FROM spotify.recently_played rp
WHERE rp.played_at >= CAST('{{window_start}}' AS TIMESTAMP)
  AND rp.played_at <= CAST('{{window_end}}' AS TIMESTAMP)
HAVING COUNT(*) > 0
-- @endif
-- @if source:gmail
UNION ALL
SELECT
  'gmail_volume' AS id,
  'email_volume' AS signal_kind,
  'gmail' AS source,
  'messages' AS table_name,
  'You handled ' || CAST(COUNT(*) AS VARCHAR) || ' emails' AS summary,
  CAST('{{window_end}}' AS TIMESTAMP) AS occurred_at
-- RESEARCH: gmail.messages.list returns only id/thread_id; per-message internal_date
-- requires message_detail(id). We bound the window via the Gmail `q` search operator
-- (after:/before:) so the count reflects the window without per-message detail calls.
FROM gmail.messages m
WHERE m.q = 'after:{{window_start}} before:{{window_end}}'
HAVING COUNT(*) > 0
-- @endif
-- @if source:youtube
UNION ALL
SELECT
  CAST(y.id AS VARCHAR) AS id,
  'youtube_activity' AS signal_kind,
  'youtube' AS source,
  'activity' AS table_name,
  'YouTube activity (' || COALESCE(y.snippet__type, 'event') || '): ' || COALESCE(y.snippet__title, 'untitled') AS summary,
  y.snippet__published_at AS occurred_at
FROM youtube.activity y
WHERE y.snippet__published_at >= CAST('{{window_start}}' AS TIMESTAMP)
  AND y.snippet__published_at <= CAST('{{window_end}}' AS TIMESTAMP)
-- @endif
-- @if source:reddit
UNION ALL
SELECT
  CAST(rs.data__id AS VARCHAR) AS id,
  'reddit_posting' AS signal_kind,
  'reddit' AS source,
  'submitted' AS table_name,
  'You posted to r/' || COALESCE(rs.data__subreddit, 'reddit') || ': ' || COALESCE(rs.data__title, 'a post') AS summary,
  CAST(to_timestamp(rs.data__created_utc) AS TIMESTAMP) AS occurred_at
-- RESEARCH: reddit.submitted.data__created_utc is Float64 epoch SECONDS; convert with
-- to_timestamp() before windowing.
FROM reddit.submitted rs
WHERE CAST(to_timestamp(rs.data__created_utc) AS TIMESTAMP) >= CAST('{{window_start}}' AS TIMESTAMP)
  AND CAST(to_timestamp(rs.data__created_utc) AS TIMESTAMP) <= CAST('{{window_end}}' AS TIMESTAMP)
-- @endif
-- @if source:slack
UNION ALL
SELECT
  'slack_footprint' AS id,
  'slack_presence' AS signal_kind,
  'slack' AS source,
  'channels' AS table_name,
  'You are active across ' || CAST(COUNT(*) AS VARCHAR) || ' Slack channels' AS summary,
  CAST('{{window_end}}' AS TIMESTAMP) AS occurred_at
-- RESEARCH: slack.messages is a table FUNCTION requiring a `channel` arg, so per-message
-- window volume needs a channel-scoped messages(channel => ...) call per channel. As a
-- coarse present-mirror we count non-archived channels (slack.channels free-scan, created
-- is Int64 epoch — not windowed here). Wire messages() per channel for true volume-by-hour.
FROM slack.channels sc
WHERE sc.is_archived = false
HAVING COUNT(*) > 0
-- @endif

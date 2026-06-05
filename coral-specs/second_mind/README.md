# second_mind source (internal, file-backed)

**Provides:** Second Mind's own data — your thoughts, extracted intentions, values inventory,
identity answers, personality scores, and latest twin states — exposed to Coral as SQL tables.
This is the linchpin that makes the product's cross-source JOIN possible in a single query.
**Required:** managed automatically (not shown in the onboarding source list).
**Auth:** none.

## How it's populated

You do not set this up by hand. The backend's exporter (`app/sources/second_mind_export.py`)
writes Parquet snapshots under `data/second_mind/<table>/data.parquet` on every thought capture
and at the start of every synthesis run, and the synthesis pipeline installs/refreshes the source
automatically (`ensure_internal_source`).

## Manual install (optional)

The manifest uses a `__SM_DATA__` placeholder; substitute the absolute data dir:

```bash
sed "s|__SM_DATA__|$(pwd)/data|g" coral-specs/second_mind/manifest.yaml > /tmp/second_mind.yaml
coral source add --file /tmp/second_mind.yaml
coral source test second_mind
```

## Verify + the canonical cross-source JOIN

```bash
coral sql "SELECT id, content FROM second_mind.thoughts LIMIT 3"

# The whole product thesis, in one statement: what you SAID, joined to what you DID.
coral sql "
  SELECT t.content, c.commit__message
  FROM second_mind.thoughts t
  JOIN github.commits c
    ON date_trunc('day', t.created_at) = date_trunc('day', CAST(c.commit__author__date AS TIMESTAMP))
  LIMIT 5"
```

> Coral 0.4.1 runs DataFusion: use `date_trunc('day', x)` (or `CAST(x AS DATE)`) for day-equality
> JOINs — there is no `DATE()` function.

## Tables & columns

| Table | Columns |
| --- | --- |
| `thoughts` | id, content, created_at, mood_tag, witness_only |
| `intentions` | id, thought_id, intention, domain, created_at |
| `values` | value_name, rank, score, description |
| `identity` | identity_kind (best/present/shadow), content, created_at |
| `personality` | trait_name, score, percentile |
| `twin_states` | twin_name, weight, momentum, todays_message, synthesized_at |

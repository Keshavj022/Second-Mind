# Apple Health source (file-backed)

**Provides:** your physical baseline — sleep, steps, heart rate, active energy, workouts,
mindful minutes — as Coral tables read from Parquet.
**Required:** yes (one of the three load-bearing sources).
**Auth:** none. Apple Health has no desktop API; you export a file from your iPhone.

## 1. Export from your iPhone

Health app → tap your profile photo (top-right) → **Export All Health Data** → share the
resulting **`export.zip`** to your machine. The zip contains `apple_health_export/export.xml`.

## 2. Convert to Parquet

```bash
python scripts/import_apple_health.py /path/to/export.zip --out data/apple_health
```

This streams `export.xml` (handles multi-hundred-MB files) into per-record-type Parquet under
`data/apple_health/<table>/records.parquet`. Or upload it through the running backend, which
also (re)installs the Coral source:

```bash
curl -F "file=@/path/to/export.zip" http://127.0.0.1:8000/sources/apple_health/import
```

## 3. Install the Coral source

The manifest uses a `__SM_DATA__` placeholder for the data directory. The backend substitutes
the absolute path automatically on connect; for a manual install, substitute it yourself:

```bash
sed "s|__SM_DATA__|$(pwd)/data|g" coral-specs/apple_health/manifest.yaml > /tmp/apple_health.yaml
coral source add --file /tmp/apple_health.yaml
coral source test apple_health
```

## 4. Verify

```bash
coral sql "SELECT value, ROUND(duration_minutes/60.0,1) AS hours FROM apple_health.sleep LIMIT 5"
coral sql "SELECT workout_type, duration_minutes, total_distance FROM apple_health.workouts LIMIT 5"
```

## Tables & columns

| Table | Columns |
| --- | --- |
| `sleep` | start_date, end_date, value (`HKCategoryValueSleepAnalysis*`), source_name, duration_minutes |
| `steps` | start_date, end_date, value, source_name |
| `heart_rate` | start_date, end_date, value, source_name |
| `active_energy` | start_date, end_date, value, unit, source_name |
| `workouts` | workout_type, start_date, end_date, duration_minutes, total_distance, total_energy_burned, source_name |
| `mindful_minutes` | start_date, end_date, duration_minutes, source_name |

Timestamps are stored tz-naive in UTC. Re-run the importer any time you have a newer export;
it overwrites the Parquet in place.

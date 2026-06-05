"""Second Mind backend — FastAPI application package.

A personal digital-twin system that captures a user's thoughts and lived behavior
and surfaces the gap between who the user *says* they are and how they *actually*
live. The engine of the product is a single Coral SQL query that JOINs stated
intentions (from local SQLite, exposed via DuckDB local files) against lived
behavior across many real data sources.
"""

__version__ = "0.1.0"

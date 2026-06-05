"""Coral integration: long-lived MCP stdio session, catalog discovery, query builders.

Coral is the data backbone. Every cross-source insight is a single SQL statement
that JOINs the user's stated intentions (the `second_mind` file source, backed by
Parquet exports of our SQLite) with lived behavior across many installed sources.
"""

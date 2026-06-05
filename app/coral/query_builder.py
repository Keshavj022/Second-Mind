"""Dynamic SQL assembly for the synthesis evidence queries.

Templates mark optional blocks with line sentinels:

    -- @requires source:second_mind        (whole query is unsatisfiable if absent)
    SELECT ... FROM second_mind...          (the base block, before the first @if)
    -- @if source:apple_health
    UNION ALL SELECT ... FROM apple_health...
    -- @endif

Two assembly modes:
  * ``build_evidence_query``     -> ONE combined UNION-ALL query (the product thesis;
                                    logged for the transparency view).
  * ``build_evidence_subqueries`` -> the base + each gated block as INDEPENDENT SELECTs.
                                    Used as a resilient fallback: Coral 0.4.1 can corrupt
                                    a UNION's string buffers when one branch is empty, so
                                    running blocks separately and merging in Python keeps
                                    every source's signals even when the combined query trips
                                    that engine bug.
"""

from __future__ import annotations

import re
from pathlib import Path

QUERIES_DIR = Path(__file__).resolve().parent / "queries"

_IF_RE = re.compile(r"^\s*--\s*@if\s+(.*\S)\s*$")
_ENDIF_RE = re.compile(r"^\s*--\s*@endif\s*$")
_REQUIRED_RE = re.compile(r"^\s*--\s*@requires\s+(.*\S)\s*$")


def _sources_on_line(spec: str) -> list[str]:
    return [tok.split(":", 1)[1] for tok in spec.split() if tok.startswith("source:")]


def _bind(sql: str, window_start: str, window_end: str) -> str:
    return sql.replace("{{window_start}}", window_start).replace("{{window_end}}", window_end)


def load_template(name: str) -> str:
    return (QUERIES_DIR / name).read_text(encoding="utf-8")


def assemble(template: str, installed: set[str]) -> tuple[str, list[str], bool]:
    """Resolve @if/@endif blocks against installed schemas -> ONE combined query.

    Returns (sql, sources_used, satisfiable). ``satisfiable`` is False when a
    ``-- @requires source:X`` schema is absent (the query cannot run at all).
    """
    out_lines: list[str] = []
    used: set[str] = set()
    satisfiable = True
    keep_stack: list[bool] = [True]

    for line in template.splitlines():
        req = _REQUIRED_RE.match(line)
        if req:
            for s in _sources_on_line(req.group(1)):
                if s not in installed:
                    satisfiable = False
            continue
        m_if = _IF_RE.match(line)
        if m_if:
            needed = _sources_on_line(m_if.group(1))
            active = keep_stack[-1] and all(s in installed for s in needed)
            if active:
                used.update(needed)
            keep_stack.append(active)
            continue
        if _ENDIF_RE.match(line):
            if len(keep_stack) > 1:
                keep_stack.pop()
            continue
        if keep_stack[-1]:
            out_lines.append(line)

    sql = "\n".join(out_lines)
    sql = re.sub(r"\n{3,}", "\n\n", sql).strip()
    sql = sql.rstrip(";").strip() + "\n"
    return sql, sorted(used), satisfiable


def _split_blocks(template: str) -> tuple[str, list[tuple[list[str], str]]]:
    """Split a template into (base_sql, [(block_sources, block_sql), ...]).

    The base is everything before the first ``-- @if`` (minus @requires lines). Each
    block is the text between an ``@if`` and its ``@endif``, with a leading ``UNION ALL``
    stripped so it stands alone.
    """
    base_lines: list[str] = []
    blocks: list[tuple[list[str], str]] = []
    cur: list[str] | None = None
    cur_sources: list[str] = []

    for line in template.splitlines():
        if _REQUIRED_RE.match(line):
            continue
        m_if = _IF_RE.match(line)
        if m_if:
            cur = []
            cur_sources = _sources_on_line(m_if.group(1))
            continue
        if _ENDIF_RE.match(line):
            if cur is not None:
                block = "\n".join(cur)
                block = re.sub(r"^\s*UNION\s+ALL\s*", "", block.strip(), flags=re.IGNORECASE)
                blocks.append((cur_sources, block.strip()))
            cur = None
            cur_sources = []
            continue
        if cur is not None:
            cur.append(line)
        else:
            base_lines.append(line)

    base = "\n".join(base_lines).strip().rstrip(";").strip()
    return base, blocks


def build_evidence_query(
    twin: str, installed: set[str], *, window_start: str, window_end: str
) -> tuple[str, list[str], bool]:
    """ONE combined evidence query for a twin, window-bound."""
    template = load_template(f"{twin}_self_evidence.sql")
    sql, used, satisfiable = assemble(template, installed)
    return _bind(sql, window_start, window_end), used, satisfiable


def build_evidence_subqueries(
    twin: str, installed: set[str], *, window_start: str, window_end: str
) -> tuple[list[tuple[list[str], str]], bool]:
    """The base + each installed source block as INDEPENDENT window-bound SELECTs.

    Returns ([(sources, sql), ...], satisfiable). The first entry is the base
    (second_mind) query; the rest are one per gated source whose schema is installed.
    """
    template = load_template(f"{twin}_self_evidence.sql")
    # satisfiability comes from the same @requires evaluation as the combined build
    _sql, _used, satisfiable = assemble(template, installed)
    base, blocks = _split_blocks(template)
    out: list[tuple[list[str], str]] = []
    if base:
        out.append((["second_mind"], _bind(base, window_start, window_end) + "\n"))
    for sources, block_sql in blocks:
        if block_sql and all(s in installed for s in sources):
            out.append((sources, _bind(block_sql, window_start, window_end) + "\n"))
    return out, satisfiable

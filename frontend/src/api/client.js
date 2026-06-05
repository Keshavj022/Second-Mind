/**
 * Tiny typed-by-convention fetch client for the Second Mind backend.
 *
 * No openapi-fetch here (we're plain JS) — just a thin wrapper that JSON-encodes
 * bodies, normalizes errors into `ApiError`, and returns parsed JSON. Every hook
 * does `await api.get("/twins")` etc. The shapes match the backend's OpenAPI spec
 * (see repo-root `openapi.json` / `ROUTES.md`).
 */

export const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8000"
).replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message, status, detail) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

function extractMessage(body, status) {
  if (body && typeof body === "object") {
    if (typeof body.detail === "string") return body.detail;
    if (Array.isArray(body.detail) && body.detail.length) {
      const first = body.detail[0];
      if (first && typeof first.msg === "string") return first.msg;
    }
    if (typeof body.message === "string") return body.message;
  }
  return `Request failed (${status})`;
}

async function request(method, path, { body, query, signal, allow404 } = {}) {
  let url = `${API_BASE}${path}`;
  if (query) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
    }
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }

  const init = { method, signal, headers: {} };
  if (body !== undefined) {
    init.headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(url, init);
  } catch (e) {
    throw new ApiError(e?.message || "Network error", 0, null);
  }

  if (allow404 && res.status === 404) return null;

  let parsed = null;
  const text = await res.text();
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    throw new ApiError(extractMessage(parsed, res.status), res.status, parsed);
  }
  return parsed;
}

export const api = {
  get: (path, opts) => request("GET", path, opts),
  post: (path, body, opts) => request("POST", path, { ...opts, body }),
  del: (path, opts) => request("DELETE", path, opts),
};

/** Liveness ping (GET /) for the offline banner. */
export async function ping() {
  try {
    const res = await fetch(`${API_BASE}/`, { signal: AbortSignal.timeout(4000) });
    return res.ok;
  } catch {
    return false;
  }
}

/** Multipart upload for POST /sources/apple_health/import. */
export async function uploadAppleHealth(file) {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/sources/apple_health/import`, {
    method: "POST",
    body: form,
  });
  let body = null;
  try {
    body = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) throw new ApiError(extractMessage(body, res.status), res.status, body);
  return body;
}

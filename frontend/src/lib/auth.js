/**
 * Local-first auth crypto + validation helpers.
 *
 * Second Mind has no auth server (it's a local-first, single-machine app), so accounts
 * live entirely in the browser. We still treat credentials seriously: passwords are never
 * stored in plaintext — only a PBKDF2-SHA256 derivation with a per-account random salt is
 * persisted. Web Crypto (`crypto.subtle`) is available because localhost is a secure context.
 */

const PBKDF2_ITERATIONS = 100_000;

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

/** 16 random bytes as hex — a fresh salt per account. */
export function randomSalt() {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return bytesToHex(a);
}

/** PBKDF2-SHA256(password, salt) → 256-bit hex digest. Async (Web Crypto). */
export async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: hexToBytes(saltHex), iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    keyMaterial,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

/** Constant-ish-time hex compare (length-checked, then char-by-char). */
export function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value) {
  return EMAIL_RE.test(String(value).trim());
}

export function normalizeEmail(value) {
  return String(value).trim().toLowerCase();
}

/**
 * Lightweight password strength estimate → { score 0–4, label, hint }.
 * Purely advisory UI feedback; the only hard rule enforced at submit is min length 8.
 */
export function passwordStrength(password) {
  const pw = password ?? "";
  if (!pw) return { score: 0, label: "", hint: "" };

  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  score = Math.min(4, score);

  const labels = ["too short", "weak", "fair", "good", "strong"];
  let hint = "";
  if (pw.length < 8) hint = "Use at least 8 characters.";
  else if (score <= 2) hint = "Mix upper, lower, numbers, and a symbol.";

  return { score, label: labels[score], hint };
}

/** Initials for the account avatar, e.g. "Keshav Joshi" → "KJ". */
export function initialsOf(name, email) {
  const source = (name || "").trim() || (email || "").trim();
  if (!source) return "·";
  const parts = source.split(/[\s@.]+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

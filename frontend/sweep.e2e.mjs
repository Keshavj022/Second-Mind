// Visits every page against the live backend, records the API calls each one fires and any
// console/page errors, and checks an expected marker rendered. Proves the pages are wired.
import { chromium } from "playwright-core";

const BASE = process.env.E2E_BASE || "http://127.0.0.1:3137";
const API = process.env.API_BASE || "http://127.0.0.1:8137";
const EXE = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-linux64/chrome-headless-shell`;

// Grab a real thought id so /thoughts/[id] can be exercised.
let thoughtId = "missing";
try {
  const r = await fetch(`${API}/thoughts?limit=1`);
  const j = await r.json();
  if (Array.isArray(j) && j[0]) thoughtId = j[0].id;
} catch {}

const ROUTES = [
  ["/", /Second Mind/],
  ["/twin/best", /Best Self/],
  ["/thoughts", /Thoughts/],
  [`/thoughts/${thoughtId}`, /all thoughts/],
  ["/checkin", /arriving|reached|can't be reached/i],
  ["/sources", /Sources/],
  ["/synthesis", /Synthesis/],
  ["/inspector", /Inspector/],
  ["/settings", /Settings/],
];

const browser = await chromium.launch({
  executablePath: EXE,
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

let failures = 0;
for (const [route, marker] of ROUTES) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  const apiCalls = new Set();
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("requestfinished", (req) => {
    const u = req.url();
    if (u.startsWith(API)) apiCalls.add(`${req.method()} ${u.slice(API.length).split("?")[0]}`);
  });

  let ok = false;
  let detail = "";
  try {
    await page.goto(`${BASE}${route}`, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(2500);
    const body = await page.locator("body").innerText();
    ok = marker.test(body);
    detail = ok ? "" : `marker ${marker} not found`;
  } catch (e) {
    detail = e.message.split("\n")[0];
  }

  // Expected "no data yet" 404s (e.g. a twin with no synthesis) are handled by the UI; not failures.
  const realErrors = errors.filter(
    (e) => !/DevTools|WebGL|THREE|preload|Lighthouse|hydrat|404 \(Not Found\)|status of 404/i.test(e),
  );
  const status = ok && realErrors.length === 0 ? "PASS" : "FAIL";
  if (status === "FAIL") failures++;
  console.log(`${status}  ${route}`);
  console.log(`       api: ${[...apiCalls].join(", ") || "(none)"}`);
  if (detail) console.log(`       note: ${detail}`);
  if (realErrors.length) console.log(`       errors: ${realErrors.slice(0, 3).join(" | ").slice(0, 240)}`);
  await page.close();
}

await browser.close();
console.log(`\n${failures === 0 ? "ALL PAGES OK ✓" : failures + " PAGE(S) FAILED ✗"}`);
process.exitCode = failures ? 1 : 0;

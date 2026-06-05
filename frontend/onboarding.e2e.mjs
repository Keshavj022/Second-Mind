// Drives the full onboarding wizard in a headless browser against the live dev server.
// Usage: node onboarding.e2e.mjs   (frontend on :3137 -> backend on :8137)
import { chromium } from "playwright-core";

const BASE = process.env.E2E_BASE || "http://127.0.0.1:3137";
const EXE =
  process.env.CHROME ||
  `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1217/chrome-headless-shell-linux64/chrome-headless-shell`;

const log = (...a) => console.log(...a);
let step = 0;
const ok = (m) => log(`  ✓ ${++step}. ${m}`);

const browser = await chromium.launch({
  executablePath: EXE,
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

try {
  // 1. Welcome
  await page.goto(`${BASE}/onboarding/welcome`, { waitUntil: "domcontentloaded" });
  const begin = page.getByRole("button", { name: /Begin/ });
  await begin.waitFor({ timeout: 20000 });
  ok("Welcome renders");
  await begin.click();

  // 2. Personality — items fetched from backend; answer all 30 via keyboard 1–5
  await page.waitForURL("**/onboarding/personality");
  await page.getByText("1 / 30").waitFor({ timeout: 15000 });
  ok("Personality loaded 30 items from backend");
  const revealEnabled = () =>
    page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((x) =>
        /Reveal traits/.test(x.textContent || ""),
      );
      return !!(b && !b.disabled);
    });
  // Answer every item by pressing a key; robust to the auto-advance race + any dropped
  // keypress (we just keep pressing the current item until "Reveal traits" enables).
  for (let guard = 0; guard < 90; guard++) {
    if (await revealEnabled()) break;
    await page.keyboard.press("4");
    await page.waitForTimeout(240);
  }
  if (!(await revealEnabled())) throw new Error("could not answer all 30 personality items");
  await page.getByRole("button", { name: /Reveal traits/ }).click();
  await page.getByText("This is who you said you are").waitFor({ timeout: 15000 });
  ok("Traits revealed (backend scored the submission)");
  await page.getByRole("button", { name: /Continue/ }).click();

  // 3. Values — sliders; just continue (defaults submit fine)
  await page.waitForURL("**/onboarding/values");
  await page.getByText("What do you value?").waitFor({ timeout: 15000 });
  ok("Values inventory loaded");
  await page.getByRole("button", { name: /Continue/ }).click();

  // 4. Identity — three prompts (each animates in; wait for its heading before filling)
  await page.waitForURL("**/onboarding/identity");
  const prompts = [
    "Describe the person you want to become.",
    "Describe who you are today, honestly.",
    "Describe who you fear becoming if you drift.",
  ];
  for (let i = 0; i < 3; i++) {
    await page.getByText(prompts[i]).waitFor({ timeout: 10000 });
    const ta = page.locator("textarea");
    await ta.fill(`Test identity answer ${i + 1}. I want to be present and disciplined.`);
    const btnName = i < 2 ? "Next →" : "Seed my mind map";
    const btn = page.getByRole("button", { name: btnName, exact: true });
    await page.waitForFunction(
      (n) => {
        const b = [...document.querySelectorAll("button")].find(
          (x) => (x.textContent || "").trim() === n,
        );
        return b && !b.disabled;
      },
      btnName,
      { timeout: 8000 },
    );
    await btn.click();
  }
  ok("Identity submitted (3 prompts)");

  // 5. Connect sources — skip to twins
  await page.waitForURL("**/onboarding/connect");
  await page.getByText("Connect your life.").waitFor({ timeout: 15000 });
  ok("Connect-sources step loaded from GET /sources");
  await page.getByText(/skip to my twins/).click();

  // 6. Reveal — complete + reveal three twins, then Enter
  await page.waitForURL("**/onboarding/reveal");
  const enter = page.getByRole("button", { name: /^Enter$/ });
  await enter.waitFor({ timeout: 20000 });
  ok("Mind-map reveal completed (POST /onboarding/complete) and showed twins");
  await enter.click();

  // 7. Landed on Home (gate now passes since mind map exists)
  await page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 15000 });
  await page.getByText("Second Mind").first().waitFor({ timeout: 15000 });
  ok("Reached Home after onboarding (onboarding gate satisfied)");

  log("\nONBOARDING UI FLOW PASSED ✓");
  const realErrors = errors.filter(
    (e) => !/Download the React DevTools|WebGL|THREE|Lighthouse|preload/i.test(e),
  );
  if (realErrors.length) {
    log(`\n⚠ console/page errors (${realErrors.length}):`);
    realErrors.slice(0, 8).forEach((e) => log("   - " + e.slice(0, 200)));
  } else {
    log("No console/page errors.");
  }
} catch (e) {
  log("\n✗ FAILED at step " + (step + 1) + ": " + e.message);
  await page.screenshot({ path: "onboarding-failure.png" }).catch(() => {});
  log("Recent errors:", errors.slice(-5));
  process.exitCode = 1;
} finally {
  await browser.close();
}

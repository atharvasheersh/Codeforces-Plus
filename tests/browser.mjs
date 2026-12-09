import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../", import.meta.url)),
  extension = process.env.EXTENSION_DIR || path.join(root, "extension");
const tmp = await mkdtemp(path.join(tmpdir(), "cfplus-test-"));
const context = await chromium.launchPersistentContext(tmp, {
  channel: "chromium",
  headless: true,
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: [
    "--disable-extensions-except=" + extension,
    "--load-extension=" + extension,
  ],
});
const errors = [];
try {
  const worker =
    context.serviceWorkers()[0] ||
    (await context.waitForEvent("serviceworker"));
  const base = "chrome-extension://" + new URL(worker.url()).hostname;
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(15000);
  await page.goto(base + "/popup.html");
  await page.getByRole("link", { name: "Open problem" }).waitFor();
  await page.getByLabel("Problem rating", { exact: true }).selectOption("2200");
  await page.getByRole("button", { name: "Find problem", exact: true }).click();
  await page.getByText("Rating pick · 2200").waitFor();
  const first = await page
    .getByRole("link", { name: "Open problem" })
    .getAttribute("href");
  await page.getByRole("button", { name: "+ Save", exact: true }).click();
  await page.getByRole("link", { name: "✓ Saved" }).waitFor();
  await page.getByRole("button", { name: "Find problem", exact: true }).click();
  await page.waitForFunction(
    (url) => document.querySelector(".hero a")?.href !== url,
    first,
  );
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await page
    .getByRole("combobox", { name: /Stage for/ })
    .selectOption("Practicing");
  await page.getByLabel("Filter library").selectOption("Practicing");
  await page.getByRole("button", { name: "Remove", exact: true }).waitFor();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  assert.match(
    await readFile(await (await download).path(), "utf8"),
    /Practicing/,
  );
  console.log(
    "PASS popup, exact rating, rotation, save, library stages, CSV download",
  );
  if (process.env.LIVE_CF === "1") {
    await page.goto(base + "/dashboard.html#progress");
    await page.getByLabel("Codeforces handle", { exact: true }).fill("tourist");
    await page.getByRole("button", { name: "Connect handle" }).click();
    await page
      .getByText("Solved by rating", { exact: true })
      .waitFor({ timeout: 180000 });
    const live = await worker.evaluate(async () => {
      const { profile } = await chrome.storage.local.get("profile");
      return { handle: profile.handle, solved: profile.solved.length };
    });
    assert.ok(live.solved > 0);
    console.log("PASS live API profile and accepted history", live);
    await page.goto(base + "/dashboard.html#contests");
    await page
      .getByText("Loading public contest schedule…")
      .waitFor({ state: "hidden" });
    await page.getByText(/For an email reminder/).waitFor({ timeout: 45000 });
    console.log("PASS live contest schedule");
    await page.getByLabel("Contest ID", { exact: true }).fill("2");
    await page.getByRole("button", { name: "Check rating" }).click();
    await page
      .getByText("Official rating change", { exact: true })
      .waitFor({ timeout: 45000 });
    console.log("PASS published Codeforces result for tourist in contest 2");
  }
  // Override only the worker's upstream HTTP boundary; exercise the installed
  // manifest, storage, messaging, and DOM normally in a temporary profile.
  await worker.evaluate(async () => {
    await chrome.storage.local.remove(["contestCache", "profile"]);
    const original = globalThis.fetch.bind(globalThis);
    const problem = {
      contestId: 4,
      index: "A",
      name: "Watermelon",
      rating: 800,
      tags: ["math", "brute force"],
    };
    const start = Math.floor(Date.now() / 1000) + 7200;
    globalThis.fetch = async (input, init) => {
      const url = new URL(input);
      if (url.origin !== "https://codeforces.com") return original(input, init);
      const method = url.pathname.split("/").pop(),
        q = url.searchParams;
      const data = {
        "user.info": () =>
          q
            .get("handles")
            .split(";")
            .map((handle) => ({ handle, rating: 1500, rank: "specialist" })),
        "user.status": () => [
          { problem, verdict: "OK" },
          {
            problem: { ...problem, contestId: 5, name: "Test attempt" },
            verdict: "WRONG_ANSWER",
          },
        ],
        "contest.list": () => [
          {
            id: 100,
            name: "Practice calendar fixture",
            phase: "BEFORE",
            startTimeSeconds: start,
            durationSeconds: 7200,
          },
        ],
        "user.rating": () => [
          {
            contestId: 99,
            oldRating: 1450,
            newRating: 1500,
            contestName: "Published round",
            rank: 20,
          },
        ],
        "contest.standings": () => ({
          contest: { id: 98, name: "Live round", phase: "CODING", type: "CF" },
          rows: ["p1", "sample", "p2"].map((handle, i) => ({
            rank: i + 1,
            party: { participantType: "CONTESTANT", members: [{ handle }] },
          })),
        }),
      };
      return Response.json({ status: "OK", result: data[method]() });
    };
  });
  await page.goto(base + "/dashboard.html#progress");
  await page.getByLabel("Codeforces handle", { exact: true }).fill("sample");
  await page.getByRole("button", { name: "Connect handle" }).click();
  await page.getByText("Solved by rating", { exact: true }).waitFor();
  await page.getByText("Test attempt", { exact: true }).waitFor();
  await page.getByText("brute force", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Contests", exact: true }).click();
  await page.getByText("Practice calendar fixture").waitFor();
  assert.match(
    await page
      .getByRole("link", { name: "Calendar ↗", exact: true })
      .getAttribute("href"),
    /calendar.google.com/,
  );
  await page.getByLabel("Contest ID", { exact: true }).fill("99");
  await page.getByRole("button", { name: "Check rating" }).click();
  await page.getByText("Official rating change", { exact: true }).waitFor();
  await page.getByLabel("Contest ID", { exact: true }).fill("98");
  await page.getByRole("button", { name: "Check rating" }).click();
  await page
    .getByText("Estimated rating change", { exact: true })
    .waitFor({ timeout: 30000 });
  console.log(
    "PASS synced progress charts, contest clock, calendar, official and provisional predictions",
  );
  // Browser permission dialogs are outside this headless test. Exercise Chrome's
  // real alarm scheduling and cancellation with the grant precondition supplied.
  await worker.evaluate(() => {
    const contains = chrome.permissions.contains.bind(chrome.permissions);
    chrome.permissions.contains = (arg) =>
      arg.permissions?.includes("notifications")
        ? Promise.resolve(true)
        : contains(arg);
  });
  const alarmTime = await page.evaluate(async () => {
    const r = await chrome.runtime.sendMessage({
      type: "remind",
      id: 100,
      enable: true,
    });
    if (!r.ok) throw Error(r.error);
    return (await chrome.alarms.get("contest-100")).scheduledTime;
  });
  assert.ok(alarmTime > Date.now() + 60000);
  await page.evaluate(() =>
    chrome.runtime.sendMessage({ type: "remind", id: 100, enable: false }),
  );
  assert.equal(
    await worker.evaluate(() => chrome.alarms.get("contest-100")),
    undefined,
  );
  console.log("PASS optional reminder scheduling and cancellation");
  const content = await context.newPage();
  await content.route("https://codeforces.com/contest/4/problem/A", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<div class="problem-statement"><div class="header"><div class="title">A. Watermelon</div></div></div>',
    }),
  );
  await content.goto("https://codeforces.com/contest/4/problem/A");
  await content
    .getByRole("button", { name: "Save Watermelon to Codeforces Plus" })
    .click();
  await content
    .getByRole("button", { name: "Saved to Codeforces Plus" })
    .waitFor();
  await page.goto(base + "/dashboard.html#library");
  await page.getByRole("link", { name: "Watermelon" }).waitFor();
  await page.getByText("✓ Solved").waitFor();
  await page.reload();
  await page.getByRole("link", { name: "Watermelon" }).waitFor();
  console.log("PASS Codeforces page save button, accepted status, persistence");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(base + "/dashboard.html#practice");
  await page.getByRole("button", { name: "1200", exact: true }).click();
  await page.getByRole("button", { name: "Find a 1200 problem" }).click();
  await page.getByText("Rating pick · 1200").waitFor();
  await mkdir(path.join(root, "test-results"), { recursive: true });
  await page.screenshot({
    path: path.join(root, "test-results", "practice.png"),
  });
  assert.deepEqual(errors, []);
  console.log("PASS full dashboard, no uncaught UI errors");
} finally {
  await context.close();
  await rm(tmp, {
    recursive: true,
    force: true,
    maxRetries: 4,
    retryDelay: 300,
  });
}

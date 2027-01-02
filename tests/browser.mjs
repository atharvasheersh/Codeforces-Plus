import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { chromiumPath } from "../scripts/chromium.js";

const repo = fileURLToPath(new URL("../", import.meta.url));
const release = process.env.EXTENSION_DIR || path.join(repo, "extension");
const previous = process.env.PREVIOUS_EXTENSION_DIR;
const temp = await mkdtemp(path.join(tmpdir(), "cfplus-site-"));
const install = path.join(temp, "extension");
const start = Math.floor(Date.now() / 1000) + 7200;
const origin = "https://codeforces.com";
const errors = [];
let context;

function launch() {
  return chromium.launchPersistentContext(path.join(temp, "profile"), {
    channel: "chromium",
    headless: true,
    executablePath: chromiumPath(),
    viewport: { width: 1280, height: 800 },
    ignoreDefaultArgs: ["--disable-extensions"],
    args: ["--enable-unsafe-extension-debugging"],
  });
}
function worker() {
  return context.serviceWorkers()[0] || context.waitForEvent("serviceworker");
}
function watch(page) {
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.text().startsWith("Codeforces Plus:"))
      errors.push(message.text());
  });
  page.setDefaultTimeout(16000);
  return page;
}
const problem = {
  contestId: 4,
  index: "A",
  name: "Watermelon",
  rating: 800,
  tags: ["math", "brute force"],
};
const legacyProfile = {
  handle: "sample",
  rating: 1500,
  rank: "specialist",
  updated: Date.now(),
  solved: [{ ...problem, solvedAt: Math.floor(Date.now() / 1000) - 200 }],
  attempted: [{ ...problem, contestId: 5, name: "Test attempt" }],
};
const legacySaved = [
  {
    contestId: 580,
    index: "C",
    name: "Kefa and Park",
    rating: 1500,
    tags: ["trees"],
    stage: "Practicing",
  },
];

async function fixture() {
  await (
    await worker()
  ).evaluate(
    ({ problem, start }) => {
      const original = globalThis.fetch.bind(globalThis);
      globalThis.fetch = async (input, options) => {
        const url = new URL(input);
        if (url.origin !== "https://codeforces.com")
          return original(input, options);
        if (globalThis.networkDown) throw Error("Test offline");
        const method = url.pathname.split("/").pop();
        const q = url.searchParams;
        const fail = (comment) => Response.json({ status: "FAILED", comment });
        const endpoints = {
          "user.info": () =>
            q
              .get("handles")
              .split(";")
              .map((handle) => ({ handle, rating: 1500, rank: "specialist" })),
          "user.status": () => [
            ...(globalThis.recovering ? [
              { problem, id: 1, author: { participantType: "CONTESTANT" }, creationTimeSeconds: Date.now()/1000 },
              { problem, id: 2, author: { participantType: "PRACTICE" }, creationTimeSeconds: Date.now()/1000, verdict: "OK" },
            ] : []),
            { problem, verdict: "OK", creationTimeSeconds: start - 10000 },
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
            contest: {
              id: 98,
              name: "Live round",
              phase: "CODING",
              type: "CF",
            },
            rows: ["p1", "sample", "p2"].map((handle, index) => ({
              rank: index + 1,
              party: { participantType: "CONTESTANT", members: [{ handle }] },
            })),
          }),
        };
        if (method === "user.info" && q.get("handles") === "unknown")
          return fail("Handle not found.");
        return endpoints[method]
          ? Response.json({ status: "OK", result: endpoints[method]() })
          : fail("Unexpected endpoint");
      };
    },
    { problem, start },
  );
}

const layoutCSS =
  "html{font-size:10px}body{font:1.4rem verdana,arial,sans-serif;margin:24px}h4{font-size:1.2em}.second-level-menu-list{list-style:none;display:flex;gap:16px;padding:0}.second-level-menu-list a{color:black;text-transform:uppercase;font:bold 1.2rem sans-serif;text-decoration:none}a:link{color:#0000cc}#body{max-width:1180px;margin:auto}#sidebar{float:right;width:305px;margin-left:18px}#pageContent{overflow:hidden;min-height:400px}.roundbox{border:1px solid #bfc5ce;border-radius:5px;margin-bottom:14px}.caption{color:#3b5998;font-size:1.5rem;font-weight:bold;margin:.2em 0;padding:0 0 .3em .5em;border-bottom:1px solid #b9b9b9}.native-body,.native-post{padding:12px}.native-post p{max-width:580px}@media(max-width:720px){body{margin:9px}#sidebar{display:none}}";
async function matchTypography(panel, selectors) {
  for (const [inside, outside] of Object.entries(selectors)) {
    const [actual, expected] = await panel.evaluate((host, [inside, outside]) => {
      function typography(node) {
        const { fontFamily, fontSize, fontWeight, color, lineHeight } =
          getComputedStyle(node);
        return { fontFamily, fontSize, fontWeight, color, lineHeight };
      }
      return [
        typography(host.shadowRoot.querySelector(inside)),
        typography(document.querySelector(outside)),
      ];
    }, [inside, outside]);
    assert.deepEqual(actual, expected, inside + " should match " + outside);
  }
}

function documentFor(kind) {
  const attention =
    '<div class="roundbox" id="native-attention"><div class="caption">→ Pay attention</div><div class="native-body"><b>Before contest</b><p>Educational Codeforces Round</p><a href="/contests">Register now »</a></div></div>';
  const sidebar =
    '<aside id="sidebar">' +
    (kind === "fallback" ? "" : attention) +
    '<div class="roundbox" id="native-user"><div class="caption">→ Codeforces</div><div class="native-body">Contest announcements and rankings</div></div></aside>';
  const home =
    '<article class="roundbox native-post"><h1>Codeforces Round</h1><p>Welcome to the upcoming round. The contest schedule and recent announcements are available on Codeforces.</p><a href="/contests">View contest schedule</a></article>';
  const contents = {
    home,
    fallback: home,
    profile:
      '<div class="second-level-menu"><ul class="second-level-menu-list"><li><a href="/profile/sample">sample</a></li><li><a href="/contests/with/sample">Contests</a></li></ul></div><div class="userbox"><h1>sample</h1><p>Native profile information</p></div><div id="native-rating"><h4>Native rating graph</h4></div>',
    contests:
      '<div class="contestList"><div class="datatable" id="native-schedule"><div>Current or upcoming contests</div><table><tr><td>Native round</td></tr></table></div><div id="native-past">Past contests</div></div>',
    problem:
      '<div class="problem-statement"><div class="header"><div class="title">A. Watermelon</div></div></div>',
    problemset:
      '<table class="problems"><tr><td><a href="/problemset/problem/71/A">71A</a></td><td><a href="/problemset/problem/71/A">Way Too Long Words</a></td></tr></table>',
  };
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/fixture.css"><body><div id="body"><nav><a href="/">Codeforces</a> &nbsp; <a href="/contests">Contests</a> &nbsp; <a href="/profile/sample">Profile</a></nav><hr>' +
    sidebar +
    '<div id="pageContent">' +
    contents[kind] +
    "</div></div></body></html>"
  );
}
async function routeSite() {
  await context.route("https://codeforces.com/**", (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() !== "GET") {
      errors.push("Unexpected network write");
      return route.abort();
    }
    if (url.pathname === "/problemset/submit")
      return route.fulfill({ contentType: "text/html", body: `
        <div class="lang-chooser"><a href="/profile/sample">sample</a></div>
        <form method="post"><input name="csrf_token" value="mock">
        <input name="submittedProblemCode"><select name="programTypeId"><option value="7">C++</option></select>
        <textarea name="source"></textarea><input type="submit"></form>` });
    if (url.pathname === "/fixture.css")
      return route.fulfill({ contentType: "text/css", body: layoutCSS });
    const kind = url.searchParams.has("noAttention")
      ? "fallback"
      : url.pathname === "/contests"
        ? "contests"
        : url.pathname.startsWith("/profile/")
          ? "profile"
          : url.pathname.includes("/problem/")
            ? "problem"
            : url.pathname === "/problemset"
              ? "problemset"
              : "home";
    return route.fulfill({
      contentType: "text/html",
      headers: {
        "Content-Security-Policy":
          "default-src 'self'; style-src 'self'; script-src 'self'; object-src 'none'",
      },
      body: documentFor(kind),
    });
  });
}

try {
  await cp(previous || release, install, { recursive: true });
  context = await launch();
  const devtools = await context.browser().newBrowserCDPSession();
  const { id: extensionId } = await devtools.send("Extensions.loadUnpacked", {
    path: install,
  });
  await devtools.detach();
  let background = await worker();
  if (previous) {
    assert.equal(
      await background.evaluate(() => chrome.runtime.getManifest().version),
      "1.0.1",
    );
    await background.evaluate(
      ({ profile, saved }) => chrome.storage.local.set({ profile, saved }),
      { profile: legacyProfile, saved: legacySaved },
    );
    // Updating files in place leaves the running worker and content-script
    // registration on the previous build until Chromium reloads the install.
    await cp(release, install, { recursive: true, force: true });
    const stale = await context.newPage();
    await stale.goto("chrome-extension://" + extensionId + "/popup.html");
    await stale.getByText(/Chrome is still using an older copy/).waitFor();
    const manager = context.waitForEvent("page");
    await stale.getByRole("button", { name: "Open Extensions" }).click();
    const extensions = await manager;
    await extensions.waitForURL("chrome://extensions/");
    const item = extensions
      .locator("extensions-item")
      .filter({ hasText: "Codeforces Plus" });
    const reload = item.getByRole("button", { name: "Reload", exact: true });
    const developerMode = extensions.locator("#devMode");
    if (!(await developerMode.evaluate((toggle) => toggle.checked)))
      await developerMode.click();
    await reload.click();
    await item.getByText("2.0.0", { exact: true }).waitFor();
    await extensions.close();
  }
  const base = "chrome-extension://" + extensionId;
  await routeSite();
  const popup = watch(await context.newPage());
  await popup.goto(base + "/popup.html");
  const handle = popup.getByLabel("Codeforces handle");
  await handle.waitFor().catch(async (error) => {
    throw Error(
      (await popup.locator("body").innerText()) + "\n" + errors.join("\n"),
      { cause: error },
    );
  });
  background = await worker();
  assert.equal(new URL(background.url()).hostname, extensionId);
  assert.equal(
    await background.evaluate(() => chrome.runtime.getManifest().version),
    "2.0.0",
  );
  assert.ok(background.url().endsWith("/background.js"));
  await fixture();
  if (previous) {
    await popup.getByText("Connected as sample").waitFor();
    const migrated = watch(await context.newPage());
    await migrated.goto(origin + "/profile/Sample");
    await migrated.getByRole("link", { name: "Saved", exact: true }).click();
    await migrated.getByLabel("Stage for Kefa and Park").waitFor();
    assert.equal(
      await migrated.getByLabel("Stage for Kefa and Park").inputValue(),
      "Practicing",
    );
    await migrated.close();
    await popup.getByRole("button", { name: "Disconnect" }).click();
    await popup
      .getByRole("heading", { name: "Configure Codeforces handle" })
      .waitFor();
    console.log(
      "PASS stale-worker recovery and in-place upgrade preserve the profile and practice stage",
    );
  }
  await popup
    .getByRole("heading", { name: "Configure Codeforces handle" })
    .waitFor();
  assert.equal(await popup.getByRole("navigation").count(), 0);
  await handle.fill("unknown");
  await popup.getByRole("button", { name: "Connect", exact: true }).click();
  await popup.getByText("Handle not found.").waitFor();
  await handle.fill("sample");
  await popup.getByRole("button", { name: "Connect", exact: true }).click();
  await popup.getByText("Connected as sample").waitFor();
  await popup.getByRole("button", { name: "Resync" }).waitFor();
  console.log("PASS account-only popup, invalid handle and first-time setup");

  const requestDraft = (fields) => popup.evaluate(m => chrome.runtime.sendMessage(m),
    { type: "draft", handle: "sample", ...fields });
  const sampleDraft = { problem: "4A", language: "7", source: "test source", revision: null };
  assert.equal((await requestDraft({ handle: "other" })).ok, false);
  const savedDraft = (await requestDraft({ ...sampleDraft, action: "save" })).value;
  assert.equal(savedDraft.source, sampleDraft.source);
  assert.equal((await requestDraft({ ...sampleDraft, action: "arm" })).ok, false);
  const attempts = await Promise.all([1,2].map(() => requestDraft({ ...savedDraft, action: "arm" })));
  assert.equal(attempts.filter(x => x.ok).length, 1);
  const armed = (await requestDraft({})).value;
  assert.ok(armed.started);
  assert.equal((await requestDraft({ ...armed, action: "clear" })).ok, false);
  assert.equal((await requestDraft({ ...armed, action: "unlock" })).ok, false);
  await background.evaluate(() => { globalThis.recovering = true; });
  assert.equal((await requestDraft({ type: "receipt" })).value.id, 2);
  await background.evaluate(async () => {
    globalThis.recovering = false;
    const key = "practice:sample";
    const item = (await chrome.storage.local.get(key))[key];
    await chrome.storage.local.set({ [key]: { ...item, started: Date.now()-30000 } });
  });
  const unlocked = (await requestDraft({ ...armed, action: "unlock" })).value;
  assert.equal(unlocked.source, sampleDraft.source);
  assert.ok((await requestDraft({ ...unlocked, action: "clear" })).ok);
  console.log("PASS draft isolation, concurrent submit lock, status recovery and manual unlock");

  const home = watch(await context.newPage());
  await home.goto(origin + "/");
  const results = path.join(repo, "test-results");
  await mkdir(results, { recursive: true });
  const practice = home.locator("#cfplus-practice");
  await practice.getByRole("heading").waitFor();
  assert.equal(await practice.count(), 1);
  await matchTypography(practice, {
    h2: "#native-attention .caption",
    ".controls button": "#native-attention a",
    select: "#native-attention .native-body",
  });
  assert.equal(
    await practice.evaluate((host) => host.nextElementSibling.id),
    "native-attention",
  );
  assert.equal(
    await practice.evaluate(
      (host) => host.shadowRoot.adoptedStyleSheets.length,
    ),
    1,
  );
  assert.match(
    await practice.locator("h2").evaluate(node => getComputedStyle(node, "::before").content),
    /→/,
  );
  const help = practice.getByRole("button", { name: "How are problems recommended?" });
  await help.click();
  await practice.getByRole("dialog").getByText(/weighted median/).first().waitFor();
  await home.screenshot({ path: path.join(results, "help.png") });
  await home.keyboard.press("Escape");
  await practice.getByRole("dialog").waitFor({ state: "hidden" });
  await practice.getByRole("button", { name: "Suggest a problem" }).click();
  await practice.locator(".problem a").waitFor();
  assert.ok(
    !(await practice.locator(".problem a").getAttribute("href")).endsWith(
      "/4/problem/A",
    ),
  );
  await practice.getByLabel("Problem rating").selectOption("2200");
  await practice.getByRole("button", { name: "Find problem" }).click();
  await practice.getByText("2200 rating").waitFor();
  const pick = await practice.locator(".problem a").getAttribute("href");
  await practice.getByRole("button", { name: "+ Save", exact: true }).click();
  await practice.getByRole("link", { name: "Saved", exact: true }).waitFor();
  const notice = home.locator("#cfplus-notice");
  await notice.getByText("Problem saved.").waitFor();
  const bounds = await notice.boundingBox();
  const viewport = home.viewportSize();
  assert.equal(viewport.width - bounds.x - bounds.width, 16);
  assert.equal(viewport.height - bounds.y - bounds.height, 16);
  const savedUrl = await notice.getByRole("link").getAttribute("href");
  assert.equal(savedUrl, "/profile/sample#cfplus-saved");
  await practice.getByRole("button", { name: "Find problem" }).click();
  await home.waitForFunction(
    (url) =>
      document
        .querySelector("#cfplus-practice")
        .shadowRoot.querySelector(".problem a").href !== url,
    pick,
  );

  await home.screenshot({ path: path.join(results, "practice.png") });
  await home.setViewportSize({ width: 360, height: 760 });
  await home.waitForFunction(
    () =>
      document.querySelector("#pageContent").firstElementChild.id ===
      "cfplus-practice",
  );
  assert.equal(
    await home.evaluate(() => document.documentElement.scrollWidth),
    360,
  );
  await home.screenshot({ path: path.join(results, "practice-narrow.png") });
  await help.click();
  const dialog = practice.getByRole("dialog");
  await dialog.waitFor();
  assert.ok(await dialog.evaluate(node => node.scrollWidth === node.clientWidth));
  await dialog.getByRole("button", { name: "Close explanation" }).click();
  await home.setViewportSize({ width: 1280, height: 800 });
  await home.goto(origin + "/?noAttention=1");
  await practice.getByRole("heading").waitFor();
  assert.equal(
    await practice.evaluate(
      (host) => host.parentElement.firstElementChild === host,
    ),
    true,
  );
  console.log(
    "PASS practice placement, responsive layout, both pickers and save",
  );

  const profile = watch(await context.newPage());
  await profile.goto(origin + "/profile/sample");
  const analytics = profile.locator("#cfplus-analytics");
  await analytics.getByText("Solved by rating").waitFor();
  assert.equal(
    await analytics.evaluate((host) => host.previousElementSibling.id),
    "native-rating",
  );
  await analytics.getByText("Solved by tag").waitFor();
  await analytics.getByText(/Last synced/).waitFor();
  await matchTypography(analytics, {
    h2: "#native-rating h4",
    h3: "#native-rating h4",
    ".bar span": ".userbox p",
    button: "nav a",
  });
  await analytics.getByText("Attempted but unsolved (1)").click();
  await analytics.getByRole("link", { name: "Test attempt" }).waitFor();
  const library = profile.locator("#cfplus-saved");
  const tab = profile.locator(".second-level-menu-list li:nth-child(2) + li a");
  assert.equal(await tab.textContent(), "Saved");
  assert.equal(await tab.evaluate(a => getComputedStyle(a).color), "rgb(204, 0, 0)");
  assert.equal(await library.isVisible(), false);
  await tab.click();
  await library.getByRole("heading", { name: /Saved problems/ }).waitFor();
  const stage = library.getByRole("combobox", { name: /Stage for/ }).last();
  await stage.selectOption("Reviewed");
  await library.getByLabel("Filter saved problems").selectOption("Reviewed");
  await library.getByRole("button", { name: /Remove/ }).waitFor();
  const download = profile.waitForEvent("download");
  await library.getByRole("button", { name: "Export CSV" }).click();
  assert.match(
    await readFile(await (await download).path(), "utf8"),
    /Reviewed/,
  );
  await profile.screenshot({ path: path.join(results, "library.png") });
  await library.getByText("Back to profile").click();
  await library.waitFor({ state: "hidden" });
  await profile.getByRole("button", { name: "Find problem" }).click();
  await profile.getByRole("button", { name: "+ Save", exact: true }).click();
  await profile.locator("#cfplus-notice a").click();
  await library.getByRole("heading", { name: previous ? "Saved problems (3)" : "Saved problems (2)" }).waitFor();
  await library.getByText("Back to profile").click();
  await profile.reload();
  await analytics.getByText("Solved by tag").waitFor();
  await profile.screenshot({ path: path.join(results, "analytics.png") });
  const other = watch(await context.newPage());
  await other.goto(origin + "/profile/other");
  await other.locator("#cfplus-analytics").waitFor({ state: "attached" });
  assert.equal(await other.locator("#cfplus-analytics").isVisible(), false);
  assert.equal(await other.locator('a[href="#cfplus-saved"]').count(), 0);
  console.log("PASS in-profile analytics, private scope, saved stage and CSV");

  const contest = watch(await context.newPage());
  await contest.goto(origin + "/contests");
  const schedule = contest.locator("#cfplus-upcoming");
  await schedule.getByRole("heading", { name: "Upcoming Contests" }).waitFor();
  assert.equal(
    await schedule.evaluate((host) => host.previousElementSibling.id),
    "native-schedule",
  );
  await schedule.getByText("Practice calendar fixture").waitFor();
  await schedule.getByText(/^In /).waitFor();
  assert.match(
    await schedule
      .getByRole("link", { name: "Calendar ↗", exact: true })
      .getAttribute("href"),
    /calendar.google.com/,
  );
  const permissionWindow = context.waitForEvent("page");
  await schedule.getByRole("button", { name: "Remind me" }).click();
  const permission = watch(await permissionWindow);
  await permission
    .getByRole("heading", { name: "Contest notifications" })
    .waitFor();
  // The actual browser permission prompt is outside headless page automation.
  await background.evaluate(() => {
    const contains = chrome.permissions.contains.bind(chrome.permissions);
    chrome.permissions.contains = (arg) =>
      arg.permissions?.includes("notifications")
        ? Promise.resolve(true)
        : contains(arg);
  });
  await permission.evaluate(() => {
    chrome.permissions.request = () => Promise.resolve(true);
  });
  await permission
    .getByRole("button", { name: "Allow and set reminder" })
    .click();
  if (!permission.isClosed()) await permission.waitForEvent("close");
  await contest.evaluate(() => dispatchEvent(new Event("focus")));
  await schedule.getByRole("button", { name: "Cancel reminder" }).waitFor();
  assert.ok(
    (await background.evaluate(() => chrome.alarms.get("contest-100")))
      .scheduledTime > Date.now(),
  );
  await schedule.getByRole("button", { name: "Cancel reminder" }).click();
  await schedule.getByRole("button", { name: "Remind me" }).waitFor();
  assert.equal(
    await background.evaluate(() => chrome.alarms.get("contest-100")),
    undefined,
  );
  await schedule.getByText("Rating predictor", { exact: true }).click();
  const predictionHandle = schedule.getByLabel("Prediction handle");
  await schedule.getByLabel("Contest ID").fill("99");
  await predictionHandle.fill("sample");
  await schedule.getByRole("button", { name: "Check rating" }).click();
  await schedule.getByText("Official rating change").waitFor();
  await schedule.getByLabel("Contest ID").fill("98");
  await schedule.getByRole("button", { name: "Check rating" }).click();
  await schedule.getByText("Estimated rating change").waitFor();
  console.log(
    "PASS in-page contests, permission handoff, alarms and rating predictor",
  );

  const cfProblem = watch(await context.newPage());
  await cfProblem.goto(origin + "/problemset/problem/4/A");
  const quick = cfProblem.getByRole("button", { name: "Quick Submit" });
  const session = await context.newCDPSession(cfProblem);
  async function editorNode(id) {
    const { nodes } = await session.send("DOM.getFlattenedDocument", { depth: -1, pierce: true });
    return nodes.find(node => node.attributes?.some((key,i,a) => key === "id" && a[i+1] === id));
  }
  await session.send("DOM.enable");
  const ready = cfProblem.waitForResponse(origin + "/problemset/submit");
  await quick.click();
  await ready;
  await cfProblem.locator("#cf-quick-practice").waitFor({state:"attached"});
  await context.setOffline(true);
  const source = await editorNode("code");
  await session.send("DOM.focus", { nodeId: source.nodeId });
  await cfProblem.keyboard.insertText("offline draft");
  await cfProblem.keyboard.press("Escape");
  await cfProblem.locator("#cf-quick-practice").waitFor({state:"detached"});
  await context.setOffline(false);
  const stored = await requestDraft({});
  assert.equal(stored.value.source, "offline draft");
  assert.equal(stored.value.problem, "4A");
  assert.equal(stored.value.language, "7");
  await cfProblem.reload();
  const restored = cfProblem.waitForResponse(origin + "/problemset/submit");
  await quick.click();
  await restored;
  await cfProblem.locator("#cf-quick-practice").waitFor({state:"attached"});
  await session.send("DOM.focus", { nodeId: (await editorNode("code")).nodeId });
  await cfProblem.keyboard.press("Control+End");
  await cfProblem.keyboard.insertText(" restored");
  assert.equal(await cfProblem.locator("#cf-quick-practice").evaluate(h => h.shadowRoot), null);
  await cfProblem.keyboard.press("Escape");
  await cfProblem.locator("#cf-quick-practice").waitFor({ state: "detached" });
  assert.equal((await requestDraft({})).value.source, "offline draft restored");
  console.log("PASS packaged Quick Submit offline editing, persistence and restoration on reload");
  await cfProblem
    .getByRole("button", { name: "Save Watermelon to Codeforces Plus" })
    .click();
  await cfProblem.getByText("✓ Saved to library").waitFor();
  await cfProblem.locator("#cfplus-notice a").click();
  await cfProblem.locator("#cfplus-saved").getByRole("link", { name: "Watermelon" }).waitFor();
  await cfProblem.goto(origin + "/problemset");
  await cfProblem
    .getByRole("button", { name: "Save Way Too Long Words to Codeforces Plus" })
    .click();
  await cfProblem.locator("#cfplus-notice").getByText("Problem saved.").waitFor();

  await background.evaluate(async () => {
    globalThis.networkDown = true;
    const { contestCache } = await chrome.storage.local.get("contestCache");
    await chrome.storage.local.set({
      contestCache: { ...contestCache, updated: 0 },
    });
  });
  await contest.reload();
  await schedule.getByText(/Offline schedule/).waitFor();
  await home.reload();
  await practice.getByRole("button", { name: "Suggest a problem" }).click();
  await practice.locator(".problem a").waitFor();
  await profile.reload();
  await analytics.getByText("Solved by rating").waitFor();
  await analytics.getByRole("button", { name: "Sync profile" }).click();
  await analytics.getByText(/Could not reach Codeforces/).waitFor();
  await analytics.getByText("Solved by rating").waitFor();
  console.log(
    "PASS inline problem buttons, offline picks, cached schedule and localized sync error",
  );
  assert.deepEqual(errors, []);
} finally {
  await context?.close();
  await rm(temp, {
    recursive: true,
    force: true,
    maxRetries: 4,
    retryDelay: 300,
  });
}

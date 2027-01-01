import {
  api,
  catalog,
  contests,
  forecast,
  loadProfile,
  refreshCatalog,
} from "./api.js";
import { compact, csv, idOf, suggest, validId } from "./core.js";
const db = chrome.storage.local;
chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
let writing = Promise.resolve();
function serialize(task) {
  const run = writing.then(task);
  writing = run.catch(() => {});
  return run;
}
let syncing = null;
// Keep an actual CSV in this extension's private local filesystem. Rebuild it
// on export as well, so a worker interruption or disk error is recoverable.
async function writeCSV() {
  const { saved, profile } = await db.get({ saved: [], profile: null });
  const root = await navigator.storage.getDirectory();
  const file = await root.getFileHandle("codeforces-plus-library.csv", {
    create: true,
  });
  const stream = await file.createWritable();
  const body = csv(saved, profile?.solved || []);
  await stream.write(body);
  await stream.close();
  return body;
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.saved || changes.profile))
    serialize(writeCSV).catch(() => {});
});
async function sync(handle) {
  if (syncing) throw Error("A profile sync is already in progress.");
  syncing = loadProfile(handle);
  try {
    const profile = await syncing;
    await db.set({ profile, recent: [] });
    return profile.handle;
  } finally {
    syncing = null;
  }
}
const stageNames = ["Queued", "Practicing", "Reviewed"];
const siteActions = new Set([
  "draft",
  "receipt",
  "account",
  "suggest",
  "savePage",
  "pageState",
  "profilePage",
  "syncProfile",
  "stage",
  "remove",
  "exportCSV",
  "contests",
  "forecast",
  "remind",
]);
// Serialize the version check with the write so two tabs cannot arm the same draft.
async function draft(m) {
  const { profile } = await db.get("profile");
  if (!profile || profile.handle !== m.handle)
    throw Error("Connect your handle in Codeforces Plus and reopen Quick Submit.");
  const key = "practice:" + profile.handle.toLowerCase();
  const current = (await db.get(key))[key] || { revision: null };
  if (!m.action) return current;
  if (m.revision !== current.revision)
    throw Error("Draft changed in another tab. Copy your edits and reopen Quick Submit.");
  if (current.started && m.action !== "unlock")
    throw Error("Check your previous submission first.");
  if (m.action === "clear") {
    await db.remove(key);
    return { revision: null };
  }
  let next;
  if (m.action === "unlock") {
    if (!current.started || Date.now() - current.started < 25000)
      throw Error("Wait 25 seconds after starting the upload before unlocking.");
    next = { ...current, started: null };
  } else {
    const { problem, language, source } = m;
    if (typeof problem !== "string" || problem.length > 12 ||
        typeof language !== "string" || language.length > 32 ||
        typeof source !== "string" || source.length > 500000)
      throw Error("Invalid draft or source exceeds 500,000 characters. Copy your edits.");
    next = { problem, language, source };
    if (m.action === "arm") {
      if (!/^[1-9]\d{0,7}[A-Z]\d?$/.test(problem) || !source.trim() || !language)
        throw Error("Incomplete submission.");
      next.started = Date.now();
    }
  }
  next.revision = crypto.randomUUID();
  await db.set({ [key]: next });
  return next;
}

async function receipt(handle) {
  const { started, problem } = await draft({ handle });
  if (!started) throw Error("Reopen Quick Submit to refresh the draft.");
  const rows = await api("user.status", { handle, from: 1, count: 20 });
  // The public API cannot identify source code. Report candidates only.
  const row = rows.find(r => r.author?.participantType === "PRACTICE" &&
    String(r.problem?.contestId) + r.problem?.index === problem &&
    r.creationTimeSeconds * 1000 >= started - 5000 &&
    r.creationTimeSeconds * 1000 <= started + 120000);
  return row ? { id: row.id, contest: row.problem.contestId, verdict: row.verdict || "Pending" } : null;
}

async function route(m, sender) {
  const local = sender.url?.startsWith(chrome.runtime.getURL(""));
  const site = !local && sender.url ? new URL(sender.url) : null;
  if (
    !local &&
    (site?.origin !== "https://codeforces.com" ||
      sender.frameId !== 0 ||
      !siteActions.has(m.type))
  )
    throw Error("Unsupported page.");
  if (
    site &&
    ["profilePage", "syncProfile", "stage", "remove", "exportCSV"].includes(
      m.type,
    )
  ) {
    const { profile } = await db.get("profile");
    const handle = /^\/profile\/([\w.-]+)\/?$/i.exec(site.pathname)?.[1];
    if (!profile || profile.handle.toLowerCase() !== handle?.toLowerCase()) {
      if (m.type === "profilePage") return null;
      throw Error("Open your connected Codeforces profile to use this action.");
    }
    if (m.type === "syncProfile") return sync(profile.handle);
    if (m.type === "profilePage")
      return { profile, ...(await db.get({ saved: [] })) };
  }
  switch (m.type) {
    case "draft":
      return serialize(() => draft(m));
    case "receipt":
      return receipt(m.handle);
    case "popupAccount":
    case "account": {
      const { profile } = await db.get("profile");
      return profile
        ? { handle: profile.handle, updated: profile.updated }
        : null;
    }
    case "exportCSV":
      return serialize(writeCSV);
    case "pageState":
      return ((await db.get("saved")).saved || []).map(idOf);
    case "sync":
      return sync(m.handle.trim());
    case "disconnect":
      if (syncing) throw Error("Wait for the current sync to finish.");
      return db.remove(["profile", "recent"]);
    case "suggest": {
      const data = await catalog();
      return serialize(async () => {
        const { profile, saved, recent } = await db.get({
          profile: null,
          saved: [],
          recent: [],
        });
        const pick = suggest(data.problems, profile, saved, m.rating, recent);
        if (pick)
          await db.set({ recent: [...recent, idOf(pick.problem)].slice(-60) });
        return pick;
      });
    }
    case "savePage": {
      if (!validId(m.id)) throw Error("Invalid problem.");
      const data = await catalog();
      let p = data.problems.find((p) => idOf(p) === m.id);
      if (!p) {
        const [contestId, index] = m.id.split("/");
        p = {
          contestId: Number(contestId),
          index,
          name: String(m.name || m.id).slice(0, 200),
          tags: [],
          rating: null,
        };
      }
      return serialize(async () => {
        const { saved } = await db.get({ saved: [] });
        if (!saved.some((s) => idOf(s) === m.id))
          await db.set({
            saved: [{ ...compact(p), stage: "Queued" }, ...saved],
          });
      });
    }
    case "stage":
    case "remove":
      return serialize(async () => {
        const { saved } = await db.get({ saved: [] });
        if (m.type === "remove")
          return db.set({ saved: saved.filter((p) => idOf(p) !== m.id) });
        if (!stageNames.includes(m.stage)) throw Error("Invalid stage.");
        return db.set({
          saved: saved.map((p) =>
            idOf(p) === m.id ? { ...p, stage: m.stage } : p,
          ),
        });
      });
    case "contests": {
      if (m.cached) return db.get({ reminders: {} });
      return { ...(await contests()), ...(await db.get({ reminders: {} })) };
    }
    case "forecast":
      return forecast(m.contestId, m.handle.trim());
    case "remind":
      if (!Number.isSafeInteger(m.id) || m.id <= 0)
        throw Error("Invalid contest ID.");
      if (
        m.enable &&
        !(await chrome.permissions.contains({ permissions: ["notifications"] }))
      ) {
        if (!site) throw Error("Allow notifications to set a reminder.");
        const { contestCache } = await db.get("contestCache");
        if (
          !contestCache?.items.some(
            (c) => c.id === m.id && c.startTimeSeconds * 1000 > Date.now(),
          )
        )
          throw Error("This contest has already started.");
        await chrome.windows.create({
          url: chrome.runtime.getURL("notification.html?contest=" + m.id),
          type: "popup",
          width: 390,
          height: 245,
        });
        return { permissionPending: true };
      }
      return serialize(async () => {
        const { reminders, contestCache } = await db.get({
          reminders: {},
          contestCache: null,
        });
        const c = contestCache?.items.find((c) => c.id === m.id);
        const key = "contest-" + m.id;
        if (m.enable) {
          if (!c || c.startTimeSeconds * 1000 <= Date.now())
            throw Error("This contest has already started.");
          reminders[m.id] = c;
          await chrome.alarms.create(key, {
            when: Math.max(
              Date.now() + 1000,
              c.startTimeSeconds * 1000 - 15 * 60000,
            ),
          });
        } else {
          delete reminders[m.id];
          await chrome.alarms.clear(key);
        }
        await db.set({ reminders });
        return { reminders };
      });
    default:
      throw Error("Unknown action.");
  }
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  route(m, sender).then(
    (value) => reply({ ok: true, value }),
    (e) => reply({ ok: false, error: e.message }),
  );
  return true;
});
async function restore() {
  const { reminders } = await db.get({ reminders: {} });
  for (const c of Object.values(reminders)) {
    const key = "contest-" + c.id;
    if (c.startTimeSeconds * 1000 <= Date.now()) {
      delete reminders[c.id];
      await chrome.alarms.clear(key);
    } else if (!(await chrome.alarms.get(key)))
      await chrome.alarms.create(key, {
        when: Math.max(Date.now() + 1000, c.startTimeSeconds * 1000 - 900000),
      });
  }
  await db.set({ reminders });
  if (!(await chrome.alarms.get("catalog")))
    await chrome.alarms.create("catalog", {
      delayInMinutes: 30,
      periodInMinutes: 1440,
    });
}
chrome.runtime.onInstalled.addListener(() => serialize(restore));
chrome.runtime.onStartup.addListener(() => serialize(restore));
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "catalog") {
    refreshCatalog().catch(() => {});
    return;
  }
  if (!alarm.name.startsWith("contest-")) return;
  serialize(async () => {
    const { reminders } = await db.get({ reminders: {} });
    const id = alarm.name.slice(8),
      c = reminders[id];
    if (!c) return;
    try {
      if (
        c.startTimeSeconds * 1000 > Date.now() &&
        (await chrome.permissions.contains({ permissions: ["notifications"] }))
      )
        await chrome.notifications.create(alarm.name, {
          type: "basic",
          iconUrl: "icons/128.png",
          title: c.name,
          message:
            "Starts at " +
            new Date(c.startTimeSeconds * 1000).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }) +
            ". Click to open the contest.",
        });
    } finally {
      delete reminders[id];
      await db.set({ reminders });
    }
  });
});
chrome.notifications?.onClicked.addListener((id) => {
  if (/^contest-\d+$/.test(id))
    chrome.tabs.create({
      url: "https://codeforces.com/contest/" + id.slice(8),
    });
});

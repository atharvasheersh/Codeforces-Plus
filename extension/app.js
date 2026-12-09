import { idOf, problemUrl, ratings, stats } from "./core.js";
const main = document.querySelector("main"),
  notice = document.querySelector("#notice");
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
function group(cls, ...children) {
  const n = el("div", null, cls);
  n.append(...children);
  return n;
}
function link(text, url, cls) {
  const a = el("a", text, cls);
  a.href = url;
  if (!url.startsWith("#")) {
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  }
  return a;
}
let noticeTimer;
function tell(message, error = false) {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  notice.className = error ? "error" : "";
  notice.hidden = false;
  noticeTimer = setTimeout(() => (notice.hidden = true), error ? 10000 : 3200);
}
async function send(type, data = {}) {
  const r = await chrome.runtime.sendMessage({ type, ...data });
  if (!r?.ok)
    throw Error(r?.error || "Extension unavailable. Reopen the workspace.");
  return r.value;
}
function btn(text, fn, cls) {
  const b = el("button", text, cls);
  b.type = "button";
  b.onclick = async () => {
    b.disabled = true;
    try {
      await fn(b);
    } catch (e) {
      tell(e.message, true);
    } finally {
      b.disabled = false;
    }
  };
  return b;
}
function select(options, value, label, fn) {
  const s = el("select");
  s.setAttribute("aria-label", label);
  for (const v of options) {
    const o = el("option", String(v));
    o.value = v;
    s.append(o);
  }
  s.value = value;
  s.onchange = async () => {
    try {
      await fn(s.value);
    } catch (e) {
      tell(e.message, true);
    }
  };
  return s;
}
function heading(title, sub, action) {
  const h = group(
    "heading",
    group("", el("h1", title), ...(sub ? [el("p", sub, "sub")] : [])),
  );
  if (action) h.append(action);
  return h;
}
const card = (...children) => group("card", ...children);
const empty = (t) => el("p", t, "empty");
const time = (t) =>
  new Date(t).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
let state = {},
  pick = null,
  pickMode = null,
  selected = 1200,
  filter = "All",
  libraryLimit = 50,
  attemptedLimit = 30;
let view = "",
  generation = 0,
  contestTimer,
  picking = false;
const stages = ["Queued", "Practicing", "Reviewed"];
const solvedSet = () => new Set((state.profile?.solved || []).map(idOf));
async function reload() {
  state = await send("state");
}
function titleLink(p) {
  return link(p.name, problemUrl(p));
}
function line(p, tail) {
  const desc = el(
    "small",
    p.contestId +
      p.index +
      "  ·  " +
      (p.rating ?? "Unrated") +
      (p.tags?.length ? "  ·  " + p.tags.slice(0, 3).join(", ") : ""),
  );
  const item = group("item", group("", titleLink(p), desc));
  if (tail) item.append(tail);
  return item;
}
async function save(p) {
  await send("save", { id: idOf(p), name: p.name });
  await reload();
  tell("Saved to your library.");
  if (view === "practice") practice();
}
async function choose(exact) {
  if (picking) return;
  picking = true;
  try {
    const next = await send("suggest", { rating: exact });
    pick = next;
    pickMode = exact;
    if (view === "practice") practice();
  } finally {
    picking = false;
  }
}
function practice() {
  const hero = group("card hero");
  const mode =
    pickMode == null ? "Suggested problem" : "Rating pick · " + pickMode;
  const info = group("", el("span", mode, "eyebrow"));
  info.append(
    el(
      "h2",
      pick?.problem.name ||
        (pick === undefined ? "Finding a problem…" : "No eligible problems"),
    ),
  );
  if (pick) {
    const p = pick.problem;
    info.append(
      el("p", p.contestId + p.index + "  /  " + p.rating + " rating", "meta"),
      el("p", pick.reason, "reason"),
    );
  } else if (pick !== undefined)
    info.append(
      el("p", "Try another rating or review your saved queue.", "reason"),
    );
  const actions = group("actions");
  if (pick) {
    const p = pick.problem,
      saved = state.saved.some((s) => idOf(s) === idOf(p));
    actions.append(
      link("Open problem ↗", problemUrl(p)),
      saved ? link("✓ Saved", "#library") : btn("+ Save", () => save(p)),
    );
  }
  actions.append(btn("Next suggested problem", () => choose(null), "refresh"));
  hero.append(info, actions);
  const picker = group("card picker", el("h2", "Pick by rating"));
  const levels = group("levels");
  const options = select(ratings, selected, "Problem rating", (v) => {
    selected = Number(v);
    practice();
  });
  for (const r of ratings) {
    const b = btn(r, () => {
      selected = r;
      practice();
    });
    b.setAttribute("aria-pressed", String(r === selected));
    levels.append(b);
  }
  picker.append(
    levels,
    group(
      "compact-picker",
      options,
      btn("Find problem", () => choose(selected), "primary small"),
    ),
    btn(
      "Find a " + selected + " problem",
      () => choose(selected),
      "primary wide-find",
    ),
  );
  const recent = group(
    "card block recent",
    group(
      "rowhead",
      el("h2", "Recently saved"),
      link("View library →", "#library"),
    ),
  );
  const accepted = solvedSet();
  if (state.saved.length)
    recent.append(
      ...state.saved
        .slice(0, 4)
        .map((p) =>
          line(
            p,
            el("span", accepted.has(idOf(p)) ? "✓ Solved" : p.stage, "quiet"),
          ),
        ),
    );
  else
    recent.append(
      empty(
        "Save a suggestion here or use the + button beside a problem on Codeforces.",
      ),
    );
  main.replaceChildren(
    heading(
      "Practice desk",
      null,
      link(state.profile?.handle || "Connect handle", "#progress", "quiet"),
    ),
    group("grid", hero, picker),
    recent,
  );
}
async function downloadCSV() {
  const blob = new Blob([await send("exportCSV")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob),
    a = el("a");
  a.href = url;
  a.download = "codeforces-plus-library.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
function library() {
  const accepted = solvedSet();
  const stage = (p) => (accepted.has(idOf(p)) ? "Solved" : p.stage);
  const list = state.saved.filter(
    (p) => filter === "All" || stage(p) === filter,
  );
  const body = card(
    group(
      "rowhead",
      el("h2", "Saved problems"),
      select(["All", ...stages, "Solved"], filter, "Filter library", (v) => {
        filter = v;
        libraryLimit = 50;
        library();
      }),
    ),
  );
  for (const p of list.slice(0, libraryLimit)) {
    const controls = group("tools");
    if (accepted.has(idOf(p))) controls.append(el("span", "✓ Solved", "quiet"));
    else
      controls.append(
        select(stages, p.stage, "Stage for " + p.name, async (v) => {
          await send("stage", { id: idOf(p), stage: v });
          await reload();
          if (view === "library") library();
        }),
      );
    const remove = btn(
      "Remove",
      async () => {
        await send("remove", { id: idOf(p) });
        await reload();
        if (view === "library") library();
        tell("Removed from the library.");
      },
      "small",
    );
    controls.append(remove);
    body.append(line(p, controls));
  }
  if (!list.length)
    body.append(
      empty(
        state.saved.length
          ? "No problems match this filter."
          : "Your queue is empty. Save a problem from Practice or from its Codeforces page.",
      ),
    );
  if (list.length > libraryLimit)
    body.append(
      btn(
        "Show more",
        () => {
          libraryLimit += 50;
          library();
        },
        "more",
      ),
    );
  main.replaceChildren(
    heading(
      "Problem library",
      state.saved.length + " saved on this device",
      btn("Export CSV", downloadCSV, "small"),
    ),
    body,
  );
}
function metric(label, value) {
  return group("metric", el("small", label), el("strong", value));
}
const palette = [
  "#316e57",
  "#a5c96a",
  "#d09b4e",
  "#6599af",
  "#8b76ad",
  "#ce7771",
  "#7dab99",
  "#aaa671",
];
function plots(solved) {
  const counts = stats(solved);
  const bars = card(el("h2", "Solved by rating")),
    chart = group("chart block");
  const max = Math.max(1, ...counts.difficulties.map((x) => x[1]));
  for (const [r, n] of counts.difficulties) {
    const fill = group("fill");
    fill.style.width = (100 * n) / max + "%";
    chart.append(
      group(
        "bar",
        el("span", r, "chartlabel"),
        group("track", fill),
        el("span", n, "chartlabel"),
      ),
    );
  }
  bars.append(
    counts.difficulties.length
      ? chart
      : empty("Accepted rated problems will appear here."),
  );
  const tagCard = card(el("h2", "Solved by tag")),
    legend = group("legend");
  const total = counts.tags.reduce((a, b) => a + b[1], 0);
  let cur = 0;
  const segments = counts.tags.map(([t, n], i) => {
    const color = palette[i % palette.length],
      start = cur;
    cur += (n / total) * 100;
    const dot = el("span", null, "dot");
    dot.style.background = color;
    legend.append(group("", dot, el("span", t), el("strong", n)));
    return color + " " + start + "% " + cur + "%";
  });
  if (total) {
    const donut = group("donut");
    donut.style.background = "conic-gradient(" + segments.join(",") + ")";
    donut.setAttribute("aria-hidden", "true");
    tagCard.append(group("taglayout block", donut, legend));
  } else
    tagCard.append(
      empty("Tag counts appear after a tagged problem is accepted."),
    );
  return group("grid block", bars, tagCard);
}
function progress() {
  const p = state.profile;
  const hinted = new URLSearchParams(location.hash.split("?")[1]).get("handle");
  const handle = el("input");
  handle.value = hinted || p?.handle || "";
  handle.placeholder = "Codeforces handle";
  handle.maxLength = 24;
  handle.required = true;
  handle.setAttribute("aria-label", "Codeforces handle");
  const form = el("form", null, "form"),
    submit = el("button", p ? "Sync profile" : "Connect handle", "primary");
  form.append(handle, submit);
  const info = el(
    "p",
    p
      ? "Last synced " +
          time(p.updated) +
          (p.solved.length &&
          p.solved.every((problem) => !Number.isFinite(problem.solvedAt))
            ? ". Sync again to include solve dates in suggestions."
            : "")
      : "Connect a public handle to exclude solved problems and personalize suggestions.",
    "hint",
  );
  form.onsubmit = async (event) => {
    event.preventDefault();
    submit.disabled = true;
    info.textContent =
      "Syncing public submissions. Large histories can take a minute…";
    try {
      await send("sync", { handle: handle.value });
      await reload();
      pick = null;
      pickMode = null;
      if (view === "progress") {
        if (hinted) history.replaceState(null, "", "#progress");
        progress();
      }
      tell("Profile synced.");
    } catch (e) {
      info.textContent = e.message;
      info.className = "hint error";
    } finally {
      submit.disabled = false;
    }
  };
  const account = card(el("h2", p ? p.handle : "Practice profile"), form, info);
  if (p)
    form.append(
      btn(
        "Disconnect",
        async () => {
          await send("disconnect");
          await reload();
          pick = null;
          pickMode = null;
          if (view === "progress") progress();
        },
        "small",
      ),
    );
  main.replaceChildren(heading("Your progress"), account);
  if (p) {
    main.append(
      group(
        "metrics block",
        metric("Rating", p.rating ?? "Unrated"),
        metric("Solved", p.solved.length),
        metric("Unsolved", p.attempted.length),
      ),
      plots(p.solved),
    );
    const attempts = group(
      "card block",
      group(
        "rowhead",
        el("h2", "Attempted and unsolved"),
        el("span", p.attempted.length, "quiet"),
      ),
    );
    attempts.append(
      ...p.attempted.slice(0, attemptedLimit).map((x) => line(x)),
    );
    if (!p.attempted.length)
      attempts.append(empty("No outstanding attempts in this profile."));
    if (p.attempted.length > attemptedLimit)
      attempts.append(
        btn(
          "Show more",
          () => {
            attemptedLimit += 30;
            progress();
          },
          "more",
        ),
      );
    main.append(attempts);
  }
  const details = el("details");
  details.append(
    el("summary", "Problem catalog"),
    el(
      "p",
      "The bundled catalog works offline. Chrome checks for new problems daily.",
      "hint",
    ),
    btn(
      "Refresh catalog now",
      async () => {
        const date = await send("refreshCatalog");
        tell("Catalog updated " + time(date) + ".");
      },
      "more small",
    ),
  );
  main.append(details);
}
function remaining(ms) {
  const minutes = Math.max(0, Math.ceil(ms / 60000)),
    days = Math.floor(minutes / 1440),
    hours = Math.floor((minutes % 1440) / 60);
  return days
    ? days + "d " + hours + "h"
    : hours
      ? hours + "h " + (minutes % 60) + "m"
      : minutes + "m";
}
function calendarUrl(c) {
  const stamp = (s) =>
    new Date(s * 1000)
      .toISOString()
      .replaceAll("-", "")
      .replaceAll(":", "")
      .replace(/\.\d+Z/, "Z");
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: c.name,
    dates:
      stamp(c.startTimeSeconds) +
      "/" +
      stamp(c.startTimeSeconds + c.durationSeconds),
    details: "https://codeforces.com/contest/" + c.id,
  });
  return "https://calendar.google.com/calendar/render?" + q;
}
function forecastBox() {
  const box = card(el("h2", "Rating predictor"));
  const form = el("form", null, "form"),
    id = el("input"),
    user = el("input"),
    submit = el("button", "Check rating", "primary");
  id.placeholder = "Contest ID";
  id.setAttribute("aria-label", "Contest ID");
  id.required = true;
  id.pattern = "[1-9][0-9]{0,5}";
  id.inputMode = "numeric";
  user.placeholder = "Handle";
  user.setAttribute("aria-label", "Prediction handle");
  user.required = true;
  user.value = state.profile?.handle || "";
  const out = el(
    "p",
    "Enter an ongoing or finished contest. Published changes appear when available.",
    "hint",
  );
  out.setAttribute("role", "status");
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    submit.disabled = true;
    out.className = "hint";
    out.textContent =
      "Checking standings and participant ratings. Large live rounds can take several minutes. Keep this view open.";
    try {
      const f = await send("forecast", {
        contestId: id.value.trim(),
        handle: user.value,
      });
      const d = f.after - f.before;
      out.className = "result";
      out.replaceChildren(
        el("strong", (d >= 0 ? "+" : "") + d, "delta"),
        el("br"),
        el(
          "strong",
          f.official ? "Official rating change" : "Estimated rating change",
        ),
        el("br"),
        document.createTextNode(
          f.before + " → " + f.after + "  ·  Rank " + f.rank + "  ·  " + f.name,
        ),
      );
      if (!f.official)
        out.append(
          el("br"),
          document.createTextNode(
            "Based on " +
              f.field +
              " of " +
              f.total +
              " individual standings. Eligibility, provisional ratings and final results may differ.",
          ),
        );
    } catch (e) {
      out.className = "hint error";
      out.textContent = e.message;
    } finally {
      submit.disabled = false;
    }
  };
  form.append(id, user, submit);
  box.append(form, out);
  return box;
}
async function contestView(token) {
  const rounds = card(
    el("h2", "Contest clock"),
    empty("Loading public contest schedule…"),
  );
  main.replaceChildren(
    heading("Contest desk"),
    group("grid", rounds, forecastBox()),
  );
  try {
    const data = await send("contests");
    if (token !== generation) return;
    function draw() {
      const now = Date.now();
      const items = data.items.filter(
        (c) =>
          c.phase !== "FINISHED" &&
          (c.startTimeSeconds + c.durationSeconds) * 1000 > now,
      );
      rounds.replaceChildren(el("h2", "Contest clock"));
      if (data.stale)
        rounds.append(
          el(
            "p",
            "Offline schedule · last updated " + time(data.updated),
            "hint",
          ),
        );
      for (const c of items) {
        const start = c.startTimeSeconds * 1000,
          active = start <= now;
        const item = group(
          "item",
          group(
            "",
            link(c.name, "https://codeforces.com/contest/" + c.id),
            el("small", "#" + c.id + "  ·  " + time(start)),
          ),
        );
        const alarm = group(
          "tools",
          el(
            "span",
            active
              ? "Live · " +
                  remaining(start + c.durationSeconds * 1000 - now) +
                  " left"
              : "In " + remaining(start - now),
            "time",
          ),
        );
        if (!active) {
          const enabled = !!state.reminders[c.id];
          alarm.append(
            btn(
              enabled ? "Cancel reminder" : "Remind me",
              async () => {
                if (
                  !enabled &&
                  !(await chrome.permissions.request({
                    permissions: ["notifications"],
                  }))
                )
                  throw Error(
                    "Notification permission is needed for reminders.",
                  );
                await send("remind", { id: c.id, enable: !enabled });
                await reload();
                draw();
                tell(
                  enabled
                    ? "Reminder removed."
                    : "Reminder set for 15 minutes before the contest.",
                );
              },
              "small",
            ),
            link("Calendar ↗", calendarUrl(c), "quiet"),
          );
        }
        item.append(alarm);
        rounds.append(item);
      }
      if (!items.length)
        rounds.append(empty("No upcoming public contests in this schedule."));
      rounds.append(
        el(
          "p",
          "For an email reminder, open Calendar, add an email notification to the event, and save it.",
          "hint",
        ),
      );
    }
    draw();
    contestTimer = setInterval(draw, 30000);
  } catch (e) {
    if (token === generation)
      rounds.replaceChildren(
        el("h2", "Contest clock"),
        empty(e.message),
        btn("Retry", render, "small"),
      );
  }
}
async function render() {
  const token = ++generation;
  clearInterval(contestTimer);
  const path = location.hash.slice(1).split("?")[0];
  view = ["progress", "library", "contests"].includes(path) ? path : "practice";
  for (const a of document.querySelectorAll("nav a")) {
    if (a.hash === "#" + view) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  try {
    await reload();
    if (token !== generation) return;
    if (view === "practice") {
      if (!pick && pickMode === null) {
        pick = undefined;
        practice();
        await choose(null);
      } else practice();
    } else if (view === "library") library();
    else if (view === "progress") progress();
    else await contestView(token);
  } catch (e) {
    if (token === generation)
      main.replaceChildren(empty(e.message), btn("Retry", render));
  }
}
window.addEventListener("hashchange", render);
window.addEventListener("focus", async () => {
  if (view === "library") {
    await reload();
    if (view === "library") library();
  }
});
render();

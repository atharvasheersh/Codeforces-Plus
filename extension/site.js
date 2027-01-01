import { quickButton } from "./quick-submit.js";
import { idOf, problemUrl, ratings, stats } from "./core.js";
import {
  button,
  el,
  group,
  link,
  report,
  select,
  send,
  status,
  time,
} from "./ui.js";
import { surface } from "./site-style.js";

const stages = ["Queued", "Practicing", "Reviewed"];
const narrow = matchMedia("(max-width: 720px)");
const pageContent = () =>
  document.querySelector("#pageContent, main") || document.body;

function panel(id, title, layout) {
  if (document.getElementById(id)) return null;
  const host = el("div");
  host.id = id;
  const root = surface(host);
  const body = group("body");
  const section = el("section", null, layout);
  section.append(el("h2", title), body);
  root.append(section);
  return { host, body };
}

function addPracticeHelp(heading) {
  const help = el("div", null, "help");
  help.popover = "auto";
  help.setAttribute("role", "dialog");
  help.setAttribute("aria-label", "How are problems recommended?");
  const toggle = el("button", "?", "help-toggle");
  toggle.type = "button";
  toggle.setAttribute("aria-label", "How are problems recommended?");
  toggle.popoverTargetElement = help;
  const close = el("button", "×", "close");
  close.setAttribute("aria-label", "Close explanation");
  close.popoverTargetElement = help;
  close.popoverTargetAction = "hide";
  help.append(
    group("row", el("strong", "How are problems recommended?"), close),
    el("h3", "Estimating your practice level"),
    el("p", "Codeforces Plus looks at your last 20 unique solves or everything you solved in the past 30 days, whichever includes more problems. Each problem counts once, from your first accepted submission."),
    el("p", "It takes the weighted median of the problem ratings. Newer solves count more. For example, your most recent solve carries twice the weight of a problem you solved 20 places earlier."),
    el("h3", "Choosing a challenge"),
    el("p", "Suggest a problem aims about 100 points above your practice level. If your weighted median is 1200, the target is 1300. The actual pick can be a nearby rating."),
    el("h3", "Matching topics"),
    el("p", "The extension groups up to 30 recent solves and 12 recent saves by shared tags. It compares tags using Jaccard similarity, the fraction of all distinct tags that both sets share. Problems close to your target with familiar topics score higher."),
    el("h3", "Keeping picks fresh"),
    el("p", "Both modes skip saved problems and synced solves. They avoid the last 60 suggestions when alternatives exist. A little randomness adds variety."),
    el("h3", "Want an exact rating?"),
    el("p", "Choose 800 to 2200 and click Find problem. You’ll get a random eligible problem at that exact rating, regardless of your practice level or preferred topics."),
  );
  heading.append(toggle);
  heading.after(help);
}

const savedHash = "#cfplus-saved";
let noticeTimer;
const libraryEvents = new EventTarget();

async function saveProblem(id, name) {
  await send("savePage", { id, name });
  const account = await send("account").catch(() => null);
  const url = account && "/profile/" + encodeURIComponent(account.handle) + savedHash;
  const host = el("div");
  host.id = "cfplus-notice";
  const notice = group("notice", el("strong", "Problem saved."));
  notice.setAttribute("role", "status");
  if (url) {
    notice.append(" Open ", link("Saved on your profile", url), " to view your list.");
  } else {
    notice.append(" Connect your handle in Codeforces Plus to see Saved on your profile.");
  }
  surface(host).append(notice);
  document.getElementById(host.id)?.remove();
  document.body.append(host);
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => host.remove(), 6500);
  libraryEvents.dispatchEvent(new Event("saved"));
  return url;
}

function mountPractice() {
  const widget = panel("cfplus-practice", "Practice problem", "practice");
  if (!widget) return;
  const { host, body } = widget;
  addPracticeHelp(host.shadowRoot.querySelector("h2"));
  const sidebar = document.querySelector("#sidebar");

  function place() {
    if (
      sidebar &&
      !narrow.matches &&
      getComputedStyle(sidebar).display !== "none"
    ) {
      const caption = [
        ...sidebar.querySelectorAll(".caption, h2, h3, header"),
      ].find((node) => /pay attention|внимание/i.test(node.textContent));
      const box = caption?.closest(".roundbox");
      let anchor = box && sidebar.contains(box) ? box : caption;
      while (anchor && anchor.parentElement !== sidebar)
        anchor = anchor.parentElement;
      sidebar.insertBefore(host, anchor || sidebar.firstChild);
    } else {
      pageContent().prepend(host);
    }
  }

  const rating = select(ratings, 1200, "Problem rating");
  const feedback = status();
  const result = group("problem");
  result.hidden = true;
  const suggest = button("Suggest a problem", () => pick(null), feedback);
  const find = button(
    "Find problem",
    () => pick(Number(rating.value)),
    feedback,
  );
  body.append(
    group("controls", suggest, quickButton()),
    group("controls", rating, find),
    result,
    feedback,
  );

  async function pick(exact) {
    for (const control of [suggest, find, rating]) control.disabled = true;
    result.hidden = true;
    report(feedback, "Finding a problem…");
    try {
      const candidate = await send("suggest", { rating: exact });
      if (!candidate) {
        report(feedback, "No eligible problems. Try a different rating.");
        return;
      }
      const problem = candidate.problem;
      const save = button(
        "+ Save",
        async () => {
          const url = await saveProblem(idOf(problem), problem.name);
          save.replaceWith(url ? link("Saved", url) : el("span", "Saved"));
        },
        feedback,
      );
      result.replaceChildren(
        link(problem.name, problemUrl(problem)),
        group("row", el("small", problem.rating + " rating", "muted"), save),
      );
      result.hidden = false;
      report(feedback, "");
    } finally {
      for (const control of [suggest, find, rating]) control.disabled = false;
    }
  }

  place();
  narrow.addEventListener("change", place);
}

function problemRow(problem, controls) {
  const title = group(
    "",
    link(problem.name, problemUrl(problem)),
    el(
      "small",
      problem.contestId +
        problem.index +
        (problem.rating == null ? "" : " · " + problem.rating + " rating"),
    ),
  );
  return controls ? group("item row", title, controls) : group("item", title);
}

function chart(label, values) {
  const rows = group("chart-list");
  rows.setAttribute("aria-label", label);
  if (values.length) {
    const max = Math.max(...values.map(([, count]) => count));
    for (const [name, count] of values) {
      const bar = el("meter");
      bar.max = max;
      bar.value = count;
      bar.setAttribute("aria-hidden", "true");
      rows.append(
        group(
          "bar",
          el("span", name),
          group("track", bar),
          el("strong", count),
        ),
      );
    }
  } else rows.append(el("p", "No solved problems in this breakdown.", "muted"));
  return group("chart", el("h3", label), rows);
}

async function downloadCSV() {
  const blob = new Blob([await send("exportCSV")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = link("", url);
  anchor.download = "codeforces-plus-library.csv";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function mountProfile() {
  const widget = panel("cfplus-analytics", "Practice analytics", "analytics");
  if (!widget) return;
  const { host, body } = widget;
  host.hidden = true;
  pageContent().append(host);
  const feedback = status();
  const summary = group("");
  const attempts = el("details");
  const saved = panel(savedHash.slice(1), "Saved problems", "saved");
  saved.host.hidden = true;
  const content = pageContent();
  const menu = content.querySelector(".second-level-menu-list");
  const contests = menu?.querySelector('a[href*="/contests/with/"]')?.closest("li");
  const tab = link("Saved", savedHash);
  tab.style.setProperty("color", "#c00", "important");
  const entry = el(menu ? "li" : "div");
  entry.append(tab);
  const menuBox = menu?.closest(".second-level-menu") || menu;
  if (menuBox) menuBox.after(saved.host);
  else content.prepend(saved.host);
  const libraryFeedback = status();

  function showLibrary(scroll = false) {
    const open = !host.hidden && location.hash === savedHash;
    saved.host.hidden = !open;
    if (open) {
      tab.setAttribute("aria-current", "location");
      if (scroll) saved.host.scrollIntoView({ block: "nearest" });
    } else tab.removeAttribute("aria-current");
  }

  window.addEventListener("hashchange", () => showLibrary(true));
  libraryEvents.addEventListener("saved", () => {
    if (host.hidden) return;
    filter.value = "All";
    libraryLimit = 20;
    refresh();
  });
  let data;
  let request = 0;
  let syncing = false;
  let attemptedLimit = 15;
  let libraryLimit = 20;
  const filter = select(
    ["All", ...stages, "Solved"],
    "All",
    "Filter saved problems",
  );
  const libraryRows = group("");
  const libraryTitle = saved.host.shadowRoot.querySelector("h2");
  filter.addEventListener("change", () => {
    libraryLimit = 20;
    drawLibrary();
  });
  saved.body.append(
    group("row",
      group("controls", filter, button("Export CSV", downloadCSV, libraryFeedback)),
      link("Back to profile", "#"),
    ),
    libraryFeedback,
    libraryRows,
  );
  body.append(summary, feedback, attempts);

  function drawLibrary() {
    const { profile, saved } = data;
    const solved = new Set(profile.solved.map(idOf));
    const state = (problem) =>
      solved.has(idOf(problem)) ? "Solved" : problem.stage;
    const visible = saved.filter(
      (problem) => filter.value === "All" || filter.value === state(problem),
    );
    libraryTitle.textContent = "Saved problems (" + saved.length + ")";
    const rows = visible.slice(0, libraryLimit).map((problem) => {
      let stage;
      if (state(problem) === "Solved") stage = el("span", "✓ Solved", "muted");
      else {
        stage = select(stages, problem.stage, "Stage for " + problem.name);
        stage.addEventListener("change", async () => {
          stage.disabled = true;
          try {
            await send("stage", { id: idOf(problem), stage: stage.value });
            await refresh();
          } catch (error) {
            stage.value = problem.stage;
            report(libraryFeedback, error.message, true);
          } finally {
            stage.disabled = false;
          }
        });
      }
      const remove = button(
        "Remove",
        async () => {
          await send("remove", { id: idOf(problem) });
          await refresh();
          report(libraryFeedback, "Problem removed.");
        },
        libraryFeedback,
      );
      remove.setAttribute("aria-label", "Remove " + problem.name);
      return problemRow(problem, group("controls", stage, remove));
    });
    if (!rows.length)
      rows.push(
        el(
          "p",
          saved.length
            ? "No saved problems match this filter."
            : "Save a problem from a suggestion or a Codeforces problem page.",
          "muted",
        ),
      );
    if (visible.length > libraryLimit)
      rows.push(
        button(
          "Show more saved problems",
          () => {
            libraryLimit += 20;
            drawLibrary();
          },
          libraryFeedback,
          "more",
        ),
      );
    libraryRows.replaceChildren(...rows);
  }

  function drawAttempts(problems) {
    attempts.replaceChildren(
      el("summary", "Attempted but unsolved (" + problems.length + ")"),
    );
    attempts.append(
      ...problems
        .slice(0, attemptedLimit)
        .map((problem) => problemRow(problem)),
    );
    if (!problems.length)
      attempts.append(el("p", "No outstanding attempts.", "muted"));
    if (problems.length > attemptedLimit)
      attempts.append(
        button(
          "Show more attempts",
          () => {
            attemptedLimit += 15;
            drawAttempts(problems);
          },
          feedback,
          "more",
        ),
      );
  }

  const sync = button(
    "Sync profile",
    async () => {
      syncing = true;
      report(feedback, "Syncing public submissions…");
      try {
        await send("syncProfile");
        await refresh();
        report(feedback, "Profile synced.");
      } finally {
        syncing = false;
      }
    },
    feedback,
  );

  async function refresh() {
    const current = ++request;
    try {
      const next = await send("profilePage");
      if (current !== request) return;
      host.hidden = !next;
      if (!next) {
        entry.remove();
        saved.host.hidden = true;
        data = null;
        return;
      }
      const first = !data;
      if (!entry.isConnected) {
        if (contests) contests.after(entry);
        else if (menu) menu.append(entry);
        else saved.host.before(entry);
      }
      data = next;
      const { profile } = data;
      const counts = stats(profile.solved);
      const metric = (label, value) =>
        group("metric", el("small", label), el("strong", value));
      summary.replaceChildren(
        group(
          "row",
          el("small", "Last synced " + time(profile.updated), "muted"),
          sync,
        ),
        group(
          "metrics",
          metric("Rating", profile.rating ?? "Unrated"),
          metric("Solved", profile.solved.length),
          metric("Attempted, unsolved", profile.attempted.length),
        ),
        group(
          "charts",
          chart("Solved by rating", counts.difficulties),
          chart("Solved by tag", counts.tags),
        ),
      );
      drawAttempts(profile.attempted);
      drawLibrary();
      showLibrary(first);
    } catch (error) {
      if (current === request && data) report(feedback, error.message, true);
    }
  }

  window.addEventListener("focus", () => {
    if (!syncing) refresh();
  });
  refresh().then(() => {
    if (!host.hidden && location.hash === "#" + host.id) host.scrollIntoView();
  });
}

function currentProblem(path) {
  const match =
    /^\/problemset\/problem\/(\d+)\/([A-Za-z0-9]+)\/?$/.exec(path) ||
    /^\/(?:contest|gym)\/(\d+)\/problem\/([A-Za-z0-9]+)\/?$/.exec(path);
  return match && match[1] + "/" + match[2];
}

async function mountProblemButtons(path) {
  const entries = [];
  const id = currentProblem(path);
  if (id) {
    const title = document.querySelector(".problem-statement .header .title");
    if (title)
      entries.push([
        title,
        id,
        title.textContent.trim().replace(/^\S+\.\s*/, ""),
        true,
      ]);
  } else {
    const seen = new Set();
    for (const anchor of document.querySelectorAll("table.problems a[href]")) {
      const id = currentProblem(new URL(anchor.href).pathname);
      const cell = anchor.closest("td");
      if (!id || seen.has(id) || !cell || cell.cellIndex === 0) continue;
      seen.add(id);
      entries.push([anchor, id, anchor.textContent.trim(), false]);
    }
  }
  if (!entries.length) return;
  const saved = new Set(await send("pageState"));
  for (const [anchor, id, name, full] of entries) {
    if (anchor.nextElementSibling?.hasAttribute("data-cfplus-save")) continue;
    const host = el("span");
    host.dataset.cfplusSave = "";
    const root = surface(host);
    root.host.style.display = "inline";
    const feedback = status();
    const save = button(
      full ? "+ Save problem" : "+",
      async () => {
        await saveProblem(id, name);
        mark();
      },
      feedback,
      "save-line",
    );
    save.setAttribute("aria-label", "Save " + name + " to Codeforces Plus");
    function mark() {
      const label = el(
        "span",
        full ? "✓ Saved to library" : "✓",
        "save-line muted",
      );
      label.setAttribute("aria-label", "Saved to Codeforces Plus");
      label.title = "Saved to Codeforces Plus";
      save.replaceWith(label);
    }
    root.append(save, feedback);
    if (full && path.startsWith("/problemset/problem/"))
      root.append(quickButton(id.replace("/", "")));
    anchor.after(host);
    if (saved.has(id)) mark();
  }
}

function calendarUrl(contest) {
  const stamp = (seconds) =>
    new Date(seconds * 1000)
      .toISOString()
      .replace(/[-:]|\.\d+Z/g, (part) => (part.startsWith(".") ? "Z" : ""));
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: contest.name,
    dates:
      stamp(contest.startTimeSeconds) +
      "/" +
      stamp(contest.startTimeSeconds + contest.durationSeconds),
    details: "https://codeforces.com/contest/" + contest.id,
  });
  return "https://calendar.google.com/calendar/render?" + query;
}

function remaining(ms) {
  const minutes = Math.max(0, Math.ceil(ms / 60000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  return days
    ? days + "d " + hours + "h"
    : hours
      ? hours + "h " + (minutes % 60) + "m"
      : minutes + "m";
}

function predictor() {
  const box = el("details");
  const form = el("form", null, "controls");
  const id = el("input");
  const user = el("input");
  const submit = el("button", "Check rating");
  const feedback = status("Enter an ongoing or finished contest ID.");
  id.placeholder = "Contest ID";
  id.setAttribute("aria-label", "Contest ID");
  id.inputMode = "numeric";
  id.pattern = "[1-9][0-9]{0,5}";
  id.required = true;
  user.placeholder = "Handle";
  user.setAttribute("aria-label", "Prediction handle");
  user.required = true;
  user.maxLength = 24;
  box.addEventListener("toggle", async () => {
    if (!box.open || user.value) return;
    const account = await send("account").catch(() => null);
    if (!user.value && account) user.value = account.handle;
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    report(feedback, "Checking standings and public ratings…");
    try {
      const result = await send("forecast", {
        contestId: id.value.trim(),
        handle: user.value,
      });
      const delta = result.after - result.before;
      report(feedback, "");
      feedback.replaceChildren(
        el(
          "strong",
          result.official
            ? "Official rating change"
            : "Estimated rating change",
        ),
        document.createTextNode(
          " · " +
            (delta >= 0 ? "+" : "") +
            delta +
            " (" +
            result.before +
            " → " +
            result.after +
            ") · Rank " +
            result.rank +
            " · " +
            result.name,
        ),
      );
      if (!result.official)
        feedback.append(
          el("br"),
          document.createTextNode(
            "Based on " +
              result.field +
              " of " +
              result.total +
              " individual standings. Final ratings may differ.",
          ),
        );
    } catch (error) {
      report(feedback, error.message, true);
    } finally {
      submit.disabled = false;
    }
  });
  form.append(id, user, submit);
  box.append(el("summary", "Rating predictor"), form, feedback);
  return box;
}

function mountContests() {
  const widget = panel("cfplus-upcoming", "Upcoming Contests");
  if (!widget) return;
  const { host, body } = widget;
  const content = pageContent();
  const nativeSchedule = [
    ...content.querySelectorAll(
      ".contestList .datatable > div, .caption, h2, h3",
    ),
  ].find((node) =>
    /current or upcoming contests|текущие или будущие соревнования/i.test(
      node.textContent,
    ),
  );
  const scheduleBox = nativeSchedule?.closest(
    ".datatable, .roundbox, .contestList",
  );
  if (scheduleBox && content.contains(scheduleBox)) scheduleBox.after(host);
  else content.prepend(host);
  const schedule = group("");
  const feedback = status("Loading public contest schedule…");
  const clocks = new Map();
  let reminders = {};
  let pending;
  body.append(feedback, schedule, predictor());

  function setReminderText(entry, id) {
    entry.reminder.textContent = reminders[id]
      ? "Cancel reminder"
      : "Remind me";
  }

  function tick() {
    const now = Date.now();
    for (const entry of clocks.values()) {
      const active = entry.start <= now;
      entry.row.hidden = entry.end <= now;
      entry.actions.hidden = active;
      entry.clock.textContent = active
        ? "Live · " + remaining(entry.end - now) + " left"
        : "In " + remaining(entry.start - now);
    }
  }

  async function load() {
    report(feedback, "Loading public contest schedule…");
    try {
      const contests = await send("contests");
      reminders = contests.reminders;
      const items = contests.items.filter(
        (c) =>
          c.phase !== "FINISHED" &&
          (c.startTimeSeconds + c.durationSeconds) * 1000 > Date.now(),
      );
      clocks.clear();
      schedule.replaceChildren();
      for (const contest of items) {
        const start = contest.startTimeSeconds * 1000;
        const clock = el("span", "", "countdown");
        const reminder = button(
          "Remind me",
          async () => {
            const enabled = !reminders[contest.id];
            const result = await send("remind", {
              id: contest.id,
              enable: enabled,
            });
            if (result.permissionPending) {
              pending = contest.id;
              report(
                feedback,
                "Allow Chrome notifications in the window that opened.",
              );
              return;
            }
            reminders = result.reminders;
            setReminderText(entry, contest.id);
            report(
              feedback,
              enabled ? "Contest reminder set." : "Contest reminder cancelled.",
            );
          },
          feedback,
        );
        const calendar = link("Calendar ↗", calendarUrl(contest));
        calendar.target = "_blank";
        calendar.rel = "noopener noreferrer";
        calendar.title = "Open Google Calendar to set an email reminder";
        const actions = el("span");
        actions.append(reminder, " ", calendar);
        const row = group(
          "item row",
          group(
            "",
            link(contest.name, "/contest/" + contest.id),
            el("small", "#" + contest.id + " · " + time(start)),
          ),
          group("controls", clock, actions),
        );
        const entry = {
          start,
          end: start + contest.durationSeconds * 1000,
          row,
          clock,
          actions,
          reminder,
        };
        setReminderText(entry, contest.id);
        clocks.set(contest.id, entry);
        schedule.append(row);
      }
      if (!items.length)
        schedule.append(
          el("p", "No upcoming public contests in this schedule.", "muted"),
        );
      tick();
      report(
        feedback,
        contests.stale
          ? "Offline schedule · last updated " + time(contests.updated)
          : "",
      );
    } catch (error) {
      report(feedback, error.message, true);
      schedule.replaceChildren(button("Retry schedule", load, feedback));
    }
  }

  window.addEventListener("focus", async () => {
    if (!clocks.size) return;
    try {
      ({ reminders } = await send("contests", { cached: true }));
      for (const [id, entry] of clocks) setReminderText(entry, id);
      if (pending) {
        report(feedback, reminders[pending] ? "Contest reminder set." : "");
        pending = undefined;
      }
    } catch (error) {
      report(feedback, error.message, true);
    }
  });
  setInterval(tick, 30000);
  load();
}

export function mount() {
  if (
    !document.querySelector(
      "#sidebar, #pageContent, .problem-statement, table.problems",
    )
  )
    return;
  const path = location.pathname.replace(/\/$/, "");
  if (
    !path ||
    path === "/contests" ||
    path === "/problemset" ||
    /^\/profile\/[^/]+$/.test(path)
  )
    mountPractice();
  if (/^\/profile\/[^/]+$/.test(path)) mountProfile();
  if (path === "/contests") mountContests();
  mountProblemButtons(path).catch((error) =>
    console.warn("Codeforces Plus:", error.message),
  );
}

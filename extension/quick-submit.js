import { send as message } from "./ui.js";

const endpoint = new URL("/problemset/submit", location.origin);
let cached, loading, failure, recovering;
const fresh = entry => entry && Date.now() - entry.loaded < 60000;

async function fetchForm() {
  const response = await fetch(endpoint, {
    credentials: "same-origin", redirect: "error", cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error("Form unavailable (HTTP " + response.status + ").");
  // Detached template: never attach remote markup, run its scripts or load its assets.
  const template = document.createElement("template");
  template.innerHTML = await response.text();
  const html = template.content;
  const form = html.querySelector('select[name="programTypeId"]')?.closest("form");
  const account = html.querySelector('.lang-chooser a[href^="/profile/"]')?.textContent.trim();
  if (!form || !account) throw Error("No signed-in form found. Check your login in Codeforces.");
  const url = new URL(form.getAttribute("action") || "", endpoint);
  const selector = form.querySelector('select[name="programTypeId"]');
  const submitter = form.querySelector('input[type="submit"],button[type="submit"]');
  if (url.origin !== endpoint.origin || url.pathname !== endpoint.pathname ||
      form.method !== "post" || !form.querySelector('[name="submittedProblemCode"]') ||
      !form.querySelector('textarea[name="source"]') ||
      !form.querySelector('input[name="csrf_token"]')?.value ||
      form.querySelector('[name*="captcha" i], .g-recaptcha, .cf-turnstile') ||
      !submitter || submitter.disabled || submitter.hasAttribute("formaction"))
    throw Error("Unsupported form or verification required. Use the normal submission page.");
  const options = [...selector.options].filter(o => o.value && !o.disabled);
  if (!options.length) throw Error("No languages available.");
  return { url, form, account, options, submitter, loaded: Date.now() };
}

// One short-lived form per tab. Keep tokens out of storage and worker messages.
function freshFailure() { return failure && Date.now() - failure.time < 5000; }
function preload() {
  if (!navigator.onLine) return Promise.reject(Error("Offline. Your draft can still be edited."));
  if (fresh(cached)) return Promise.resolve(cached);
  if (freshFailure()) return Promise.reject(failure.error);
  if (!loading) loading = fetchForm().then(entry => {
    cached = entry;
    setTimeout(() => { if (cached === entry) cached = null; }, 60000);
    return entry;
  }).catch(error => {
    failure = { error, time: Date.now() };
    throw error;
  }).finally(() => { loading = null; });
  return loading;
}

async function upload({ url, form, submitter }, id, language, code) {
  const body = new FormData(form, submitter);
  body.set("submittedProblemCode", id);
  body.set("programTypeId", language.value);
  body.set("source", code.value);
  // A replayable FormData upload was repeated by Chromium after a dropped
  // HTTP/1 connection. Use a one-shot stream, with no buffered fallback.
  const encoded = new Response(form.enctype === "multipart/form-data"
    ? body : new URLSearchParams([...body].filter(([, v]) => typeof v === "string")));
  const result = await fetch(url, {
    method: "POST", mode: "same-origin", credentials: "same-origin",
    redirect: "manual", signal: AbortSignal.timeout(20000),
    headers: encoded.headers, body: encoded.body, duplex: "half",
  });
  return result.type === "opaqueredirect" ? "Redirect received" : "HTTP " + result.status;
}

export function quickButton(problem = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Quick Submit";
  const warm = () => {
    if (!recovering && !document.getElementById("cf-quick-practice"))
      preload().catch(() => {});
  };
  button.onpointerenter = button.onfocus = warm;
  if (problem && !document.hidden && document.querySelector('.lang-chooser a[href^="/profile/"]'))
    warm();
  button.onclick = event => {
    if (event.isTrusted && !document.getElementById("cf-quick-practice")) openEditor(problem);
  };
  return button;
}

async function openEditor(initial) {
  const host = document.createElement("div");
  host.id = "cf-quick-practice";
  const root = host.attachShadow({ mode: "closed" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
      dialog{box-sizing:border-box;width:min(540px,94vw);padding:20px;background:white;
        border:1px solid #aaa;border-radius:7px;font:14px/1.5 Verdana,sans-serif;color:#202631}
      dialog::backdrop{background:#101e3655}
      header,footer,.row{flex-wrap:wrap;display:flex;gap:12px;align-items:center;justify-content:space-between}
      header{color:#3b5998;font-size:17px;border-bottom:1px solid #bbb;padding-bottom:9px}
      label{display:block;margin:10px 0;min-width:0}
      input,select,textarea,button{font:inherit;border:1px solid #abb4c1;border-radius:4px;padding:6px}
      input,select,textarea{display:block;box-sizing:border-box;width:100%}
      textarea{font:13px/1.45 monospace;resize:vertical;height:25vh}
      button{cursor:pointer;background:#f4f6fa;color:#234f89}
      button:last-child.primary{background:#355898;color:white}
      button:disabled{opacity:.55;cursor:default}
      footer{margin-top:12px} p{font-size:13px} a{color:#0000cc}
  `);
  root.adoptedStyleSheets = [sheet];
  root.innerHTML = `
    <dialog aria-label="Quick Submit">
      <header><strong>CF+ Quick Submit · Practice</strong><button id="close">Close</button></header>
      <p id="status" role="status">Checking the submission form. No code sent.</p>
      <button id="refresh">Reload form</button> <a href="https://codeforces.com/problemset/submit" target="_blank" rel="noopener">Standard form</a>
      <div class="row">
        <label>Problem<input id="problem" placeholder="4A" autocomplete="off" maxlength="12" size="8"></label>
        <label>Language<select id="language" disabled></select></label>
      </div>
      <label>Source code<textarea id="code" autocomplete="off" spellcheck="false" placeholder="Paste your own practice solution"></textarea></label>
      <p><span role="status" id="saved">One local draft per handle. Edits are saved on this device.</span></p>
      <div class="row">
        <button id="clear">Discard draft</button>
        <button id="check" hidden>Check status</button>
        <button id="unlock" hidden>Unlock draft</button>
      </div>
      <footer><a href="https://codeforces.com/problemset/status?my=on" target="_blank" rel="noopener">My submissions</a>
      <button id="send" class="primary" disabled>Review submission</button></footer>
    </dialog>`;
  const get = id => root.getElementById(id);
  const dialog = root.querySelector("dialog");
  // Keep editing shortcuts and pasted text out of bubbling page handlers.
  for (const type of ["keydown", "keyup", "keypress", "paste", "copy", "cut", "beforeinput", "input"])
    dialog.addEventListener(type, event => event.stopPropagation());
  const status = get("status"), send = get("send"), language = get("language");
  const problem = get("problem"), code = get("code");
  const saved = get("saved"), check = get("check"), unlock = get("unlock");
  const clear = get("clear"), refresh = get("refresh");
  let handle, draft, entry, timer, busy = false, dirty = false;
  let writes = Promise.resolve();
  document.body.append(host);
  problem.disabled = code.disabled = clear.disabled = refresh.disabled = true;
  dialog.showModal();

  function controls() {
    const pending = !!draft?.started;
    recovering = pending;
    check.hidden = unlock.hidden = !pending;
    check.disabled = unlock.disabled = busy;
    clear.hidden = refresh.hidden = send.hidden = pending;
    problem.disabled = clear.disabled = refresh.disabled = busy || pending;
    code.disabled = false;
    code.readOnly = busy || pending;
    language.disabled = send.disabled = busy || pending || !entry || !navigator.onLine;
    get("close").disabled = busy;
  }

  function persist(action = "save") {
    clearTimeout(timer);
    const snapshot = {
      problem: problem.value, language: language.value || draft.language || "", source: code.value,
    };
    dirty = false;
    saved.textContent = "Saving locally…";
    const job = writes.then(async () => {
      draft = await message("draft", { handle, action, revision: draft.revision, ...snapshot });
      if (!dirty) saved.textContent = action === "clear" ? "Draft removed." : "Draft saved on this device for " + handle + ".";
    });
    writes = job.catch(error => {
      if (action !== "unlock") dirty = true;
      saved.textContent = "Could not save. " + error.message;
    });
    return job;
  }

  function changed() {
    dirty = true;
    saved.textContent = "Saving locally…";
    clearTimeout(timer);
    timer = setTimeout(() => persist().catch(() => {}), 200);
  }
  function flush() {
    if (dirty && !draft.started && !busy) persist().catch(() => {});
  }
  async function close() {
    if (busy) return;
    flush();
    await writes;
    if (dirty && !confirm("Unsaved changes. Close and lose these edits?")) return;
    dialog.close();
  }
  get("close").onclick = close;
  dialog.oncancel = e => { e.preventDefault(); close(); };
  dialog.onclose = () => {
    clearTimeout(timer);
    window.removeEventListener("pagehide", flush);
    document.removeEventListener("visibilitychange", flush);
    window.removeEventListener("online", connection);
    window.removeEventListener("offline", connection);
    host.remove();
  };

  async function prepare() {
    entry = null;
    controls();
    status.textContent = "Checking the submission form…";
    try {
      const form = await preload();
      if (form.account.toLowerCase() !== handle.toLowerCase())
        throw Error("Sign in to Codeforces as " + handle + " before submitting.");
      const previous = language.value || draft.language;
      language.replaceChildren();
      for (const option of form.options)
        language.add(new Option(option.text, option.value, false, option.selected));
      if (previous) language.value = previous;
      entry = form;
      status.textContent = language.value ? "Practice form ready for " + handle + "." :
        "Saved language unavailable. Choose a language.";
    } catch (error) {
      status.textContent = error.message + " No code sent.";
    }
    controls();
  }

  function connection() {
    if (busy || draft.started) return;
    if (navigator.onLine) { failure = null; prepare(); }
    else {
      cached = entry = null;
      status.textContent = "Offline. Keep editing. Reconnecting will never submit code.";
      controls();
    }
  }
  refresh.onclick = () => { failure = cached = null; prepare(); };

  async function checkReceipt(prefix = "") {
    check.disabled = unlock.disabled = true;
    status.textContent = prefix + "Checking recent practice submissions…";
    try {
      const match = await message("receipt", { handle });
      if (match) {
        const link = document.createElement("a");
        link.href = "https://codeforces.com/problemset/submission/" + match.contest + "/" + match.id;
        link.target = "_blank";
        link.rel = "noopener";
        link.textContent = "#" + match.id + " · " + match.verdict;
        status.replaceChildren("Possible match for " + draft.problem + " as " + handle + " ", link,
          ". Verify the source before unlocking. No automatic retry.");
        return;
      }
      status.textContent = prefix + "No matching submission yet. Check My submissions before unlocking.";
    } catch (error) {
      status.textContent = prefix + error.message + " Check My submissions before unlocking.";
    } finally {
      check.disabled = unlock.disabled = false;
    }
  }
  check.onclick = () => checkReceipt();
  unlock.onclick = async () => {
    if (Date.now() - draft.started < 25000) {
      status.textContent = "Wait 25 seconds after starting the upload before unlocking. You can still copy the code.";
      return;
    }
    if (!confirm("Have you checked My submissions? Unlocking allows another submission, which could create a duplicate.")) return;
    try {
      check.disabled = unlock.disabled = true;
      await persist("unlock");
      await prepare();
    } catch (error) { status.textContent = error.message; controls(); }
  };
  clear.onclick = async () => {
    if (!confirm("Discard the local draft for " + handle + "?")) return;
    busy = true;
    controls();
    try {
      await persist("clear");
      problem.value = initial;
      code.value = "";
    } catch (error) { status.textContent = error.message; }
    busy = false;
    controls();
  };

  send.onclick = async event => {
    if (!event.isTrusted || send.disabled || busy || draft.started) return;
    const id = problem.value.trim().toUpperCase();
    if (!/^[1-9]d{0,7}[A-Z]d?$/.test(id) || !code.value.trim() || !language.value) {
      status.textContent = "Enter a problem like 4A, choose a language and paste source code.";
      return;
    }
    if (!fresh(entry)) {
      await prepare();
      if (entry) status.textContent = "Form refreshed. Review the language and confirm again.";
      return;
    }
    if (!confirm("Submit " + id + " as " + handle + " using " +
        language.selectedOptions[0].text + "? This creates a real practice submission.")) return;
    busy = true;
    controls();
    problem.value = id;
    try {
      await persist("arm");
    } catch (error) {
      status.textContent = error.message + " No code sent.";
      busy = false;
      controls();
      return;
    }
    const form = entry;
    cached = entry = null;
    status.textContent = "Sending once…";
    let outcome;
    try {
      outcome = await upload(form, id, language, code);
    } catch {
      outcome = "Upload unavailable or interrupted";
    }
    busy = false;
    controls();
    await checkReceipt(outcome + ". ");
  };

  try {
    handle = (await message("account"))?.handle;
    if (!handle) throw Error("Connect your handle in the Codeforces Plus toolbar first.");
    draft = await message("draft", { handle });
    if (!dialog.open) return;
    problem.value = draft.problem ?? initial;
    code.value = draft.source || "";
    if (draft.language) language.add(new Option("Saved compiler #" + draft.language, draft.language));
    if (draft.revision) saved.textContent = "Restored local draft for " + handle + ".";
    problem.oninput = code.oninput = language.onchange = changed;
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    controls();
    if (draft.started) await checkReceipt();
    else await prepare();
  } catch (error) { status.textContent = error.message; }
}

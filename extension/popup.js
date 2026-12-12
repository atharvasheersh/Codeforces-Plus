import { button, el, group, report, send, status, time } from "./ui.js";

const main = document.querySelector("main");
const feedback = status();

async function render() {
  let account;
  try {
    account = await send("popupAccount");
  } catch (error) {
    if (
      /Unknown action|Receiving end does not exist|Extension context invalidated/i.test(
        error.message,
      )
    ) {
      report(
        feedback,
        "Chrome is still using an older copy of Codeforces Plus. Open Extensions, turn on Developer mode, and reload Codeforces Plus. Then refresh your Codeforces tab.",
        true,
      );
      main.replaceChildren(
        feedback,
        button(
          "Open Extensions",
          () => chrome.tabs.create({ url: "chrome://extensions/" }),
          feedback,
        ),
      );
      return;
    }
    report(feedback, error.message, true);
    main.replaceChildren(feedback, button("Retry", render, feedback));
    return;
  }
  const form = el("form");
  const input = el("input");
  input.id = "handle";
  input.name = "handle";
  input.required = true;
  input.maxLength = 24;
  input.autocomplete = "off";
  input.spellcheck = false;
  input.value = account?.handle || "";
  const submit = el("button", account ? "Change handle" : "Connect");
  const actions = group("actions", submit);
  const disconnect = button(
    "Disconnect",
    async () => {
      await send("disconnect");
      await render();
      report(feedback, "Handle disconnected.");
    },
    feedback,
  );
  const resync = button("Resync", () => sync(account.handle), feedback);
  if (account) actions.append(resync, disconnect);
  const controls = [input, submit, resync, disconnect];

  async function sync(handle) {
    for (const control of controls) control.disabled = true;
    report(feedback, "Syncing public Codeforces submissions…");
    try {
      await send("sync", { handle });
      await render();
      report(feedback, "Profile synced.");
    } catch (error) {
      report(feedback, error.message, true);
    } finally {
      for (const control of controls) control.disabled = false;
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    sync(input.value);
  });
  const label = el("label", "Codeforces handle");
  label.htmlFor = input.id;
  form.append(label, input, actions);
  main.replaceChildren(
    el("h1", account ? "Account settings" : "Configure Codeforces handle"),
  );
  if (account) {
    main.append(el("p", "Connected as " + account.handle, "connected"));
    if (account.updated)
      main.append(el("p", "Last synced " + time(account.updated), "muted"));
  }
  main.append(form, feedback);
  report(feedback, "");
}

render();

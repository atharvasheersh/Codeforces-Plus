import { report, send } from "./ui.js";

const button = document.querySelector("#allow");
const feedback = document.querySelector("#status");
const contestId = Number(new URLSearchParams(location.search).get("contest"));

button.addEventListener("click", async () => {
  button.disabled = true;
  try {
    const allowed = await chrome.permissions.request({
      permissions: ["notifications"],
    });
    if (!allowed)
      throw Error("Notification permission is needed for the reminder.");
    await send("remind", { id: contestId, enable: true });
    window.close();
  } catch (error) {
    report(feedback, error.message, true);
    button.disabled = false;
  }
});

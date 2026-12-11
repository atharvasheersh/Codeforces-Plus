// Chrome loads content scripts as classic scripts. Import the bundled module
// into the extension's isolated world.
import(chrome.runtime.getURL("site.js"))
  .then(({ mount }) => mount())
  .catch((error) => console.warn("Codeforces Plus:", error.message));

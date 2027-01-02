import { existsSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

// Prefer the pinned Playwright browser, with an explicit override for CI.
export function chromiumPath() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const bundled = chromium.executablePath();
  if (existsSync(bundled)) return bundled;
  const candidates = process.platform === "win32"
    ? [process.env.ProgramFiles, process.env.LOCALAPPDATA, process.env["ProgramFiles(x86)"]]
        .filter(Boolean).map(dir => join(dir, "Google", "Chrome", "Application", "chrome.exe"))
    : ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
       "/usr/bin/google-chrome", "/usr/bin/chromium"];
  const installed = candidates.find(path => existsSync(path));
  if (!installed) throw Error("Run bun run browser:install or set CHROMIUM_PATH.");
  return installed;
}

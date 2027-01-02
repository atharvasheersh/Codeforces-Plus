// Run with bun run icons using the same Chromium as the smoke tests.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { chromiumPath } from "./chromium.js";

const logo = await readFile(new URL("../store/logo.svg", import.meta.url), "utf8");
const browser = await chromium.launch({
  channel: "chromium",
  executablePath: chromiumPath(),
});
try {
  const page = await browser.newPage();
  for (const size of [16, 32, 48, 128]) {
    const inset = size === 128 ? 16 : 0;
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>body{margin:${inset}px}svg{width:100%;height:auto;display:block}</style>${logo}`);
    await page.screenshot({
      path: fileURLToPath(new URL(`../extension/icons/${size}.png`, import.meta.url)),
      omitBackground: true,
    });
  }
} finally {
  await browser.close();
}

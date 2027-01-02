import assert from "node:assert/strict";
import { createServer as createHttp1Server } from "node:https";
import { createSecureServer } from "node:http2";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { chromiumPath } from "../scripts/chromium.js";

const script = await readFile(new URL("../extension/quick-submit.js", import.meta.url), "utf8");
const received = [], requests = [];
let scenario;
const temp = await mkdtemp(join(tmpdir(), "cfplus-loopback-"));
const key = join(temp, "key.pem"), cert = join(temp, "cert.pem");
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes",
  "-keyout", key, "-out", cert, "-days", "1", "-subj", "/CN=localhost"], {stdio:"ignore"});
const tls = {key: await readFile(key), cert: await readFile(cert)};
async function handle(req, res) {
  requests.push(req.method + " " + req.url);
  res.setHeader("Content-Type", "text/html");
  if (req.url === "/") return res.end('<link rel="icon" href="data:,"><h1>Original tab</h1>');
  if (req.url !== "/problemset/submit") return res.writeHead(404).end();
  if (req.method === "POST") {
    const data = await new Request("http://localhost", {
      method: "POST", headers: {"Content-Type":req.headers["content-type"]}, body: req, duplex: "half",
    }).formData();
    received.push(Object.fromEntries(data));
    if (scenario === "drop") return req.stream.session.destroy();
    if (scenario === "busy") return res.writeHead(503).end();
    return res.writeHead(302, { Location: "/history" }).end();
  }
  if (scenario === "blocked") return res.writeHead(403).end();
  if (scenario === "login") return res.end("Sign in");
  res.end(`<div class="lang-chooser"><a href="/profile/test">test</a></div>
    <script src="/must-not-load.js"></script><img src="/must-not-load.png">
    <form method="post" action="${scenario === "external" ? "https://example.invalid" : ""}/problemset/submit" enctype="multipart/form-data">
    <input type="hidden" name="csrf_token" value="fixture">
    <input name="submittedProblemCode">
    <select name="programTypeId"><option value="7">Test language</option></select>
    <textarea name="source"></textarea>
    <input type="submit" name="send" value="Submit"></form>`);
}
const server = createSecureServer(tls, handle);
const legacy = createHttp1Server(tls, handle);
for (const listener of [server,legacy])
  await new Promise(resolve => listener.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch({channel:"chromium", executablePath: chromiumPath()});
  const page = await browser.newPage({ignoreHTTPSErrors:true});
  page.setDefaultTimeout(4000);
  for (scenario of ["blocked", "login", "mismatch", "external", "redirect", "busy", "drop", "http1"]) {
    const listener = scenario === "http1" ? legacy : server;
    const origin = "https://127.0.0.1:" + listener.address().port;
    // Exercise production UI and transport with a local stand-in for the worker.
    const local = script.replace(/^import .*$/m, `
      let draft = {};
      async function message(type, m) {
        if(type === "account") return { handle: "${scenario === "mismatch" ? "other" : "test"}" };
        if(type === "receipt") return null;
        if(m.action) draft = {...m, revision: "1", started: m.action === "arm"};
        return draft;
      }`).replace("export function", "function").replaceAll("https://codeforces.com", origin)
      .replace('mode: "closed"', 'mode: "open"');
    await page.goto(origin);
    requests.length = 0;
    const previous = received.length;
    await page.addScriptTag({content:local + "\ndocument.body.append(quickButton());"});
    const launch = page.getByRole("button", {name:"Quick Submit"});
    await launch.hover();
    await page.waitForFunction(() => !!document.querySelector("button"));
    await launch.click();
    const button = page.getByRole("button", {name:"Review submission"});
    await page.waitForFunction(() => !document.querySelector("#cf-quick-practice")
      .shadowRoot.querySelector("#status").textContent.startsWith("Checking"));
    assert.deepEqual(requests, ["GET /problemset/submit"]);
    if (["blocked","login","mismatch","external"].includes(scenario)) {
      assert.equal(await button.isEnabled(), false);
      assert.equal(received.length, previous);
      console.log("PASS", scenario, "blocked before POST");
      continue;
    }
    await page.context().setOffline(true);
    await page.getByLabel("Problem").fill("4a");
    await page.getByLabel("Source code").fill("sample + & = 42");
    await page.getByText("Close", {exact:true}).click();
    await launch.click();
    await page.getByText(/Restored local draft/).waitFor();
    assert.equal(await page.getByLabel("Source code").inputValue(),"sample + & = 42");
    assert.equal(await button.isEnabled(), false);
    await page.context().setOffline(false);
    await page.getByText(/Practice form ready/).waitFor();
    assert.equal(received.length, previous);
    page.once("dialog", d => d.dismiss());
    await button.click();
    assert.equal(received.length, previous);
    page.once("dialog", d => d.accept());
    await button.click();
    await page.getByText(/Check My submissions/).waitFor();
    await page.getByText("Close", {exact:true}).click();
    await launch.click();
    await page.getByText(/Restored local draft/).waitFor();
    assert.equal(await page.getByLabel("Source code").inputValue(),"sample + & = 42");
    assert.equal(await button.isVisible(),false);
    assert.equal(await page.getByLabel("Source code").isEnabled(),true);
    assert.equal(await page.getByLabel("Source code").isEditable(),false);
    await page.getByText("Check status").click();
    if (scenario === "http1") {
      assert.equal(received.length,previous);
      console.log("PASS HTTP/1.1 did not fall back to a replayable POST");
      continue;
    }
    assert.equal(received.length, previous + 1);
    assert.deepEqual(received.at(-1), {
      csrf_token:"fixture", submittedProblemCode:"4A",
      programTypeId:"7", source:"sample + & = 42", send:"Submit",
    });
    assert.deepEqual(requests, ["GET /problemset/submit", "GET /problemset/submit", "POST /problemset/submit"]);
    assert.equal(page.url(), origin + "/");
    assert.equal(await page.getByText("Original tab").isVisible(),true);

    console.log("PASS", scenario, "one POST, no navigation, no extra resources or retry");
  }
} finally {
  await browser?.close();
  server.close();
  legacy.close();
  await rm(temp, {recursive:true,force:true});
}

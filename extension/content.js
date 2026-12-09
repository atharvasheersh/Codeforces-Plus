(() => {
  const send = async (m) => {
    const result = await chrome.runtime.sendMessage(m);
    if (!result?.ok)
      throw Error(result?.error || "Reload the page to reconnect.");
    return result.value;
  };
  function parse(path) {
    const m =
      /^\/problemset\/problem\/(\d+)\/([A-Za-z0-9]+)\/?$/.exec(path) ||
      /^\/(?:contest|gym)\/(\d+)\/problem\/([A-Za-z0-9]+)\/?$/.exec(path);
    return m && m[1] + "/" + m[2];
  }
  function button(anchor, text, title, onClick) {
    const slot = document.createElement("span");
    const root = slot.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent =
      "button{margin:2px 6px;padding:2px 7px;border:1px solid #c8d3cc;border-radius:5px;background:#f1f7ef;color:#235543;font:600 12px/19px system-ui;cursor:pointer}button:focus-visible{outline:2px solid #087b53}button:disabled{cursor:default}";
    const btn = document.createElement("button");
    btn.textContent = text;
    btn.title = title;
    btn.setAttribute("aria-label", title);
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        await onClick(btn);
      } catch (e) {
        btn.title = e.message;
        btn.textContent = "Retry";
        btn.disabled = false;
      }
    };
    root.append(style, btn);
    anchor.after(slot);
    return btn;
  }
  async function mount() {
    const handle = /^\/profile\/([\w.-]+)\/?$/.exec(location.pathname)?.[1];
    if (handle) {
      const anchor = document.querySelector(".userbox h1, .info h1");
      if (anchor)
        button(
          anchor,
          "Practice stats ↗",
          "Open Codeforces Plus progress",
          async (b) => {
            await send({ type: "openProfile", handle });
            b.disabled = false;
          },
        );
      return;
    }
    const current = parse(location.pathname);
    const entries = [];
    if (current) {
      const title = document.querySelector(".problem-statement .header .title");
      if (title)
        entries.push([
          title,
          current,
          title.textContent.trim().replace(/^\S+\.\s*/, ""),
          true,
        ]);
    } else {
      const seen = new Set();
      for (const a of document.querySelectorAll("table.problems a[href]")) {
        const id = parse(new URL(a.href).pathname);
        if (
          !id ||
          seen.has(id) ||
          !a.closest("td") ||
          a.closest("td").cellIndex === 0
        )
          continue;
        seen.add(id);
        entries.push([a, id, a.textContent.trim(), false]);
      }
    }
    if (!entries.length) return;
    const saved = new Set(await send({ type: "pageState" }));
    for (const [el, id, name, full] of entries) {
      const mark = (b) => {
        b.textContent = full ? "✓ Saved to library" : "✓";
        b.disabled = true;
        b.title = "Saved to Codeforces Plus";
        b.setAttribute("aria-label", b.title);
      };
      const b = button(
        el,
        full ? "+ Save problem" : "+",
        "Save " + name + " to Codeforces Plus",
        async (b) => {
          await send({ type: "savePage", id, name });
          mark(b);
        },
      );
      if (saved.has(id)) mark(b);
    }
  }
  mount().catch(() => {});
})();

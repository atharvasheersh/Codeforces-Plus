export function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function group(className, ...children) {
  const node = el("div", null, className);
  node.append(...children);
  return node;
}

export function link(text, href) {
  const anchor = el("a", text);
  anchor.href = href;
  return anchor;
}

export async function send(type, fields = {}) {
  const response = await chrome.runtime.sendMessage({ type, ...fields });
  if (!response?.ok)
    throw Error(
      response?.error || "Reload this page to reconnect to Codeforces Plus.",
    );
  return response.value;
}

export function status(text = "", className = "muted") {
  const node = el("p", text, className);
  node.setAttribute("role", "status");
  return node;
}

export function report(node, message, error = false) {
  node.textContent = message;
  node.classList.toggle("error", error);
}

export function button(label, action, feedback, className) {
  const node = el("button", label, className);
  node.type = "button";
  node.addEventListener("click", async () => {
    node.disabled = true;
    try {
      await action(node);
    } catch (error) {
      report(feedback, error.message, true);
    } finally {
      node.disabled = false;
    }
  });
  return node;
}

export function select(values, selected, label) {
  const node = el("select");
  node.setAttribute("aria-label", label);
  for (const value of values) {
    const option = el("option", value);
    option.value = value;
    node.append(option);
  }
  node.value = selected;
  return node;
}

export function time(value) {
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

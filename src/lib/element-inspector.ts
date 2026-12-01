// Injected only into the preview; it is never saved in generated source or exports.
export function inspectorSource(token: string, parentOrigin: string): string {
  return "(" + installInspector.toString() + ")(" + JSON.stringify(token) + "," + JSON.stringify(parentOrigin) + ");";
}

function installInspector(token: string, parentOrigin: string) {
  const host = window as Window & { __orbitInspectorDispose?: () => void };
  host.__orbitInspectorDispose?.();
  const lifetime = new AbortController();
  let enabled = false;
  const overlay = document.createElement("div");
  host.__orbitInspectorDispose = () => { lifetime.abort(); overlay.remove(); };
  overlay.style.cssText = "position:fixed;pointer-events:none;border:2px solid #9b8cff;background:#7c6df21a;z-index:2147483647;display:none;box-sizing:border-box;";
  const mount = () => document.body.appendChild(overlay);
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount, { once: true, signal: lifetime.signal });
  const send = (type: string, target?: unknown) => window.parent.postMessage({ orbitInspector: token, type, target }, parentOrigin);
  window.addEventListener("message", (event) => {
    if (event.source !== window.parent || event.origin !== parentOrigin || event.data?.orbitInspector !== token) return;
    if (event.data.type === "mode") {
      enabled = event.data.enabled === true;
      if (!enabled) overlay.style.display = "none";
    }
  }, { signal: lifetime.signal });
  document.addEventListener("pointermove", (event) => {
    if (!enabled || !(event.target instanceof Element)) return;
    const element = event.target.closest("button, a, input, textarea, select, [role='button']") ?? event.target;
    const rect = element.getBoundingClientRect();
    Object.assign(overlay.style, { display: "block", left: rect.left + "px", top: rect.top + "px", width: rect.width + "px", height: rect.height + "px" });
  }, { capture: true, signal: lifetime.signal });
  document.addEventListener("click", (event) => {
    if (!enabled || !(event.target instanceof Element)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const element = event.target.closest("button, a, input, textarea, select, [role='button']") ?? event.target;
    const parts: string[] = [];
    let node: Element | null = element;
    while (node && node !== document.documentElement) {
      if (node.id) { parts.unshift("#" + CSS.escape(node.id)); break; }
      const tag = node.tagName.toLowerCase();
      const siblings = node.parentElement ? Array.from(node.parentElement.children).filter((sibling) => sibling.tagName === node!.tagName) : [];
      parts.unshift(tag + (siblings.length > 1 ? ":nth-of-type(" + (siblings.indexOf(node) + 1) + ")" : ""));
      node = node.parentElement;
    }
    send("selected", {
      selector: parts.join(" > ").slice(0, 1000),
      tag: element.tagName.toLowerCase(),
      text: (element.getAttribute("aria-label") || element.textContent || "").trim().slice(0, 300),
      html: element.outerHTML.slice(0, 1800),
    });
    enabled = false;
    overlay.style.display = "none";
  }, { capture: true, signal: lifetime.signal });
  document.addEventListener("keydown", (event) => {
    if (enabled && event.key === "Escape") {
      enabled = false;
      overlay.style.display = "none";
      send("cancel");
    }
  }, { capture: true, signal: lifetime.signal });
  send("ready");
}

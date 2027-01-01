import { zhTW } from "./zh-TW.js";
import { en } from "./en.js";
const catalogs = { "zh-TW": zhTW, en };
let locale = "zh-TW";
export function setLocale(next) { locale = catalogs[next] ? next : "zh-TW"; if (typeof document !== "undefined") document.documentElement.lang = locale; }
export function getLocale() { return locale; }
const patterns = [
  [/^Page (\d+) of (\d+)$/, (m) => "第 " + m[1] + " 頁，共 " + m[2] + " 頁"],
  [/^Pages (\d+)[–-](\d+) of (\d+)$/, (m) => "第 " + m[1] + "–" + m[2] + " 頁，共 " + m[3] + " 頁"],
  [/^Page (\d+)$/, (m) => "第 " + m[1] + " 頁"],
  [/^(\d+) of (\d+) words?$/, (m) => m[1] + " / " + m[2] + " 字"],
  [/^(\d+) words?$/, (m) => m[1] + " 字"],
  [/^(\d+) pages?$/, (m) => m[1] + " 頁"],
];
export function t(text) {
  if (typeof text !== "string" || locale === "en") return text;
  const hit = catalogs[locale][text];
  if (hit) return hit;
  for (const [re, fn] of patterns) { const m = text.match(re); if (m) return fn(m); }
  return text;
}
export function observeTranslations(rootNode = document.body) {
  if (locale === "en" || typeof MutationObserver === "undefined" || !rootNode) return null;
  const ATTRS = ["aria-label", "title", "placeholder"];
  const translateText = (node) => {
    const raw = node.nodeValue; if (!raw) return;
    const trimmed = raw.trim(); if (!trimmed) return;
    const v = t(trimmed);
    if (v !== trimmed) node.nodeValue = raw.replace(trimmed, v);
  };
  const translateAttrs = (node) => {
    if (node.nodeType !== 1) return;
    for (const a of ATTRS) { const v = node.getAttribute?.(a); if (v) { const nv = t(v); if (nv !== v) node.setAttribute(a, nv); } }
  };
  const walk = (node) => {
    if (node.nodeType === 3) { translateText(node); return; }
    if (node.nodeType !== 1) return;
    translateAttrs(node);
    node.childNodes?.forEach(walk);
  };
  // Batch mutations and apply them while disconnected: translating a node
  // must not retrigger this observer, and an attribute change on a large
  // container must not re-walk its whole subtree for every mutation
  // (that made first render quadratic and the page appear blank).
  const pendingAdded = new Set();
  const pendingSelf = new Set();
  let scheduled = false;
  const obs = new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === "childList") m.addedNodes.forEach((n) => pendingAdded.add(n));
      else pendingSelf.add(m.target);
    }
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      const added = [...pendingAdded]; pendingAdded.clear();
      const self = [...pendingSelf]; pendingSelf.clear();
      obs.disconnect();
      try {
        for (const n of added) if (n.isConnected) walk(n);
        for (const n of self) {
          if (!n.isConnected) continue;
          if (n.nodeType === 3) translateText(n);
          else if (n.nodeType === 1) translateAttrs(n);
        }
      } finally {
        obs.observe(rootNode, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
      }
    });
  });
  walk(rootNode);
  obs.observe(rootNode, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  return obs;
}

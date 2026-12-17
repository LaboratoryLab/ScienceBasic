#!/usr/bin/env node
// シミュレーションの動作確認（ブラウザなし）。
// 簡易的なDOMとCanvasの代わりを用意して、各シミュレーションを起動し、
// すべての操作部品を動かしながら数百フレーム描画して、実行時エラーが出ないかを調べる。
// 使い方: node scripts/smoke-sims.mjs [id ...]
import { readFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// ---------- 簡易DOM ----------
let rafQueue = [];
let now = 0;
class El {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.listeners = {};
    this.style = {};
    this.attrs = {};
    this.classList = { add() {}, remove() {}, toggle() {} };
    this.value = "";
    this.textContent = "";
    this._html = "";
  }
  set innerHTML(v) {
    this._html = v;
    if (v === "") this.children = [];
  }
  get innerHTML() {
    return this._html;
  }
  appendChild(c) {
    this.children.push(c);
    if (c instanceof El) c.parent = this;
    return c;
  }
  append(...cs) {
    cs.forEach((c) => typeof c === "object" && this.appendChild(c));
  }
  prepend(c) {
    this.children.unshift(c);
    c.parent = this;
  }
  after(c) {
    const sib = this.parent.children;
    sib.splice(sib.indexOf(this) + 1, 0, c);
    c.parent = this.parent;
  }
  get parentNode() {
    return this.parent || null;
  }
  get parentElement() {
    return this.parent || null;
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  // ".class" と "tag" だけに対応した簡易セレクタ
  matches(sel) {
    if (sel.startsWith("."))
      return String(this.className || "")
        .split(/\s+/)
        .includes(sel.slice(1));
    return this.tagName === sel.toUpperCase();
  }
  querySelectorAll(sel) {
    return this.all()
      .slice(1)
      .filter((e) => e.matches(sel));
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] || null;
  }
  closest(sel) {
    for (let e = this; e; e = e.parent) if (e.matches(sel)) return e;
    return null;
  }
  contains(e) {
    for (; e; e = e.parent) if (e === this) return true;
    return false;
  }
  insertAdjacentHTML() {}
  setAttribute(k, v) {
    this.attrs[k] = v;
  }
  addEventListener(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }
  removeEventListener() {}
  // イベントは親へ伝わる（stopPropagation で止まる）
  dispatch(type, ev = {}) {
    let stop = false;
    ev.target ||= this;
    ev.stopPropagation = () => (stop = true);
    for (let e = this; e && !stop; e = e.parent) (e.listeners[type] || []).forEach((fn) => fn(ev));
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 720, height: 400 };
  }
  getContext() {
    return makeCtx(this.width / (globalThis.window.devicePixelRatio || 1));
  }
  all() {
    return [this, ...this.children.flatMap((c) => (c instanceof El ? c.all() : []))];
  }
}

// 文字がCanvasの外にはみ出していないかを、文字数からおおまかに見積もって調べる
// （全角は1文字＝フォントサイズ、半角は0.6文字分。変形中の描画は対象外）
let overflow = new Set();
function estimateWidth(s, size) {
  let w = 0;
  for (const ch of String(s)) w += ch.codePointAt(0) > 0x2e80 ? size : size * 0.6;
  return w;
}

function makeCtx(canvasW = 720) {
  const calls = { n: 0 };
  let depth = 0;
  const target = {
    save: () => depth++,
    restore: () => (depth = Math.max(0, depth - 1)),
    fillText(s, x) {
      if (depth > 0) return;
      const size = Number((/(\d+(?:\.\d+)?)px/.exec(target.font || "") || [])[1] || 10);
      const w = estimateWidth(s, size);
      const al = target.textAlign || "start";
      const left = al === "center" ? x - w / 2 : al === "right" || al === "end" ? x - w : x;
      if (left < -2 || left + w > canvasW + 2) overflow.add(`「${String(s).slice(0, 24)}」(x=${Math.round(x)}, 推定幅${Math.round(w)})`);
    },
    measureText: (s) => ({ width: estimateWidth(s, Number((/(\d+(?:\.\d+)?)px/.exec(target.font || "") || [])[1] || 10)) }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    getLineDash: () => [],
  };
  return new Proxy(target, {
    get(t, k) {
      if (k in t) return t[k];
      return (...args) => {
        calls.n++;
        for (const a of args)
          if (typeof a === "number" && !Number.isFinite(a)) throw new Error(`ctx.${String(k)} に有限でない数値: ${args.join(", ")}`);
      };
    },
    set(t, k, v) {
      if (typeof v === "number" && !Number.isFinite(v)) throw new Error(`ctx.${String(k)} = ${v}`);
      t[k] = v;
      return true;
    },
  });
}

globalThis.window = { devicePixelRatio: 2 };
globalThis.document = {
  hidden: false,
  createElement: (t) => new El(t),
  addEventListener() {},
  removeEventListener() {},
};
globalThis.requestAnimationFrame = (fn) => {
  rafQueue.push(fn);
  return rafQueue.length;
};
globalThis.cancelAnimationFrame = () => {};

function pump(frames) {
  for (let i = 0; i < frames; i++) {
    now += 16.7;
    const q = rafQueue;
    rafQueue = [];
    q.forEach((fn) => fn(now));
  }
}

// ---------- 実行 ----------
const registry = readFileSync(join(ROOT, "js/sims/registry.js"), "utf8");
const all = [...registry.matchAll(/^\s*id:\s*"([^"]+)"/gm)].map((m) => m[1]);
const ids = process.argv.slice(2).length ? process.argv.slice(2) : all;
let failed = 0;

// id:preset と書くとその preset だけ。id だけなら、ふつうに開いたときと、ファイルの PRESETS の全部を試す
const runs = [];
for (const raw of ids) {
  const [id, only] = raw.split(":");
  const mod = await import(pathToFileURL(join(ROOT, "js/sims", `${id}.js`)).href).catch(() => ({}));
  const presets = mod.PRESETS || [];
  if (only) runs.push([id, only]);
  else for (const pr of [undefined, ...presets]) runs.push([id, pr]);
}
for (const [id, preset] of runs) {
  try {
    const mod = await import(pathToFileURL(join(ROOT, "js/sims", `${id}.js`)).href);
    const root = new El("div");
    const handle = mod.default.mount(root, { preset });
    pump(120);
    // 操作部品を一通り動かす（新しく作られた部品も拾うため数回くり返す）
    for (let round = 0; round < 3; round++) {
      for (const el of root.all()) {
        if (el.tagName === "SELECT") {
          for (const opt of el.children) {
            el.value = opt.value;
            el.dispatch("change");
            pump(90);
          }
        } else if (el.tagName === "INPUT" && el.type === "range") {
          for (const v of [el.min, el.max, (Number(el.min) + Number(el.max)) / 2]) {
            el.value = String(v);
            el.dispatch("input");
            pump(60);
          }
        } else if (el.tagName === "BUTTON") {
          el.dispatch("click");
          pump(60);
        } else if (el.tagName === "CANVAS") {
          el.dispatch("click", { clientX: 200, clientY: 200 });
          pump(10);
        }
      }
    }
    pump(600);
    handle && handle.destroy && handle.destroy();
    console.log(`OK   ${id}${preset ? `:${preset}` : ""}`);
    for (const o of overflow) console.log(`  注意: 文字がはみ出しているかもしれない ${o}`);
    overflow = new Set();
  } catch (e) {
    failed++;
    console.error(`FAIL ${id}${preset ? `:${preset}` : ""}: ${e.stack || e}`);
  }
}
process.exit(failed ? 1 : 0);

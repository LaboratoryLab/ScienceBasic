// シミュレーション共通の小さな道具（Canvas・操作部品・アニメーション・グラフ）

export const COLORS = {
  ink: "#1f2a24",
  muted: "#5d6b63",
  line: "#c9d6cf",
  grid: "#e6eeea",
  green: "#2f7d5b",
  red: "#d0473a",
  blue: "#2f6fb3",
  orange: "#e08a1e",
  purple: "#7b4bb3",
  water: "#d6ecf7",
};

export const FONT = '"Hiragino Sans", "Noto Sans JP", "Yu Gothic UI", system-ui, sans-serif';

// 論理サイズ w×h の高解像度Canvasを作る。描画は論理座標で行う。
export function createCanvas(parent, w, h, label = "") {
  const canvas = document.createElement("canvas");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.aspectRatio = `${w} / ${h}`;
  if (canvas.style.setProperty) canvas.style.setProperty("--ar", String(w / h));
  if (label) {
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", label);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  parent.appendChild(canvas);
  return { canvas, ctx, W: w, H: h };
}

export function controls(parent) {
  const div = document.createElement("div");
  div.className = "sim-controls";
  parent.appendChild(div);
  return div;
}

export function slider(parent, { label, min, max, step = 1, value, format = (v) => v, onInput }) {
  const wrap = document.createElement("label");
  const head = document.createElement("span");
  const out = document.createElement("output");
  const input = document.createElement("input");
  Object.assign(input, { type: "range", min, max, step, value });
  const update = () => {
    out.textContent = format(Number(input.value));
  };
  head.append(`${label}：`, out);
  wrap.append(head, input);
  parent.appendChild(wrap);
  input.addEventListener("input", () => {
    update();
    onInput && onInput(Number(input.value));
  });
  update();
  return {
    get value() {
      return Number(input.value);
    },
    set value(v) {
      input.value = v;
      update();
    },
    input,
  };
}

export function select(parent, { label, options, value, onChange }) {
  const wrap = document.createElement("label");
  const sel = document.createElement("select");
  for (const o of options) {
    const opt = document.createElement("option");
    opt.value = o.value;
    opt.textContent = o.label;
    sel.appendChild(opt);
  }
  if (value !== undefined) sel.value = value;
  wrap.append(`${label}`, sel);
  parent.appendChild(wrap);
  sel.addEventListener("change", () => onChange && onChange(sel.value));
  return sel;
}

export function button(parent, label, onClick, secondary = true) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = secondary ? "btn secondary" : "btn";
  b.textContent = label;
  b.addEventListener("click", onClick);
  parent.appendChild(b);
  return b;
}

export function note(parent, html) {
  const p = document.createElement("p");
  p.className = "sim-note";
  p.innerHTML = html;
  parent.appendChild(p);
  return p;
}

// requestAnimationFrame のループ。画面外・非表示のときは止める。
// fn(dt秒, 経過秒)。戻り値の stop() で終了。
// 時間が進むシミュレーション（fn が dt を受け取るもの）は、開いた時点では止まっている。
// 操作部品の先頭に「▶ スタート」ボタンを置き、押すと動き出して「⏸ 一時停止／▶ 再開」に変わる。
// 「はじめから」などの戻すボタンがあれば、スタートのすぐ後ろに移し、動き出すまでは隠しておく
// （スタート前は戻す意味がないので、最初に見えるボタンは「▶ スタート」1つだけになる）。
// 止まっている間も fn(0) で描き直すので、スライダーなどの操作はすぐ図に反映される。
// 自前で再生・停止を持つシミュレーションは loop(el, fn, { player: false }) にする。
const RESTART_LABELS = /^(はじめから|最初から|0時から|時間を進める)/;

export function loop(target, fn, { player = fn.length > 0 } = {}) {
  let raf = 0;
  let last = 0;
  let elapsed = 0;
  let visible = true;
  let stopped = false;
  let playing = !player;
  const io =
    "IntersectionObserver" in window
      ? new IntersectionObserver((es) => {
          visible = es.some((e) => e.isIntersecting);
          if (visible) kick();
        })
      : null;
  io && io.observe(target);

  const ctl = player ? addPlayer(target, (v) => (playing = v)) : null;

  function frame(now) {
    raf = 0;
    if (stopped) return;
    const dt = last && playing ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    elapsed += dt;
    fn(dt, elapsed);
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function kick() {
    if (!raf && !stopped) raf = requestAnimationFrame(frame);
  }
  const onVis = () => !document.hidden && kick();
  document.addEventListener("visibilitychange", onVis);
  kick();
  return {
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      io && io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      ctl && ctl.remove();
    },
    kick,
    get playing() {
      return playing;
    },
  };
}

// スタート／一時停止ボタンを付ける。setPlaying(true/false) で loop に伝える。
function addPlayer(root, setPlaying) {
  let started = false;
  let on = false;
  const bar = root.querySelector(".sim-controls") || controls(root);
  const restart = [...root.querySelectorAll("button")].find((b) => RESTART_LABELS.test(b.textContent.trim()));
  const pause = document.createElement("button");
  pause.type = "button";
  pause.className = "btn player";
  if (restart) restart.className = "btn secondary";
  const show = () => {
    if (restart) restart.hidden = !started;
    pause.textContent = !started ? "▶ スタート" : on ? "⏸ 一時停止" : "▶ 再開";
    pause.setAttribute("aria-pressed", String(on));
  };
  const set = (v) => {
    started = true;
    on = v;
    setPlaying(v);
    show();
  };
  pause.addEventListener("click", (e) => {
    e.stopPropagation();
    set(!on);
  });
  // シミュレーション内のほかのボタン（はじめから・次へ・追加など）を押したら動き出す
  const onAny = (e) => {
    const b = e.target.closest && e.target.closest("button");
    if (!b || b === pause || !root.contains(b)) return;
    if (!on) set(true);
  };
  root.addEventListener("click", onAny);
  (restart ? restart.parentNode : bar).prepend(pause);
  if (restart) pause.after(restart);
  show();
  return {
    remove() {
      root.removeEventListener("click", onAny);
      pause.remove();
    },
  };
}

// スマホでは図が縮んで表示されるので、文字は 12 より小さくしない
export const MIN_TEXT = 12;
export function text(ctx, s, x, y, { size = 13, color = COLORS.ink, align = "left", base = "alphabetic", bold = false } = {}) {
  ctx.font = `${bold ? "700 " : ""}${Math.max(size, MIN_TEXT)}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  // 図の端からはみ出す文字は、端に寄せるか（中央・右寄せ）、折り返す（左寄せ）
  const t = ctx.getTransform ? ctx.getTransform() : null;
  if (t && ctx.canvas && !t.b && !t.c && t.a > 0) {
    const right = (ctx.canvas.width - t.e) / t.a - 6;
    const left = -t.e / t.a + 4;
    const m = ctx.measureText(s).width;
    const L = align === "center" ? x - m / 2 : align === "right" || align === "end" ? x - m : x;
    if (L + m > right || L < left) {
      if (align === "left" && L >= left && right - x >= 80 && m > right - x) {
        const lh = Math.round(Math.max(size, MIN_TEXT) * 1.4);
        wrapLines(ctx, s, right - x, { size, bold }).forEach((part, i) => {
          ctx.textAlign = "left";
          ctx.fillText(part, x, y + i * lh);
        });
        return;
      }
      const nl = Math.max(left, Math.min(L, right - m));
      ctx.textAlign = "left";
      ctx.fillText(s, nl, y);
      return;
    }
  }
  ctx.fillText(s, x, y);
}

// 文字列を幅 maxW に収まるように折り返す（日本語は1文字ずつ。句読点や閉じかっこは行頭に来ないようにする）
const NO_LINE_START = "、。，．）」』】・ー：；！？%";
export function wrapLines(ctx, s, maxW, { size = 13, bold = false } = {}) {
  ctx.font = `${bold ? "700 " : ""}${Math.max(size, MIN_TEXT)}px ${FONT}`;
  const out = [];
  let line = "";
  for (const ch of String(s)) {
    if (line && ctx.measureText(line + ch).width > maxW) {
      if (!NO_LINE_START.includes(ch)) {
        out.push(line);
        line = ch === "　" || ch === " " ? "" : ch;
      } else if ([...line].length > 1) {
        // 句読点を行頭にしないため、前の1文字といっしょに次の行へ送る
        const cs = [...line];
        out.push(cs.slice(0, -1).join(""));
        line = cs[cs.length - 1] + ch;
      } else line += ch;
    } else line += ch;
  }
  if (line) out.push(line);
  return out;
}

export function arrow(ctx, x1, y1, x2, y2, { color = COLORS.ink, width = 2, head = 8 } = {}) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(a) * head * 0.6, y2 - Math.sin(a) * head * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(a - 0.45) * head, y2 - Math.sin(a - 0.45) * head);
  ctx.lineTo(x2 - Math.cos(a + 0.45) * head, y2 - Math.sin(a + 0.45) * head);
  ctx.closePath();
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// グラフの枠。box = {x, y, w, h}（描画領域）。px(xv), py(yv) を返す。
export function axes(ctx, box, o) {
  const { xMin, xMax, yMin, yMax, xLabel = "", yLabel = "", xTicks = [], yTicks = [] } = o;
  const px = (v) => box.x + ((v - xMin) / (xMax - xMin)) * box.w;
  const py = (v) => box.y + box.h - ((v - yMin) / (yMax - yMin)) * box.h;
  ctx.lineWidth = 1;
  ctx.strokeStyle = COLORS.grid;
  for (const t of yTicks) {
    ctx.beginPath();
    ctx.moveTo(box.x, py(t));
    ctx.lineTo(box.x + box.w, py(t));
    ctx.stroke();
    text(ctx, String(t), box.x - 6, py(t), { size: 12, color: COLORS.muted, align: "right", base: "middle" });
  }
  for (const t of xTicks) {
    text(ctx, String(t), px(t), box.y + box.h + 14, { size: 12, color: COLORS.muted, align: "center" });
  }
  ctx.strokeStyle = COLORS.ink;
  ctx.beginPath();
  ctx.moveTo(box.x, box.y);
  ctx.lineTo(box.x, box.y + box.h);
  ctx.lineTo(box.x + box.w, box.y + box.h);
  ctx.stroke();
  text(ctx, xLabel, box.x + box.w, box.y + box.h + 30, { size: 12, color: COLORS.muted, align: "right" });
  text(ctx, yLabel, box.x, box.y - 8, { size: 12, color: COLORS.muted, align: "left" });
  return { px, py };
}

export function plotLine(ctx, pts, px, py, { color = COLORS.green, width = 2.5, dash = [] } = {}) {
  if (!pts.length) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y))));
  ctx.stroke();
  ctx.setLineDash([]);
}

// 再現できる乱数（同じ seed なら同じ視野になる）
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// 炭酸ナトリウム水溶液（NaHCO₃ を含んでもよい）を塩酸で滴定する（二段階の中和と2種類の指示薬）
import { createCanvas, controls, slider, select, button, note, loop, text, axes, plotLine, roundRect, COLORS, clamp, lerp } from "./lib.js";

const KW = 1.0e-14;
export const KA1 = 4.5e-7; // H₂CO₃ ⇄ H⁺ + HCO₃⁻
export const KA2 = 4.7e-11; // HCO₃⁻ ⇄ H⁺ + CO₃²⁻
export const VS = 10; // 試料の水溶液の体積（mL）

// 炭酸の各成分の割合（[H⁺] = h のとき）
export function fractions(h) {
  const d = h * h + KA1 * h + KA1 * KA2;
  return { h2co3: (h * h) / d, hco3: (KA1 * h) / d, co3: (KA1 * KA2) / d };
}
// Na₂CO₃ c1・NaHCO₃ c2（mol/L）の水溶液に、濃度 ch の塩酸を v mL 加えたときの pH（発生した CO₂ はすべて溶けたままとみなす）
export function pH(c1, v, ch = 0.2, c2 = 0) {
  const vt = VS + v;
  const ct = ((c1 + c2) * VS) / vt;
  const na = ((2 * c1 + c2) * VS) / vt;
  const cl = (ch * v) / vt;
  const f = (lh) => {
    const h = 10 ** lh;
    const a = fractions(h);
    return h + na - KW / h - ct * (a.hco3 + 2 * a.co3) - cl;
  };
  let lo = -14;
  let hi = 0;
  for (let i = 0; i < 70; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) hi = mid;
    else lo = mid;
  }
  return -(lo + hi) / 2;
}
// 第1中和点・第2中和点の滴下量（mL）
export const firstEq = (c1, ch = 0.2) => (c1 * VS) / ch;
export const secondEq = (c1, ch = 0.2, c2 = 0) => ((2 * c1 + c2) * VS) / ch;

const mix = (c1, c2, t) => `rgb(${c1.map((c, i) => Math.round(lerp(c, c2[i], clamp(t, 0, 1)))).join(",")})`;
const PP = {
  color: (p) => (p < 8 ? "rgba(214,236,247,0.85)" : mix([230, 215, 235], [222, 50, 150], (p - 8) / 1.8)),
  name: (p) => (p < 8 ? "無色" : p < 9.8 ? "うすい赤" : "赤"),
};
const MO = {
  color: (p) => (p < 3.1 ? "rgb(220,60,45)" : p > 4.4 ? "rgb(240,200,50)" : mix([220, 60, 45], [240, 200, 50], (p - 3.1) / 1.3)),
  name: (p) => (p < 3.1 ? "赤" : p <= 4.4 ? "橙" : "黄"),
};
export const INDICATORS = {
  both: { label: "フェノールフタレイン → 第1中和点のあとメチルオレンジを加える" },
  pp: { label: "フェノールフタレインだけ（変色域 pH 8.0〜9.8）" },
  mo: { label: "メチルオレンジだけ（変色域 pH 3.1〜4.4）" },
};

const DEFAULT = { c1: 0.09, c2: 0, ch: 0.2, ind: "both", hide: false };
const SCENES = {
  "carbonate-01": [{ label: "Na₂CO₃ 水溶液 10.0 mL を 0.20 mol/L 塩酸で（濃度は伏せる）", cfg: { c1: 0.12, c2: 0, ch: 0.2, hide: true } }],
  "carbonate-01-p": [
    {
      label: "Na₂CO₃ と NaHCO₃ の混合水溶液 10.0 mL を 0.10 mol/L 塩酸で（濃度は伏せる）",
      cfg: { c1: 0.04, c2: 0.06, ch: 0.1, hide: true },
    },
  ],
};
export const PRESETS = Object.keys(SCENES);

const f3 = (x) => (x === 0 ? "0" : x.toPrecision(3));

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(
      root,
      720,
      480,
      "炭酸ナトリウム水溶液に塩酸を滴下したときの滴定曲線、フラスコの色、炭酸の成分の割合と濃度の計算",
    );
    const scenes = SCENES[preset] || null;
    const st = { ...DEFAULT, ...(scenes ? scenes[0].cfg : {}), v: 0, run: true, bubbles: [] };
    let XMAX = 24;
    let curve = [];
    const rebuild = () => {
      const e2 = secondEq(st.c1, st.ch, st.c2);
      XMAX = Math.max(20, Math.ceil((e2 * 1.3) / 5) * 5);
      vol.input.max = XMAX;
      curve = [];
      for (let v = 0; v <= XMAX + 1e-9; v += XMAX / 400) curve.push([v, pH(st.c1, v, st.ch, st.c2)]);
    };
    const restart = () => {
      st.v = 0;
      vol.value = 0;
      st.bubbles = [];
      rebuild();
    };
    const ui = controls(root);
    const hidden = (v) => (st.hide ? "？（伏せている）" : `${v.toFixed(3)} mol/L`);
    const c1Sl = slider(ui, {
      label: "Na₂CO₃ の濃度",
      min: 0.01,
      max: 0.15,
      step: 0.001,
      value: st.c1,
      format: hidden,
      onInput: (v) => ((st.c1 = v), restart()),
    });
    const c2Sl = slider(ui, {
      label: "はじめから溶けている NaHCO₃ の濃度",
      min: 0,
      max: 0.1,
      step: 0.001,
      value: st.c2,
      format: hidden,
      onInput: (v) => ((st.c2 = v), restart()),
    });
    select(ui, {
      label: "塩酸の濃度",
      value: String(st.ch),
      options: [0.1, 0.2].map((c) => ({ value: String(c), label: `${c.toFixed(2)} mol/L` })),
      onChange: (v) => ((st.ch = Number(v)), restart()),
    });
    select(ui, {
      label: "濃度を",
      value: st.hide ? "hide" : "show",
      options: [
        { value: "show", label: "表示する" },
        { value: "hide", label: "伏せて、滴下量から求める" },
      ],
      onChange: (v) => {
        st.hide = v === "hide";
        c1Sl.value = st.c1;
        c2Sl.value = st.c2;
      },
    });
    select(ui, {
      label: "指示薬",
      value: st.ind,
      options: Object.entries(INDICATORS).map(([value, o]) => ({ value, label: o.label })),
      onChange: (v) => ((st.ind = v), restart()),
    });
    const vol = slider(ui, {
      label: "滴下した塩酸",
      min: 0,
      max: XMAX,
      step: 0.1,
      value: 0,
      format: (v) => `${v.toFixed(1)} mL`,
      onInput: (v) => ((st.v = v), (st.run = false)),
    });
    button(ui, "はじめから", () => (restart(), (st.run = true)), false);
    rebuild();
    note(
      root,
      "Na₂CO₃ に塩酸を加えると、まず <strong>Na₂CO₃＋HCl→NaHCO₃＋NaCl</strong>（第1中和点、pH 約8.3。フェノールフタレインの赤が消える）。続いて <strong>NaHCO₃＋HCl→NaCl＋H₂O＋CO₂</strong>（第2中和点、pH 約4。メチルオレンジが黄→赤。弱酸の H₂CO₃ が遊離して CO₂ の泡が出る）。第2段階では、第1段階でできた NaHCO₃ と、はじめから溶けていた NaHCO₃ の両方が反応する。曲線は CO₂ がすべて溶けたままとした計算値。",
    );
    const anim = loop(root, (dt) => {
      const e1 = firstEq(st.c1, st.ch);
      const e2 = secondEq(st.c1, st.ch, st.c2);
      if (st.run && dt) {
        const near = Math.min(Math.abs(st.v - e1), Math.abs(st.v - e2)) < 0.6;
        st.v = Math.min(XMAX, st.v + dt * (near ? 0.5 : 1.6));
        vol.value = Number(st.v.toFixed(1));
        if (st.v >= XMAX) st.run = false;
      }
      // 第2段階では CO₂ の泡が出る
      if (dt && st.v > e1 + 0.1 && st.v < e2 + 0.2 && Math.random() < dt * 10)
        st.bubbles.push({ x: 600 + (Math.random() - 0.5) * 70, y: 196 });
      st.bubbles.forEach((b) => (b.y -= 40 * dt));
      st.bubbles = st.bubbles.filter((b) => b.y > 130);
      draw();
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const e1 = firstEq(st.c1, st.ch);
      const e2 = secondEq(st.c1, st.ch, st.c2);
      const found1 = !st.hide || st.v >= e1 - 0.05;
      const found2 = !st.hide || st.v >= e2 - 0.05;
      if (scenes) text(ctx, `問題の条件　${scenes[0].label}`, 14, 18, { size: 13, bold: true, color: COLORS.green });
      const box = { x: 50, y: 44, w: 370, h: 260 };
      const ticks = [];
      for (let t = 0; t <= XMAX; t += 5) ticks.push(t);
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: XMAX,
        yMin: 0,
        yMax: 14,
        xLabel: "塩酸の滴下量（mL）",
        yLabel: "pH",
        xTicks: ticks,
        yTicks: [0, 2, 4, 6, 8, 10, 12, 14],
      });
      // 指示薬の変色域
      const useMO = st.ind === "mo" || (st.ind === "both" && st.v > e1);
      if (st.ind !== "mo") {
        ctx.fillStyle = "rgba(222,50,150,0.12)";
        ctx.fillRect(box.x, py(9.8), box.w, py(8.0) - py(9.8));
      }
      if (st.ind !== "pp") {
        ctx.fillStyle = "rgba(240,160,50,0.18)";
        ctx.fillRect(box.x, py(4.4), box.w, py(3.1) - py(4.4));
      }
      for (const [e, name, dy, ok] of [
        [e1, "第1中和点", 14, found1],
        [e2, "第2中和点", 32, found2],
      ]) {
        if (!ok || e > XMAX) continue;
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = COLORS.muted;
        ctx.beginPath();
        ctx.moveTo(px(e), box.y);
        ctx.lineTo(px(e), box.y + box.h);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, `${name} ${e.toFixed(1)} mL`, px(e) + 4, box.y + dy, { size: 12, color: COLORS.muted });
      }
      if (!st.hide) plotLine(ctx, curve, px, py, { color: COLORS.line, width: 2 });
      plotLine(
        ctx,
        curve.filter(([v]) => v <= st.v + 1e-9),
        px,
        py,
        { color: COLORS.green, width: 3 },
      );
      const p = pH(st.c1, st.v, st.ch, st.c2);
      ctx.fillStyle = COLORS.red;
      ctx.beginPath();
      ctx.arc(px(st.v), py(p), 5, 0, Math.PI * 2);
      ctx.fill();

      // フラスコ
      const fx = 600,
        fy = 60;
      const ind = useMO ? MO : PP;
      ctx.fillStyle = ind.color(p);
      ctx.beginPath();
      ctx.moveTo(fx - 14, fy + 40);
      ctx.lineTo(fx - 50, fy + 130);
      ctx.lineTo(fx + 50, fy + 130);
      ctx.lineTo(fx + 14, fy + 40);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 1.5;
      for (const b of st.bubbles) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = COLORS.ink;
      ctx.beginPath();
      ctx.moveTo(fx - 14, fy);
      ctx.lineTo(fx - 14, fy + 40);
      ctx.lineTo(fx - 54, fy + 134);
      ctx.lineTo(fx + 54, fy + 134);
      ctx.lineTo(fx + 14, fy + 40);
      ctx.lineTo(fx + 14, fy);
      ctx.stroke();
      text(ctx, `pH ${p.toFixed(2)}`, 450, 86, { size: 18, bold: true });
      text(ctx, `色：${ind.name(p)}`, 450, 110, { size: 14 });
      text(ctx, st.ind === "both" ? (useMO ? "メチルオレンジ" : "フェノールフタレイン") : "", 450, 132, { size: 12, color: COLORS.muted });
      if (st.bubbles.length) text(ctx, "CO₂ の泡", fx + 58, fy + 70, { size: 12, color: COLORS.muted });

      // 炭酸の成分の割合
      const fr = fractions(10 ** -p);
      const bars = [
        ["CO₃²⁻", fr.co3, "#5b8fd1"],
        ["HCO₃⁻", fr.hco3, "#5aa36b"],
        ["H₂CO₃（CO₂）", fr.h2co3, "#e08a1e"],
      ];
      text(ctx, "炭酸の成分の割合", 450, 222, { size: 13, bold: true });
      bars.forEach(([name, f, col], i) => {
        const y = 234 + i * 24;
        ctx.fillStyle = COLORS.grid;
        roundRect(ctx, 556, y, 120, 16, 3);
        ctx.fill();
        if (f > 0.01) {
          ctx.fillStyle = col;
          roundRect(ctx, 556, y, 120 * f, 16, Math.min(3, 60 * f));
          ctx.fill();
        }
        text(ctx, name, 450, y + 13, { size: 12 });
        text(ctx, `${Math.round(f * 100)}%`, 712, y + 13, { size: 12, align: "right", color: COLORS.muted });
      });
      const stage =
        st.v < e1 - 0.05
          ? "CO₃²⁻ → HCO₃⁻（第1段階）"
          : st.v < e2 - 0.05
            ? "HCO₃⁻ → H₂CO₃（CO₂＋H₂O）（第2段階）"
            : "中和が終わり、HCl が余っていく";
      text(ctx, stage, 450, 320, { size: 12, color: COLORS.muted });

      // 計算
      let y = 366;
      const line = (s, o = {}) => {
        text(ctx, s, 14, y, { size: 13, ...o });
        y += 22;
      };
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(14, 342);
      ctx.lineTo(W - 14, 342);
      ctx.stroke();
      const ch = st.ch.toFixed(2);
      if (!found1) {
        line("第1中和点（フェノールフタレインの赤が消えるところ）まで滴下すると、計算が出る。", { color: COLORS.muted });
        return;
      }
      const a = (st.ch * e1) / VS;
      line(
        `第1中和点 ${e1.toFixed(1)} mL：Na₂CO₃ 1 mol に HCl 1 mol → Na₂CO₃ ＝ ${ch} × ${e1.toFixed(1)} ÷ ${VS.toFixed(1)} ＝ ${f3(a)} mol/L`,
        {
          bold: true,
        },
      );
      if (!found2) {
        line("続けて第2中和点（メチルオレンジが黄 → 赤）まで滴下する。", { color: COLORS.muted });
        return;
      }
      const d = e2 - e1;
      const b = (st.ch * d) / VS;
      line(
        `第1 → 第2中和点 ${e2.toFixed(1)} − ${e1.toFixed(1)} ＝ ${d.toFixed(1)} mL：反応した NaHCO₃（合計）＝ ${ch} × ${d.toFixed(1)} ÷ ${VS.toFixed(1)} ＝ ${f3(b)} mol/L`,
        {
          size: 12,
          bold: true,
        },
      );
      line(`はじめから溶けていた NaHCO₃ ＝ 合計 − 第1段階でできた分 ＝ ${f3(b)} − ${f3(a)} ＝ ${f3(Math.max(0, b - a))} mol/L`, {
        bold: true,
        color: COLORS.red,
      });
      line(
        Math.abs(b - a) < 1e-6
          ? `NaHCO₃ がはじめにないと、第1中和点までと第2中和点までの滴下量は 1：2（${e1.toFixed(1)} mL と ${e2.toFixed(1)} mL）。`
          : "NaHCO₃ がはじめからあると、第2段階の滴下量が第1段階より多くなる。",
        { size: 12, color: COLORS.muted },
      );
    }
    return { destroy: () => anim.stop() };
  },
};

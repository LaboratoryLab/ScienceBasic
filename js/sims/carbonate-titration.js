// 炭酸ナトリウム水溶液を塩酸で滴定する（二段階の中和と2種類の指示薬）
import { createCanvas, controls, slider, select, button, note, loop, text, axes, plotLine, roundRect, COLORS, clamp, lerp } from "./lib.js";

const KW = 1.0e-14;
export const KA1 = 4.5e-7; // H₂CO₃ ⇄ H⁺ + HCO₃⁻
export const KA2 = 4.7e-11; // HCO₃⁻ ⇄ H⁺ + CO₃²⁻
export const VS = 10; // 炭酸ナトリウム水溶液の体積（mL）
export const CH = 0.2; // 塩酸の濃度（mol/L）

// 炭酸の各成分の割合（[H⁺] = h のとき）
export function fractions(h) {
  const d = h * h + KA1 * h + KA1 * KA2;
  return { h2co3: (h * h) / d, hco3: (KA1 * h) / d, co3: (KA1 * KA2) / d };
}
// 塩酸 v mL を加えたときの pH（発生した CO₂ はすべて溶けたままとみなす）
export function pH(c, v) {
  const vt = VS + v;
  const ct = (c * VS) / vt;
  const na = 2 * ct;
  const cl = (CH * v) / vt;
  const f = (lh) => {
    const h = 10 ** lh;
    const a = fractions(h);
    return h + na - KW / h - ct * (a.hco3 + 2 * a.co3) - cl;
  };
  let lo = -14;
  let hi = 0;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) hi = mid;
    else lo = mid;
  }
  return -(lo + hi) / 2;
}
// 第1中和点・第2中和点の滴下量（mL）
export const firstEq = (c) => (c * VS) / CH;
export const secondEq = (c) => (2 * c * VS) / CH;

export const INDICATORS = {
  pp: { label: "フェノールフタレイン（変色域 pH 8.0〜9.8）", color: (p) => (p < 8 ? "rgba(214,236,247,0.85)" : mix([230, 215, 235], [222, 50, 150], (p - 8) / 1.8)), name: (p) => (p < 8 ? "無色" : p < 9.8 ? "うすい赤" : "赤") },
  mo: { label: "メチルオレンジ（変色域 pH 3.1〜4.4）", color: (p) => (p < 3.1 ? "rgb(220,60,45)" : p > 4.4 ? "rgb(240,200,50)" : mix([220, 60, 45], [240, 200, 50], (p - 3.1) / 1.3)), name: (p) => (p < 3.1 ? "赤" : p <= 4.4 ? "橙" : "黄") },
};
function mix(c1, c2, t) {
  return `rgb(${c1.map((c, i) => Math.round(lerp(c, c2[i], clamp(t, 0, 1)))).join(",")})`;
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "炭酸ナトリウム水溶液に塩酸を滴下したときの滴定曲線、フラスコの色、炭酸の成分の割合");
    const ui = controls(root);
    const st = { c: 0.09, ind: "pp", v: 0, run: true };
    const XMAX = 24;
    let curve = [];
    const rebuild = () => {
      curve = [];
      for (let v = 0; v <= XMAX + 1e-9; v += XMAX / 480) curve.push([v, pH(st.c, v)]);
    };
    rebuild();
    select(ui, {
      label: "Na₂CO₃ 水溶液の濃度",
      value: "0.09",
      options: [
        { value: "0.05", label: "0.050 mol/L" },
        { value: "0.09", label: "0.090 mol/L" },
        { value: "0.1", label: "0.10 mol/L" },
        { value: "0.12", label: "0.12 mol/L" },
      ],
      onChange: (v) => ((st.c = Number(v)), (st.v = 0), (vol.value = 0), rebuild()),
    });
    select(ui, {
      label: "指示薬",
      value: st.ind,
      options: Object.entries(INDICATORS).map(([value, o]) => ({ value, label: o.label })),
      onChange: (v) => (st.ind = v),
    });
    const vol = slider(ui, { label: "滴下した塩酸（0.20 mol/L）", min: 0, max: XMAX, step: 0.1, value: 0, format: (v) => `${v.toFixed(1)} mL`, onInput: (v) => ((st.v = v), (st.run = false)) });
    button(ui, "はじめから", () => ((st.v = 0), (vol.value = 0), (st.run = true)), false);
    note(
      root,
      "Na₂CO₃ に塩酸を加えると、まず <strong>Na₂CO₃＋HCl→NaHCO₃＋NaCl</strong>（第1中和点、pH 約8.3、フェノールフタレインの赤が消える）、続いて <strong>NaHCO₃＋HCl→NaCl＋H₂O＋CO₂</strong>（第2中和点、pH 約4、メチルオレンジが黄→赤）。2つの反応で使う HCl の物質量は等しいので、第1中和点までと第2中和点までの滴下量は <strong>1：2</strong> になる。",
    );
    const anim = loop(root, (dt) => {
      if (st.run && dt) {
        st.v = Math.min(XMAX, st.v + dt * 1.6);
        vol.value = Number(st.v.toFixed(1));
        if (st.v >= XMAX) st.run = false;
      }
      draw();
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const box = { x: 50, y: 30, w: 380, h: 300 };
      const { px, py } = axes(ctx, box, { xMin: 0, xMax: XMAX, yMin: 0, yMax: 14, xLabel: "塩酸の滴下量（mL）", yLabel: "pH", xTicks: [0, 5, 10, 15, 20], yTicks: [0, 2, 4, 6, 8, 10, 12, 14] });
      // 指示薬の変色域
      const ind = INDICATORS[st.ind];
      const [lo, hi] = st.ind === "pp" ? [8.0, 9.8] : [3.1, 4.4];
      ctx.fillStyle = st.ind === "pp" ? "rgba(222,50,150,0.12)" : "rgba(240,160,50,0.18)";
      ctx.fillRect(box.x, py(hi), box.w, py(lo) - py(hi));
      // 中和点
      const e1 = firstEq(st.c);
      const e2 = secondEq(st.c);
      for (const [e, name, dy] of [
        [e1, "第1中和点", 14],
        [e2, "第2中和点", 32],
      ]) {
        if (e > XMAX) continue;
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = COLORS.muted;
        ctx.beginPath();
        ctx.moveTo(px(e), box.y);
        ctx.lineTo(px(e), box.y + box.h);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, `${name} ${e.toFixed(1)} mL`, px(e) + 4, box.y + dy, { size: 12, color: COLORS.muted });
      }
      plotLine(ctx, curve, px, py, { color: COLORS.green });
      const p = pH(st.c, st.v);
      ctx.fillStyle = COLORS.red;
      ctx.beginPath();
      ctx.arc(px(st.v), py(p), 5, 0, Math.PI * 2);
      ctx.fill();

      // フラスコ
      const fx = 520,
        fy = 70;
      ctx.fillStyle = ind.color(p);
      ctx.beginPath();
      ctx.moveTo(fx - 14, fy + 40);
      ctx.lineTo(fx - 50, fy + 130);
      ctx.lineTo(fx + 50, fy + 130);
      ctx.lineTo(fx + 14, fy + 40);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(fx - 14, fy);
      ctx.lineTo(fx - 14, fy + 40);
      ctx.lineTo(fx - 54, fy + 134);
      ctx.lineTo(fx + 54, fy + 134);
      ctx.lineTo(fx + 14, fy + 40);
      ctx.lineTo(fx + 14, fy);
      ctx.stroke();
      text(ctx, `pH ${p.toFixed(2)}`, fx + 70, fy + 70, { size: 18, bold: true });
      text(ctx, `色：${ind.name(p)}`, fx + 70, fy + 96, { size: 14 });

      // 炭酸の成分の割合
      const fr = fractions(10 ** -p);
      const bars = [
        ["CO₃²⁻", fr.co3, "#5b8fd1"],
        ["HCO₃⁻", fr.hco3, "#5aa36b"],
        ["H₂CO₃（CO₂）", fr.h2co3, "#e08a1e"],
      ];
      text(ctx, "炭酸の成分の割合", 460, 240, { size: 13, bold: true });
      bars.forEach(([name, f, col], i) => {
        const y = 254 + i * 26;
        ctx.fillStyle = COLORS.grid;
        roundRect(ctx, 560, y, 140, 16, 3);
        ctx.fill();
        ctx.fillStyle = col;
        roundRect(ctx, 560, y, Math.max(2, 140 * f), 16, 3);
        ctx.fill();
        text(ctx, name, 460, y + 13, { size: 12 });
        text(ctx, `${Math.round(f * 100)}%`, 704, y + 13, { size: 11, align: "right", color: COLORS.muted });
      });
      const stage = st.v < e1 - 0.05 ? "CO₃²⁻ が HCO₃⁻ に変わっている" : st.v < e2 - 0.05 ? "HCO₃⁻ が H₂CO₃（CO₂＋H₂O）に変わっている" : "中和が終わり、HCl が余っていく";
      text(ctx, stage, 460, 350, { size: 12, color: COLORS.muted });
    }
    return { destroy: () => anim.stop() };
  },
};

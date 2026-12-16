// 中和の途中のイオンの物質量：塩酸＋水酸化ナトリウム、硫酸＋水酸化バリウム
import { createCanvas, controls, slider, select, note, loop, text, axes, plotLine, COLORS } from "./lib.js";

// v mL 加えたときの各物質の物質量（×10⁻⁴ mol）。酸 20.0 mL、中和点は 20 mL
export function amounts(pair, v) {
  if (pair === "hcl") {
    const oh = v; // 0.10 mol/L × v mL ＝ v ×10⁻⁴ mol
    return [
      { name: "H⁺", n: Math.max(0, 20 - oh), color: COLORS.red },
      { name: "Cl⁻", n: 20, color: COLORS.green },
      { name: "Na⁺", n: v, color: COLORS.purple },
      { name: "OH⁻", n: Math.max(0, oh - 20), color: COLORS.blue },
    ];
  }
  const ba = v * 0.5; // 0.050 mol/L
  const oh = v; // 2 × 0.050 mol/L
  return [
    { name: "H⁺", n: Math.max(0, 20 - oh), color: COLORS.red },
    { name: "SO₄²⁻", n: Math.max(0, 10 - ba), color: COLORS.green },
    { name: "Ba²⁺", n: Math.max(0, ba - 10), color: COLORS.purple },
    { name: "OH⁻", n: Math.max(0, oh - 20), color: COLORS.blue },
    { name: "BaSO₄（沈殿）", n: Math.min(ba, 10), color: COLORS.muted, solid: true },
  ];
}

// 問題の条件（組合せと加えた体積）
const PRESET_DATA = {
  "ion-amount-01": { pair: "hcl", v: 5, tag: "授業用の問題の条件（NaOH 水溶液を 5.0 mL 加えたところ）" },
  "ion-amount-01-p": { pair: "h2so4", v: 15, tag: "問題演習の条件（Ba(OH)₂ 水溶液を 15.0 mL 加えたところ）" },
};
export const PRESETS = Object.keys(PRESET_DATA);

// ×10⁻⁴ mol の値を「a.b×10⁻ⁿ mol」の形にする
const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
export function sci(n4) {
  if (n4 <= 0) return "0 mol";
  const x = n4 * 1e-4;
  const e = Math.floor(Math.log10(x) + 1e-9);
  return `${(x / 10 ** e).toFixed(1)}×10${String(e).replace(/./g, (c) => SUP[c])} mol`;
}

export default {
  mount(root, { preset } = {}) {
    const pd = PRESET_DATA[preset] || {};
    const { ctx, W, H } = createCanvas(root, 720, 430, "中和の途中のイオンの物質量のグラフ");
    const ui = controls(root);
    const st = { pair: pd.pair || "hcl", v: pd.v || 0 };
    select(ui, {
      label: "組合せ",
      value: st.pair,
      options: [
        { value: "hcl", label: "0.10 mol/L 塩酸 20 mL ＋ 0.10 mol/L NaOH" },
        { value: "h2so4", label: "0.050 mol/L 硫酸 20 mL ＋ 0.050 mol/L Ba(OH)₂" },
      ],
      onChange: (v) => (st.pair = v),
    });
    slider(ui, { label: "加えた塩基の体積", min: 0, max: 40, value: st.v, format: (v) => `${v} mL`, onInput: (v) => (st.v = v) });
    note(
      root,
      "はじめの酸に含まれる H⁺ は 20×10⁻⁴ mol（0.10 mol/L 塩酸 20.0 mL、または 2 × 0.050 mol/L 硫酸 20.0 mL）。中和点（20 mL）までは、加えた OH⁻ と同じ量の H⁺ が水になって減る。反応に加わらないイオン（Cl⁻、Na⁺）は、はじめの量・加えた量のまま残る。硫酸と水酸化バリウムでは Ba²⁺ と SO₄²⁻ が BaSO₄ の沈殿になるので、中和点で水溶液中のイオンがほとんどなくなり、電流が流れにくくなる。BaSO₄ の式量は 233（Ba 137、S 32、O 16）。",
    );
    const anim = loop(root, () => draw());

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (pd.tag) text(ctx, pd.tag, 14, 20, { size: 13, bold: true, color: COLORS.purple });
      const box = { x: 60, y: 56, w: 360, h: 270 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: 40,
        yMin: 0,
        yMax: 40,
        xLabel: "加えた体積（mL）",
        yLabel: "物質量（×10⁻⁴ mol）",
        xTicks: [0, 10, 20, 30, 40],
        yTicks: [0, 10, 20, 30, 40],
      });
      const base = amounts(st.pair, 0);
      base.forEach((ion, i) => {
        if (ion.solid) return;
        const pts = Array.from({ length: 81 }, (_, k) => [k / 2, amounts(st.pair, k / 2)[i].n]);
        plotLine(ctx, pts, px, py, { color: ion.color, width: 2.5 });
      });
      ctx.strokeStyle = COLORS.ink;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px(st.v), box.y + 20);
      ctx.lineTo(px(st.v), box.y + box.h);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, "中和点", px(20), box.y + 14, { size: 12, align: "center", color: COLORS.muted });
      ctx.strokeStyle = COLORS.line;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(px(20), box.y + 20);
      ctx.lineTo(px(20), box.y + box.h);
      ctx.stroke();
      ctx.setLineDash([]);
      // 右：棒グラフ
      const now = amounts(st.pair, st.v);
      const x0 = 460,
        bw = 40,
        gap = 8,
        by = 300,
        sc = 5.5;
      text(ctx, `${st.v} mL 加えたとき`, x0, 56, { size: 14, bold: true });
      now.forEach((ion, i) => {
        const x = x0 + i * (bw + gap);
        ctx.fillStyle = ion.color;
        ctx.globalAlpha = ion.solid ? 0.35 : 1;
        ctx.fillRect(x, by - ion.n * sc, bw, ion.n * sc);
        ctx.globalAlpha = 1;
        text(ctx, ion.n.toFixed(0), x + bw / 2, by - ion.n * sc - 4, { size: 12, align: "center" });
        text(ctx, ion.solid ? "BaSO₄" : ion.name, x + bw / 2, by + 16, { size: 12, align: "center", color: ion.color, bold: true });
      });
      const total = now.filter((x) => !x.solid).reduce((s, x) => s + x.n, 0);
      const h = now[0].n;
      text(ctx, `残っている H⁺：${h.toFixed(0)}×10⁻⁴ ＝ ${sci(h)}`, 60, 372, { size: 14, bold: true, color: COLORS.red });
      text(ctx, `水溶液中のイオンの合計：${total.toFixed(0)}×10⁻⁴ mol`, 60, 396, { size: 14, bold: true, color: COLORS.purple });
      if (st.pair === "h2so4") {
        const ppt = now[4].n;
        text(ctx, "BaSO₄ は沈殿（イオンではない）", x0, 345, { size: 12, color: COLORS.muted });
        text(ctx, `沈殿 BaSO₄：${sci(ppt)} × 233 g/mol ＝ ${(ppt * 1e-4 * 233).toFixed(3)} g`, 60, 420, {
          size: 14,
          bold: true,
          color: COLORS.ink,
        });
      }
    }
    return { destroy: () => anim.stop() };
  },
};

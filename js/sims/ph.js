// pH と電離度：強酸・弱酸・強塩基をうすめたときの pH と、pH による酢酸の存在割合
import { createCanvas, controls, slider, select, note, loop, text, axes, plotLine, rng, roundRect, COLORS } from "./lib.js";

const KW = 1e-14;
export const KA = 2.7e-5; // 酢酸（25℃ の目安）
export const KINDS = {
  hcl: { label: "塩酸 HCl（強酸）", color: COLORS.red },
  acetic: { label: "酢酸 CH₃COOH（弱酸）", color: COLORS.orange },
  naoh: { label: "水酸化ナトリウム NaOH（強塩基）", color: COLORS.blue },
};

// 弱酸の [H⁺]：電荷のつり合い [H⁺] = Ka·c/(Ka+[H⁺]) + Kw/[H⁺] を二分法で解く
function weakH(c) {
  let lo = -14,
    hi = 0;
  for (let i = 0; i < 80; i++) {
    const m = (lo + hi) / 2,
      h = 10 ** m;
    const f = h - (KA * c) / (KA + h) - KW / h;
    f > 0 ? (hi = m) : (lo = m);
  }
  return 10 ** ((lo + hi) / 2);
}

export function hOf(kind, c) {
  if (kind === "hcl") return (c + Math.sqrt(c * c + 4 * KW)) / 2;
  if (kind === "naoh") return KW / ((c + Math.sqrt(c * c + 4 * KW)) / 2);
  return weakH(c);
}
export const phOf = (kind, c) => -Math.log10(hOf(kind, c));
export const alphaOf = (c) => KA / (KA + weakH(c));
// pH での酢酸イオン CH₃COO⁻ の割合
export const ionFraction = (ph) => 1 / (1 + 10 ** (-Math.log10(KA) - ph));

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "うすめたときのpHと酢酸の存在割合");
    const ui = controls(root);
    const st = { mode: "dilute", kind: "hcl", n: 0, ph: 4.6 };
    const R = rng(7);
    const dots = Array.from({ length: 60 }, () => ({ x: R(), y: R() }));
    select(ui, {
      label: "表示",
      value: st.mode,
      options: [
        { value: "dilute", label: "うすめたときの pH" },
        { value: "fraction", label: "pH と酢酸の存在割合" },
      ],
      onChange: (v) => (st.mode = v),
    });
    select(ui, { label: "水溶液（はじめ 0.10 mol/L）", value: st.kind, options: Object.entries(KINDS).map(([value, k]) => ({ value, label: k.label })), onChange: (v) => (st.kind = v) });
    slider(ui, { label: "水でうすめる倍率", min: 0, max: 6, value: 0, format: (v) => `${10 ** v} 倍`, onInput: (v) => (st.n = v) });
    slider(ui, { label: "pH（存在割合の表示）", min: 2, max: 8, step: 0.1, value: st.ph, format: (v) => v.toFixed(1), onInput: (v) => (st.ph = v) });
    note(
      root,
      "pH ＝ −log₁₀[H⁺]。強酸はほぼ完全に電離するので、10倍にうすめるごとに pH が1大きくなる。弱酸の酢酸は一部しか電離せず（電離度が小さい）、同じ濃度でも pH は強酸より大きい。酸をいくらうすめても pH は 7 を超えない（塩基では 7 を下回らない）。存在割合のグラフでは、pH が小さいと CH₃COOH、大きいと CH₃COO⁻ が多く、pH 約4.6 で半分ずつになる。数値は 25℃ の目安。",
    );
    const anim = loop(root, () => draw());

    function beaker(nMol, nH, nA, label) {
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(40, 90, 220, 200);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(40, 60, 220, 230);
      let i = 0;
      const put = (n, draw) => {
        for (let k = 0; k < n && i < dots.length; k++, i++) draw(52 + dots[i].x * 196, 102 + dots[i].y * 176);
      };
      put(nMol, (x, y) => {
        ctx.fillStyle = "#8a948f";
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.arc(x + 9, y, 5, 0, Math.PI * 2);
        ctx.fill();
      });
      put(nH, (x, y) => {
        ctx.fillStyle = COLORS.red;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      });
      put(nA, (x, y) => {
        ctx.fillStyle = COLORS.blue;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
      });
      text(ctx, label, 150, 312, { size: 12, color: COLORS.muted, align: "center" });
    }

    function drawDilute() {
      const c = 0.1 / 10 ** st.n;
      const ph = phOf(st.kind, c);
      // 粒子の数は 0.10 mol/L のときを 24 個として濃度に比例（見やすさのため最低限は残す）
      const scale = Math.max(0.12, 1 / 10 ** (st.n * 0.35));
      const total = Math.round(24 * scale);
      if (st.kind === "acetic") {
        const a = alphaOf(c);
        const ion = Math.max(1, Math.round(total * a));
        beaker(total - ion, ion, ion, "灰：CH₃COOH 分子　赤：H⁺　青：CH₃COO⁻");
      } else if (st.kind === "hcl") beaker(0, total, total, "赤：H⁺　青：Cl⁻（すべて電離）");
      else beaker(0, total, total, "赤：Na⁺　青：OH⁻（すべて電離）");
      const x0 = 300;
      text(ctx, `濃度 ${c.toExponential(1).replace("e-", "×10⁻").replace(/⁻(\d)/, (m, d) => "⁻" + "⁰¹²³⁴⁵⁶⁷⁸⁹"[d])} mol/L`, x0, 40, { size: 13 });
      text(ctx, `pH ${ph.toFixed(2)}`, x0, 70, { size: 22, bold: true, color: ph < 7 ? COLORS.red : ph > 7 ? COLORS.blue : COLORS.green });
      if (st.kind === "acetic") text(ctx, `電離度 ${alphaOf(c).toFixed(3)}`, x0 + 150, 70, { size: 15, bold: true, color: COLORS.orange });
      const box = { x: 340, y: 110, w: 340, h: 200 };
      const a = axes(ctx, box, { xMin: 0, xMax: 6, yMin: 0, yMax: 14, xLabel: "うすめた倍率（10 の何乗倍か）", yLabel: "pH", xTicks: [0, 1, 2, 3, 4, 5, 6], yTicks: [0, 7, 14] });
      ctx.strokeStyle = COLORS.muted;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(box.x, a.py(7));
      ctx.lineTo(box.x + box.w, a.py(7));
      ctx.stroke();
      ctx.setLineDash([]);
      for (const k of Object.keys(KINDS)) {
        const pts = [];
        for (let n = 0; n <= 6.001; n += 0.1) pts.push([n, phOf(k, 0.1 / 10 ** n)]);
        plotLine(ctx, pts, a.px, a.py, { color: KINDS[k].color, width: k === st.kind ? 3 : 1.2, dash: k === st.kind ? [] : [4, 4] });
      }
      ctx.fillStyle = KINDS[st.kind].color;
      ctx.beginPath();
      ctx.arc(a.px(st.n), a.py(ph), 6, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawFraction() {
      const f = ionFraction(st.ph);
      const n = 24;
      const ion = Math.round(n * f);
      beaker(n - ion, 0, ion, "灰：CH₃COOH 分子　青：CH₃COO⁻");
      const x0 = 300;
      text(ctx, `pH ${st.ph.toFixed(1)}`, x0, 40, { size: 20, bold: true });
      text(ctx, `CH₃COOH ${(100 * (1 - f)).toFixed(0)}％　CH₃COO⁻ ${(100 * f).toFixed(0)}％`, x0, 70, { size: 14, bold: true });
      const box = { x: 340, y: 110, w: 340, h: 200 };
      const a = axes(ctx, box, { xMin: 2, xMax: 8, yMin: 0, yMax: 100, xLabel: "pH", yLabel: "存在割合（％）", xTicks: [2, 3, 4, 5, 6, 7, 8], yTicks: [0, 50, 100] });
      const p1 = [],
        p2 = [];
      for (let p = 2; p <= 8.001; p += 0.05) {
        p1.push([p, 100 * (1 - ionFraction(p))]);
        p2.push([p, 100 * ionFraction(p)]);
      }
      plotLine(ctx, p1, a.px, a.py, { color: "#8a948f" });
      plotLine(ctx, p2, a.px, a.py, { color: COLORS.blue });
      text(ctx, "CH₃COOH", a.px(2.2), a.py(92), { size: 12, color: COLORS.muted });
      text(ctx, "CH₃COO⁻", a.px(6.4), a.py(92), { size: 12, color: COLORS.blue });
      ctx.strokeStyle = COLORS.ink;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(a.px(st.ph), box.y);
      ctx.lineTo(a.px(st.ph), box.y + box.h);
      ctx.stroke();
      ctx.setLineDash([]);
      roundRect(ctx, x0, 335, 380, 30, 8);
      ctx.fillStyle = "#f6faf8";
      ctx.fill();
      text(ctx, "半分ずつになる pH は約4.6（酢酸の電離のしやすさで決まる）", x0 + 10, 355, { size: 12, color: COLORS.green, bold: true });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      st.mode === "dilute" ? drawDilute() : drawFraction();
    }
    return { destroy: () => anim.stop() };
  },
};

// 溶解度曲線と再結晶：水100gに溶かした物質を冷やすと、溶けきれない分が結晶になる
import { createCanvas, controls, slider, select, note, loop, text, axes, plotLine, rng, COLORS } from "./lib.js";

// 水 100 g に溶ける質量（g）の目安。10℃ ごと。
export const CURVES = {
  kno3: { label: "硝酸カリウム KNO₃", color: COLORS.red, data: [13, 22, 32, 46, 64, 85, 109, 138, 169] },
  nacl: { label: "塩化ナトリウム NaCl", color: COLORS.blue, data: [35.7, 35.8, 35.9, 36.1, 36.3, 36.7, 37.1, 37.5, 38.0] },
};

export function solub(key, T) {
  const d = CURVES[key].data;
  const i = Math.max(0, Math.min(7, Math.floor(T / 10)));
  return d[i] + ((d[i + 1] - d[i]) * (T - i * 10)) / 10;
}

// 水 100 g に m g 溶かして T℃ にしたときに出てくる結晶（g）
export const crystals = (key, m, T) => Math.max(0, m - solub(key, T));

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "溶解度曲線と再結晶");
    const ui = controls(root);
    const st = { key: "kno3", m: 60, T: 60 };
    const R = rng(3);
    const xs = Array.from({ length: 80 }, () => [R(), R()]);
    select(ui, { label: "物質", value: st.key, options: Object.entries(CURVES).map(([value, c]) => ({ value, label: c.label })), onChange: (v) => (st.key = v) });
    slider(ui, { label: "水 100 g に入れた量", min: 10, max: 160, step: 5, value: st.m, format: (v) => `${v} g`, onInput: (v) => (st.m = v) });
    slider(ui, { label: "温度", min: 0, max: 80, value: st.T, format: (v) => `${v} ℃`, onInput: (v) => (st.T = v) });
    note(
      root,
      "溶解度は、水 100 g に溶ける溶質の最大の質量（g）。温度を下げて点が曲線より上に出ると、溶けきれない分が結晶として出てくる（再結晶）。KNO₃ は温度による溶解度の差が大きいので冷やすと多く出てくるが、NaCl は差が小さいので冷やしてもほとんど出てこない。数値は目安。",
    );
    const anim = loop(root, () => draw());

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const S = solub(st.key, st.T);
      const cr = crystals(st.key, st.m, st.T);
      // ビーカー
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(40, 120, 200, 170);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(40, 90, 200, 200);
      const nC = Math.min(80, Math.round(cr / 2));
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1;
      for (let i = 0; i < nC; i++) {
        const [a, b] = xs[i];
        const x = 52 + a * 176,
          y = 280 - b * 30;
        ctx.beginPath();
        ctx.moveTo(x, y - 5);
        ctx.lineTo(x + 5, y);
        ctx.lineTo(x, y + 5);
        ctx.lineTo(x - 5, y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      text(ctx, `${st.T} ℃`, 140, 80, { size: 16, bold: true, align: "center" });
      text(ctx, `溶けている量 ${Math.min(st.m, S).toFixed(0)} g`, 40, 320, { size: 14 });
      text(ctx, cr > 0 ? `結晶 ${cr.toFixed(0)} g が出てくる` : "すべて溶けている", 40, 346, { size: 15, bold: true, color: cr > 0 ? COLORS.red : COLORS.green });
      // グラフ
      const box = { x: 340, y: 40, w: 340, h: 260 };
      const a = axes(ctx, box, { xMin: 0, xMax: 80, yMin: 0, yMax: 180, xLabel: "温度（℃）", yLabel: "水100gに溶ける質量（g）", xTicks: [0, 20, 40, 60, 80], yTicks: [0, 60, 120, 180] });
      for (const [k, c] of Object.entries(CURVES)) {
        const pts = c.data.map((v, i) => [i * 10, v]);
        plotLine(ctx, pts, a.px, a.py, { color: c.color, width: k === st.key ? 3 : 1.2, dash: k === st.key ? [] : [4, 4] });
      }
      ctx.fillStyle = cr > 0 ? COLORS.red : COLORS.green;
      ctx.beginPath();
      ctx.arc(a.px(st.T), a.py(Math.min(180, st.m)), 6, 0, Math.PI * 2);
      ctx.fill();
      if (cr > 0) {
        ctx.strokeStyle = COLORS.red;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(a.px(st.T), a.py(Math.min(180, st.m)));
        ctx.lineTo(a.px(st.T), a.py(S));
        ctx.stroke();
        ctx.setLineDash([]);
      }
      text(ctx, "KNO₃", a.px(62), a.py(150), { size: 12, color: COLORS.red });
      text(ctx, "NaCl", a.px(70), a.py(48), { size: 12, color: COLORS.blue });
    }
    return { destroy: () => anim.stop() };
  },
};

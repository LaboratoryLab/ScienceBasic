// 呼吸の調節：肺胞の酸素濃度・二酸化炭素濃度と1分間の換気量
import { createCanvas, controls, slider, note, loop, text, axes, plotLine, COLORS } from "./lib.js";

// 換気量（L/分）のモデル。値はいずれも相対値で、ふだんは O₂ 100・CO₂ 40 で約 6 L/分
export const vent = (o2, co2) => Math.max(0, 0.68 * (co2 - 33) * (1 + 18 / (o2 - 30)));

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "肺胞の酸素濃度と二酸化炭素濃度を変えたときの換気量のグラフ");
    const ui = controls(root);
    const st = { o2: 100, co2: 40 };
    slider(ui, { label: "酸素濃度", min: 36, max: 110, value: st.o2, format: (v) => `${v}（相対値）`, onInput: (v) => (st.o2 = v) });
    slider(ui, { label: "二酸化炭素濃度", min: 36, max: 48, value: st.co2, format: (v) => `${v}（相対値）`, onInput: (v) => (st.co2 = v) });
    note(
      root,
      "呼吸運動の中枢は<strong>延髄</strong>にある。ふだんの換気量はおもに<strong>二酸化炭素濃度</strong>で調節され、二酸化炭素が増えると大きく増える。酸素濃度が下がったときの反応は、はじめは小さいが、低くなるほど急に大きくなる。二酸化炭素が多いと、酸素の低下への反応も大きくなる。曲線はモデル。",
    );
    const anim = loop(root, () => draw());

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const box = { x: 60, y: 40, w: 420, h: 290 };
      const { px, py } = axes(ctx, box, { xMin: 30, xMax: 110, yMin: 0, yMax: 40, xLabel: "肺胞の酸素濃度（相対値）", yLabel: "換気量（L/分）", xTicks: [40, 60, 80, 100], yTicks: [0, 10, 20, 30, 40] });
      const curve = (c) => Array.from({ length: 75 }, (_, i) => 36 + i).map((o) => [o, Math.min(40, vent(o, c))]);
      const ref = [
        [38, COLORS.green],
        [42, COLORS.orange],
        [46, COLORS.red],
      ];
      for (const [c, col] of ref) {
        plotLine(ctx, curve(c), px, py, { color: col, width: 1.5, dash: [5, 4] });
        text(ctx, `CO₂ ${c}`, px(72), py(vent(72, c)) - 6, { size: 11, color: col });
      }
      plotLine(ctx, curve(st.co2), px, py, { color: COLORS.blue, width: 3 });
      const v = vent(st.o2, st.co2);
      ctx.fillStyle = COLORS.blue;
      ctx.beginPath();
      ctx.arc(px(st.o2), py(Math.min(40, v)), 7, 0, Math.PI * 2);
      ctx.fill();
      // ふだんの点
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px(100), py(vent(100, 40)), 6, 0, Math.PI * 2);
      ctx.stroke();
      text(ctx, "ふだん", px(100), py(vent(100, 40)) + 22, { size: 11, align: "center", color: COLORS.muted });
      // 右：数値
      const x0 = 510;
      text(ctx, "いまの条件", x0, 70, { size: 14, bold: true });
      text(ctx, `酸素濃度：${st.o2}`, x0, 100, { size: 14 });
      text(ctx, `二酸化炭素濃度：${st.co2}`, x0, 124, { size: 14 });
      text(ctx, `換気量：${v.toFixed(1)} L/分`, x0, 158, { size: 18, bold: true, color: COLORS.blue });
      text(ctx, `ふだん（約 ${vent(100, 40).toFixed(1)} L/分）の`, x0, 190, { size: 13, color: COLORS.muted });
      text(ctx, `${(v / vent(100, 40)).toFixed(1)} 倍`, x0, 212, { size: 16, bold: true });
      text(ctx, "点線：二酸化炭素濃度を", x0, 260, { size: 12, color: COLORS.muted });
      text(ctx, "38・42・46 にしたとき", x0, 278, { size: 12, color: COLORS.muted });
    }
    return { destroy: () => anim.stop() };
  },
};

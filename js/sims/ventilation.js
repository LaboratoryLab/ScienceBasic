// 呼吸の調節：肺胞の酸素濃度・二酸化炭素濃度と1分間の換気量
import { createCanvas, controls, slider, note, loop, text, axes, plotLine, COLORS, FONT } from "./lib.js";

// 換気量（L/分）のモデル。値はいずれも相対値で、ふだんは O₂ 100・CO₂ 40 で約 6 L/分
export const vent = (o2, co2) => Math.max(0, 0.68 * (co2 - 33) * (1 + 18 / (o2 - 30)));
const r1 = (v) => (Math.round(v * 10) / 10).toFixed(1);

// 問題の表の行（CO₂）と列（O₂）。mark は「同じ換気量になる条件」を探す目印
const TABLES = {
  free: { co2s: [38, 42, 46], o2s: [40, 60, 80, 100], co2: 40, o2: 100 },
  "ventilation-01": { title: "授業用の問題の表", co2s: [38, 42, 46], o2s: [40, 60, 80, 100], co2: 42, o2: 60 },
  "ventilation-01-p": { title: "問題演習の表", co2s: [36, 40, 44], o2s: [45, 55, 75, 100], co2: 44, o2: 55, mark: 10.5 },
};
export const PRESETS = ["ventilation-01", "ventilation-01-p"];
const LINE_COLORS = [COLORS.green, COLORS.orange, COLORS.red];

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "肺胞の酸素濃度と二酸化炭素濃度を変えたときの換気量のグラフ");
    const tb = TABLES[preset] || TABLES.free;
    const ui = controls(root);
    const st = { o2: tb.o2, co2: tb.co2 };
    slider(ui, { label: "酸素濃度", min: 36, max: 110, value: st.o2, format: (v) => `${v}（相対値）`, onInput: (v) => (st.o2 = v) });
    slider(ui, { label: "二酸化炭素濃度", min: 34, max: 48, value: st.co2, format: (v) => `${v}（相対値）`, onInput: (v) => (st.co2 = v) });
    note(
      root,
      "呼吸運動の中枢は<strong>延髄</strong>にある。ふだんの換気量はおもに<strong>二酸化炭素濃度</strong>で調節され、二酸化炭素が増えると大きく増える。酸素濃度が下がったときの反応は、はじめは小さいが、低くなるほど急に大きくなる。二酸化炭素が多いと、酸素の低下への反応も大きくなる。点は表の値、曲線はモデル。右の「差」は、同じ二酸化炭素濃度で酸素濃度 100 のときと比べた増え方。",
    );
    const anim = loop(root, () => draw());

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const box = { x: 60, y: 40, w: 400, h: 290 };
      const { px, py } = axes(ctx, box, {
        xMin: 30,
        xMax: 110,
        yMin: 0,
        yMax: 30,
        xLabel: "肺胞の酸素濃度（相対値）",
        yLabel: "換気量（L/分）",
        xTicks: tb.o2s,
        yTicks: [0, 5, 10, 15, 20, 25, 30],
      });
      if (tb.title) text(ctx, tb.title, box.x + box.w, 18, { size: 12, align: "right", color: COLORS.muted });
      const curve = (c) =>
        Array.from({ length: 75 }, (_, i) => 36 + i)
          .map((o) => [o, vent(o, c)])
          .filter(([, v]) => v <= 30);
      tb.co2s.forEach((c, i) => {
        const col = LINE_COLORS[i];
        plotLine(ctx, curve(c), px, py, { color: col, width: 1.5, dash: [5, 4] });
        text(ctx, `CO₂ ${c}`, px(110) + 4, py(vent(110, c)) + 4, { size: 12, color: col, bold: true });
        // 表の値の点
        for (const o of tb.o2s) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(px(o), py(vent(o, c)), 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      // 同じ換気量になる条件の目印
      if (tb.mark) {
        ctx.strokeStyle = COLORS.purple;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(box.x, py(tb.mark));
        ctx.lineTo(box.x + box.w, py(tb.mark));
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, `${tb.mark} L/分`, box.x + box.w - 4, py(tb.mark) - 6, { size: 12, color: COLORS.purple, bold: true, align: "right" });
        for (const c of tb.co2s)
          for (const o of tb.o2s)
            if (Math.abs(vent(o, c) - tb.mark) < 0.06) {
              ctx.strokeStyle = COLORS.purple;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(px(o), py(vent(o, c)), 9, 0, Math.PI * 2);
              ctx.stroke();
              const s = `CO₂ ${c}・O₂ ${o}`;
              ctx.font = `12px ${FONT}`;
              const w = ctx.measureText(s).width;
              ctx.fillStyle = "rgba(255,255,255,0.9)";
              ctx.fillRect(px(o) - w / 2 - 3, py(vent(o, c)) - 26, w + 6, 16);
              text(ctx, s, px(o), py(vent(o, c)) - 14, { size: 12, color: COLORS.purple, align: "center" });
            }
      }
      plotLine(ctx, curve(st.co2), px, py, { color: COLORS.blue, width: 3 });
      const v = vent(st.o2, st.co2);
      const v100 = vent(100, st.co2);
      // 酸素100のときとの差
      ctx.strokeStyle = COLORS.blue;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px(100), py(v100));
      ctx.lineTo(px(st.o2), py(v100));
      ctx.lineTo(px(st.o2), py(Math.min(30, v)));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.blue;
      ctx.beginPath();
      ctx.arc(px(st.o2), py(Math.min(30, v)), 7, 0, Math.PI * 2);
      ctx.fill();
      // ふだんの点
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px(100), py(vent(100, 40)), 6, 0, Math.PI * 2);
      ctx.stroke();
      // 右：数値
      const x0 = 515;
      text(ctx, "いまの条件", x0, 50, { size: 14, bold: true });
      text(ctx, `酸素 ${st.o2}・二酸化炭素 ${st.co2}`, x0, 74, { size: 14 });
      text(ctx, `換気量：${r1(v)} L/分`, x0, 104, { size: 18, bold: true, color: COLORS.blue });
      text(ctx, `ふだん（${r1(vent(100, 40))} L/分）の ${(v / vent(100, 40)).toFixed(1)} 倍`, x0, 128, { size: 13, color: COLORS.muted });
      text(ctx, `酸素 100 → ${st.o2} の差`, x0, 160, { size: 13, bold: true });
      text(ctx, `${r1(v)} − ${r1(v100)} ＝ ${r1(Number(r1(v)) - Number(r1(v100)))} L/分`, x0, 182, {
        size: 14,
        color: COLORS.blue,
        bold: true,
      });
      text(ctx, `二酸化炭素 ${st.co2} の行（モデル）`, x0, 218, { size: 13, bold: true });
      [...tb.o2s].reverse().forEach((o, i) => {
        text(ctx, `酸素 ${o}`, x0 + 8, 242 + i * 22, { size: 13, color: o === st.o2 ? COLORS.blue : COLORS.ink });
        text(ctx, `${r1(vent(o, st.co2))} L/分`, x0 + 100, 242 + i * 22, {
          size: 13,
          color: o === st.o2 ? COLORS.blue : COLORS.ink,
          bold: o === st.o2,
        });
      });
      text(ctx, "○ ふだん：酸素 100・CO₂ 40", x0, 350, { size: 12, color: COLORS.muted });
      text(ctx, `点線：CO₂ ${tb.co2s.join("・")}、点：表の値`, x0, 370, { size: 12, color: COLORS.muted });
    }
    return { destroy: () => anim.stop() };
  },
};

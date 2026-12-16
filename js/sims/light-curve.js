// 光の強さと光合成速度（陽生植物・陰生植物）
import { createCanvas, controls, slider, select, note, loop, text, axes, plotLine, arrow, COLORS } from "./lib.js";

// 光合成速度 = Pmax × (1 − e^(−L/Ls))、見かけの光合成速度 = 光合成速度 − 呼吸速度
export const PLANTS = {
  sun: { label: "陽生植物", Pmax: 20, Ls: 12, R: 4, color: COLORS.green },
  shade: { label: "陰生植物", Pmax: 6, Ls: 3, R: 1, color: COLORS.blue },
};
export const gross = (p, L) => p.Pmax * (1 - Math.exp(-L / p.Ls));
export const net = (p, L) => gross(p, L) - p.R;
export const compensation = (p) => -p.Ls * Math.log(1 - p.R / p.Pmax);
export const saturation = (p) => 3 * p.Ls; // 最大値の約95%に達する光の強さを目安とする

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "光の強さを変えたときの水草の気泡と、光-光合成曲線");
    const ui = controls(root);
    const st = { plant: "sun", L: 10, bubbles: [] };
    select(ui, {
      label: "植物",
      options: Object.entries(PLANTS).map(([value, p]) => ({ value, label: p.label })),
      onChange: (v) => (st.plant = v),
    });
    slider(ui, {
      label: "光の強さ",
      min: 0,
      max: 50,
      step: 0.5,
      value: st.L,
      format: (v) => `${v} キロルクス`,
      onInput: (v) => (st.L = v),
    });
    note(
      root,
      "見かけの光合成速度＝光合成速度－呼吸速度。見かけの光合成速度が0になる光の強さが<strong>光補償点</strong>、それ以上強くしても光合成速度が増えなくなる光の強さが<strong>光飽和点</strong>。陰生植物は呼吸速度が小さく光補償点が低いので、弱い光でも生育できる。陽生植物は光飽和点が高く、強い光のもとで速く成長する。",
    );

    const anim = loop(root, (dt) => {
      const p = PLANTS[st.plant];
      const n = net(p, st.L);
      const rate = Math.max(0, n) * 0.6; // 気泡（O₂）の数／秒
      if (Math.random() < rate * dt) st.bubbles.push({ x: 150 + (Math.random() - 0.5) * 30, y: 170, v: 50 + Math.random() * 30 });
      st.bubbles.forEach((b) => (b.y -= b.v * dt));
      st.bubbles = st.bubbles.filter((b) => b.y > 70);
      draw();
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const p = PLANTS[st.plant];
      // ランプ
      const bright = Math.min(1, st.L / 40);
      ctx.fillStyle = `rgba(255,214,90,${0.15 + 0.85 * bright})`;
      ctx.beginPath();
      ctx.arc(150, 30, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#b59a3a";
      ctx.stroke();
      ctx.fillStyle = `rgba(255,236,160,${0.35 * bright})`;
      ctx.beginPath();
      ctx.moveTo(140, 45);
      ctx.lineTo(60, 330);
      ctx.lineTo(240, 330);
      ctx.lineTo(160, 45);
      ctx.fill();
      // 水槽
      ctx.fillStyle = "rgba(214,236,247,0.7)";
      ctx.fillRect(60, 70, 180, 260);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.strokeRect(60, 70, 180, 260);
      // 水草（オオカナダモ）
      ctx.strokeStyle = "#3f7d3a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(150, 320);
      ctx.lineTo(150, 175);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const y = 310 - i * 12;
        ctx.fillStyle = i % 2 ? "#4f9447" : "#5aa651";
        ctx.beginPath();
        ctx.ellipse(150 + (i % 2 ? 12 : -12), y, 13, 4, i % 2 ? -0.5 : 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.strokeStyle = "rgba(47,111,179,0.8)";
      ctx.lineWidth = 1;
      st.bubbles.forEach((b) => {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      const n = net(p, st.L);
      text(ctx, n > 0.05 ? "O₂の気泡が出る" : n < -0.05 ? "気泡は出ない（呼吸の方が大きい）" : "光補償点：見かけの出入りなし", 150, 352, {
        align: "center",
        size: 13,
        bold: true,
        color: n > 0.05 ? COLORS.green : COLORS.muted,
      });
      // 数値
      const x0 = 260;
      text(ctx, p.label, x0, 90, { size: 14, bold: true, color: p.color });
      text(ctx, `光合成速度　${gross(p, st.L).toFixed(1)}`, x0, 116, { size: 12 });
      text(ctx, `呼吸速度　　${p.R.toFixed(1)}`, x0, 136, { size: 12 });
      text(ctx, `見かけの光合成速度`, x0, 160, { size: 12 });
      text(ctx, `${n.toFixed(1)}`, x0, 182, { size: 18, bold: true, color: n >= 0 ? COLORS.green : COLORS.red });
      if (n > 0.05) arrow(ctx, x0 + 10, 230, x0 + 10, 200, { color: COLORS.green });
      else if (n < -0.05) arrow(ctx, x0 + 10, 200, x0 + 10, 230, { color: COLORS.red });
      text(ctx, n > 0.05 ? "CO₂を吸収" : n < -0.05 ? "CO₂を放出" : "", x0 + 22, 220, { size: 12 });
      text(ctx, "単位：mg CO₂/", x0, 260, { size: 11, color: COLORS.muted });
      text(ctx, "(100cm²・時)", x0, 275, { size: 11, color: COLORS.muted });

      // グラフ
      const box = { x: 410, y: 40, w: 290, h: 270 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: 50,
        yMin: -6,
        yMax: 20,
        xLabel: "光の強さ（キロルクス）",
        yLabel: "CO₂吸収速度（見かけの光合成速度）",
        xTicks: [0, 10, 20, 30, 40, 50],
        yTicks: [-5, 0, 5, 10, 15, 20],
      });
      ctx.strokeStyle = COLORS.ink;
      ctx.beginPath();
      ctx.moveTo(box.x, py(0));
      ctx.lineTo(box.x + box.w, py(0));
      ctx.stroke();
      for (const [key, q] of Object.entries(PLANTS)) {
        const pts = [];
        for (let L = 0; L <= 50; L += 0.5) pts.push([L, net(q, L)]);
        plotLine(ctx, pts, px, py, { color: q.color, width: key === st.plant ? 3 : 1.5, dash: key === st.plant ? [] : [5, 4] });
        text(ctx, q.label, px(50) - 4, py(net(q, 50)) - 6, { size: 11, align: "right", color: q.color, bold: true });
      }
      // 補償点・飽和点
      const c = compensation(p),
        s = saturation(p);
      ctx.fillStyle = COLORS.purple;
      ctx.beginPath();
      ctx.arc(px(c), py(0), 4, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `光補償点 約${c.toFixed(1)}`, px(c) + 4, py(0) + 16, { size: 11, color: COLORS.purple });
      ctx.strokeStyle = COLORS.purple;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(px(s), py(net(p, s)));
      ctx.lineTo(px(s), py(-6));
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, `光飽和点 約${s}`, px(s) + 4, py(-4.5), { size: 11, color: COLORS.purple });
      text(ctx, `呼吸速度`, box.x + 4, py(-p.R) + 14, { size: 11, color: COLORS.red });
      // 現在の点
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(px(st.L), py(n), 6, 0, Math.PI * 2);
      ctx.fill();
    }

    return { destroy: () => anim.stop() };
  },
};

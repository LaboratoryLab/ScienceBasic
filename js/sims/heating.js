// 加熱による質量変化：硫酸銅(II)五水和物・炭酸水素ナトリウム・銅の加熱
import { createCanvas, controls, slider, select, button, note, loop, text, axes, plotLine, COLORS } from "./lib.js";

// 各物質：温度 T（℃）での「質量 ÷ はじめの質量」。式量にもとづく段階。
export const SAMPLES = {
  cuso4: {
    label: "硫酸銅(II)五水和物 CuSO₄・5H₂O",
    steps: [
      [100, 214 / 250, "CuSO₄・3H₂O"],
      [150, 178 / 250, "CuSO₄・H₂O"],
      [250, 160 / 250, "CuSO₄（無水物・白色）"],
    ],
    start: "CuSO₄・5H₂O（青色）",
    eq: "CuSO₄・5H₂O → CuSO₄ ＋ 5H₂O",
    colors: ["#3f86d6", "#7fb0e0", "#c7dcef", "#f2f2ee"],
  },
  nahco3: {
    label: "炭酸水素ナトリウム NaHCO₃",
    steps: [[160, 106 / 168, "Na₂CO₃"]],
    start: "NaHCO₃",
    eq: "2NaHCO₃ → Na₂CO₃ ＋ H₂O ＋ CO₂",
    colors: ["#fafafa", "#fafafa"],
  },
  cu: {
    label: "銅 Cu（空気中で加熱）",
    steps: [[300, 79.5 / 63.5, "CuO（黒色）"]],
    start: "Cu（赤色）",
    eq: "2Cu ＋ O₂ → 2CuO",
    colors: ["#c46a3a", "#2b2b2b"],
    gain: true,
  },
};

// 段階をなめらかにつないだ質量比
export function ratioAt(key, T) {
  const s = SAMPLES[key];
  let r = 1;
  let prev = 1;
  for (const [t, v] of s.steps) {
    const k = Math.min(1, Math.max(0, (T - (t - 25)) / 40));
    r = prev + (v - prev) * k;
    if (T < t + 15) return r;
    prev = v;
  }
  return prev;
}

export function stageAt(key, T) {
  const s = SAMPLES[key];
  let i = 0;
  for (const [t] of s.steps) if (T >= t + 15) i++;
  return i;
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "加熱したときの質量の変化");
    const ui = controls(root);
    const st = { key: "cuso4", m0: 2.5, T: 20, run: true };
    select(ui, {
      label: "加熱する物質",
      value: st.key,
      options: Object.entries(SAMPLES).map(([value, s]) => ({ value, label: s.label })),
      onChange: (v) => {
        st.key = v;
        st.T = 20;
      },
    });
    slider(ui, { label: "はじめの質量", min: 0.5, max: 5, step: 0.5, value: st.m0, format: (v) => `${v.toFixed(1)} g`, onInput: (v) => (st.m0 = v) });
    button(ui, "はじめから", () => (st.T = 20), false);
    note(
      root,
      "水和物を加熱すると水和水が段階的に失われ、質量が減る。CuSO₄・5H₂O（式量250）は最後に CuSO₄（式量160）になり、青色から白色になる。NaHCO₃ は分解して H₂O と CO₂ が出ていき、168 g → 106 g の割合で減る。銅は空気中の酸素と結びつくので、逆に質量が増える。物質量の比を使えば、減った（増えた）質量から化学式や組成がわかる。温度は目安。",
    );
    const anim = loop(root, (dt) => {
      if (st.T < 400) st.T = Math.min(400, st.T + dt * 30);
      draw();
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const s = SAMPLES[st.key];
      const r = ratioAt(st.key, st.T);
      const i = stageAt(st.key, st.T);
      // るつぼとバーナー
      ctx.fillStyle = "#e9e4da";
      ctx.beginPath();
      ctx.moveTo(70, 120);
      ctx.lineTo(210, 120);
      ctx.lineTo(190, 200);
      ctx.lineTo(90, 200);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = s.colors[Math.min(i, s.colors.length - 1)];
      const h = 50 * (s.gain ? Math.min(1.2, r) : r);
      ctx.fillRect(96, 196 - h, 88, h);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1;
      ctx.strokeRect(96, 196 - h, 88, h);
      ctx.fillStyle = COLORS.orange;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.moveTo(120 + k * 20, 250);
        ctx.quadraticCurveTo(110 + k * 20, 225 - 10 * Math.sin(st.T / 5 + k), 130 + k * 20, 215);
        ctx.quadraticCurveTo(140 + k * 20, 230, 135 + k * 20, 250);
        ctx.fill();
      }
      ctx.fillStyle = "#555";
      ctx.fillRect(115, 250, 50, 60);
      if (!s.gain && st.T > s.steps[0][0] - 25 && r > s.steps[s.steps.length - 1][1] + 0.005) {
        for (let k = 0; k < 4; k++) text(ctx, st.key === "cuso4" ? "H₂O" : k % 2 ? "CO₂" : "H₂O", 90 + k * 30, 105 - ((st.T * 2 + k * 15) % 50), { size: 12, color: COLORS.blue });
      }
      if (s.gain && st.T > 270 && r < s.steps[0][1] - 0.005) text(ctx, "O₂ と結びつく", 95, 100, { size: 12, color: COLORS.red });
      text(ctx, `${Math.round(st.T)} ℃`, 230, 150, { size: 16, bold: true });
      text(ctx, i ? s.steps[i - 1][2] : s.start, 20, 340, { size: 14, bold: true });
      text(ctx, s.eq, 20, 365, { size: 12, color: COLORS.muted });
      // グラフ
      const box = { x: 360, y: 60, w: 320, h: 230 };
      const yMax = Math.ceil(st.m0 * 1.3 * 2) / 2;
      const a = axes(ctx, box, { xMin: 0, xMax: 400, yMin: 0, yMax, xLabel: "温度（℃）", yLabel: "るつぼの中の質量（g）", xTicks: [0, 100, 200, 300, 400], yTicks: [0, yMax / 2, yMax] });
      const pts = [];
      for (let T = 20; T <= st.T; T += 2) pts.push([T, st.m0 * ratioAt(st.key, T)]);
      plotLine(ctx, pts, a.px, a.py, { color: s.gain ? COLORS.red : COLORS.blue });
      text(ctx, `${(st.m0 * r).toFixed(2)} g`, 360, 330, { size: 18, bold: true });
      const d = st.m0 * (r - 1);
      text(ctx, `${d >= 0 ? "増加" : "減少"} ${Math.abs(d).toFixed(2)} g`, 470, 330, { size: 14, color: d >= 0 ? COLORS.red : COLORS.blue, bold: true });
    }
    return { destroy: () => anim.stop() };
  },
};

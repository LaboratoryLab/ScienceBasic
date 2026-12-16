// 細胞周期と細胞1個あたりのDNA量：薬剤で細胞周期を止めたときの分布の変化
import { createCanvas, controls, select, slider, button, note, loop, text, axes, COLORS } from "./lib.js";

export const PHASES = [
  { key: "G1", label: "G₁期", from: 0, to: 8, color: "#7fb3d5" },
  { key: "S", label: "S期", from: 8, to: 14, color: COLORS.orange },
  { key: "G2", label: "G₂期", from: 14, to: 18, color: "#9bc59d" },
  { key: "M", label: "M期", from: 18, to: 20, color: COLORS.red },
];
export const CYCLE = 20;
export const DRUGS = {
  none: { label: "何も加えない" },
  dna: { label: "DNAの合成を止める薬剤" },
  spindle: { label: "紡錘体ができないようにする薬剤" },
};
export const dnaOf = (a) => (a < 8 ? 2 : a < 14 ? 2 + (2 * (a - 8)) / 6 : 4);
export const phaseOf = (a) => (a <= 8 ? PHASES[0] : PHASES.find((p) => a >= p.from && a < p.to) || PHASES[3]);

// 薬剤を加えてから T 時間後の細胞の年齢（G₁期のはじめからの時間）の一覧
export function simulate(drug, T, n = 400, step = 0.25) {
  let cells = Array.from({ length: n }, (_, i) => ((i + 0.5) / n) * CYCLE);
  for (let t = 0; t < T - 1e-9; t += step) {
    const next = [];
    for (let a of cells) {
      if (drug === "dna" && a >= 8 && a < 14) {
        next.push(a);
        continue;
      }
      if (drug === "spindle" && a >= 18) {
        next.push(Math.min(a, CYCLE - 1e-6));
        continue;
      }
      a += step;
      if (drug === "dna" && a > 8 && a - step < 8) a = 8;
      if (a >= CYCLE) next.push(a - CYCLE, a - CYCLE);
      else next.push(a);
    }
    cells = next;
  }
  return cells;
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "細胞あたりのDNA量ごとの細胞数のグラフと、各時期の細胞数");
    const ui = controls(root);
    const st = { drug: "none", T: 0, play: true };
    select(ui, { label: "加える薬剤", value: st.drug, options: Object.entries(DRUGS).map(([value, d]) => ({ value, label: d.label })), onChange: (v) => ((st.drug = v), (st.T = 0), (st.play = true)) });
    const sl = slider(ui, { label: "加えてからの時間", min: 0, max: 24, step: 0.5, value: 0, format: (v) => `${v}時間`, onInput: (v) => ((st.T = v), (st.play = false)) });
    button(ui, "はじめから", () => ((st.T = 0), (st.play = true)), false);
    note(
      root,
      "細胞周期は G₁期 → S期（DNAの複製）→ G₂期 → M期（分裂期）の順に進む。DNA量（相対値）は G₁期で2、S期でふえ、G₂期とM期で4になり、分裂すると2にもどる。DNAの合成を止めると細胞はS期のはじめ（DNA量2）やS期の途中でとどまり、紡錘体ができないとM期（DNA量4）でとどまる。この図の細胞周期は20時間（G₁期8・S期6・G₂期4・M期2時間）のモデル。",
    );
    let cache = { key: "", cells: [] };
    const anim = loop(root, (dt) => {
      if (st.play) {
        st.T = Math.min(24, st.T + dt * 3);
        sl.value = Math.round(st.T * 2) / 2;
        if (st.T >= 24) st.play = false;
      }
      draw();
    });

    function draw() {
      const key = `${st.drug}:${Math.round(st.T * 2) / 2}`;
      if (key !== cache.key) cache = { key, cells: simulate(st.drug, Math.round(st.T * 2) / 2) };
      const cells = cache.cells;
      ctx.clearRect(0, 0, W, H);
      // ヒストグラム
      const bins = Array.from({ length: 11 }, () => 0);
      cells.forEach((a) => bins[Math.round((dnaOf(a) - 2) / 0.2)]++);
      const yMax = Math.max(200, Math.ceil(Math.max(...bins) / 100) * 100);
      const box = { x: 70, y: 50, w: 360, h: 270 };
      const { px, py } = axes(ctx, box, { xMin: 1.8, xMax: 4.2, yMin: 0, yMax, xLabel: "細胞1個あたりのDNA量（相対値）", yLabel: "細胞数", xTicks: [2, 3, 4], yTicks: [0, yMax / 2, yMax] });
      bins.forEach((b, i) => {
        const x = 2 + i * 0.2;
        ctx.fillStyle = x <= 2.01 ? PHASES[0].color : x >= 3.99 ? COLORS.green : PHASES[1].color;
        ctx.fillRect(px(x - 0.08), py(b), px(x + 0.08) - px(x - 0.08), py(0) - py(b));
      });
      // 各時期の細胞数
      text(ctx, `細胞の総数：${cells.length}`, 470, 70, { size: 14, bold: true });
      PHASES.forEach((p, i) => {
        const n = cells.filter((a) => phaseOf(a) === p).length;
        const y = 110 + i * 50;
        ctx.fillStyle = p.color;
        ctx.fillRect(470, y - 14, 18, 18);
        text(ctx, `${p.label}`, 496, y, { size: 14 });
        text(ctx, `${n}個`, 560, y, { size: 14, bold: true });
        ctx.fillRect(610, y - 12, Math.min(90, (n / cells.length) * 90), 14);
      });
      text(ctx, "DNA量2はG₁期、4はG₂期かM期", 470, 330, { size: 12, color: COLORS.muted });
    }
    return { destroy: () => anim.stop() };
  },
};

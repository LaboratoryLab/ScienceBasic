// 酸化還元滴定（過マンガン酸カリウムとシュウ酸）
import { createCanvas, controls, slider, select, button, note, loop, text, axes, plotLine, roundRect, COLORS, clamp } from "./lib.js";

const VA = 10; // シュウ酸水溶液の体積（mL）
const VMAX = 25;
export const ACIDIFIERS = {
  h2so4: { label: "希硫酸（正しい方法）", factor: 1, comment: "硫酸は酸化も還元もされないので、終点が正しく求まる。" },
  hcl: { label: "塩酸を使った場合", factor: 1.15, comment: "Cl⁻ も KMnO₄ に酸化されるので、そのぶん滴下量が多くなる。" },
  hno3: {
    label: "硝酸を使った場合",
    factor: 0.85,
    comment: "硝酸は酸化剤としてもはたらき、シュウ酸の一部を酸化するので、滴下量が少なくなる。",
  },
};

// 終点の滴下量：MnO₄⁻ は 5 個、(COOH)₂ は 2 個の電子をやりとりするので、物質量の比は 2：5
export const endpoint = (cOx, cK, acid = "h2so4") => ((2 / 5) * cOx * VA * ACIDIFIERS[acid].factor) / cK;

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 390, "過マンガン酸カリウム水溶液を滴下したときの色の変化と、残っている物質の量のグラフ");
    const ui = controls(root);
    const st = { cOx: 0.05, cK: 0.02, acid: "h2so4", v: 0, running: false, flash: 0, drops: [] };

    select(ui, {
      label: "酸性にする酸",
      options: Object.entries(ACIDIFIERS).map(([value, a]) => ({ value, label: a.label })),
      onChange: (v) => ((st.acid = v), reset()),
    });
    slider(ui, {
      label: "シュウ酸の濃度",
      min: 0.02,
      max: 0.1,
      step: 0.01,
      value: st.cOx,
      format: (v) => `${v.toFixed(2)} mol/L`,
      onInput: (v) => ((st.cOx = v), reset()),
    });
    slider(ui, {
      label: "KMnO₄ の濃度",
      min: 0.01,
      max: 0.04,
      step: 0.002,
      value: st.cK,
      format: (v) => `${v.toFixed(3)} mol/L`,
      onInput: (v) => ((st.cK = v), reset()),
    });
    const vol = slider(ui, {
      label: "滴下量",
      min: 0,
      max: VMAX,
      step: 0.05,
      value: 0,
      format: (v) => `${v.toFixed(2)} mL`,
      onInput: (v) => ((st.v = v), (st.running = false), (play.textContent = "滴下する")),
    });
    const play = button(
      ui,
      "滴下する",
      () => {
        if (st.v >= VMAX) st.v = 0;
        st.running = !st.running;
        play.textContent = st.running ? "止める" : "滴下する";
      },
      false,
    );
    button(ui, "はじめから", () => reset());
    function reset() {
      st.v = 0;
      st.running = false;
      st.drops = [];
      vol.value = 0;
      play.textContent = "滴下する";
    }
    note(
      root,
      "硫酸で酸性にしたシュウ酸水溶液（60〜80℃に温める）に、ビュレットから KMnO₄ 水溶液を滴下する。MnO₄⁻（赤紫色）はシュウ酸を酸化して Mn²⁺（ほぼ無色）になるので、色はすぐ消える。シュウ酸がなくなると MnO₄⁻ が残り、うすい赤紫色が消えなくなる。ここが終点で、指示薬はいらない。MnO₄⁻ は 1 個で電子 5 個を受け取り、(COOH)₂ は 1 個で電子 2 個を出すので、反応する物質量の比は MnO₄⁻：(COOH)₂ ＝ 2：5。",
    );

    const anim = loop(
      root,
      (dt) => {
      if (st.running) {
        const ve = endpoint(st.cOx, st.cK, st.acid);
        const speed = Math.abs(st.v - ve) < 0.8 ? 0.3 : 1.5;
        st.v = Math.min(VMAX, st.v + speed * dt);
        vol.value = st.v;
        if (Math.random() < dt * 5) st.drops.push({ y: 186 });
        if (st.v >= VMAX) {
          st.running = false;
          play.textContent = "滴下する";
        }
      }
      st.drops.forEach((d) => (d.y += 220 * dt));
      const landed = st.drops.filter((d) => d.y >= 270).length;
      if (landed) st.flash = 1;
      st.drops = st.drops.filter((d) => d.y < 270);
      st.flash = Math.max(0, st.flash - dt * 2.5);
      draw();
      },
      { player: false },
    );

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const ve = endpoint(st.cOx, st.cK, st.acid);
      const nOx0 = st.cOx * VA; // mmol
      const usedK = Math.min(st.v, ve) * st.cK; // 反応した MnO₄⁻（mmol）
      const nOx = Math.max(0, nOx0 * (1 - Math.min(st.v, ve) / ve));
      const excess = Math.max(0, st.v - ve) * st.cK; // 残った MnO₄⁻（mmol）
      // ビュレット
      const bx = 110;
      const top = 30;
      const bot = 168;
      ctx.fillStyle = "#fff";
      ctx.fillRect(bx - 9, top, 18, bot - top);
      const level = top + ((bot - top) * st.v) / VMAX;
      ctx.fillStyle = "rgb(120,30,110)";
      ctx.fillRect(bx - 9, level, 18, bot - level);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx - 9, top, 18, bot - top);
      text(ctx, "KMnO₄ 水溶液", bx - 14, top + 40, { size: 12, color: COLORS.purple, align: "right" });
      text(ctx, "（赤紫色）", bx - 14, top + 58, { size: 12, color: COLORS.purple, align: "right" });
      ctx.fillStyle = COLORS.muted;
      ctx.fillRect(bx - 3, bot, 6, 18);
      ctx.fillRect(bx - 12, bot + 6, 24, 6);
      ctx.fillStyle = "rgb(140,40,130)";
      st.drops.forEach((d) => {
        ctx.beginPath();
        ctx.arc(bx, d.y, 3, 0, Math.PI * 2);
        ctx.fill();
      });
      // コニカルビーカー：終点前は落ちた所が一瞬赤紫になってすぐ消える
      const fy = 240;
      const pink = clamp(excess / (st.cK * 0.6), 0, 1); // 終点を過ぎると色が残る
      const alpha = Math.max(pink * 0.55, st.v < ve ? st.flash * 0.25 : 0);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bx - 12, fy);
      ctx.lineTo(bx - 12, fy + 25);
      ctx.lineTo(bx - 55, fy + 110);
      ctx.lineTo(bx + 55, fy + 110);
      ctx.lineTo(bx + 12, fy + 25);
      ctx.lineTo(bx + 12, fy);
      ctx.clip();
      ctx.fillStyle = "rgba(214,236,247,0.85)";
      ctx.fillRect(bx - 60, fy + 50, 120, 70);
      ctx.fillStyle = `rgba(170,40,150,${alpha.toFixed(3)})`;
      ctx.fillRect(bx - 60, fy + 50, 120, 70);
      ctx.restore();
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx - 12, fy);
      ctx.lineTo(bx - 12, fy + 25);
      ctx.lineTo(bx - 55, fy + 110);
      ctx.lineTo(bx + 55, fy + 110);
      ctx.lineTo(bx + 12, fy + 25);
      ctx.lineTo(bx + 12, fy);
      ctx.stroke();
      text(ctx, "シュウ酸 10 mL＋硫酸", bx, fy + 130, { size: 12, color: COLORS.muted, align: "center" });

      // 半反応式と読み取り
      const x0 = 200;
      text(ctx, "MnO₄⁻ ＋ 8H⁺ ＋ 5e⁻ → Mn²⁺ ＋ 4H₂O", x0, 40, { size: 13 });
      text(ctx, "(COOH)₂ → 2CO₂ ＋ 2H⁺ ＋ 2e⁻", x0, 62, { size: 13 });
      text(ctx, "電子の数をそろえる：MnO₄⁻ 2 個 と (COOH)₂ 5 個", x0, 84, { size: 13, bold: true, color: COLORS.purple });
      roundRect(ctx, x0, 236, 180, 112, 8);
      ctx.fillStyle = "#f6f8f7";
      ctx.fill();
      text(ctx, `滴下量 ${st.v.toFixed(2)} mL`, x0 + 10, 258, { size: 13 });
      text(ctx, st.v < ve - 0.02 ? "色：すぐ消える" : st.v <= ve + 0.02 ? "色：終点" : "色：うすい赤紫が残る", x0 + 10, 280, {
        size: 13,
        bold: true,
        color: st.v < ve - 0.02 ? COLORS.ink : COLORS.purple,
      });
      text(ctx, `終点 ${ve.toFixed(2)} mL`, x0 + 10, 302, { size: 13, color: COLORS.red });
      text(ctx, ACIDIFIERS[st.acid].factor === 1 ? "（計算どおり）" : "（計算からずれる）", x0 + 10, 322, {
        size: 12,
        color: ACIDIFIERS[st.acid].factor === 1 ? COLORS.green : COLORS.red,
      });
      text(ctx, `反応した MnO₄⁻ ${usedK.toFixed(3)} mmol`, x0 + 10, 340, { size: 11, color: COLORS.muted });

      // グラフ：残っている (COOH)₂ と MnO₄⁻
      const box = { x: 450, y: 120, w: 240, h: 200 };
      const yMax = Math.max(nOx0, 0.2) * 1.1;
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: VMAX,
        yMin: 0,
        yMax,
        xLabel: "滴下量（mL）",
        yLabel: "残っている量（mmol）",
        xTicks: [0, 5, 10, 15, 20, 25],
        yTicks: [0, +(yMax / 2).toFixed(2), +yMax.toFixed(2)],
      });
      const ox = [];
      const mn = [];
      for (let i = 0; i <= 100; i++) {
        const v = (VMAX * i) / 100;
        ox.push([v, Math.max(0, nOx0 * (1 - Math.min(v, ve) / ve))]);
        mn.push([v, Math.min(yMax, Math.max(0, v - ve) * st.cK)]);
      }
      plotLine(ctx, ox, px, py, { color: COLORS.orange, width: 2.5 });
      plotLine(ctx, mn, px, py, { color: COLORS.purple, width: 2.5 });
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      ctx.arc(px(st.v), py(nOx), 4, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, "(COOH)₂", box.x + 6, py(nOx0) + 16, { size: 12, color: COLORS.orange });
      text(ctx, "MnO₄⁻", box.x + box.w - 4, box.y + 14, { size: 12, color: COLORS.purple, align: "right" });
      text(ctx, ACIDIFIERS[st.acid].comment, 200, 375, { size: 12, color: COLORS.muted });
    }

    return { destroy: () => anim.stop() };
  },
};

// 生態系のバランスとキーストーン種：岩礁のヒトデ、海藻の林のラッコ
import { createCanvas, controls, select, button, note, loop, text, axes, plotLine, rng, COLORS } from "./lib.js";

export const YEARS = 40;
export const REMOVE = 10;
export const RETURN = 25;
export const PLANS = {
  keep: { label: "そのまま" },
  remove: { label: `${REMOVE}年目に取り除く` },
  back: { label: `${REMOVE}年目に取り除き、${RETURN}年目に戻す` },
};
export const present = (plan, year) => !(plan !== "keep" && year >= REMOVE && !(plan === "back" && year >= RETURN));

// ---------- 岩礁：岩の表面を奪い合う固着生物と、イガイを好んで食べるヒトデ ----------
export const SHORE = [
  { key: "mussel", label: "イガイ", color: "#3b3f63" },
  { key: "barnacle", label: "フジツボ類", color: "#d8cfb8" },
  { key: "gooseneck", label: "カメノテ", color: "#9b7a52" },
  { key: "algae", label: "紅藻類", color: "#c0566b" },
];
export const GRID_W = 30;
export const GRID_H = 14;

export function simulateShore(plan, seed = 3) {
  const R = rng(seed);
  let g = Array.from({ length: GRID_W * GRID_H }, () => Math.floor(R() * 5) - 1); // -1 は空き
  const frames = [];
  for (let y = 0; y <= YEARS; y++) {
    const star = present(plan, y);
    for (let sub = 0; sub < 4; sub++) {
      const n = g.slice();
      for (let i = 0; i < g.length; i++) {
        const s = g[i];
        if (s === -1) {
          if (R() < 0.35) n[i] = R() < 0.25 ? 0 : 1 + Math.floor(R() * 3);
          continue;
        }
        if (s === 0) {
          if ((star && R() < 0.3) || R() < 0.03) n[i] = -1; // ヒトデに食べられる・波で外れる
        } else if (R() < 0.06) n[i] = -1; // 自然に死ぬ・波で外れる
        // イガイは隣の場所に広がり、他の生物を覆ってしまう
        if (s === 0 && n[i] === 0) {
          const x = i % GRID_W;
          const nb = [i - 1, i + 1, i - GRID_W, i + GRID_W].filter((j) => j >= 0 && j < g.length && !(Math.abs((j % GRID_W) - x) > 1));
          const j = nb[Math.floor(R() * nb.length)];
          if (R() < 0.3) n[j] = 0;
        }
      }
      g = n;
    }
    const counts = SHORE.map((_, k) => g.filter((v) => v === k).length);
    const free = g.length - counts[0];
    // 移動する生物（カサガイ類・ヒザラガイ）は、イガイに覆われていない岩の面で藻類を食べて暮らす
    const grazers = free / g.length > 0.15 ? 2 : free / g.length > 0.05 ? 1 : 0;
    const species = counts.filter((c) => c > 8).length + grazers + (star ? 1 : 0);
    frames.push({ y, grid: g.slice(), cover: (100 * counts[0]) / g.length, species, grazers, star });
  }
  return frames;
}

// ---------- 海藻の林：ラッコ → ウニ → 海藻 ----------
export function simulateKelp(plan, dt = 0.05) {
  let K = 0.85,
    U = 0.1;
  const out = [];
  for (let t = 0; t <= YEARS + 1e-9; t += dt) {
    const O = present(plan, t) ? 1 : 0;
    const dK = 0.8 * K * (1 - K) - 0.9 * U * K + 0.01 * (1 - K);
    const dU = U * (0.5 * (1 - U) - 0.45 * O) + 0.002;
    K = Math.max(0, Math.min(1, K + dK * dt));
    U = Math.max(0, Math.min(1, U + dU * dt));
    out.push({ t, K, U, O, fish: 3 + 12 * K });
  }
  return out;
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "生態系の様子の図と、生物の量や種数の変化のグラフ");
    const ui = controls(root);
    const st = { place: "shore", plan: "remove", t: 0 };
    const data = {};
    const recalc = () => {
      data.shore = simulateShore(st.plan);
      data.kelp = simulateKelp(st.plan);
      st.t = 0;
    };
    recalc();
    select(ui, {
      label: "場所",
      options: [
        { value: "shore", label: "岩礁の潮間帯（ヒトデ）" },
        { value: "kelp", label: "海藻の林（ラッコ）" },
      ],
      onChange: (v) => {
        st.place = v;
        st.t = 0;
      },
    });
    select(ui, {
      label: "捕食者を",
      value: st.plan,
      options: Object.entries(PLANS).map(([value, p]) => ({ value, label: p.label })),
      onChange: (v) => {
        st.plan = v;
        recalc();
      },
    });
    button(ui, "はじめから", () => (st.t = 0), false);
    note(
      root,
      "食物網の上位にいて、数は少なくても生態系のバランスを保つのに大きな役割を果たす種を<strong>キーストーン種</strong>という。岩礁では、ヒトデが岩の場所を独占しやすいイガイを食べるので、ほかの生物も生活できる。海藻の林では、ラッコがウニを食べるので海藻が保たれ、海藻を住みかにする魚も多い。捕食者がいなくなると、直接食べられていなかった生物にまで影響が及ぶ（<strong>間接効果</strong>）。数値はしくみを示すためのモデル。",
    );

    const anim = loop(root, (dt) => {
      st.t = Math.min(YEARS, st.t + dt * 2.5);
      draw();
    });

    function marker(box, px) {
      ctx.strokeStyle = COLORS.ink;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px(st.t), box.y);
      ctx.lineTo(px(st.t), box.y + box.h);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    function drawShore() {
      const f = data.shore[Math.min(YEARS, Math.floor(st.t))];
      const cs = 12;
      const ox = 14,
        oy = 70;
      ctx.fillStyle = "#8d8a86";
      ctx.fillRect(ox - 4, oy - 4, GRID_W * cs + 8, GRID_H * cs + 8);
      f.grid.forEach((v, i) => {
        if (v < 0) return;
        const x = ox + (i % GRID_W) * cs;
        const y = oy + Math.floor(i / GRID_W) * cs;
        ctx.fillStyle = SHORE[v].color;
        if (v === 0) {
          ctx.beginPath();
          ctx.ellipse(x + cs / 2, y + cs / 2, cs / 2 - 1, cs / 3, 0.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (v === 3) {
          ctx.fillRect(x + 4, y + 1, 4, cs - 2);
        } else {
          ctx.beginPath();
          ctx.arc(x + cs / 2, y + cs / 2, cs / 2 - 2, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      if (f.star) {
        [
          [ox + 70, oy + 60],
          [ox + 250, oy + 120],
        ].forEach(([x, y]) => star(x, y));
      }
      SHORE.forEach((s, i) => {
        ctx.fillStyle = s.color;
        ctx.fillRect(14 + i * 92, 262, 12, 12);
        text(ctx, s.label, 30 + i * 92, 273, { size: 12 });
      });
      text(ctx, `${Math.floor(st.t)}年目　ヒトデ：${f.star ? "いる" : "いない"}`, 14, 30, { size: 16, bold: true });
      text(ctx, `カサガイ類など：${["ほぼいない", "少ない", "多い"][f.grazers]}`, 14, 54, { size: 12, color: COLORS.muted });
      text(ctx, `イガイが岩を覆う割合 ${Math.round(f.cover)}%　種数 ${f.species}`, 14, 300, { size: 13, bold: true });

      const b1 = { x: 470, y: 50, w: 225, h: 120 };
      const g1 = axes(ctx, b1, { xMin: 0, xMax: YEARS, yMin: 0, yMax: 100, yLabel: "イガイの被度（%）", yTicks: [0, 50, 100] });
      plotLine(
        ctx,
        data.shore.filter((d) => d.y <= st.t).map((d) => [d.y, d.cover]),
        g1.px,
        g1.py,
        { color: "#3b3f63" },
      );
      marker(b1, g1.px);
      const b2 = { x: 470, y: 230, w: 225, h: 110 };
      const g2 = axes(ctx, b2, {
        xMin: 0,
        xMax: YEARS,
        yMin: 0,
        yMax: 8,
        xLabel: "年",
        yLabel: "見られる種数",
        xTicks: [0, REMOVE, RETURN, YEARS],
        yTicks: [0, 4, 8],
      });
      plotLine(
        ctx,
        data.shore.filter((d) => d.y <= st.t).map((d) => [d.y, d.species]),
        g2.px,
        g2.py,
        { color: COLORS.green },
      );
      marker(b2, g2.px);
    }

    function star(x, y) {
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 6 : 16;
        const a = (Math.PI * k) / 5 - Math.PI / 2;
        ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
      }
      ctx.closePath();
      ctx.fill();
    }

    const R = rng(11);
    const pos = Array.from({ length: 40 }, () => ({ x: R(), y: R(), h: R() }));
    function drawKelp() {
      const d = data.kelp[Math.min(data.kelp.length - 1, Math.round(st.t / 0.05))];
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(10, 60, 380, 250);
      ctx.fillStyle = "#c8b99a";
      ctx.fillRect(10, 300, 380, 14);
      // 海藻
      const nK = Math.round(14 * d.K);
      for (let i = 0; i < nK; i++) {
        const x = 24 + i * 26;
        const h = 140 + pos[i].h * 90;
        ctx.strokeStyle = "#6b8e3a";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x, 300);
        ctx.quadraticCurveTo(x + 12, 300 - h / 2, x, 300 - h);
        ctx.stroke();
      }
      // ウニ
      const nU = Math.round(30 * d.U);
      for (let i = 0; i < nU; i++) {
        const x = 20 + pos[i].x * 360;
        ctx.fillStyle = "#4a2c4f";
        ctx.beginPath();
        ctx.arc(x, 294, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      // 魚
      const nF = Math.round(d.fish / 2);
      for (let i = 0; i < nF; i++) {
        const x = 40 + pos[i + 10].x * 320;
        const y = 90 + pos[i + 10].y * 150;
        ctx.fillStyle = COLORS.blue;
        ctx.beginPath();
        ctx.ellipse(x, y, 9, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // ラッコ
      if (d.O) {
        ctx.fillStyle = "#7a5a3a";
        ctx.beginPath();
        ctx.ellipse(120, 58, 24, 8, 0, 0, Math.PI * 2);
        ctx.ellipse(270, 58, 24, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      text(ctx, `${Math.floor(st.t)}年目　ラッコ：${d.O ? "いる" : "いない"}`, 14, 30, { size: 16, bold: true });
      text(ctx, "茶：ラッコ　紫：ウニ　緑：海藻　青：魚", 14, 340, { size: 12, color: COLORS.muted });

      const b1 = { x: 470, y: 50, w: 225, h: 120 };
      const g1 = axes(ctx, b1, { xMin: 0, xMax: YEARS, yMin: 0, yMax: 1, yLabel: "量（相対値）", yTicks: [0, 0.5, 1] });
      const upTo = data.kelp.filter((e) => e.t <= st.t);
      plotLine(
        ctx,
        upTo.map((e) => [e.t, e.K]),
        g1.px,
        g1.py,
        { color: "#6b8e3a" },
      );
      plotLine(
        ctx,
        upTo.map((e) => [e.t, e.U]),
        g1.px,
        g1.py,
        { color: "#4a2c4f" },
      );
      marker(b1, g1.px);
      text(ctx, "海藻", 476, 196, { size: 12, color: "#6b8e3a", bold: true });
      text(ctx, "ウニ", 520, 196, { size: 12, color: "#4a2c4f", bold: true });
      const b2 = { x: 470, y: 230, w: 225, h: 110 };
      const g2 = axes(ctx, b2, {
        xMin: 0,
        xMax: YEARS,
        yMin: 0,
        yMax: 16,
        xLabel: "年",
        yLabel: "魚の種数",
        xTicks: [0, REMOVE, RETURN, YEARS],
        yTicks: [0, 8, 16],
      });
      plotLine(
        ctx,
        upTo.map((e) => [e.t, e.fish]),
        g2.px,
        g2.py,
        { color: COLORS.blue },
      );
      marker(b2, g2.px);
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.place === "kelp") drawKelp();
      else drawShore();
    }

    return { destroy: () => anim.stop() };
  },
};

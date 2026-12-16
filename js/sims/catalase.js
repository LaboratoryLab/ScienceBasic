// カタラーゼ（肝臓片）・酸化マンガン(IV) による過酸化水素の分解
// 2H₂O₂ → 2H₂O + O₂。反応速度は「触媒の量 × 温度・pHの影響 × 基質の残り」で決める簡単なモデル。
import { createCanvas, controls, slider, select, button, note, loop, text, axes, plotLine, roundRect, COLORS, clamp } from "./lib.js";

const CATALYSTS = {
  liver: { label: "肝臓片（生）", enzyme: true, k: 1 },
  boiled: { label: "煮沸した肝臓片", enzyme: true, k: 0 },
  mno2: { label: "酸化マンガン(IV)", enzyme: false, k: 0.7 },
  sand: { label: "石英砂（対照）", enzyme: false, k: 0 },
};

// 酵素：最適温度付近（約37℃）で最大、高温では変性して失活。最適pHは約7。
function enzymeFactor(T, pH) {
  const temp = T <= 37 ? Math.pow(2, (T - 37) / 10) : Math.pow(2, (T - 37) / 10) * clamp(1 - Math.pow((T - 37) / 23, 2), 0, 1);
  const ph = Math.exp(-Math.pow((pH - 7) / 2.2, 2));
  return temp * ph;
}
// 無機触媒：温度が高いほど速い。タンパク質ではないので熱で失活しない。pHの影響は小さいものとする。
function inorganicFactor(T) {
  return Math.pow(2, (T - 37) / 10);
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 360, "試験管で過酸化水素水から気泡が出る様子と、発生した酸素の量のグラフ");
    const ui = controls(root);
    const state = { T: 35, pH: 7, cat: "liver", S: 1, E: 1, O2: 0, t: 0, history: [[0, 0]], bubbles: [], foam: 0, events: [] };

    select(ui, {
      label: "入れるもの",
      options: Object.entries(CATALYSTS).map(([value, c]) => ({ value, label: c.label })),
      value: state.cat,
      onChange: (v) => {
        state.cat = v;
        reset();
      },
    });
    slider(ui, { label: "温度", min: 0, max: 90, step: 1, value: state.T, format: (v) => `${v} ℃`, onInput: (v) => (state.T = v) });
    slider(ui, { label: "pH", min: 1, max: 13, step: 0.5, value: state.pH, format: (v) => v.toFixed(1), onInput: (v) => (state.pH = v) });
    const ops = controls(root);
    button(ops, "過酸化水素水を追加", () => {
      state.S += 1;
      state.events.push([state.t, "H₂O₂追加"]);
    });
    button(ops, "触媒（同じもの）を追加", () => {
      state.E += 1;
      state.events.push([state.t, "触媒追加"]);
    });
    button(ops, "はじめから", reset);
    note(
      root,
      "気泡が出なくなったあとに<strong>過酸化水素水</strong>を加えると再び気泡が出る（触媒は反応の前後で変化しない）。<strong>触媒</strong>を加えても気泡は出ない（基質がなくなっている）。煮沸した肝臓片は酵素が変性しているので反応しない。",
    );

    function reset() {
      Object.assign(state, { S: 1, E: 1, O2: 0, t: 0, history: [[0, 0]], bubbles: [], foam: 0, events: [] });
    }

    function rate() {
      const c = CATALYSTS[state.cat];
      const f = c.enzyme ? enzymeFactor(state.T, state.pH) : inorganicFactor(state.T);
      return 0.12 * c.k * state.E * f * (state.S / (state.S + 0.25));
    }

    const TMAX = 120;
    const anim = loop(root, (dt) => {
      const sdt = dt * 2; // 表示上は2倍速
      if (state.t < TMAX) {
        const v = rate();
        const dS = Math.min(state.S, v * sdt);
        state.S -= dS;
        state.O2 += dS / 2;
        state.t += sdt;
        const last = state.history[state.history.length - 1];
        if (state.t - last[0] > 0.5) state.history.push([state.t, state.O2]);
        // 気泡を出す
        const n = v * 60 * dt * 10;
        const count = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          state.bubbles.push({ x: 150 + (Math.random() - 0.5) * 50, y: 300, r: 2 + Math.random() * 3.5, v: 40 + Math.random() * 60 });
          if (state.bubbles.length > 400) state.bubbles.shift();
        }
        state.foam = clamp(state.foam + v * dt * 25 - dt * 0.15, 0, 1);
      }
      state.bubbles.forEach((b) => {
        b.y -= b.v * dt;
        b.x += Math.sin(b.y / 9) * 0.3;
      });
      state.bubbles = state.bubbles.filter((b) => b.y > 132);
      draw();
    });

    function drawTube() {
      // 試験管
      const x = 110,
        y = 60,
        w = 80,
        h = 260;
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + h - 40);
      ctx.arc(x + w / 2, y + h - 40, w / 2, Math.PI, 0, true);
      ctx.lineTo(x + w, y);
      ctx.stroke();
      // 液体
      const liquidTop = 130;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + 2, liquidTop);
      ctx.lineTo(x + 2, y + h - 40);
      ctx.arc(x + w / 2, y + h - 40, w / 2 - 2, Math.PI, 0, true);
      ctx.lineTo(x + w - 2, liquidTop);
      ctx.closePath();
      ctx.fillStyle = COLORS.water;
      ctx.fill();
      ctx.clip();
      // 触媒
      const c = state.cat;
      for (let i = 0; i < state.E; i++) {
        const cx = 140 + (i % 3) * 18,
          cy = 300 - Math.floor(i / 3) * 12;
        ctx.fillStyle = c === "liver" ? "#8a2b2b" : c === "boiled" ? "#a68a7a" : c === "mno2" ? "#2b2b2b" : "#e9e2c9";
        if (c === "mno2" || c === "sand") {
          for (let k = 0; k < 14; k++) ctx.fillRect(cx - 10 + ((k * 7) % 20), cy - 4 + ((k * 3) % 8), 3, 3);
        } else {
          roundRect(ctx, cx - 10, cy - 6, 20, 12, 4);
          ctx.fill();
        }
      }
      // 気泡
      ctx.strokeStyle = "rgba(47,111,179,0.8)";
      ctx.lineWidth = 1.2;
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      for (const b of state.bubbles) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      // 泡の層
      if (state.foam > 0.02) {
        const fh = 50 * state.foam;
        ctx.fillStyle = "rgba(255,255,255,0.95)";
        ctx.strokeStyle = "rgba(47,111,179,0.5)";
        for (let i = 0; i < 26; i++) {
          const bx = x + 8 + ((i * 13) % (w - 16));
          const by = liquidTop - (i % 4) * (fh / 4);
          ctx.beginPath();
          ctx.arc(bx, by, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      text(ctx, CATALYSTS[state.cat].label, x + w / 2, 345, { align: "center", size: 13, bold: true });
      text(ctx, `${state.T}℃ / pH ${state.pH.toFixed(1)}`, x + w / 2, 40, { align: "center", size: 12, color: COLORS.muted });
      // 線香（火のついた線香を近づけると激しく燃える＝O₂）
      if (rate() > 0.03) {
        text(ctx, "火のついた線香 → 激しく燃える（O₂）", x + w / 2, 22, { align: "center", size: 11, color: COLORS.orange });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      drawTube();
      const box = { x: 300, y: 40, w: 390, h: 250 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: TMAX,
        yMin: 0,
        yMax: 2.2,
        xLabel: "時間（秒）",
        yLabel: "発生した酸素の量（相対値）",
        xTicks: [0, 30, 60, 90, 120],
        yTicks: [0, 0.5, 1, 1.5, 2],
      });
      for (const [t, label] of state.events) {
        ctx.strokeStyle = COLORS.orange;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(px(t), box.y);
        ctx.lineTo(px(t), box.y + box.h);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, label, px(t) + 3, box.y + 12, { size: 11, color: COLORS.orange });
      }
      plotLine(ctx, [...state.history, [state.t, state.O2]], px, py, { color: COLORS.blue });
      text(ctx, `残っている H₂O₂：${Math.round((state.S / (state.S + state.O2 * 2)) * 100) || 0}%`, box.x + 8, box.y + box.h - 10, {
        size: 12,
        color: COLORS.muted,
      });
    }

    return { destroy: () => anim.stop() };
  },
};

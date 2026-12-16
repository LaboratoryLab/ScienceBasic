// 池の水の1日の変化：光合成と呼吸による溶存酸素とpHの日周変動
import { createCanvas, controls, select, button, note, loop, text, axes, plotLine, rng, COLORS } from "./lib.js";

export const WEATHER = { sunny: { label: "晴れ", light: 1 }, cloudy: { label: "くもり", light: 0.4 } };
export const PLANTS = { few: { label: "少ない", k: 0.5 }, many: { label: "多い", k: 1 } };
export const lightAt = (h) => (h > 6 && h < 18 ? Math.sin(((h - 6) / 12) * Math.PI) : 0);

// 0時から24時までの溶存酸素（mg/L）とpH。光合成は光に比例、呼吸は一定。
export function day(weather = "sunny", plants = "many") {
  const L = WEATHER[weather].light,
    k = PLANTS[plants].k;
  const out = [];
  let o2 = 6;
  // 1日たつと元にもどるよう、呼吸量は1日の光合成量と同じにする
  let total = 0;
  for (let h = 0; h < 24; h += 0.1) total += 1.2 * k * L * lightAt(h) * 0.1;
  const resp = total / 24;
  o2 = 4 + 6 * resp; // 明け方（6時）に最も少なくなる
  for (let h = 0; h <= 24.001; h += 0.25) {
    out.push({ h, o2: Math.max(0.5, o2), ph: 7 + (o2 - 5) * 0.35, photo: 1.2 * k * L * lightAt(h), resp });
    o2 += (1.2 * k * L * lightAt(h) - resp) * 0.25;
  }
  return out;
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "池の水の溶存酸素とpHの1日の変化");
    const ui = controls(root);
    const st = { weather: "sunny", plants: "many", t: 0 };
    select(ui, { label: "天気", value: st.weather, options: Object.entries(WEATHER).map(([value, w]) => ({ value, label: w.label })), onChange: (v) => (st.weather = v) });
    select(ui, { label: "水草・植物プランクトン", value: st.plants, options: Object.entries(PLANTS).map(([value, p]) => ({ value, label: p.label })), onChange: (v) => (st.plants = v) });
    button(ui, "0時から", () => (st.t = 0), false);
    note(
      root,
      "昼は光合成（O₂ を出し CO₂ を吸収）が呼吸を上回るので、水中の O₂（溶存酸素）が増え、CO₂ が減って pH が上がる（アルカリ性に近づく）。夜は呼吸だけが行われるので O₂ が減り、CO₂ が増えて pH が下がる。最も O₂ が多いのは光合成と呼吸がつり合う夕方、最も少ないのは明け方。数値はモデル。",
    );
    const R = rng(5);
    const bubbles = Array.from({ length: 30 }, () => ({ x: R(), y: R() }));
    const anim = loop(root, (dt) => {
      st.t = (st.t + dt * 1.6) % 24;
      bubbles.forEach((b) => (b.y = (b.y + dt * 0.3) % 1));
      draw();
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const d = day(st.weather, st.plants);
      const L = lightAt(st.t) * WEATHER[st.weather].light;
      // 池
      ctx.fillStyle = `rgb(${200 + 50 * L}, ${215 + 35 * L}, ${255 - 20 * (1 - L)})`;
      ctx.fillRect(20, 30, 220, 110);
      ctx.fillStyle = L > 0 ? "#ffd24a" : "#cfd6e6";
      ctx.beginPath();
      ctx.arc(200, 60, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(20, 140, 220, 160);
      ctx.strokeStyle = COLORS.green;
      ctx.lineWidth = 3;
      const nPl = st.plants === "many" ? 8 : 4;
      for (let i = 0; i < nPl; i++) {
        ctx.beginPath();
        ctx.moveTo(40 + i * 25, 300);
        ctx.quadraticCurveTo(30 + i * 25, 230, 45 + i * 25, 180);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      const p = d[Math.round(st.t * 4)];
      const nb = Math.round(Math.max(0, p.photo - p.resp) * 20);
      bubbles.slice(0, nb).forEach((b) => {
        ctx.beginPath();
        ctx.arc(40 + b.x * 190, 295 - b.y * 150, 3, 0, Math.PI * 2);
        ctx.fill();
      });
      text(ctx, `${Math.floor(st.t)}時`, 30, 55, { size: 16, bold: true });
      text(ctx, p.photo > p.resp ? "光合成 ＞ 呼吸：O₂ が増える" : "光合成 ＜ 呼吸：O₂ が減る", 20, 330, { size: 13, color: p.photo > p.resp ? COLORS.green : COLORS.red, bold: true });
      text(ctx, `溶存酸素 ${p.o2.toFixed(1)} mg/L　pH ${p.ph.toFixed(1)}`, 20, 356, { size: 13 });
      // グラフ
      const box = { x: 320, y: 40, w: 360, h: 120 };
      const a = axes(ctx, box, { xMin: 0, xMax: 24, yMin: 0, yMax: 14, xLabel: "", yLabel: "溶存酸素（mg/L）", xTicks: [0, 6, 12, 18, 24], yTicks: [0, 7, 14] });
      plotLine(ctx, d.map((x) => [x.h, x.o2]), a.px, a.py, { color: COLORS.blue });
      const box2 = { x: 320, y: 220, w: 360, h: 120 };
      const b = axes(ctx, box2, { xMin: 0, xMax: 24, yMin: 6, yMax: 9, xLabel: "時刻（時）", yLabel: "pH", xTicks: [0, 6, 12, 18, 24], yTicks: [6, 7, 8, 9] });
      plotLine(ctx, d.map((x) => [x.h, Math.max(6, Math.min(9, x.ph))]), b.px, b.py, { color: COLORS.purple });
      [a, b].forEach((g, i) => {
        const bx = i ? box2 : box;
        ctx.strokeStyle = COLORS.ink;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(g.px(st.t), bx.y);
        ctx.lineTo(g.px(st.t), bx.y + bx.h);
        ctx.stroke();
        ctx.setLineDash([]);
      });
    }
    return { destroy: () => anim.stop() };
  },
};

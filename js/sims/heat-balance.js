// 体温調節：外気温を変えたときの熱産生量・熱放散量（蒸発・放射や伝導）と体温
import { createCanvas, controls, slider, note, loop, text, axes, plotLine, arrow, COLORS } from "./lib.js";

// モデルの区切り（外気温 ℃）。値は架空で、形だけを教科書の図に合わせている
export const B = 10; // これより寒いと、熱産生を増やしきっても体温が下がる
export const C = 26; // ここまでは外気温が上がるほど熱産生を減らす
export const D = 30; // ここから発汗が急に増える
export const E = 36; // 皮膚の温度と同じくらい。これより暑いと蒸発以外では熱を逃がせない

// 熱産生量（相対値）
export function production(T) {
  if (T <= B) return 100;
  if (T <= C) return 100 - ((T - B) * 50) / (C - B);
  if (T <= E) return 50;
  return 50 + (T - E) * 3; // 体温が上がると代謝も上がる
}
// 蒸発による熱放散（発汗・呼吸）
export function evaporation(T) {
  if (T <= C) return 10;
  if (T <= D) return 10 + (T - C) * 1.5;
  if (T <= E) return 16 + ((T - D) * 34) / (E - D);
  return 50 + (T - E) * 4; // 発汗は限界に近づく
}
// 蒸発以外の熱放散（放射・伝導・対流）。体温が一定の範囲では「熱産生量－蒸発」に等しい
export function nonEvaporation(T) {
  if (T < B) return 90 + (B - T) * 4;
  if (T <= E) return production(T) - evaporation(T);
  return -(T - E) * 5; // 外気温が皮膚より高いと、逆に熱が入ってくる
}
export const totalLoss = (T) => evaporation(T) + nonEvaporation(T);
export function bodyTemp(T) {
  if (T < B) return 37 - (B - T) * 0.15;
  if (T <= E) return 37;
  return 37 + (T - E) * 0.25;
}

// 問題演習の表の外気温（グラフに目盛りの点を置く）
const PRACTICE_T = [5, 10, 18, 26, 30, 33, 36, 39];
export const PRESETS = ["heat-balance-01-p"];

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 720, 420, "外気温を変えたときの熱産生量と熱放散量、体温の変化のグラフ");
    const ui = controls(root);
    const prac = preset === "heat-balance-01-p";
    const st = { T: prac ? 33 : 20 };
    slider(ui, { label: "外気温", min: 0, max: 42, step: 0.5, value: st.T, format: (v) => `${v} ℃`, onInput: (v) => (st.T = v) });
    note(
      root,
      "体温調節の中枢は<strong>間脳の視床下部</strong>。体温が一定のとき、<strong>熱産生量＝熱放散量</strong>になっている。寒いと、立毛筋や皮膚の血管が収縮して（交感神経）熱を逃がしにくくし、筋肉のふるえや代謝の促進（チロキシン・アドレナリンなど）で熱産生を増やす。暑いと、熱産生をおさえ、皮膚の血管を広げ、<strong>発汗</strong>（交感神経）による蒸発熱で熱を逃がす。外気温が皮膚の温度に近づくと、放射や伝導では熱を逃がせなくなり、蒸発だけが頼りになる。グラフの値はモデル（架空）。",
    );
    const anim = loop(root, () => draw());

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const box = { x: 50, y: 40, w: 400, h: 290 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: 42,
        yMin: -30,
        yMax: 130,
        xLabel: "外気温（℃）",
        yLabel: "熱量（相対値）",
        xTicks: [0, 10, 20, 30, 40],
        yTicks: [0, 50, 100],
      });
      ctx.strokeStyle = COLORS.muted;
      ctx.beginPath();
      ctx.moveTo(box.x, py(0));
      ctx.lineTo(box.x + box.w, py(0));
      ctx.stroke();
      // 区切りの破線
      for (const [v, name] of [
        [B, "B"],
        [C, "C"],
        [D, "D"],
        [E, "E"],
      ]) {
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = COLORS.line;
        ctx.beginPath();
        ctx.moveTo(px(v), box.y);
        ctx.lineTo(px(v), box.y + box.h);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, name, px(v), box.y - 4, { size: 11, align: "center", color: COLORS.muted });
      }
      if (prac) {
        // 表の外気温での値（点）
        for (const t of PRACTICE_T) {
          for (const [f, col] of [
            [production, COLORS.red],
            [evaporation, COLORS.blue],
            [nonEvaporation, COLORS.orange],
          ]) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(px(t), py(f(t)), 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
          text(ctx, String(t), px(t), box.y + box.h + 48, { size: 12, align: "center", color: COLORS.purple });
        }
        text(ctx, "点：表の外気温での値", box.x + 4, box.y + box.h - 6, { size: 12, color: COLORS.purple });
      }
      const pts = (f) => Array.from({ length: 211 }, (_, i) => [i * 0.2, f(i * 0.2)]);
      plotLine(ctx, pts(production), px, py, { color: COLORS.red, width: 3 });
      plotLine(ctx, pts(totalLoss), px, py, { color: COLORS.ink, width: 2, dash: [6, 4] });
      plotLine(ctx, pts(evaporation), px, py, { color: COLORS.blue, width: 2.5 });
      plotLine(ctx, pts(nonEvaporation), px, py, { color: COLORS.orange, width: 2.5 });
      // 今の外気温
      const T = st.T;
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px(T), box.y);
      ctx.lineTo(px(T), box.y + box.h);
      ctx.stroke();
      // 凡例
      const lg = [
        ["熱産生量", COLORS.red],
        ["熱放散量の合計", COLORS.ink],
        ["蒸発による放散", COLORS.blue],
        ["放射・伝導などによる放散", COLORS.orange],
      ];
      lg.forEach(([name, col], i) => {
        ctx.fillStyle = col;
        ctx.fillRect(470, 48 + i * 20, 14, 4);
        text(ctx, name, 490, 54 + i * 20, { size: 12 });
      });

      // 右側：数値と体温
      const P = production(T);
      const L = totalLoss(T);
      const bt = bodyTemp(T);
      const evv = evaporation(T);
      const nev = nonEvaporation(T);
      text(ctx, `外気温 ${T} ℃`, 470, 146, { size: 14, bold: true, color: COLORS.purple });
      text(ctx, `熱産生量 ${P.toFixed(0)}　熱放散量 ${L.toFixed(0)}`, 470, 168, { size: 13 });
      text(ctx, `（蒸発 ${evv.toFixed(0)} ＋ 放射・伝導など ${nev.toFixed(0)}）`, 470, 186, { size: 12, color: COLORS.muted });
      text(ctx, nev >= 0 ? `蒸発の割合 ${evv.toFixed(0)} ÷ ${L.toFixed(0)} ＝ ${((evv / L) * 100).toFixed(0)} ％` : "", 470, 204, {
        size: 13,
        bold: true,
        color: COLORS.blue,
      });
      text(ctx, `体温 ${bt.toFixed(1)} ℃`, 470, 230, { size: 20, bold: true, color: Math.abs(bt - 37) < 0.05 ? COLORS.green : COLORS.red });
      let msg;
      if (T < B) msg = ["熱産生を増やしきっても", "放散のほうが多く、体温が下がる"];
      else if (T <= C) msg = ["外気温が上がるほど熱産生を減らし", "放散と等しくして体温を保つ"];
      else if (T <= D) msg = ["熱産生は一定。皮膚の血管を広げ", "放射・伝導で熱を逃がす"];
      else if (T <= E) msg = ["発汗が増え、蒸発熱で", "熱を逃がして体温を保つ"];
      else msg = ["外気温が皮膚より高く、蒸発でも", "逃がしきれず体温が上がる"];
      text(ctx, msg[0], 470, 254, { size: 13 });
      text(ctx, msg[1], 470, 272, { size: 13 });
      if (prac) text(ctx, "問題演習の条件：表の外気温に点", 470, 24, { size: 13, bold: true, color: COLORS.purple });
      // 人の模式図と熱の出入り
      const cx = 600,
        cy = 340;
      ctx.fillStyle = "#f3d9c4";
      ctx.beginPath();
      ctx.arc(cx, cy - 40, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 12, cy - 26, 24, 44);
      const ev = evaporation(T);
      const ne = nonEvaporation(T);
      arrow(ctx, cx - 16, cy - 10, cx - 16 - Math.min(60, ev * 0.7), cy - 30, { color: COLORS.blue, width: 2 + ev / 25 });
      if (ne >= 0) arrow(ctx, cx + 16, cy, cx + 16 + Math.min(70, ne * 0.6), cy, { color: COLORS.orange, width: 2 + ne / 25 });
      else arrow(ctx, cx + 16 + Math.min(70, -ne * 0.6) + 10, cy, cx + 18, cy, { color: COLORS.orange, width: 2 + -ne / 25 });
      text(ctx, "蒸発", cx - 60, cy - 40, { size: 11, color: COLORS.blue, align: "center" });
      text(ctx, ne >= 0 ? "放射・伝導" : "外から熱が入る", cx + 50, cy + 20, { size: 11, color: COLORS.orange, align: "center" });
    }
    return { destroy: () => anim.stop() };
  },
};

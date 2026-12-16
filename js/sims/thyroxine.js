// チロキシンの分泌調節（負のフィードバック）
import { createCanvas, controls, select, button, note, loop, text, axes, plotLine, arrow, roundRect, COLORS } from "./lib.js";

export const START = 5; // 操作をする日
export const DAYS = 40;
export const CONDITIONS = {
  normal: { label: "そのまま（正常）" },
  thyroidectomy: { label: "甲状腺を除去する", thyroid: false },
  inject: { label: "チロキシンを毎日注射する", inject: 2 },
  hypophysectomy: { label: "脳下垂体を除去する", pituitary: false },
  cold: { label: "寒い環境に置く", cold: 1.6 },
};

// 正常な値を1とした相対量。TRH・TSHはチロキシンが多いほど分泌が抑えられる（負のフィードバック）。
export function simulate(key, dt = 0.05) {
  const c = CONDITIONS[key];
  let trh = 1,
    tsh = 1,
    t4 = 1;
  const out = [];
  for (let d = 0; d <= DAYS + 1e-9; d += dt) {
    const on = d >= START;
    const cold = on && c.cold ? c.cold : 1;
    const pit = !(on && c.pituitary === false);
    const thy = !(on && c.thyroid === false);
    const inj = on && c.inject ? c.inject : 0;
    const trhT = (2 * cold) / (1 + t4);
    const tshT = pit ? (2 * trh) / (1 + t4) : 0;
    trh += ((trhT - trh) / 0.5) * dt;
    tsh += ((tshT - tsh) / 1) * dt;
    t4 += (((thy ? tsh : 0) + inj - t4) / 3) * dt;
    out.push({ d, trh, tsh, t4 });
  }
  return out;
}

const C = { trh: COLORS.blue, tsh: COLORS.purple, t4: COLORS.orange };

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "視床下部・脳下垂体・甲状腺のホルモンの流れと、ホルモン量の変化のグラフ");
    const ui = controls(root);
    const st = { cond: "normal", day: 0, data: simulate("normal") };
    select(ui, {
      label: `${START}日目にすること`,
      options: Object.entries(CONDITIONS).map(([value, c]) => ({ value, label: c.label })),
      onChange: (v) => {
        st.cond = v;
        st.data = simulate(v);
        st.day = 0;
      },
    });
    button(ui, "はじめから", () => (st.day = 0), false);
    note(
      root,
      "視床下部の<strong>甲状腺刺激ホルモン放出ホルモン（TRH）</strong>→脳下垂体前葉の<strong>甲状腺刺激ホルモン（TSH）</strong>→甲状腺の<strong>チロキシン</strong>の順に分泌が促される。チロキシンが増えると視床下部と脳下垂体前葉の分泌が抑えられる（<strong>負のフィードバック</strong>）。量は正常を1とした相対値のモデル。",
    );

    const anim = loop(root, (dt) => {
      st.day = Math.min(DAYS, st.day + dt * 4);
      draw();
    });

    function at(day) {
      const i = Math.min(st.data.length - 1, Math.round(day / 0.05));
      return st.data[i];
    }

    function organ(x, y, w, label, sub, alive, color) {
      ctx.fillStyle = alive ? "#ffffff" : "#eceeed";
      ctx.strokeStyle = alive ? color : "#b8c2bd";
      ctx.lineWidth = 2;
      roundRect(ctx, x - w / 2, y - 20, w, 40, 10);
      ctx.fill();
      ctx.stroke();
      text(ctx, label, x, y - 1, { size: 14, bold: true, align: "center", color: alive ? COLORS.ink : "#9aa59f" });
      if (sub) text(ctx, sub, x, y + 15, { size: 11, align: "center", color: COLORS.muted });
      if (!alive) {
        ctx.strokeStyle = COLORS.red;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - 22, y - 16);
        ctx.lineTo(x + 22, y + 16);
        ctx.moveTo(x + 22, y - 16);
        ctx.lineTo(x - 22, y + 16);
        ctx.stroke();
        text(ctx, "除去", x + w / 2 + 6, y + 5, { size: 12, bold: true, color: COLORS.red });
      }
    }

    function flow(x, y1, y2, v, color, label) {
      const w = Math.max(0.5, Math.min(12, v * 4));
      if (v > 0.03) arrow(ctx, x, y1, x, y2, { color, width: w, head: 8 + w });
      text(ctx, `${label} ${v.toFixed(2)}`, x + 18, (y1 + y2) / 2 + 4, { size: 13, bold: true, color });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const c = CONDITIONS[st.cond];
      const on = st.day >= START;
      const v = at(st.day);
      const X = 120;
      if (on && c.cold) text(ctx, "寒冷刺激", X, 22, { size: 13, bold: true, align: "center", color: COLORS.blue });
      organ(X, 50, 150, "視床下部", "", true, COLORS.blue);
      organ(X, 140, 150, "脳下垂体前葉", "", !(on && c.pituitary === false), COLORS.purple);
      organ(X, 230, 150, "甲状腺", "", !(on && c.thyroid === false), COLORS.orange);
      organ(X, 330, 170, "全身の細胞", "代謝（熱の発生）", true, COLORS.green);
      flow(X, 72, 118, v.trh, C.trh, "TRH");
      flow(X, 162, 208, v.tsh, C.tsh, "TSH");
      flow(X, 252, 308, v.t4, C.t4, "チロキシン");
      if (on && c.inject) {
        text(ctx, "注射", 250, 300, { size: 13, bold: true, color: C.t4 });
        arrow(ctx, 250, 305, 200, 312, { color: C.t4, width: 3 });
      }
      // 負のフィードバック
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(25, 300);
      ctx.lineTo(25, 50);
      ctx.lineTo(42, 50);
      ctx.moveTo(25, 140);
      ctx.lineTo(42, 140);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, "抑制", 29, 98, { size: 12, bold: true, color: COLORS.red });
      text(ctx, "−", 48, 54, { size: 16, bold: true, color: COLORS.red });
      text(ctx, "−", 48, 144, { size: 16, bold: true, color: COLORS.red });

      // グラフ
      const box = { x: 380, y: 50, w: 320, h: 260 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: DAYS,
        yMin: 0,
        yMax: 4,
        xLabel: "日数",
        yLabel: "相対量（正常＝1）",
        xTicks: [0, 10, 20, 30, 40],
        yTicks: [0, 1, 2, 3, 4],
      });
      ctx.strokeStyle = COLORS.muted;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px(START), box.y);
      ctx.lineTo(px(START), box.y + box.h);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, "操作", px(START) + 4, box.y + 12, { size: 11, color: COLORS.muted });
      const shown = st.data.filter((p) => p.d <= st.day);
      for (const k of ["trh", "tsh", "t4"])
        plotLine(
          ctx,
          shown.map((p) => [p.d, Math.min(4, p[k])]),
          px,
          py,
          { color: C[k] },
        );
      const legend = [
        ["trh", "TRH"],
        ["tsh", "TSH"],
        ["t4", "チロキシン"],
      ];
      legend.forEach(([k, name], i) => {
        ctx.fillStyle = C[k];
        ctx.fillRect(box.x + 10 + i * 90, box.y + box.h + 36, 14, 4);
        text(ctx, name, box.x + 28 + i * 90, box.y + box.h + 42, { size: 12, color: C[k], bold: true });
      });
      text(ctx, `${Math.floor(st.day)}日目`, box.x + box.w, box.y - 8, { size: 12, align: "right", color: COLORS.muted });
    }

    return { destroy: () => anim.stop() };
  },
};

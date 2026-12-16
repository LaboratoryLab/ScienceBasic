// 血糖濃度の調節：食後のグルコース・インスリン・グルカゴンの変化（簡単なモデル）
import {
  createCanvas,
  controls,
  select,
  button,
  slider,
  note,
  loop,
  text,
  axes,
  plotLine,
  arrow,
  roundRect,
  clamp,
  COLORS,
} from "./lib.js";

export const CONDITIONS = {
  healthy: { label: "健康な人", cap: 1.2, S: 0.2, tauI: 35 },
  type1: { label: "1型糖尿病（インスリンがほとんど分泌されない）", cap: 1.2, S: 0.2, tauI: 35 },
  type2: { label: "2型糖尿病（標的細胞の反応性が低い）", cap: 1.2, S: 0.2, tauI: 35 },
};

const TMAX = 240; // 分
const KIDNEY = 170; // これを超えると尿中にグルコースが出る（再吸収の限界の目安）

// t=0 で食事（グルコースを含む）をとったときの変化を数値計算する
export function simulate(cond, meal = true) {
  const { cap, S, tauI } = cond;
  const h0 = 1.8,
    u0 = 0.02,
    kI = 0.01;
  // 空腹時の値から始めるため、先に食事なしで十分な時間計算する
  let G = 90,
    I = 1,
    Gn = 1;
  const step = (t, dt, eat) => {
    const tau = 25;
    const Ra = eat && t >= 0 ? 7.5 * (t / (tau * tau)) * Math.exp(-t / tau) * 60 : 0;
    const hepatic = (h0 * (0.5 + Gn)) / (0.15 + 0.85 * Math.min(I * S, 3));
    const uptake = G * (u0 + kI * S * I);
    const renal = G > KIDNEY ? 0.05 * (G - KIDNEY) : 0;
    G += (Ra + hepatic - uptake - renal) * dt;
    const sec = Math.max(0, (G - 70) / 20) * cap;
    I += ((sec - I) / tauI) * dt;
    const secG = clamp((100 - G) / 10, 0, 3);
    Gn += ((secG - Gn) / 15) * dt;
  };
  for (let t = -600; t < 0; t += 0.5) step(t, 0.5, false);
  const out = [];
  for (let t = 0; t <= TMAX; t += 0.5) {
    if (t % 2 === 0) out.push({ t, G, I, Gn });
    step(t, 0.5, meal);
  }
  return out;
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 420, "食後の血糖濃度とホルモン量のグラフ、およびすい臓・肝臓のはたらき");
    const ui = controls(root);
    const st = { cond: "healthy", t: 0, playing: false, started: false };
    const data = Object.fromEntries(Object.entries(CONDITIONS).map(([k, c]) => [k, simulate(c)]));

    select(ui, {
      label: "比べる人",
      options: Object.entries(CONDITIONS).map(([value, c]) => ({ value, label: c.label })),
      onChange: (v) => {
        st.cond = v;
        st.t = 0;
      },
    });
    const time = slider(ui, {
      label: "食後の時間",
      min: 0,
      max: TMAX,
      step: 2,
      value: 0,
      format: (v) => `${v} 分`,
      onInput: (v) => {
        st.t = v;
        st.playing = false;
        pb.textContent = (st.started ? (st.playing ? "⏸ 一時停止" : "▶ 再生") : "▶ スタート");
      },
    });
    const pb = button(ui, "▶ スタート", () => {
      st.playing = !st.playing;
      st.started = true;
      pb.textContent = (st.started ? (st.playing ? "⏸ 一時停止" : "▶ 再生") : "▶ スタート");
    });
    note(
      root,
      "血糖濃度が上がると、すい臓のランゲルハンス島<strong>B細胞</strong>から<strong>インスリン</strong>が分泌され、細胞へのグルコースの取りこみと肝臓でのグリコーゲン合成が進む。下がると<strong>A細胞</strong>から<strong>グルカゴン</strong>が分泌され、肝臓でグリコーゲンが分解される。血糖濃度が高すぎると腎臓で再吸収しきれず、尿中にグルコースが出る。数値は説明用のモデル。",
    );

    const anim = loop(
      root,
      (dt) => {
      if (st.playing) {
        st.t = (st.t + dt * 20) % (TMAX + 20);
        time.value = Math.min(TMAX, Math.round(st.t / 2) * 2);
      }
      draw();
      },
      { player: false },
    );

    function at(series, t) {
      const i = clamp(Math.round(t / 2), 0, series.length - 1);
      return series[i];
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const t = Math.min(st.t, TMAX);
      const series = data[st.cond];
      const now = at(series, t);

      // 血糖濃度
      const box1 = { x: 60, y: 34, w: 390, h: 170 };
      const g = axes(ctx, box1, {
        xMin: 0,
        xMax: TMAX,
        yMin: 0,
        yMax: 300,
        yLabel: "血糖濃度（mg/100mL）",
        xTicks: [],
        yTicks: [0, 100, 200, 300],
      });
      ctx.fillStyle = "rgba(224,138,30,0.08)";
      ctx.fillRect(box1.x, g.py(300), box1.w, g.py(KIDNEY) - g.py(300));
      text(ctx, "尿中にグルコースが出る範囲", box1.x + box1.w - 4, g.py(KIDNEY) - 6, { size: 11, align: "right", color: COLORS.orange });
      if (st.cond !== "healthy")
        plotLine(
          ctx,
          data.healthy.map((d) => [d.t, d.G]),
          g.px,
          g.py,
          { color: COLORS.line, width: 2, dash: [5, 5] },
        );
      plotLine(
        ctx,
        series.map((d) => [d.t, d.G]),
        g.px,
        g.py,
        { color: COLORS.line, width: 2 },
      );
      plotLine(
        ctx,
        series.filter((d) => d.t <= t).map((d) => [d.t, d.G]),
        g.px,
        g.py,
        { color: COLORS.red, width: 3 },
      );
      text(ctx, `${Math.round(now.G)}`, g.px(t) + 6, g.py(now.G) - 6, { size: 12, bold: true, color: COLORS.red });
      if (st.cond !== "healthy") text(ctx, "点線：健康な人", box1.x + 6, box1.y + 12, { size: 11, color: COLORS.muted });
      text(ctx, "↓食事", box1.x + 2, box1.y + box1.h - 6, { size: 11, color: COLORS.muted });

      // ホルモン
      const box2 = { x: 60, y: 250, w: 390, h: 120 };
      const yMax = 6;
      const h = axes(ctx, box2, {
        xMin: 0,
        xMax: TMAX,
        yMin: 0,
        yMax,
        xLabel: "食後の時間（分）",
        yLabel: "血中のホルモン量（相対値）",
        xTicks: [0, 60, 120, 180, 240],
        yTicks: [0, 2, 4, 6],
      });
      plotLine(
        ctx,
        series.filter((d) => d.t <= t).map((d) => [d.t, Math.min(d.I, yMax)]),
        h.px,
        h.py,
        { color: COLORS.blue, width: 2.5 },
      );
      plotLine(
        ctx,
        series.filter((d) => d.t <= t).map((d) => [d.t, Math.min(d.Gn, yMax)]),
        h.px,
        h.py,
        { color: COLORS.green, width: 2.5 },
      );
      text(ctx, "インスリン", box2.x + box2.w - 70, box2.y + 10, { size: 12, color: COLORS.blue, bold: true });
      text(ctx, "グルカゴン", box2.x + box2.w - 70, box2.y + 26, { size: 12, color: COLORS.green, bold: true });
      for (const b of [box1, box2]) {
        ctx.strokeStyle = COLORS.orange;
        ctx.beginPath();
        ctx.moveTo(g.px(t), b.y);
        ctx.lineTo(g.px(t), b.y + b.h);
        ctx.stroke();
      }

      // 右：器官のはたらき
      const x0 = 480;
      const ins = clamp(now.I / 3, 0, 1);
      const glu = clamp(now.Gn / 2, 0, 1);
      roundRect(ctx, x0, 30, 220, 80, 10);
      ctx.fillStyle = "#fbefe6";
      ctx.fill();
      text(ctx, "すい臓（ランゲルハンス島）", x0 + 10, 50, { size: 12, bold: true });
      ctx.fillStyle = `rgba(47,111,179,${0.2 + 0.8 * ins})`;
      ctx.beginPath();
      ctx.arc(x0 + 50, 80, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(47,125,91,${0.2 + 0.8 * glu})`;
      ctx.beginPath();
      ctx.arc(x0 + 150, 80, 16, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, "B", x0 + 50, 85, { size: 13, align: "center", color: "#fff", bold: true });
      text(ctx, "A", x0 + 150, 85, { size: 13, align: "center", color: "#fff", bold: true });
      text(ctx, "インスリン", x0 + 72, 85, { size: 11, color: COLORS.blue });
      text(ctx, "グルカゴン", x0 + 172, 85, { size: 11, color: COLORS.green });

      roundRect(ctx, x0, 130, 220, 110, 10);
      ctx.fillStyle = "#f4e6e6";
      ctx.fill();
      text(ctx, "肝臓", x0 + 10, 150, { size: 12, bold: true });
      text(ctx, "グルコース", x0 + 20, 205, { size: 12 });
      text(ctx, "グリコーゲン", x0 + 130, 205, { size: 12 });
      const store = (ins * clamp(now.I * cond().S, 0, 3)) / 3;
      if (store > 0.05) arrow(ctx, x0 + 85, 182, x0 + 130, 182, { color: COLORS.blue, width: 1 + 5 * store });
      if (glu > 0.05) arrow(ctx, x0 + 130, 222, x0 + 85, 222, { color: COLORS.green, width: 1 + 5 * glu });
      text(ctx, "合成", x0 + 108, 172, { size: 11, align: "center", color: COLORS.blue });
      text(ctx, "分解", x0 + 108, 238, { size: 11, align: "center", color: COLORS.green });

      roundRect(ctx, x0, 260, 220, 60, 10);
      ctx.fillStyle = "#eaf1f8";
      ctx.fill();
      text(ctx, "筋肉などの細胞", x0 + 10, 280, { size: 12, bold: true });
      const take = clamp((now.I * cond().S) / 3, 0, 1);
      text(
        ctx,
        take > 0.4 ? "グルコースの取りこみ：多い" : take > 0.15 ? "グルコースの取りこみ：ふつう" : "グルコースの取りこみ：少ない",
        x0 + 10,
        304,
        { size: 12 },
      );

      roundRect(ctx, x0, 340, 220, 50, 10);
      ctx.fillStyle = now.G > KIDNEY ? "#fdf0dd" : "#f1f4f2";
      ctx.fill();
      text(ctx, "腎臓", x0 + 10, 360, { size: 12, bold: true });
      text(ctx, now.G > KIDNEY ? "尿中にグルコースが出る" : "グルコースはすべて再吸収", x0 + 10, 380, {
        size: 12,
        color: now.G > KIDNEY ? COLORS.orange : COLORS.muted,
      });
    }

    function cond() {
      return CONDITIONS[st.cond];
    }

    return { destroy: () => anim.stop() };
  },
};

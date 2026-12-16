// 心臓A・Bの実験：迷走神経を刺激すると、神経の末端から出た物質が液に溶け、別の心臓Bの拍動も変える
import { createCanvas, controls, select, button, note, loop, text, axes, plotLine, roundRect, arrow, clamp, COLORS } from "./lib.js";

const BASE = 60; // 拍動数（回/分）
const WINDOW = 60; // グラフに出す秒数
const NERVES = {
  vagus: { label: "迷走神経（副交感神経）", sign: -1, substance: "アセチルコリン", color: COLORS.blue },
  sym: { label: "交感神経", sign: 1, substance: "ノルアドレナリン", color: COLORS.red },
};
export const PRESETS = ["autonomic-02-p"];

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 450, "神経を刺激した心臓Aの液を心臓Bに加えると、心臓Bの拍動も変わる実験の図とグラフ");
    const st = {
      nerve: "vagus",
      t: 0,
      stim: 0,
      sA: 0,
      sB: 0,
      kindB: "vagus",
      rateA: BASE,
      rateB: BASE,
      phA: 0,
      phB: 0,
      hist: [],
      log: [],
      moved: 0,
    };
    const title = preset === "autonomic-02-p" ? "問題演習の実験：迷走神経を刺激した心臓Aの液を、心臓Bに加える" : "";
    const ui = controls(root);
    select(ui, {
      label: "刺激する神経",
      value: st.nerve,
      options: Object.entries(NERVES).map(([value, n]) => ({ value, label: n.label })),
      onChange: (v) => ((st.nerve = v), reset()),
    });
    button(ui, "① 心臓Aの神経を電気で刺激する", () => {
      st.stim = 4;
      st.log = [...st.log.slice(-8), [st.t, "刺激"]];
    });
    button(ui, "② 心臓Aの液を心臓Bに加える", () => {
      st.sB = st.sA * 0.8;
      st.kindB = st.nerve;
      st.moved = 1.5;
      st.log = [...st.log.slice(-8), [st.t, st.sA > 0.05 ? "液を移す" : "刺激前の液を移す"]];
    });
    button(ui, "はじめから", () => reset(), false);
    note(
      root,
      "心臓Aの迷走神経を刺激すると、神経の末端から拍動をおそくする<strong>物質（アセチルコリン）</strong>が放出されて液に溶ける。その液を加えると、神経のない心臓Bの拍動もおそくなる。電気の信号が液を伝わったのではなく、<strong>神経が化学物質を出して器官にはたらきかける</strong>ことがわかる。交感神経では拍動を速くする物質（ノルアドレナリン）が出る。刺激する前の液を移しても、心臓Bは変わらない（対照）。拍動数はモデルの値。",
    );

    function reset() {
      Object.assign(st, { t: 0, stim: 0, sA: 0, sB: 0, rateA: BASE, rateB: BASE, hist: [], log: [], moved: 0 });
    }

    const anim = loop(root, (dt) => {
      if (dt > 0) {
        st.t += dt;
        const n = NERVES[st.nerve];
        if (st.stim > 0) {
          st.stim = Math.max(0, st.stim - dt);
          st.sA = Math.min(1, st.sA + dt * 0.3);
        }
        st.sA -= (st.sA / 40) * dt;
        st.sB -= (st.sB / 40) * dt;
        const targetA = BASE * (1 + n.sign * 0.5 * st.sA) * (st.stim > 0 ? 1 + n.sign * 0.15 : 1);
        const targetB = BASE * (1 + NERVES[st.kindB].sign * 0.5 * st.sB);
        st.rateA += (targetA - st.rateA) * clamp(dt * 1.5, 0, 1);
        st.rateB += (targetB - st.rateB) * clamp(dt * 1.5, 0, 1);
        st.phA += (dt * st.rateA) / 60;
        st.phB += (dt * st.rateB) / 60;
        st.moved = Math.max(0, st.moved - dt);
        st.hist.push([st.t, st.rateA, st.rateB]);
        while (st.hist.length && st.hist[0][0] < st.t - WINDOW) st.hist.shift();
      }
      draw();
    });

    function heartAt(cx, cy, ph, label) {
      const pump = Math.max(0, 1 - (ph % 1) * 5);
      const k = 1 - 0.12 * pump;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(k, k);
      ctx.fillStyle = "#e9a093";
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 36);
      ctx.bezierCurveTo(-46, 4, -40, -32, -12, -28);
      ctx.bezierCurveTo(-4, -27, 0, -22, 0, -18);
      ctx.bezierCurveTo(0, -22, 4, -27, 12, -28);
      ctx.bezierCurveTo(40, -32, 46, 4, 0, 36);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      text(ctx, label, cx, cy + 6, { size: 14, bold: true, align: "center", color: "#fff" });
    }

    function beaker(x, y, w, h, s, color) {
      ctx.fillStyle = "#e3f1f8";
      ctx.fillRect(x, y + 20, w, h - 20);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w, y);
      ctx.stroke();
      // 液に溶けた物質（粒の数＝量）
      const n = Math.round(s * 40);
      ctx.fillStyle = color;
      for (let i = 0; i < n; i++) {
        const px = x + 10 + ((i * 37) % (w - 20));
        const py = y + 30 + ((i * 53) % (h - 40));
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (title) text(ctx, title, 14, 20, { size: 13, bold: true, color: COLORS.purple });
      const n = NERVES[st.nerve];
      const nb = NERVES[st.kindB];
      // 心臓A
      beaker(60, 50, 220, 150, st.sA, n.color);
      heartAt(170, 130, st.phA, "A");
      // 神経と刺激装置
      ctx.strokeStyle = st.stim > 0 ? COLORS.orange : COLORS.ink;
      ctx.lineWidth = st.stim > 0 ? 3.5 : 2;
      ctx.beginPath();
      ctx.moveTo(150, 110);
      ctx.quadraticCurveTo(100, 60, 40, 46);
      ctx.stroke();
      roundRect(ctx, 6, 30, 60, 30, 6);
      ctx.fillStyle = st.stim > 0 ? "#fde2bf" : "#f1f4f2";
      ctx.fill();
      text(ctx, "刺激", 36, 50, { size: 12, align: "center", bold: true });
      text(ctx, n.label, 96, 44, { size: 12, color: n.color, bold: true });
      if (st.stim > 0) text(ctx, "刺激中", 36, 76, { size: 12, align: "center", color: COLORS.orange, bold: true });
      text(ctx, `心臓A：${Math.round(st.rateA)} 回/分`, 170, 224, { size: 14, align: "center", bold: true });
      if (st.sA > 0.05) text(ctx, `液に${n.substance}`, 170, 244, { size: 12, align: "center", color: n.color });
      // 心臓B
      beaker(470, 50, 220, 150, st.sB, nb.color);
      heartAt(580, 130, st.phB, "B");
      text(ctx, "神経を取り除いた心臓", 580, 44, { size: 12, align: "center", color: COLORS.muted });
      text(ctx, `心臓B：${Math.round(st.rateB)} 回/分`, 580, 224, { size: 14, align: "center", bold: true });
      if (st.sB > 0.05) text(ctx, `加えた液に${nb.substance}`, 580, 244, { size: 12, align: "center", color: nb.color });
      // 液を移す
      arrow(ctx, 300, 110, 450, 110, { color: st.moved > 0 ? COLORS.purple : COLORS.line, width: st.moved > 0 ? 5 : 2, head: 12 });
      text(ctx, "Aの液をBへ", 375, 100, { size: 12, align: "center", color: COLORS.purple });

      // グラフ
      const t0 = Math.max(0, st.t - WINDOW);
      const box = { x: 70, y: 290, w: 660, h: 110 };
      const { px, py } = axes(ctx, box, {
        xMin: t0,
        xMax: t0 + WINDOW,
        yMin: 20,
        yMax: 100,
        xLabel: "時間（秒）",
        yLabel: "拍動数（回/分）",
        yTicks: [20, 60, 100],
        xTicks: [0, 10, 20, 30, 40, 50, 60].map((k) => Math.ceil(t0 / 10) * 10 + k).filter((k) => k <= t0 + WINDOW),
      });
      plotLine(
        ctx,
        st.hist.map((h) => [h[0], h[1]]),
        px,
        py,
        { color: COLORS.red, width: 2.5 },
      );
      plotLine(
        ctx,
        st.hist.map((h) => [h[0], h[2]]),
        px,
        py,
        { color: COLORS.blue, width: 2.5 },
      );
      for (const [lt, lab] of st.log) {
        if (lt < t0) continue;
        ctx.strokeStyle = COLORS.muted;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(px(lt), box.y);
        ctx.lineTo(px(lt), box.y + box.h);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, lab, px(lt) + 3, box.y + 12, { size: 12, color: COLORS.muted });
      }
      text(ctx, "心臓A", box.x + box.w - 110, box.y - 8, { size: 12, bold: true, color: COLORS.red });
      text(ctx, "心臓B", box.x + box.w - 50, box.y - 8, { size: 12, bold: true, color: COLORS.blue });
    }

    return { destroy: () => anim.stop() };
  },
};

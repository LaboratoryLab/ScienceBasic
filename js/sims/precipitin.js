// 寒天ゲルの中の抗原抗体反応：2つの穴から広がった抗原と抗体が、ちょうどよい比で出会ったところに沈降線ができる
import { createCanvas, controls, slider, select, button, note, loop, text, axes, plotLine, roundRect, COLORS, clamp } from "./lib.js";

const LAMBDA = 0.35; // 濃度が 1/e になる距離（穴の間の長さに対する割合）
// 抗原の穴からの距離（0〜1）。両方の濃度 A·e^(−x/λ) と B·e^(−(1−x)/λ) が等しくなる位置
export const linePos = (A, B) => clamp(0.5 + (LAMBDA / 2) * Math.log(A / B), 0.08, 0.92);

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 440, "寒天ゲルの2つの穴から抗原と抗体が広がり、沈降線ができるようす");
    const ui = controls(root);
    const st = { A: 1, B: 1, kind: "P", t: 0 };
    const reset = () => (st.t = 0);
    slider(ui, { label: "抗原の濃度", min: 1, max: 8, value: st.A, format: (v) => `${v}（相対値）`, onInput: (v) => ((st.A = v), reset()) });
    slider(ui, { label: "抗体の濃度", min: 1, max: 8, value: st.B, format: (v) => `${v}（相対値）`, onInput: (v) => ((st.B = v), reset()) });
    select(ui, {
      label: "左の穴に入れる抗原",
      value: st.kind,
      options: [
        { value: "P", label: "タンパク質 P（抗体 P のもとになった抗原）" },
        { value: "Q", label: "タンパク質 Q（P と構造がまったく異なる）" },
        { value: "PQ", label: "P と Q を混ぜたもの" },
      ],
      onChange: (v) => ((st.kind = v), reset()),
    });
    button(ui, "はじめから", reset, false);
    note(
      root,
      "抗原と抗体は穴から寒天の中へ広がり、穴に近いほど濃い。両者が<strong>ちょうどよい量の比</strong>で出会ったところだけで大きなかたまりになって沈殿し、白い線（沈降線）になる。抗原を濃くすると線は抗体の穴の側へ、抗体を濃くすると抗原の穴の側へ移る。抗体は結合する抗原が決まっている（特異性）ので、Q だけでは線ができない。広がり方はモデル。",
    );
    const anim = loop(root, (dt) => {
      st.t = Math.min(1, st.t + dt * 0.12);
      draw();
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      // 上：ペトリ皿（上から見た図）
      const gx = 120,
        gy = 30,
        gw = 480,
        gh = 170;
      const xa = gx + 70,
        xb = gx + gw - 70,
        yc = gy + gh / 2,
        L = xb - xa;
      ctx.fillStyle = "#f3efe0";
      roundRect(ctx, gx, gy, gw, gh, 20);
      ctx.fill();
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const R = L * 1.15 * Math.sqrt(st.t);
      const halo = (x, col, a) => {
        if (R < 2) return;
        const g = ctx.createRadialGradient(x, yc, 10, x, yc, R);
        g.addColorStop(0, `rgba(${col},${0.35 * a})`);
        g.addColorStop(1, `rgba(${col},0)`);
        ctx.save();
        roundRect(ctx, gx, gy, gw, gh, 20);
        ctx.clip();
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, yc, R, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      halo(xa, "224,138,30", Math.min(1, 0.4 + st.A / 8));
      halo(xb, "47,111,179", Math.min(1, 0.4 + st.B / 8));
      // 沈降線
      const binds = st.kind !== "Q";
      const Aeff = st.A;
      const xl = linePos(Aeff, st.B);
      const xLine = xa + xl * L;
      const reach = Math.max(xLine - xa, xb - xLine);
      const op = binds ? clamp((R - reach) / (L * 0.35), 0, 1) : 0;
      if (op > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${op})`;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(xLine, yc - 55);
        ctx.quadraticCurveTo(xLine + (xl < 0.5 ? -10 : 10), yc, xLine, yc + 55);
        ctx.stroke();
        ctx.strokeStyle = `rgba(120,120,120,${op * 0.6})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      for (const [x, c, lab] of [
        [xa, COLORS.orange, st.kind === "P" ? "抗原 P" : st.kind === "Q" ? "抗原 Q" : "P ＋ Q"],
        [xb, COLORS.blue, "抗体 P"],
      ]) {
        ctx.fillStyle = "#fff";
        ctx.strokeStyle = c;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, yc, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        text(ctx, lab, x, yc + 40, { size: 13, align: "center", bold: true, color: c });
      }
      text(ctx, st.t < 1 ? `経過：${Math.round(st.t * 24)} 時間` : "経過：24 時間", gx + gw - 10, gy - 8, { size: 12, align: "right", color: COLORS.muted });
      // 下：穴を結ぶ線にそった濃度
      const box = { x: gx, y: 250, w: gw, h: 120 };
      const { px, py } = axes(ctx, box, { xMin: 0, xMax: 1, yMin: 0, yMax: 8, xLabel: "抗原の穴 → 抗体の穴", yLabel: "濃度（相対値）", yTicks: [0, 4, 8] });
      const k = Math.min(1, st.t * 1.6);
      const ptsA = Array.from({ length: 101 }, (_, i) => [i / 100, k * st.A * Math.exp(-i / 100 / LAMBDA)]);
      const ptsB = Array.from({ length: 101 }, (_, i) => [i / 100, k * st.B * Math.exp(-(1 - i / 100) / LAMBDA)]);
      plotLine(ctx, ptsA, px, py, { color: COLORS.orange });
      plotLine(ctx, ptsB, px, py, { color: COLORS.blue });
      if (binds) {
        ctx.strokeStyle = COLORS.muted;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(px(xl), box.y);
        ctx.lineTo(px(xl), box.y + box.h);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, "ちょうどよい比", px(xl), box.y - 4, { size: 12, align: "center", color: COLORS.muted });
      }
      text(ctx, "抗原", box.x + 8, box.y + 16, { size: 12, color: COLORS.orange, bold: true });
      text(ctx, "抗体", box.x + box.w - 8, box.y + 16, { size: 12, color: COLORS.blue, bold: true, align: "right" });
      const msg = !binds
        ? "抗体 P は Q と結合しないので、沈降線はできない"
        : op < 1
          ? "抗原と抗体が広がっている途中"
          : `沈降線は抗原の穴から ${Math.round(xl * 100)}％ の位置にできた`;
      text(ctx, msg, W / 2, H - 12, { size: 14, align: "center", bold: true, color: COLORS.purple });
    }
    return { destroy: () => anim.stop() };
  },
};

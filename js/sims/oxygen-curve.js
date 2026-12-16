// ヘモグロビンの酸素解離曲線：肺胞で酸素を受け取り、組織で渡す
import { createCanvas, controls, slider, select, button, note, loop, text, axes, plotLine, roundRect, COLORS } from "./lib.js";

export const P50 = { low: 27, high: 36 }; // CO₂分圧が低い（肺胞）／高い（組織）ときの半飽和の酸素分圧
export const sat = (p, co2 = "low") => {
  const n = 2.8;
  return (100 * Math.pow(p, n)) / (Math.pow(p, n) + Math.pow(P50[co2], n));
};
// 肺胞で酸素ヘモグロビンになっていたもののうち、組織で酸素を離した割合（％）
export function release(pLung, pTissue, tissueCO2 = "high") {
  const a = sat(pLung, "low");
  const b = sat(pTissue, tissueCO2);
  return { a, b, r: (100 * (a - b)) / a };
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "酸素解離曲線と、肺胞と組織での酸素ヘモグロビンの割合");
    const ui = controls(root);
    const st = { pl: 100, pt: 30, co2: "high", t: 0 };
    slider(ui, { label: "肺胞の酸素分圧", min: 50, max: 110, value: st.pl, format: (v) => `${v} mmHg`, onInput: (v) => (st.pl = v) });
    slider(ui, { label: "組織の酸素分圧", min: 10, max: 60, value: st.pt, format: (v) => `${v} mmHg`, onInput: (v) => (st.pt = v) });
    select(ui, {
      label: "組織の二酸化炭素分圧",
      value: st.co2,
      options: [
        { value: "high", label: "高い（ふつうの組織・運動中の筋肉）" },
        { value: "low", label: "低い（肺胞と同じ）" },
      ],
      onChange: (v) => (st.co2 = v),
    });
    button(ui, "はじめから", () => (st.t = 0), false);
    note(
      root,
      "ヘモグロビンは、酸素分圧が高い肺胞で酸素と結合して<strong>酸素ヘモグロビン</strong>になり、酸素分圧が低い組織で酸素を離す。二酸化炭素分圧が高いと曲線は右にずれ、同じ酸素分圧でも酸素を離しやすくなる。組織で離した割合（％）＝（肺胞での割合 − 組織での割合）÷ 肺胞での割合 × 100。曲線の形はモデル。",
    );
    const anim = loop(root, (dt) => {
      st.t = (st.t + dt * 0.25) % 1;
      draw();
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const box = { x: 60, y: 40, w: 380, h: 280 };
      const { px, py } = axes(ctx, box, { xMin: 0, xMax: 110, yMin: 0, yMax: 100, xLabel: "酸素分圧（mmHg）", yLabel: "酸素ヘモグロビンの割合（％）", xTicks: [0, 20, 40, 60, 80, 100], yTicks: [0, 20, 40, 60, 80, 100] });
      const pts = (c) => Array.from({ length: 111 }, (_, p) => [p, sat(p, c)]);
      plotLine(ctx, pts("low"), px, py, { color: COLORS.red });
      plotLine(ctx, pts("high"), px, py, { color: COLORS.blue, dash: [6, 4] });
      text(ctx, "CO₂分圧 低", px(70), py(sat(70, "low")) - 10, { size: 12, color: COLORS.red, align: "right" });
      text(ctx, "CO₂分圧 高", px(62), py(sat(62, "high")) + 22, { size: 12, color: COLORS.blue });
      const r = release(st.pl, st.pt, st.co2);
      const dot = (x, y, c) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(px(x), py(y), 6, 0, Math.PI * 2);
        ctx.fill();
      };
      dot(st.pl, r.a, COLORS.red);
      dot(st.pt, r.b, st.co2 === "high" ? COLORS.blue : COLORS.red);
      // 右側：赤血球の行き来
      const x0 = 470;
      ctx.fillStyle = "#fde3e0";
      roundRect(ctx, x0, 50, 100, 60, 8);
      ctx.fill();
      text(ctx, "肺胞", x0 + 50, 86, { size: 14, align: "center", bold: true });
      ctx.fillStyle = "#e3ecf7";
      roundRect(ctx, x0 + 120, 230, 100, 60, 8);
      ctx.fill();
      text(ctx, "組織", x0 + 170, 266, { size: 14, align: "center", bold: true });
      const go = st.t < 0.5;
      const f = go ? st.t * 2 : (1 - st.t) * 2;
      const cx = x0 + 50 + f * 120,
        cy = 120 + f * 100;
      const s = go ? r.a + (r.b - r.a) * f : r.b + (r.a - r.b) * (1 - f);
      ctx.fillStyle = `rgb(${120 + s * 1.2}, ${40}, ${60 + (100 - s) * 0.8})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 22, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `肺胞：${r.a.toFixed(0)}％`, x0, 330, { size: 14 });
      text(ctx, `組織：${r.b.toFixed(0)}％`, x0, 352, { size: 14 });
      text(ctx, `組織で酸素を離した割合：${r.r.toFixed(0)}％`, x0 - 20, 384, { size: 14, bold: true, color: COLORS.purple });
    }
    return { destroy: () => anim.stop() };
  },
};

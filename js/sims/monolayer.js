// ステアリン酸の単分子膜からアボガドロ定数を求める
import { createCanvas, controls, slider, select, button, note, loop, text, COLORS } from "./lib.js";

export const NA = 6.02e23;
export const SECTIONS = {
  s22: { label: "2.2×10⁻¹⁵ cm²", s: 2.2e-15 },
  s20: { label: "2.0×10⁻¹⁵ cm²", s: 2.0e-15 },
};
// 溶液 C [mol/L] を v [mL] 落としたときにできる単分子膜の面積 [cm²]
export const filmArea = (C, v, s) => ((C * v) / 1000) * NA * s;
// 測った面積から求めるアボガドロ定数 N = 1000X / (C v s)
export const avogadro = (X, C, v, s) => (1000 * X) / (C * v * s);

const fmtE = (x, d = 2) => {
  const e = Math.floor(Math.log10(Math.abs(x)));
  return `${(x / 10 ** e).toFixed(d)}×10^${e}`;
};
const sup = (s) => s.replace(/\^(-?\d+)/, (_, n) => [...n].map((c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"["0123456789".indexOf(c)] || "⁻").join(""));

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "ステアリン酸のヘキサン溶液を水面に落とし、単分子膜が広がる様子と計算");
    const ui = controls(root);
    const st = { C: 5.0e-4, v: 0.05, sec: "s22", t: 0 };
    slider(ui, { label: "溶液の濃度 C", min: 1, max: 10, step: 0.5, value: 5, format: (v) => `${v.toFixed(1)}×10⁻⁴ mol/L`, onInput: (v) => ((st.C = v * 1e-4), (st.t = 0)) });
    slider(ui, { label: "滴下した体積 v", min: 0.01, max: 0.1, step: 0.01, value: st.v, format: (v) => `${v.toFixed(2)} mL`, onInput: (v) => ((st.v = v), (st.t = 0)) });
    select(ui, {
      label: "1分子の断面積 s",
      value: st.sec,
      options: Object.entries(SECTIONS).map(([value, o]) => ({ value, label: o.label })),
      onChange: (v) => ((st.sec = v), (st.t = 0)),
    });
    button(ui, "はじめから", () => (st.t = 0), false);
    note(
      root,
      "ステアリン酸 C<sub>17</sub>H<sub>35</sub>COOH は、水になじむ部分（−COOH）を水側、なじみにくい部分（C<sub>17</sub>H<sub>35</sub>−）を空気側に向けて、水面にすき間なく1層に並ぶ（<strong>単分子膜</strong>）。ヘキサンは蒸発する。落とした分子の数＝C×v/1000×N（mol→個）と、膜の分子の数＝X/s が等しいので、<strong>N＝1000X/(Cvs)</strong>。",
    );
    const anim = loop(root, (dt) => {
      st.t = Math.min(6, st.t + dt);
      draw();
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const s = SECTIONS[st.sec].s;
      const X = filmArea(st.C, st.v, s);
      const prog = Math.min(1, st.t / 4);
      // 水槽（上から見た図）
      const cx = 200,
        cy = 200;
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(40, 60, 320, 280);
      ctx.strokeStyle = COLORS.line;
      ctx.strokeRect(40, 60, 320, 280);
      text(ctx, "水面（上から見た図）", 40, 50, { size: 13, bold: true });
      // 膜の半径：面積に比例（表示用に 60 cm² で半径130）
      const R = Math.sqrt(X / 60) * 130 * Math.sqrt(prog);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(R, 138), 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "#f4efe0";
      ctx.fillRect(40, 60, 320, 280);
      // 六角形の並び（分子1個のつもり）
      ctx.strokeStyle = "rgba(120, 100, 60, 0.45)";
      ctx.lineWidth = 1;
      const r = 7;
      for (let y = 60; y < 340; y += r * 1.5) {
        const off = Math.round((y - 60) / (r * 1.5)) % 2 ? r * 0.87 : 0;
        for (let x = 40 + off; x < 360; x += r * 1.74) {
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = Math.PI / 6 + (k * Math.PI) / 3;
            ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.restore();
      if (st.t < 0.6) {
        ctx.fillStyle = COLORS.blue;
        ctx.beginPath();
        ctx.arc(cx, 60 + (cy - 60) * (st.t / 0.6), 6, 0, Math.PI * 2);
        ctx.fill();
      }
      if (R > 138) text(ctx, "（水槽からはみ出すほど大きい）", 200, 356, { size: 11, align: "center", color: COLORS.red });

      // 横から見た図
      const sx = 400;
      text(ctx, "横から見た図（分子の向き）", sx, 50, { size: 13, bold: true });
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(sx, 120, 300, 40);
      for (let i = 0; i < 12; i++) {
        const x = sx + 14 + i * 24;
        ctx.strokeStyle = "#8a7a50";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x, 118);
        ctx.lineTo(x, 78);
        ctx.stroke();
        ctx.fillStyle = COLORS.red;
        ctx.beginPath();
        ctx.arc(x, 121, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      text(ctx, "C₁₇H₃₅−（空気側）", sx + 300, 74, { size: 11, align: "right", color: COLORS.muted });
      text(ctx, "−COOH（水側）", sx + 300, 176, { size: 11, align: "right", color: COLORS.red });

      // 計算
      if (st.t >= 4) {
        const n = (st.C * st.v) / 1000;
        const lines = [
          `落としたステアリン酸：${sup(fmtE(n))} mol`,
          `膜の面積 X ＝ ${X.toFixed(1)} cm²（測定値）`,
          `膜の分子の数 ＝ X ÷ s ＝ ${sup(fmtE(X / s))} 個`,
          `N ＝ 1000X ÷ (Cvs) ＝ ${sup(fmtE(avogadro(X, st.C, st.v, s)))} /mol`,
        ];
        lines.forEach((l, i) => text(ctx, l, sx, 220 + i * 26, { size: 13, bold: i === 3, color: i === 3 ? COLORS.green : COLORS.ink }));
        text(ctx, "濃度や体積を2倍にすると、面積 X も2倍になる", sx, 340, { size: 12, color: COLORS.muted });
      } else text(ctx, "膜が広がっている…", sx, 220, { size: 13, color: COLORS.muted });
    }
    return { destroy: () => anim.stop() };
  },
};

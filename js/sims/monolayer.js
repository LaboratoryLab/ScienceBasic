// ステアリン酸の単分子膜：膜の面積からアボガドロ定数、または分子1個の面積を求める
import { createCanvas, controls, slider, select, note, loop, text, COLORS } from "./lib.js";

export const NA = 6.0e23; // このシミュレーションの「真の値」
export const MW = 284; // ステアリン酸 C₁₇H₃₅COOH の分子量
// 溶液 C [mol/L] を v [mL] 落としたときにできる単分子膜の面積 [cm²]
export const filmArea = (C, v, s) => ((C * v) / 1000) * NA * s;
// 測った面積から求めるアボガドロ定数 N = 1000X / (C v s)
export const avogadro = (X, C, v, s) => (1000 * X) / (C * v * s);
// 測った面積から求める分子1個の面積 s = 1000X / (C v N)
export const section = (X, C, v, N) => (1000 * X) / (C * v * N);

export const ERRORS = {
  none: { label: "なし（理想どおり）" },
  gap: { label: "膜の分子の間にすき間がある", k: 1.2 },
  residue: { label: "ピペットの先に溶液が残る", k: 0.8 },
};

const SCENES = {
  "monolayer-01": [
    {
      label: "問1〜3 0.142 g を 1.00 L に、v ＝ 0.050 mL、s ＝ 2.2×10⁻¹⁵ cm²",
      find: "N",
      mass: 0.142,
      vol: 1000,
      drop: "vol",
      v: 0.05,
      s: 2.2,
      err: "none",
    },
    { label: "問5 膜の分子の間にすき間があったら", find: "N", mass: 0.142, vol: 1000, drop: "vol", v: 0.05, s: 2.2, err: "gap" },
  ],
  "monolayer-01-p": [
    {
      label: "問1〜3 0.0710 g を 250 mL に、1.00 mL ＝ 40 滴の 2 滴",
      find: "s",
      mass: 0.071,
      vol: 250,
      drop: "drops",
      per: 40,
      n: 2,
      s: 2.1,
      err: "none",
    },
    { label: "問5 ピペットの先に溶液が残ったら", find: "s", mass: 0.071, vol: 250, drop: "drops", per: 40, n: 2, s: 2.1, err: "residue" },
  ],
};
export const PRESETS = Object.keys(SCENES);

const SUPS = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
// 有効数字 2 けたの指数表示（例 5.0×10⁻⁴）
export function sci(x) {
  if (!(x > 0)) return "0";
  let e = Math.floor(Math.log10(x));
  let m = x / 10 ** e;
  if (m >= 9.95) {
    m /= 10;
    e += 1;
  }
  return `${m.toFixed(1)}×10${[...String(e)].map((c) => SUPS[c]).join("")}`;
}

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 480, "ステアリン酸の単分子膜の面積から、アボガドロ定数または分子1個の面積を求める計算");
    const scenes = SCENES[preset] || null;
    const st = { find: "N", mass: 0.142, vol: 1000, drop: "vol", v: 0.05, per: 40, n: 2, s: 2.2, err: "none", scene: 0 };
    const ui = controls(root);
    if (scenes)
      select(ui, {
        label: "問題の場面",
        value: "0",
        options: scenes.map((s, i) => ({ value: String(i), label: s.label })),
        onChange: (v) => applyScene(Number(v)),
      });
    const holder = document.createElement("div");
    holder.className = "sim-controls-inner";
    ui.appendChild(holder);
    note(
      root,
      "ステアリン酸 C<sub>17</sub>H<sub>35</sub>COOH（分子量 284）は、水になじむ −COOH を水側、なじみにくい C<sub>17</sub>H<sub>35</sub>− を空気側に向けて、水面にすき間なく1層に並ぶ（<strong>単分子膜</strong>）。ヘキサンはステアリン酸をよく溶かし、水と混じらず、すぐ蒸発する。落とした分子の数 ＝ C × v ÷ 1000 × N<sub>A</sub> と、膜の分子の数 ＝ X ÷ s が等しい。このシミュレーションでは、真の値を N<sub>A</sub> ＝ 6.0×10<sup>23</sup> /mol と「s」の値にして膜の面積 X をつくり、X を測定値として計算する。",
    );

    function applyScene(i) {
      Object.assign(st, scenes[i], { scene: i });
      build();
    }
    function build() {
      holder.innerHTML = "";
      select(holder, {
        label: "求めるもの",
        value: st.find,
        options: [
          { value: "N", label: "アボガドロ定数 NA（s が与えられる）" },
          { value: "s", label: "分子1個の面積 s（NA ＝ 6.0×10²³）" },
        ],
        onChange: (v) => {
          st.find = v;
          build();
        },
      });
      slider(holder, {
        label: "ステアリン酸の質量",
        min: 0.01,
        max: 0.3,
        step: 0.0001,
        value: st.mass,
        format: (v) => `${v < 0.1 ? v.toFixed(4) : v.toFixed(3)} g`,
        onInput: (v) => (st.mass = v),
      });
      select(holder, {
        label: "ヘキサン溶液の体積",
        value: String(st.vol),
        options: [100, 250, 500, 1000].map((v) => ({ value: String(v), label: v === 1000 ? "1.00 L" : `${v} mL` })),
        onChange: (v) => (st.vol = Number(v)),
      });
      select(holder, {
        label: "滴下する量",
        value: st.drop,
        options: [
          { value: "vol", label: "体積 v で決める" },
          { value: "drops", label: "滴数で数える" },
        ],
        onChange: (v) => {
          st.drop = v;
          build();
        },
      });
      if (st.drop === "vol") {
        slider(holder, {
          label: "滴下した体積 v",
          min: 0.01,
          max: 0.1,
          step: 0.005,
          value: st.v,
          format: (v) => `${v.toFixed(3)} mL`,
          onInput: (v) => (st.v = v),
        });
      } else {
        slider(holder, {
          label: "1.00 mL が何滴か",
          min: 20,
          max: 60,
          step: 1,
          value: st.per,
          format: (v) => `${v} 滴`,
          onInput: (v) => (st.per = v),
        });
        slider(holder, {
          label: "落とした滴数",
          min: 1,
          max: 10,
          step: 1,
          value: st.n,
          format: (v) => `${v} 滴`,
          onInput: (v) => (st.n = v),
        });
      }
      slider(holder, {
        label: st.find === "N" ? "分子1個の面積 s（与えられた値）" : "分子1個の面積 s（実際の値）",
        min: 1.5,
        max: 3,
        step: 0.1,
        value: st.s,
        format: (v) => `${v.toFixed(1)}×10⁻¹⁵ cm²`,
        onInput: (v) => (st.s = v),
      });
      select(holder, {
        label: "実験のまちがい",
        value: st.err,
        options: Object.entries(ERRORS).map(([value, e]) => ({ value, label: e.label })),
        onChange: (v) => (st.err = v),
      });
    }
    if (scenes) applyScene(0);
    else build();

    const anim = loop(root, () => draw());

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const C = st.mass / MW / (st.vol / 1000);
      const v = st.drop === "vol" ? st.v : (st.n * 1) / st.per;
      const s = st.s * 1e-15;
      const e = ERRORS[st.err];
      const vReal = st.err === "residue" ? v * e.k : v;
      const X = filmArea(C, vReal, s) * (st.err === "gap" ? e.k : 1);
      const nMol = (C * v) / 1000;
      if (scenes) {
        const lab = preset.endsWith("-p") ? "問題演習の条件" : "授業用の条件";
        text(ctx, `${lab}：${scenes[st.scene].label}`, 20, 22, { size: 13, bold: true, color: COLORS.green });
      }

      // ---- 上から見た図 ----
      const tank = { x: 20, y: 58, w: 280, h: 230 };
      text(ctx, "水面（上から見た図）", tank.x, 48, { size: 13, bold: true });
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(tank.x, tank.y, tank.w, tank.h);
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      ctx.strokeRect(tank.x, tank.y, tank.w, tank.h);
      const cx = tank.x + tank.w / 2;
      const cy = tank.y + tank.h / 2;
      const R = Math.sqrt(X / 100) * 100; // 100 cm² を半径 100 px で描く
      const Rd = Math.min(R, 112);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, Rd, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = st.err === "gap" ? "#ecf4ec" : "#f4efe0";
      ctx.fillRect(tank.x, tank.y, tank.w, tank.h);
      ctx.strokeStyle = "rgba(120, 100, 60, 0.5)";
      ctx.fillStyle = "#f4efe0";
      const r = 7;
      const rr = st.err === "gap" ? r * 0.72 : r;
      for (let y = tank.y; y < tank.y + tank.h + r; y += r * 1.5) {
        const off = Math.round((y - tank.y) / (r * 1.5)) % 2 ? r * 0.87 : 0;
        for (let x = tank.x + off; x < tank.x + tank.w + r; x += r * 1.74) {
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = Math.PI / 6 + (k * Math.PI) / 3;
            ctx.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a));
          }
          ctx.closePath();
          if (st.err === "gap") ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
      ctx.strokeStyle = COLORS.orange;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, Rd, 0, Math.PI * 2);
      ctx.stroke();
      text(ctx, `膜の面積 X ＝ ${X < 100 ? X.toFixed(0) : X.toPrecision(3)} cm²（測定値）`, tank.x, tank.y + tank.h + 22, {
        size: 14,
        bold: true,
        color: COLORS.orange,
      });
      if (R > 112) text(ctx, "（図の水槽より大きく広がる）", tank.x, tank.y + tank.h + 40, { size: 12, color: COLORS.red });

      // ---- 横から見た図 ----
      const sx = 340;
      text(ctx, "横から見た図（分子の向き）", sx, 48, { size: 13, bold: true });
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(sx, 120, 400, 40);
      text(ctx, "水", sx + 390, 148, { size: 12, color: COLORS.blue, align: "right" });
      const gapX = st.err === "gap" ? 30 : 22;
      for (let i = 0; i < 14; i++) {
        const x = sx + 16 + i * gapX;
        if (x > sx + 330) break;
        ctx.strokeStyle = "#8a7a50";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x, 116);
        ctx.lineTo(x, 76);
        ctx.stroke();
        ctx.fillStyle = COLORS.red;
        ctx.beginPath();
        ctx.arc(x, 120, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      text(ctx, "C₁₇H₃₅−（なじみにくい部分）→ 空気側", sx, 68, { size: 12, color: COLORS.muted });
      text(ctx, "−COOH（なじむ部分）→ 水側", sx, 178, { size: 12, color: COLORS.red });

      // ---- まちがいの説明 ----
      if (st.err === "gap") {
        text(ctx, "すき間があると、同じ分子の数でも膜が広くなる", sx, 214, { size: 13, color: COLORS.red, bold: true });
        text(ctx, "→ X が大きく測られる（ここでは 1.2 倍）", sx, 234, { size: 13, color: COLORS.red });
      } else if (st.err === "residue") {
        text(ctx, "実際に落ちたのは v より少ない（ここでは 0.8 倍）", sx, 214, { size: 13, color: COLORS.red, bold: true });
        text(ctx, "→ 分子が少ないので X が小さくなるが、計算は v のまま", sx, 234, { size: 13, color: COLORS.red });
      }

      // ---- 計算 ----
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(20, 326);
      ctx.lineTo(W - 20, 326);
      ctx.stroke();
      const mStr = st.mass < 0.1 ? st.mass.toFixed(4) : st.mass.toFixed(3);
      const volStr = st.vol === 1000 ? "1.00" : (st.vol / 1000).toFixed(3);
      const L = [];
      L.push({ s: `C ＝ ${mStr} ÷ 284 ÷ ${volStr} L ＝ ${sci(st.mass / MW)} mol ÷ ${volStr} L ＝ ${sci(C)} mol/L` });
      if (st.drop === "drops") L.push({ s: `v ＝ ${st.n} 滴 × (1.00 ÷ ${st.per}) mL ＝ ${v.toFixed(3)} mL` });
      L.push({ s: `落とした物質量 ＝ C × v ÷ 1000 ＝ ${sci(C)} × ${v.toFixed(3)} ÷ 1000 ＝ ${sci(nMol)} mol` });
      let result;
      let truth;
      if (st.find === "N") {
        const cnt = X / s;
        result = avogadro(X, C, v, s);
        truth = NA;
        L.push({ s: `膜の分子の数 ＝ X ÷ s ＝ ${X.toFixed(0)} ÷ ${sci(s)} ＝ ${sci(cnt)} 個` });
        L.push({ s: `アボガドロ定数 NA ＝ ${sci(cnt)} ÷ ${sci(nMol)} ＝ 1000X ÷ (C v s) ＝ ${sci(result)} /mol`, c: COLORS.red, b: true });
      } else {
        const cnt = nMol * NA;
        result = section(X, C, v, NA);
        truth = s;
        L.push({ s: `分子の数 ＝ ${sci(nMol)} × 6.0×10²³ ＝ ${sci(cnt)} 個` });
        L.push({
          s: `s ＝ X ÷ 分子の数 ＝ ${X.toFixed(0)} ÷ ${sci(cnt)} ＝ 1000X ÷ (C v NA) ＝ ${sci(result)} cm²`,
          c: COLORS.red,
          b: true,
        });
      }
      if (st.err !== "none") {
        const big = result > truth;
        L.push({ s: `真の値 ${sci(truth)} より ${big ? "大きくなる" : "小さくなる"}`, c: COLORS.red, b: true });
      }
      L.forEach((l, i) => text(ctx, l.s, 20, 350 + i * 24, { size: 14, color: l.c || COLORS.ink, bold: !!l.b }));
    }
    return { destroy: () => anim.stop() };
  },
};

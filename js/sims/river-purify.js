// 川と湖の環境：森林の伐採による土砂の流出、生活排水の自然浄化、湖の富栄養化
import { createCanvas, controls, select, slider, note, loop, text, axes, plotLine, arrow, rng, clamp, COLORS } from "./lib.js";

export function interp(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return pts[pts.length - 1][1];
}

// ---------- 伐採と川底（授業用の問題の表） ----------
export const CUT = {
  years: [0, 2, 4, 6],
  sand: [15, 40, 65, 70],
  F: [100, 70, 30, 25],
  G: [20, 45, 80, 85],
};
// 6年目から斜面に植林したときの砂の割合（モデル）
export const REPLANT = [
  [6, 70],
  [8, 62],
  [10, 42],
  [12, 26],
  [14, 18],
];
const pairs = (k) => CUT.years.map((y, i) => [y, CUT[k][i]]);
// 魚の数は川底の砂の割合で決まるとした（表の砂の割合と個体数の組を使う）
const bySand = (k) => CUT.sand.map((s, i) => [s, CUT[k][i]]).sort((a, b) => a[0] - b[0]);
export function cutState(year, plan) {
  const sand = plan === "plant" && year > 6 ? interp(REPLANT, year) : interp(pairs("sand"), year);
  return { sand, F: interp(bySand("F"), sand), G: interp(bySand("G"), sand) };
}

// ---------- 生活排水が流れこむ川（問題演習の表） ----------
export const SITES = [
  { label: "流入前（上流）", km: -2, org: 5, bac: 5, o2: 9, nut: 5, alg: 20 },
  { label: "流入地点", km: 0, org: 100, bac: 30, o2: 8, nut: 20, alg: 10 },
  { label: "2 km 下流", km: 2, org: 60, bac: 100, o2: 3, nut: 70, alg: 20 },
  { label: "5 km 下流", km: 5, org: 20, bac: 40, o2: 5, nut: 40, alg: 70 },
  { label: "10 km 下流", km: 10, org: 5, bac: 10, o2: 9, nut: 10, alg: 40 },
];
export const SERIES = [
  { key: "org", label: "有機物", color: "#7a5a3a" },
  { key: "bac", label: "細菌", color: COLORS.purple || "#7b5ea7" },
  { key: "nut", label: "栄養塩類", color: COLORS.orange },
  { key: "alg", label: "藻類", color: COLORS.green },
];
const EXPLAIN = [
  ["有機物が少なく、", "酸素が多いきれいな水。", "カワゲラなどがすむ。"],
  ["有機物が多く流れこむ。", "細菌はまだ増えはじめ。"],
  ["細菌が有機物を分解して", "増え、呼吸で酸素を多く", "使う → 溶存酸素が最少。", "分解で栄養塩類が増える。"],
  ["栄養塩類を吸収して", "藻類が増える。", "藻類の光合成で", "酸素がもどりはじめる。"],
  ["有機物が分解されて減り、", "酸素ももとにもどる", "（自然浄化）。", "カワゲラなどがすむ。"],
];

// ---------- 湖の富栄養化（モデル） ----------
export function lake(n) {
  const plankton = 8 + 0.9 * n;
  return { plankton, surface: 9 + 0.02 * n, bottom: clamp(9 - 0.085 * n, 0.5, 9) };
}

export const PRESETS = ["river-01", "river-01-p"];

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 440, "川や湖の様子の図と、砂の割合・魚の数、水質の変化のグラフ");
    const ui = controls(root);
    const st = { mode: preset === "river-01-p" ? "sewage" : "cut", year: 0, plan: "keep", site: 2, n: 20 };
    const first = PRESETS.includes(preset) ? preset : null;
    select(ui, {
      label: "見るもの",
      value: st.mode,
      options: [
        { value: "cut", label: "森林の伐採と川底（土砂の流出）" },
        { value: "sewage", label: "生活排水と自然浄化" },
        { value: "lake", label: "湖の富栄養化" },
      ],
      onChange: (v) => {
        st.mode = v;
        show();
      },
    });
    const cutBox = document.createElement("span");
    ui.appendChild(cutBox);
    const yr = slider(cutBox, {
      label: "伐採後の年数",
      min: 0,
      max: 6,
      step: 1,
      value: 0,
      format: (v) => `${v} 年`,
      onInput: (v) => (st.year = v),
    });
    select(cutBox, {
      label: "6年目から",
      value: st.plan,
      options: [
        { value: "keep", label: "そのまま（表の期間）" },
        { value: "plant", label: "斜面に植林する（モデル）" },
      ],
      onChange: (v) => {
        st.plan = v;
        yr.input.max = v === "plant" ? 14 : 6;
        if (st.year > Number(yr.input.max)) {
          st.year = 6;
          yr.value = 6;
        }
      },
    });
    const sewBox = document.createElement("span");
    ui.appendChild(sewBox);
    select(sewBox, {
      label: "地点",
      value: String(st.site),
      options: SITES.map((s, i) => ({ value: String(i), label: s.label })),
      onChange: (v) => (st.site = Number(v)),
    });
    const lakeBox = document.createElement("span");
    ui.appendChild(lakeBox);
    slider(lakeBox, {
      label: "流れこむ栄養塩類（窒素・リン）",
      min: 0,
      max: 100,
      step: 5,
      value: st.n,
      format: (v) => `${v}`,
      onInput: (v) => (st.n = v),
    });
    function show() {
      cutBox.hidden = st.mode !== "cut";
      sewBox.hidden = st.mode !== "sewage";
      lakeBox.hidden = st.mode !== "lake";
    }
    show();
    note(
      root,
      "「伐採と川底」：斜面の植物がなくなると、雨で土砂が川に流れこみ、砂が川底の小石のすきまをうめる。小石のすきまに卵を産む魚Fは減り、砂の川底の小動物を食べる魚Gは増える。○は授業用の問題の表の値。植林したときの回復のしかたはモデル。「自然浄化」：川に流れこんだ有機物は、細菌などの微生物に分解される。細菌が増えると呼吸で酸素が使われ、分解でできた栄養塩類を藻類が吸収して増える。下流では水質がもとにもどる（<strong>自然浄化</strong>）。○は問題演習の表の値。流れこむ有機物が多すぎると、自然浄化が追いつかない。「富栄養化」：栄養塩類が多く流れこむと植物プランクトンが大発生し（湖では<strong>アオコ（水の華）</strong>、海では<strong>赤潮</strong>）、その遺骸の分解で酸素が使われて底の水の酸素が少なくなる。数値はモデル。",
    );
    const anim = loop(root, () => draw());

    const R = rng(3);
    const stones = Array.from({ length: 34 }, (_, i) => ({ x: i / 34 + R() * 0.02, r: 5 + R() * 4 }));
    const dots = Array.from({ length: 120 }, () => ({ x: R(), y: R() }));

    function tag() {
      if (!first) return;
      const want = first === "river-01-p" ? "sewage" : "cut";
      if (st.mode !== want) return;
      text(ctx, `${first === "river-01-p" ? "問題演習" : "授業用の問題"}の条件（○は表の値）`, 14, 20, {
        size: 12,
        color: COLORS.blue,
        bold: true,
      });
    }

    function tree(x, y, h, col = "#3f7a4a") {
      ctx.fillStyle = "#6b4f2a";
      ctx.fillRect(x - 2, y - h * 0.4, 4, h * 0.4);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(x, y - h * 0.6, h * 0.28, h * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    function fishIcon(x, y, col, dir = 1) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(x, y, 11, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 9 * dir, y);
      ctx.lineTo(x - 16 * dir, y - 5);
      ctx.lineTo(x - 16 * dir, y + 5);
      ctx.closePath();
      ctx.fill();
    }

    function drawCut() {
      tag();
      const y0 = st.year;
      const s = cutState(y0, st.plan);
      const planted = st.plan === "plant" && y0 > 6;
      text(ctx, `伐採後 ${y0} 年${planted ? `（植林して ${y0 - 6} 年）` : ""}`, 14, 44, { size: 16, bold: true });
      // 斜面
      ctx.fillStyle = "#b89a6e";
      ctx.beginPath();
      ctx.moveTo(14, 90);
      ctx.lineTo(220, 196);
      ctx.lineTo(220, 300);
      ctx.lineTo(14, 300);
      ctx.closePath();
      ctx.fill();
      for (let k = 0; k < 7; k++) {
        const x = 30 + k * 28;
        const y = 90 + (x - 14) * (106 / 206);
        if (y0 === 0) tree(x, y, 46);
        else {
          ctx.fillStyle = "#6b4f2a";
          ctx.fillRect(x - 3, y - 6, 6, 6);
          if (planted) tree(x + 10, y + 5, 10 + 30 * clamp((y0 - 6) / 8, 0, 1), "#6aa35a");
        }
      }
      text(ctx, y0 === 0 ? "森林（伐採前）" : planted ? "植林した若い木" : "伐採後：地表をおおう植物がない", 14, 320, {
        size: 12,
        color: COLORS.muted,
      });
      // 雨と土砂
      const erosion = y0 === 0 ? 0 : planted ? clamp(1 - (y0 - 6) / 6, 0, 1) : 1;
      if (erosion > 0) {
        ctx.strokeStyle = "#8ab4d8";
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 10; k++) {
          const x = 30 + k * 20;
          ctx.beginPath();
          ctx.moveTo(x, 58 + (k % 3) * 6);
          ctx.lineTo(x - 4, 72 + (k % 3) * 6);
          ctx.stroke();
        }
        arrow(ctx, 120, 160, 226, 214, { color: "#7a5a3a", width: 2 + 4 * erosion, head: 10 });
        text(ctx, "土砂が流れこむ", 232, 188, { size: 12, color: "#7a5a3a", bold: true });
      }
      // 川（断面を横から見た図）
      const rx = 230,
        rw = 220,
        top = 196,
        bed = 280;
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(rx, top, rw, bed - top);
      stones.forEach((st2) => {
        const x = rx + 6 + st2.x * (rw - 12);
        ctx.fillStyle = "#8a8a8a";
        ctx.beginPath();
        ctx.ellipse(x, bed + 6, st2.r + 2, st2.r, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      // 砂：川底の左（上流側）からおおう
      ctx.fillStyle = "#e3cf9a";
      ctx.fillRect(rx, bed - 2, (rw * s.sand) / 100, 16);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.strokeRect(rx, top, rw, bed - top + 14);
      const nF = Math.round(s.F / 20);
      const nG = Math.round(s.G / 20);
      for (let k = 0; k < nF; k++) fishIcon(rx + rw - 24 - k * 30, top + 30 + (k % 2) * 12, "#4a6fa5", -1);
      for (let k = 0; k < nG; k++) fishIcon(rx + 24 + k * 30, top + 62 + (k % 2) * 8, "#b06a2a", 1);
      text(ctx, "川底", rx + rw + 6, bed + 10, { size: 12, color: COLORS.muted });
      text(ctx, `川底をおおう砂 ${Math.round(s.sand)}％`, rx, 318, { size: 13, bold: true, color: "#9b7a2e" });
      text(ctx, `魚F ${Math.round(s.F)}`, rx, 340, { size: 13, bold: true, color: "#4a6fa5" });
      text(ctx, "小石のすきまに卵を産む", rx + 60, 340, { size: 12, color: COLORS.muted });
      text(ctx, `魚G ${Math.round(s.G)}`, rx, 360, { size: 13, bold: true, color: "#b06a2a" });
      text(ctx, "砂の川底の小動物を食べる", rx + 60, 360, { size: 12, color: COLORS.muted });
      const msg =
        y0 === 0
          ? ["小石の川底：すきまが多く、魚Fが卵を産める"]
          : planted
            ? ["植林で地表が植物におおわれ、土砂の流出が減る", "→ 砂が少しずつ流され、小石のすきまがもどる → 魚Fが増える"]
            : ["砂が小石のすきまをうめる → 魚Fは卵を産む場所を失って減る", "→ 砂の川底を好む小動物が増え、それを食べる魚Gは増える"];
      msg.forEach((m, k) => text(ctx, m, 14, 396 + k * 20, { size: 13, color: y0 === 0 ? COLORS.ink : COLORS.red }));

      // グラフ
      const X = 500;
      const xMax = st.plan === "plant" ? 14 : 6;
      const b = { x: X, y: 60, w: 240, h: 200 };
      const g = axes(ctx, b, {
        xMin: 0,
        xMax,
        yMin: 0,
        yMax: 100,
        xLabel: "伐採後の年数",
        yLabel: "砂の割合（％）・個体数（相対値）",
        xTicks: xMax === 6 ? [0, 2, 4, 6] : [0, 2, 4, 6, 8, 10, 12, 14],
        yTicks: [0, 25, 50, 75, 100],
      });
      const keys = [
        ["sand", "#c9a64a", "砂の割合"],
        ["F", "#4a6fa5", "魚F"],
        ["G", "#b06a2a", "魚G"],
      ];
      keys.forEach(([k, col]) => {
        const pts = [];
        for (let t = 0; t <= y0 + 1e-9; t += 0.25) pts.push([t, cutState(t, st.plan)[k]]);
        plotLine(ctx, pts, g.px, g.py, { color: col });
        CUT.years.forEach((yy, i) => {
          ctx.fillStyle = "#fff";
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(g.px(yy), g.py(CUT[k][i]), 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      });
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(g.px(y0), b.y);
      ctx.lineTo(g.px(y0), b.y + b.h);
      ctx.stroke();
      ctx.setLineDash([]);
      keys.forEach(([, col, lab], i) => {
        ctx.fillStyle = col;
        ctx.fillRect(X + i * 80, 304, 12, 12);
        text(ctx, lab, X + 16 + i * 80, 315, { size: 12 });
      });
      if (st.plan === "plant") text(ctx, "6年目より後はモデル", X + b.w, 338, { size: 12, color: COLORS.muted, align: "right" });
    }

    function drawSewage() {
      tag();
      const site = SITES[st.site];
      text(ctx, `生活排水が流れこむ川：${site.label}`, 14, 44, { size: 16, bold: true });
      const gx0 = 70,
        gx1 = 560;
      const px = (km) => gx0 + ((km + 2) / 12) * (gx1 - gx0);
      // 川の絵
      const ry = 62,
        rh = 56;
      for (let i = 0; i <= 60; i++) {
        const km = -2 + (12 * i) / 60;
        const org = interp(
          SITES.map((s) => [s.km, s.org]),
          km,
        );
        const alg = interp(
          SITES.map((s) => [s.km, s.alg]),
          km,
        );
        const r = Math.round(200 - org * 0.6 + alg * 0.1);
        const gC = Math.round(225 - org * 0.5 + alg * 0.25);
        const bC = Math.round(240 - org * 0.9 - alg * 0.3);
        ctx.fillStyle = `rgb(${r},${gC},${bC})`;
        ctx.fillRect(px(km), ry, (gx1 - gx0) / 60 + 1, rh);
      }
      // 細菌の点
      dots.forEach((d) => {
        const km = -2 + d.x * 12;
        const bac = interp(
          SITES.map((s) => [s.km, s.bac]),
          km,
        );
        if (d.y * 100 < bac * 0.5) {
          ctx.fillStyle = "#7b5ea7";
          ctx.beginPath();
          ctx.arc(px(km), ry + 6 + ((d.y * 997) % 1) * (rh - 12), 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      // 排水管
      ctx.fillStyle = "#8a8a8a";
      ctx.fillRect(px(0) - 6, 50, 12, 16);
      text(ctx, "生活排水", px(0) + 10, 58, { size: 12, color: COLORS.muted });
      arrow(ctx, 470, 128, 540, 128, { color: COLORS.blue, width: 1.5, head: 7 });
      text(ctx, "川の流れ", 466, 132, { size: 12, color: COLORS.blue, align: "right" });
      // カワゲラ：酸素が多く有機物が少ない地点
      SITES.forEach((s) => {
        if (s.o2 >= 8 && s.org <= 10) {
          const x = px(s.km);
          ctx.fillStyle = "#3b3226";
          ctx.beginPath();
          ctx.ellipse(x, ry + rh - 8, 7, 2.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#3b3226";
          ctx.beginPath();
          ctx.moveTo(x - 7, ry + rh - 8);
          ctx.lineTo(x - 13, ry + rh - 12);
          ctx.moveTo(x - 7, ry + rh - 8);
          ctx.lineTo(x - 13, ry + rh - 4);
          ctx.stroke();
        }
      });
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.strokeRect(gx0, ry, gx1 - gx0, rh);
      // グラフ1：相対値
      const b1 = { x: gx0, y: 166, w: gx1 - gx0, h: 120 };
      const g1 = axes(ctx, b1, { xMin: -2, xMax: 10, yMin: 0, yMax: 100, yLabel: "相対値", yTicks: [0, 50, 100] });
      SERIES.forEach((s) => {
        plotLine(
          ctx,
          SITES.map((p) => [p.km, p[s.key]]),
          g1.px,
          g1.py,
          { color: s.color, width: 2 },
        );
        SITES.forEach((p) => ring(g1.px(p.km), g1.py(p[s.key]), s.color));
      });
      SERIES.forEach((s, i) => {
        ctx.fillStyle = s.color;
        ctx.fillRect(gx0 + 70 + i * 92, 148, 12, 12);
        text(ctx, s.label, gx0 + 86 + i * 92, 159, { size: 12 });
      });
      // グラフ2：溶存酸素
      const b2 = { x: gx0, y: 316, w: gx1 - gx0, h: 84 };
      const g2 = axes(ctx, b2, { xMin: -2, xMax: 10, yMin: 0, yMax: 10, yLabel: "溶存酸素（mg/L）", yTicks: [0, 5, 10] });
      plotLine(
        ctx,
        SITES.map((p) => [p.km, p.o2]),
        g2.px,
        g2.py,
        { color: COLORS.blue, width: 2 },
      );
      SITES.forEach((p) => ring(g2.px(p.km), g2.py(p.o2), COLORS.blue));
      // 地点の目盛り
      SITES.forEach((p, i) => {
        const x = px(p.km);
        const lab = i === 0 ? "上流" : i === 1 ? "流入" : `${p.km}km`;
        text(ctx, lab, x, 418, { size: 12, align: "center", color: i === st.site ? COLORS.red : COLORS.muted, bold: i === st.site });
      });
      text(ctx, "流入地点からの距離", gx1, 436, { size: 12, color: COLORS.muted, align: "right" });
      // 選んだ地点
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(px(site.km), ry);
      ctx.lineTo(px(site.km), b2.y + b2.h);
      ctx.stroke();
      ctx.setLineDash([]);
      // 右の欄
      const X = 590;
      text(ctx, site.label, X, 160, { size: 14, bold: true, color: COLORS.red });
      const rows = [
        ["有機物", site.org],
        ["細菌", site.bac],
        ["溶存酸素", `${site.o2} mg/L`],
        ["栄養塩類", site.nut],
        ["藻類", site.alg],
      ];
      rows.forEach(([k, v], i) => {
        text(ctx, k, X, 184 + i * 20, { size: 12, color: COLORS.muted });
        text(ctx, String(v), X + 150, 184 + i * 20, { size: 13, bold: true, align: "right" });
      });
      EXPLAIN[st.site].forEach((line, i) => text(ctx, line, X, 300 + i * 18, { size: 12 }));
    }

    function ring(x, y, col) {
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    function drawLake() {
      const L = lake(st.n);
      text(ctx, `湖に流れこむ栄養塩類：${st.n}（相対値）`, 14, 44, { size: 16, bold: true });
      const x = 30,
        y = 70,
        w = 420,
        h = 240;
      // 表層は光が届き、プランクトンが増える。底は暗い。
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(x, y, w, h);
      const green = clamp(L.plankton / 100, 0, 1);
      ctx.fillStyle = `rgba(80,150,60,${0.15 + 0.7 * green})`;
      ctx.fillRect(x, y, w, 34);
      ctx.fillStyle = "rgba(40,50,70,0.18)";
      ctx.fillRect(x, y + h - 60, w, 60);
      // プランクトンの点
      const np = Math.round(L.plankton * 1.1);
      for (let i = 0; i < Math.min(np, dots.length); i++) {
        ctx.fillStyle = "#4f8a3a";
        ctx.beginPath();
        ctx.arc(x + 6 + dots[i].x * (w - 12), y + 4 + dots[i].y * 40, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      // 沈む遺骸と分解
      const nd = Math.round(L.plankton / 8);
      for (let i = 0; i < nd; i++) {
        ctx.fillStyle = "#8a7a5a";
        ctx.beginPath();
        ctx.arc(x + 20 + dots[i + 40].x * (w - 40), y + 90 + dots[i + 40].y * 130, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);
      text(ctx, "表層（光が届く）", x + w + 8, y + 22, { size: 12 });
      text(ctx, "底の水", x + w + 8, y + h - 24, { size: 12 });
      if (L.plankton >= 60) text(ctx, "アオコ（水の華）：水面が緑色になる", x, y - 6, { size: 13, bold: true, color: COLORS.green });
      // 棒
      const bx = 560;
      const bars = [
        ["植物プランクトン（相対値）", L.plankton, 100, COLORS.green],
        ["表層の酸素（mg/L）", L.surface, 12, COLORS.blue],
        ["底の水の酸素（mg/L）", L.bottom, 12, COLORS.red],
      ];
      bars.forEach(([lab, v, mx, col], i) => {
        const yy = 90 + i * 70;
        text(ctx, lab, bx, yy, { size: 12 });
        ctx.fillStyle = COLORS.grid;
        ctx.fillRect(bx, yy + 8, 140, 16);
        ctx.fillStyle = col;
        ctx.fillRect(bx, yy + 8, (140 * clamp(v, 0, mx)) / mx, 16);
        text(ctx, v.toFixed(mx === 100 ? 0 : 1), bx + 146, yy + 21, { size: 13, bold: true });
      });
      const msg =
        st.n >= 60
          ? [
              "栄養塩類が多い → 植物プランクトンが大発生（富栄養化）",
              "→ 死んだプランクトンを微生物が分解するとき、酸素を大量に使う",
              "→ 底の水の酸素が少なくなり、底の生物が生きにくくなる",
            ]
          : ["栄養塩類が少ないうちは、植物プランクトンはあまり増えない", "（海で栄養塩類が増えて大発生し、海水が赤くなるのが赤潮）"];
      msg.forEach((m, k) => text(ctx, m, 14, 350 + k * 22, { size: 13, color: st.n >= 60 ? COLORS.red : COLORS.ink }));
      text(ctx, "数値はしくみを示すモデル", 744, 428, { size: 12, color: COLORS.muted, align: "right" });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "sewage") drawSewage();
      else if (st.mode === "lake") drawLake();
      else drawCut();
    }
    return { destroy: () => anim.stop() };
  },
};

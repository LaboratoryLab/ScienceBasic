// 光の強さと光合成速度：見かけの光合成速度・呼吸速度・真の光合成速度、光補償点・光飽和点、
// 1日の CO₂ の収支（育つのに必要な日照時間）、陽葉と陰葉の葉の断面
import { createCanvas, controls, slider, select, note, loop, text, axes, plotLine, roundRect, COLORS } from "./lib.js";

// 植物のモデル。R：呼吸速度、s：光飽和点、n：最大の見かけの光合成速度。
// 真の光合成速度 G(L) は L≧s で G＝n＋R、L<s で G×{1−(1−L/s)^k}。
// k は光補償点 c（見かけの光合成速度が 0 になる光）か、表の1点 at:[光, 見かけの速度] を通るように決める。
export function makePlant(p) {
  const G = p.n + p.R;
  let k;
  if (p.at) k = Math.log(1 - (p.at[1] + p.R) / G) / Math.log(1 - p.at[0] / p.s);
  else k = Math.log(1 - p.R / G) / Math.log(1 - p.c / p.s);
  return { ...p, G, k: Math.max(1, k) };
}
export const gross = (p, L) => (L >= p.s ? p.G : p.G * (1 - Math.pow(1 - Math.max(0, L) / p.s, p.k)));
export const net = (p, L) => gross(p, L) - p.R;
export const compensation = (p) => p.s * (1 - Math.pow(1 - p.R / p.G, 1 / p.k));
export const saturation = (p) => p.s;

const KLX = "キロルクス";
const MG = "mg/(100cm²・時)";
// 比べる植物の組。pts は問題の表の値（グラフに○で示す）
export const SETS = {
  default: {
    label: "陽生植物と陰生植物（例）",
    lightUnit: KLX,
    rateUnit: MG,
    xMax: 50,
    L: 10,
    plants: [
      { name: "陽生植物", R: 4, c: 3, s: 36, n: 16, leaf: 220 },
      { name: "陰生植物", R: 1, c: 0.8, s: 9, n: 5, leaf: 120 },
    ],
  },
  "light-01": {
    label: "授業用の問題（植物P・植物Q）",
    lightUnit: KLX,
    rateUnit: MG,
    xMax: 50,
    L: 40,
    plants: [
      {
        name: "植物P",
        R: 4,
        c: 3,
        s: 36,
        n: 16,
        pts: [
          [0, -4],
          [36, 16],
        ],
      },
      {
        name: "植物Q",
        R: 1,
        c: 0.8,
        s: 9,
        n: 5,
        pts: [
          [0, -1],
          [9, 5],
        ],
      },
    ],
  },
  "light-01-p": {
    label: "問題演習（植物R・植物S）",
    lightUnit: KLX,
    rateUnit: MG,
    xMax: 50,
    L: 2,
    sel: 1,
    plants: [
      {
        name: "植物R",
        R: 1.5,
        c: 1,
        s: 10,
        n: 6,
        pts: [
          [0, -1.5],
          [1, 0],
          [10, 6],
        ],
      },
      {
        name: "植物S",
        R: 5,
        c: 4,
        s: 40,
        n: 22,
        pts: [
          [0, -5],
          [4, 0],
          [40, 22],
        ],
      },
    ],
  },
  "light-02": {
    label: "授業用の問題（樹木Aの稚樹）",
    lightUnit: "",
    rateUnit: "相対値",
    xMax: 6,
    L: 1,
    hours: 8,
    mode: "day",
    plants: [
      {
        name: "樹木A",
        R: 0.5,
        at: [1, 0.7],
        s: 3,
        n: 2,
        pts: [
          [0, -0.5],
          [1, 0.7],
          [3, 2],
          [6, 2],
        ],
      },
    ],
  },
  "light-02-p": {
    label: "問題演習（樹木Bの稚樹）",
    lightUnit: "",
    rateUnit: "相対値",
    xMax: 10,
    L: 2,
    hours: 12,
    mode: "day",
    plants: [
      {
        name: "樹木B",
        R: 0.8,
        at: [2, 0.8],
        s: 5,
        n: 3,
        pts: [
          [0, -0.8],
          [2, 0.8],
          [5, 3],
          [10, 3],
        ],
      },
    ],
  },
  "sun-shade-leaf-01": {
    label: "授業用の問題（葉S・葉H）",
    lightUnit: KLX,
    rateUnit: "相対値",
    xMax: 50,
    L: 1,
    sel: 1,
    plants: [
      {
        name: "葉S",
        R: 1.6,
        c: 2,
        s: 40,
        n: 18,
        leaf: 230,
        pts: [
          [0, -1.6],
          [2, 0],
          [40, 18],
        ],
      },
      {
        name: "葉H",
        R: 0.5,
        c: 0.6,
        s: 12,
        n: 7,
        leaf: 130,
        pts: [
          [0, -0.5],
          [0.6, 0],
          [12, 7],
        ],
      },
    ],
  },
  "sun-shade-leaf-01-p": {
    label: "問題演習（葉S・葉H）",
    lightUnit: KLX,
    rateUnit: MG,
    xMax: 50,
    L: 40,
    hours: 10,
    mode: "day",
    plants: [
      {
        name: "葉S",
        R: 2,
        c: 2.5,
        s: 35,
        n: 16,
        pts: [
          [0, -2],
          [2.5, 0],
          [35, 16],
        ],
      },
      {
        name: "葉H",
        R: 0.4,
        c: 0.5,
        s: 8,
        n: 5,
        pts: [
          [0, -0.4],
          [0.5, 0],
          [8, 5],
        ],
      },
    ],
  },
};
for (const s of Object.values(SETS)) s.plants = s.plants.map(makePlant);
// 問題データの simPresets で選べる名前
export const PRESETS = Object.keys(SETS).filter((k) => k !== "default");
// 互換のため（陽生植物・陰生植物の例）
export const PLANTS = { sun: SETS.default.plants[0], shade: SETS.default.plants[1] };

const PCOL = [COLORS.green, COLORS.blue];
const fmt = (v) => {
  const t = Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1);
  return t === "-0" || t === "-0.0" ? "0" : t.replace("-", "−");
};
function ticks(lo, hi) {
  const span = hi - lo;
  const step = span <= 6 ? 1 : span <= 10 ? 2 : span <= 20 ? 5 : 10;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(2));
  return out;
}

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 440, "光の強さと光合成速度の関係のグラフと、真の光合成速度の求め方");
    const ui = controls(root);
    const first = SETS[preset] ? preset : "default";
    const st = {
      set: first,
      sel: SETS[first].sel || 0,
      mode: SETS[first].mode || "curve",
      L: SETS[first].L,
      hours: SETS[first].hours || 12,
    };
    const cur = () => SETS[st.set];
    select(ui, {
      label: "植物（データ）",
      value: st.set,
      options: Object.entries(SETS).map(([value, s]) => ({ value, label: s.label })),
      onChange: (v) => {
        st.set = v;
        const s = cur();
        st.sel = s.sel || 0;
        st.L = s.L;
        st.hours = s.hours || 12;
        sL.input.max = s.xMax;
        sL.input.step = s.xMax <= 10 ? 0.1 : 0.5;
        sL.value = st.L;
        sHours.value = st.hours;
        fillPlants();
      },
    });
    const plantSel = select(ui, { label: "注目する植物", value: "0", options: [], onChange: (v) => (st.sel = Number(v)) });
    function fillPlants() {
      plantSel.innerHTML = "";
      cur().plants.forEach((p, i) => {
        const o = document.createElement("option");
        o.value = String(i);
        o.textContent = p.name;
        plantSel.appendChild(o);
      });
      plantSel.value = String(st.sel);
    }
    fillPlants();
    select(ui, {
      label: "見るもの",
      value: st.mode,
      options: [
        { value: "curve", label: "光-光合成曲線と速度の読み方" },
        { value: "day", label: "1日の CO₂ の収支（育つのに必要な時間）" },
        { value: "leaf", label: "陽葉と陰葉（葉の断面）" },
      ],
      onChange: (v) => {
        st.mode = v;
        showHours();
      },
    });
    const sL = slider(ui, {
      label: "光の強さ",
      min: 0,
      max: cur().xMax,
      step: cur().xMax <= 10 ? 0.1 : 0.5,
      value: st.L,
      format: (v) => `${v}${cur().lightUnit ? " " + cur().lightUnit : "（相対値）"}`,
      onInput: (v) => (st.L = v),
    });
    const sHours = slider(ui, {
      label: "1日に光が当たる時間",
      min: 0,
      max: 24,
      step: 0.5,
      value: st.hours,
      format: (v) => `${v} 時間（残り ${24 - v} 時間は暗黒）`,
      onInput: (v) => (st.hours = v),
    });
    function showHours() {
      sHours.input.parentNode.hidden = st.mode !== "day";
    }
    showHours();
    note(
      root,
      "CO₂ を測ってわかるのは<strong>見かけの光合成速度</strong>（光合成で吸収する量 − 呼吸で放出する量）。光の強さ 0 のときの CO₂ 放出速度が<strong>呼吸速度</strong>で、呼吸速度は光の強さによらず一定とする。<strong>真の光合成速度 ＝ 見かけの光合成速度 ＋ 呼吸速度</strong>。見かけの光合成速度が 0 になる光の強さが<strong>光補償点</strong>、それ以上強くしても光合成速度が増えなくなる光の強さが<strong>光飽和点</strong>。1日で育つ（有機物が増える）には、光合成で吸収した量（真の光合成速度×光の時間）が、呼吸で放出した量（呼吸速度×24時間）以上であればよい。陰生植物（陰葉）は呼吸速度が小さく、光補償点・光飽和点が低い。曲線はモデル、○は問題の表の値。",
    );

    const anim = loop(root, () => draw());

    // ---------- グラフ（どのモードでも右側に出す） ----------
    function graph() {
      const s = cur();
      const p = s.plants[st.sel];
      const yMax = Math.max(...s.plants.map((q) => q.n)) * 1.25;
      const yMin = -Math.max(...s.plants.map((q) => q.R)) * 1.6;
      const box = { x: 470, y: 46, w: 270, h: 300 };
      const g = axes(ctx, box, {
        xMin: 0,
        xMax: s.xMax,
        yMin,
        yMax,
        xLabel: `光の強さ${s.lightUnit ? `（${s.lightUnit}）` : "（相対値）"}`,
        yLabel: "見かけの光合成速度（CO₂ 吸収速度）",
        xTicks: ticks(0, s.xMax),
        yTicks: ticks(yMin, yMax),
      });
      const { px, py } = g;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(box.x, py(0));
      ctx.lineTo(box.x + box.w, py(0));
      ctx.stroke();
      s.plants.forEach((q, i) => {
        const pts = [];
        for (let L = 0; L <= s.xMax + 1e-9; L += s.xMax / 200) pts.push([L, net(q, L)]);
        const on = i === st.sel;
        plotLine(ctx, pts, px, py, { color: PCOL[i], width: on ? 3 : 1.5, dash: on ? [] : [5, 4] });
        text(ctx, q.name, px(s.xMax) - 4, py(q.n) - 7, { size: 12, align: "right", color: PCOL[i], bold: true });
        (q.pts || []).forEach(([x, y]) => {
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = PCOL[i];
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px(x), py(y), 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      });
      // 注目する植物の呼吸速度・光補償点・光飽和点
      const c = compensation(p);
      ctx.strokeStyle = COLORS.red;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(box.x, py(-p.R));
      ctx.lineTo(box.x + box.w, py(-p.R));
      ctx.stroke();
      ctx.strokeStyle = COLORS.purple;
      ctx.beginPath();
      ctx.moveTo(px(p.s), py(p.n));
      ctx.lineTo(px(p.s), py(yMin));
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, `呼吸速度 ${fmt(p.R)}`, box.x + box.w - 2, py(-p.R) - 5, { size: 12, color: COLORS.red, align: "right" });
      const right = px(p.s) > box.x + box.w - 70;
      text(ctx, `光飽和点 ${fmt(p.s)}`, px(p.s) + (right ? -4 : 4), box.y + 12, {
        size: 12,
        color: COLORS.purple,
        bold: true,
        align: right ? "right" : "left",
      });
      ctx.fillStyle = COLORS.purple;
      ctx.beginPath();
      ctx.arc(px(c), py(0), 4, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `光補償点 ${c.toFixed(1)}`, px(c) + 6, py(0) - 8, { size: 12, color: COLORS.purple, bold: true });
      // いまの光の強さ：見かけ（0から）と真の光合成速度（−呼吸速度から）
      const L = Math.min(st.L, s.xMax);
      const n = net(p, L);
      const x = px(L);
      ctx.strokeStyle = COLORS.orange;
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(x, py(-p.R));
      ctx.lineTo(x, py(n));
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(x, py(n), 6, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `速度の単位：${s.rateUnit}`, box.x - 30, box.y + box.h + 48, { size: 12, color: COLORS.muted });
      return g;
    }

    function header() {
      const s = cur();
      if (st.set !== "default") text(ctx, `${s.label.replace(/（.*/, "")}の条件`, 16, 22, { size: 12, color: COLORS.blue, bold: true });
    }

    function bar(x, y, w, color, label, value, unit = "") {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, Math.max(0, w), 16);
      text(ctx, `${label}　${value}${unit}`, x + Math.max(0, w) + 6, y + 13, { size: 12, color, bold: true });
    }

    // ---------- 曲線の読み方 ----------
    function drawCurve() {
      const s = cur();
      const p = s.plants[st.sel];
      const L = st.L;
      const n = net(p, L);
      const g = gross(p, L);
      const lu = s.lightUnit || "";
      text(ctx, `${p.name}　光の強さ ${fmt(L)}${lu ? " " + lu : ""}`, 16, 48, { size: 15, bold: true, color: PCOL[st.sel] });
      // 速度の分け方
      const sc = 150 / Math.max(...s.plants.map((q) => q.G));
      const x0 = 16;
      text(ctx, "① グラフで読む：見かけの光合成速度", x0, 76, { size: 12, color: COLORS.muted });
      bar(x0, 82, Math.abs(n) * sc, n >= 0 ? COLORS.green : COLORS.red, n >= 0 ? "CO₂を吸収" : "CO₂を放出", fmt(Math.abs(n)));
      text(ctx, "② 光 0 のときの放出速度：呼吸速度", x0, 122, { size: 12, color: COLORS.muted });
      bar(x0, 128, p.R * sc, COLORS.red, "呼吸", fmt(p.R));
      text(ctx, "③ 真の光合成速度 ＝ 見かけ ＋ 呼吸", x0, 168, { size: 12, color: COLORS.muted });
      bar(x0, 174, g * sc, COLORS.orange, "光合成", fmt(g));
      text(ctx, `　${fmt(n)} ＋ ${fmt(p.R)} ＝ ${fmt(g)}`, x0, 212, { size: 15, bold: true, color: COLORS.orange });
      const state =
        Math.abs(n) < 0.02
          ? "光補償点：見かけの CO₂ の出入りなし"
          : n > 0
            ? "見かけの光合成速度が正：CO₂ を吸収"
            : "光補償点より弱い：CO₂ を放出";
      text(ctx, state, x0, 236, { size: 12, color: n > 0.02 ? COLORS.green : COLORS.red });
      // それぞれの植物の値の表
      const ty = 262;
      const cols = [x0, x0 + 62, x0 + 130, x0 + 198, x0 + 266, x0 + 350];
      ["", "呼吸速度", "光補償点", "光飽和点", "見かけ(最大)", "真(最大)"].forEach((h, i) =>
        text(ctx, h, cols[i], ty, { size: 12, color: COLORS.muted }),
      );
      s.plants.forEach((q, i) => {
        const y = ty + 22 + i * 22;
        text(ctx, q.name, cols[0], y, { size: 12, bold: true, color: PCOL[i] });
        [fmt(q.R), compensation(q).toFixed(1), fmt(q.s), fmt(q.n), `${fmt(q.n)}＋${fmt(q.R)}＝${fmt(q.G)}`].forEach((v, k) =>
          text(ctx, v, cols[k + 1], y, { size: 12 }),
        );
      });
      // この光の強さでの各植物の見かけの CO₂ の出入り
      const yy = ty + 30 + s.plants.length * 22;
      text(ctx, `光の強さ ${fmt(L)} での見かけの CO₂ の出入り`, x0, yy, { size: 12, color: COLORS.muted });
      s.plants.forEach((q, i) => {
        const v = net(q, L);
        text(ctx, `${q.name}：${Math.abs(v) < 0.02 ? "出入りなし" : v > 0 ? `吸収 ${fmt(v)}` : `放出 ${fmt(-v)}`}`, x0 + i * 170, yy + 22, {
          size: 13,
          bold: true,
          color: v > 0.02 ? COLORS.green : COLORS.red,
        });
      });
    }

    // ---------- 1日の収支 ----------
    function drawDay() {
      const s = cur();
      const p = s.plants[st.sel];
      const L = st.L;
      const g = gross(p, L);
      const n = net(p, L);
      const h = st.hours;
      const lu = s.lightUnit || "";
      text(ctx, `${p.name}　光の強さ ${fmt(L)}${lu ? " " + lu : ""} が1日 ${fmt(h)} 時間`, 16, 48, {
        size: 15,
        bold: true,
        color: PCOL[st.sel],
      });
      // 24時間の帯
      const tx = 16,
        tw = 400;
      ctx.fillStyle = "#3b4a63";
      ctx.fillRect(tx, 62, tw, 20);
      ctx.fillStyle = "#ffd24a";
      ctx.fillRect(tx, 62, (tw * h) / 24, 20);
      text(ctx, `光 ${fmt(h)} 時間`, tx + 4, 77, { size: 12, bold: true });
      if (h < 21) text(ctx, `暗黒 ${fmt(24 - h)} 時間`, tx + tw - 4, 77, { size: 12, color: "#ffffff", align: "right", bold: true });
      text(ctx, `真の光合成速度 ＝ 見かけ ${fmt(n)} ＋ 呼吸 ${fmt(p.R)} ＝ ${fmt(g)}`, 16, 106, {
        size: 13,
        bold: true,
        color: COLORS.orange,
      });
      const up = g * h;
      const down = p.R * 24;
      const sc = 230 / Math.max(up, down, 1e-6);
      text(ctx, "光合成で吸収した量 ＝ 真の光合成速度 × 光の時間", 16, 130, { size: 12, color: COLORS.muted });
      bar(16, 136, up * sc, COLORS.green, "", `${fmt(g)} × ${fmt(h)} ＝ ${fmt(up)}`);
      text(ctx, "呼吸で放出した量 ＝ 呼吸速度 × 24時間（呼吸は昼も夜も）", 16, 176, { size: 12, color: COLORS.muted });
      bar(16, 182, down * sc, COLORS.red, "", `${fmt(p.R)} × 24 ＝ ${fmt(down)}`);
      const diff = Math.abs(up - down) < 1e-9 ? 0 : up - down;
      text(ctx, `1日の差し引き ＝ ${fmt(up)} − ${fmt(down)} ＝ ${diff >= 0 ? "" : "−"}${fmt(Math.abs(diff))}`, 16, 226, {
        size: 15,
        bold: true,
        color: diff >= -1e-9 ? COLORS.green : COLORS.red,
      });
      text(
        ctx,
        diff >= -1e-9 ? "吸収量 ≧ 放出量：有機物が増え、育つことができる" : "吸収量 ＜ 放出量：有機物が減り、育つことができない",
        16,
        248,
        {
          size: 13,
          color: diff >= -1e-9 ? COLORS.green : COLORS.red,
          bold: true,
        },
      );
      text(
        ctx,
        `（見かけで考えても同じ：${fmt(n)} × ${fmt(h)} − ${fmt(p.R)} × ${fmt(24 - h)} ＝ ${diff >= 0 ? "" : "−"}${fmt(Math.abs(diff))}）`,
        16,
        272,
        {
          size: 12,
          color: COLORS.muted,
        },
      );
      // 必要な時間
      text(ctx, "育つのに必要な光の時間：真の光合成速度 × t ＝ 呼吸速度 × 24", 16, 304, { size: 12, color: COLORS.muted });
      if (g > 1e-6) {
        const need = down / g;
        text(
          ctx,
          `t ＝ ${fmt(down)} ÷ ${fmt(g)} ＝ ${need.toFixed(1)} 時間${need > 24 ? "（24時間をこえるので育たない）" : " 以上"}`,
          16,
          328,
          {
            size: 15,
            bold: true,
            color: COLORS.orange,
          },
        );
      } else text(ctx, "光が 0 なので光合成はできない", 16, 328, { size: 15, bold: true, color: COLORS.red });
      // 光の強さを変えた比較（光飽和点以上で何時間か）
      const gs = p.G;
      text(
        ctx,
        `光飽和点以上の光なら：真の光合成速度 ${fmt(p.n)} ＋ ${fmt(p.R)} ＝ ${fmt(gs)}、必要な時間 ${(down / gs).toFixed(1)} 時間`,
        16,
        356,
        {
          size: 12,
          color: COLORS.muted,
        },
      );
    }

    // ---------- 陽葉と陰葉 ----------
    function leafSection(x, y, thick, kind, title) {
      const w = 170;
      const hpx = thick * 0.75;
      text(ctx, title, x + w / 2, y - 8, { size: 13, bold: true, align: "center", color: kind === "sun" ? COLORS.green : COLORS.blue });
      // 表皮（上）
      const ep = 10;
      ctx.fillStyle = "#f3f6ee";
      ctx.strokeStyle = "#9fb59a";
      ctx.lineWidth = 1;
      for (let i = 0; i < 10; i++) {
        ctx.fillRect(x + i * 17, y, 16, ep);
        ctx.strokeRect(x + i * 17, y, 16, ep);
      }
      // 柵状組織
      const layers = kind === "sun" ? 2 : 1;
      const pal = kind === "sun" ? hpx * 0.48 : hpx * 0.3;
      const ph = pal / layers;
      for (let l = 0; l < layers; l++) {
        for (let i = 0; i < 14; i++) {
          const cx = x + 2 + i * 12;
          const cy = y + ep + 1 + l * ph;
          ctx.fillStyle = "#dcefd2";
          roundRect(ctx, cx, cy, 10, ph - 2, 4);
          ctx.fill();
          ctx.strokeStyle = "#8fb586";
          ctx.stroke();
          ctx.fillStyle = "#3f8f3a";
          for (let k = 0; k < Math.floor((ph - 6) / 7); k++) {
            ctx.beginPath();
            ctx.ellipse(cx + (k % 2 ? 7 : 3), cy + 5 + k * 7, 2, 3, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      // 海綿状組織
      const spTop = y + ep + pal + 2;
      const spH = hpx - pal - 2 * ep - 4;
      for (let i = 0; i < 9; i++) {
        for (let j = 0; j < Math.max(1, Math.floor(spH / 18)); j++) {
          const cx = x + 10 + i * 19 + (j % 2) * 8;
          const cy = spTop + 9 + j * 18;
          if (cx > x + w - 8) continue;
          ctx.fillStyle = "#e8f3e1";
          ctx.beginPath();
          ctx.ellipse(cx, cy, 7, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#8fb586";
          ctx.stroke();
          ctx.fillStyle = "#4f9a4a";
          ctx.beginPath();
          ctx.arc(cx - 2, cy, 1.8, 0, Math.PI * 2);
          ctx.arc(cx + 3, cy + 1, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // 表皮（下）と気孔
      const by = y + hpx - ep;
      for (let i = 0; i < 10; i++) {
        if (i === 5) continue;
        ctx.fillStyle = "#f3f6ee";
        ctx.fillRect(x + i * 17, by, 16, ep);
        ctx.strokeStyle = "#9fb59a";
        ctx.strokeRect(x + i * 17, by, 16, ep);
      }
      ctx.fillStyle = "#b5d99f";
      ctx.beginPath();
      ctx.ellipse(x + 5 * 17 + 3, by + 5, 4, 5, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 5 * 17 + 13, by + 5, 4, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `厚さ ${thick} μm`, x + w / 2, y + hpx + 18, { size: 12, align: "center", bold: true });
      return { pal, hpx, ep };
    }

    function drawLeaf() {
      const s = cur();
      // どちらが陽葉・陰葉か（呼吸速度の大きい方を陽葉とする）
      const ps = s.plants.length > 1 ? s.plants : SETS.default.plants;
      const sunP = ps[0].R >= ps[1].R ? ps[0] : ps[1];
      const shP = sunP === ps[0] ? ps[1] : ps[0];
      const tSun = sunP.leaf || 220,
        tSh = shP.leaf || 120;
      // 樹冠の図
      ctx.fillStyle = "#7a5a3a";
      ctx.fillRect(98, 120, 10, 40);
      ctx.fillStyle = "#9ccf7c";
      ctx.beginPath();
      ctx.ellipse(103, 88, 78, 46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3f7d5a";
      ctx.beginPath();
      ctx.ellipse(103, 98, 44, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, "☀", 190, 46, { size: 22, color: COLORS.orange });
      text(ctx, "外側：よく日が当たる → 陽葉", 196, 80, { size: 12, color: COLORS.green, bold: true });
      text(ctx, "内側・下側：日が当たりにくい → 陰葉", 196, 104, { size: 12, color: COLORS.blue, bold: true });
      text(ctx, "同じ1本の木でも、葉が育つときの光で決まる", 196, 128, { size: 12, color: COLORS.muted });
      const y0 = 184;
      const a = leafSection(20, y0, tSun, "sun", `陽葉（${sunP.name}）`);
      leafSection(220, y0, tSh, "shade", `陰葉（${shP.name}）`);
      // 説明（陰葉の下と陽葉の下に書く）
      const ly = y0 + tSh * 0.75 + 42;
      [
        ["上から：表皮 → 柵状組織 →", COLORS.muted],
        ["　海綿状組織 → 表皮", COLORS.muted],
        ["緑の粒：葉緑体（表皮にはない）", COLORS.muted],
        ["下の表皮の気孔から CO₂ が入る", COLORS.muted],
      ].forEach(([t, c], i) => text(ctx, t, 220, ly + i * 18, { size: 12, color: c }));
      text(ctx, "陰葉：うすく、呼吸速度と", 220, ly + 80, { size: 12, color: COLORS.blue, bold: true });
      text(ctx, "光補償点・光飽和点が小さい", 220, ly + 98, { size: 12, color: COLORS.blue, bold: true });
      text(ctx, "陽葉：厚く、柵状組織が発達", 20, y0 + a.hpx + 40, { size: 12, color: COLORS.green, bold: true });
      text(ctx, "強い光を有効に使える", 20, y0 + a.hpx + 58, { size: 12, color: COLORS.green });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      header();
      graph();
      if (st.mode === "day") drawDay();
      else if (st.mode === "leaf") drawLeaf();
      else drawCurve();
    }

    return { destroy: () => anim.stop() };
  },
};

// 森林の階層構造と林床の光：ササの刈り取り、林床の光の季節変化と春植物
import { createCanvas, controls, select, slider, note, loop, text, axes, plotLine, rng, clamp, COLORS } from "./lib.js";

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

// ---------- 階層と光（ササの刈り取り実験） ----------
export const LAYERS = [
  { name: "高木層", lo: 15, hi: 25, color: "#2f6b3a" },
  { name: "亜高木層", lo: 8, hi: 15, color: "#4f8a4a" },
  { name: "低木層", lo: 2, hi: 8, color: "#7aa65a" },
  { name: "草本層", lo: 0, hi: 2, color: "#a7c46a" },
];
// 高さ（m）と光の強さ（林冠の上を100）。地表の値（1と8）は表の値、途中はモデル。
export const PROFILE = {
  control: [
    [0, 1],
    [1.5, 8.5],
    [2, 9],
    [8, 12],
    [15, 22],
    [25, 100],
  ],
  cut: [
    [0, 8],
    [2, 9],
    [8, 12],
    [15, 22],
    [25, 100],
  ],
};
export const SASA = {
  label: "授業用の問題",
  rows: [
    { key: "light", label: "光の強さ", control: 1, cut: 8, max: 10 },
    { key: "herb", label: "草本の種数", control: 4, cut: 15, max: 20 },
    { key: "seed", label: "高木の芽ばえの数", control: 3, cut: 42, max: 50 },
  ],
};

// ---------- 林床の光の季節変化 ----------
// 月の位置：m は m月、m.5 は m月下旬。table：表の値。model：線を描くための値（表の値をふくむ）。
export const SEASONS = {
  "forest-floor-01-p": {
    label: "問題演習",
    forests: [
      {
        name: "落葉広葉樹林",
        type: "summer",
        table: [
          [3, 70],
          [4, 55],
          [5, 12],
          [6, 3],
          [8, 2],
          [11, 40],
        ],
        model: [
          [1, 72],
          [2, 72],
          [3, 70],
          [4, 55],
          [5, 12],
          [6, 3],
          [7, 2],
          [8, 2],
          [9, 3],
          [10, 10],
          [11, 40],
          [12, 70],
        ],
      },
    ],
    plant: { name: "カタクリ", from: 3.5, to: 5.5, flower: 4, store: "鱗茎" },
  },
  "spring-floor-01": {
    label: "授業用の問題",
    forests: [
      {
        name: "落葉広葉樹林",
        type: "summer",
        table: [
          [3, 75],
          [4, 60],
          [5.5, 12],
          [7, 5],
          [10, 9],
          [11.5, 55],
        ],
        model: [
          [1, 75],
          [2, 75],
          [3, 75],
          [4, 60],
          [5, 30],
          [5.5, 12],
          [6, 7],
          [7, 5],
          [8, 5],
          [9, 6],
          [10, 9],
          [11, 30],
          [11.5, 55],
          [12, 72],
        ],
      },
      {
        name: "照葉樹林（比べるためのモデル）",
        type: "ever",
        table: [],
        model: [
          [1, 3],
          [4, 3],
          [7, 2],
          [10, 3],
          [12, 3],
        ],
      },
    ],
    plant: { name: "草本K", from: 3, to: 5.5, flower: 4, store: "球根" },
  },
  "spring-floor-01-p": {
    label: "問題演習",
    forests: [
      {
        name: "森林P（本州中部の山地）",
        type: "summer",
        table: [
          [1, 70],
          [4, 50],
          [7, 4],
          [10, 12],
        ],
        model: [
          [1, 70],
          [2, 70],
          [3, 68],
          [4, 50],
          [5, 15],
          [6, 5],
          [7, 4],
          [8, 4],
          [9, 6],
          [10, 12],
          [11, 45],
          [12, 68],
        ],
      },
      {
        name: "森林Q（九州の低地）",
        type: "ever",
        table: [
          [1, 3],
          [4, 3],
          [7, 2],
          [10, 3],
        ],
        model: [
          [1, 3],
          [4, 3],
          [7, 2],
          [10, 3],
          [12, 3],
        ],
      },
      {
        name: "森林R（東南アジアの低地）",
        type: "rain",
        table: [
          [1, 50],
          [4, 60],
          [7, 4],
          [10, 6],
        ],
        model: [
          [1, 50],
          [2, 55],
          [3, 58],
          [4, 60],
          [5, 30],
          [6, 8],
          [7, 4],
          [8, 4],
          [9, 5],
          [10, 6],
          [11, 25],
          [12, 45],
        ],
        rain: [5, 10],
      },
    ],
    plant: null,
  },
};
const FOREST_COLORS = [COLORS.green, COLORS.red, COLORS.orange];
export const PRESETS = ["forest-floor-01", "forest-floor-01-p", "spring-floor-01", "spring-floor-01-p"];
export const monthLabel = (m) => (m % 1 ? `${Math.floor(m)}月下旬` : `${m}月`);
// 高木が葉を広げている程度（0〜1）：林床の光から読む
export const leafiness = (light) => clamp((72 - light) / 66, 0, 1);

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 440, "森林の階層構造と林床の光の図、光の強さのグラフ");
    const ui = controls(root);
    const first = PRESETS.includes(preset) ? preset : null;
    const st = {
      mode: first && first !== "forest-floor-01" ? "season" : "layers",
      plot: "control",
      data: SEASONS[first] ? first : "forest-floor-01-p",
      forest: 0,
      month: 4,
    };
    select(ui, {
      label: "見るもの",
      value: st.mode,
      options: [
        { value: "layers", label: "階層構造と林床の光（ササの刈り取り）" },
        { value: "season", label: "林床の光の季節変化と春植物" },
      ],
      onChange: (v) => {
        st.mode = v;
        show();
      },
    });
    const layBox = document.createElement("span");
    ui.appendChild(layBox);
    select(layBox, {
      label: "区画",
      value: st.plot,
      options: [
        { value: "control", label: "対照区（ササをそのまま）" },
        { value: "cut", label: "刈り取り区（ササを刈り取る）" },
      ],
      onChange: (v) => (st.plot = v),
    });
    const seaBox = document.createElement("span");
    ui.appendChild(seaBox);
    select(seaBox, {
      label: "データ",
      value: st.data,
      options: Object.entries(SEASONS).map(([value, s]) => ({
        value,
        label: `${s.label}の表（${s.forests.length > 2 ? "森林P・Q・R" : s.plant ? s.plant.name : ""}）`,
      })),
      onChange: (v) => {
        st.data = v;
        st.forest = 0;
        fillForest();
      },
    });
    const forestSel = select(seaBox, { label: "絵に描く森林", options: [], onChange: (v) => (st.forest = Number(v)) });
    function fillForest() {
      forestSel.innerHTML = "";
      SEASONS[st.data].forests.forEach((f, i) => {
        const o = document.createElement("option");
        o.value = String(i);
        o.textContent = f.name;
        forestSel.appendChild(o);
      });
      forestSel.value = String(st.forest);
    }
    fillForest();
    slider(seaBox, { label: "月", min: 1, max: 12.5, step: 0.5, value: st.month, format: monthLabel, onInput: (v) => (st.month = v) });
    function show() {
      layBox.hidden = st.mode !== "layers";
      seaBox.hidden = st.mode !== "season";
    }
    show();
    note(
      root,
      "森林では、高木層・亜高木層・低木層・草本層の<strong>階層構造</strong>が見られ、光は上の層から順に吸収されるので、林床（地表付近）にはわずかな光しか届かない。林床をササが密におおうと、さらに暗くなり、ほかの草本や高木の芽ばえが育ちにくい。<strong>対照区</strong>は、刈り取り以外の条件（年による天候のちがいなど）の影響を除いて、刈り取りの効果だけを比べるためにつくる。落葉広葉樹林（夏緑樹林）では、高木が葉を広げる前の春と、落葉した後の秋〜冬に林床が明るい。カタクリなどの<strong>春植物</strong>は、この明るい時期に葉を広げて光合成を行い、養分を地下にたくわえる。照葉樹林は一年中葉をつけているので林床は一年中暗い。雨緑樹林は乾季に葉を落とす。○は問題の表の値。途中の月の値・高さごとの光・絵はモデル。",
    );
    const anim = loop(root, () => draw());

    const R = rng(13);
    const crown = Array.from({ length: 30 }, () => ({ x: R(), y: R(), r: R() }));

    function tagFor(id) {
      if (first !== id) return;
      text(ctx, `${first.endsWith("-p") ? "問題演習" : "授業用の問題"}の条件（○は表の値）`, 14, 18, {
        size: 12,
        color: COLORS.blue,
        bold: true,
      });
    }

    function drawLayers() {
      tagFor("forest-floor-01");
      const cut = st.plot === "cut";
      text(ctx, cut ? "刈り取り区（ササを刈り取って3年後）" : "対照区（ササが林床を密におおう）", 14, 42, {
        size: 15,
        bold: true,
        color: cut ? COLORS.red : COLORS.ink,
      });
      // 高さの軸を共有する
      const yTop = 64,
        yBot = 380;
      const hy = (h) => yBot - (h / 25) * (yBot - yTop);
      // 森林の絵
      const x0 = 110,
        x1 = 300;
      LAYERS.forEach((L, li) => {
        if (L.name === "草本層" && cut) return;
        const n = [5, 6, 7, 18][li];
        for (let i = 0; i < n; i++) {
          const c = crown[(i * 3 + li * 7) % crown.length];
          const cx = x0 + 10 + ((i + 0.5) / n) * (x1 - x0 - 20) + (c.x - 0.5) * 10;
          const top = hy(L.hi);
          const bottom = hy(L.lo + (L.hi - L.lo) * 0.35);
          if (li < 3) {
            ctx.fillStyle = "#6b4f2a";
            ctx.fillRect(cx - 2, bottom, 4, yBot - bottom);
          }
          ctx.fillStyle = L.color;
          ctx.beginPath();
          if (li === 3) {
            // ササ
            ctx.moveTo(cx - 6, yBot);
            ctx.lineTo(cx, top + c.r * 6);
            ctx.lineTo(cx + 6, yBot);
          } else ctx.ellipse(cx, (top + bottom) / 2, ((x1 - x0) / n) * 0.62, (bottom - top) / 2, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      // 刈り取り区：草本と芽ばえ
      const row = SASA.rows;
      const herbs = cut ? row[1].cut : row[1].control;
      const seeds = cut ? row[2].cut : row[2].control;
      for (let i = 0; i < Math.min(herbs, 15); i++) {
        const cx = x0 + 6 + (i / 15) * (x1 - x0 - 12);
        ctx.fillStyle = ["#d36f8e", "#e0b43a", "#8f6bc2", "#5fa0c8"][i % 4];
        ctx.beginPath();
        ctx.arc(cx, yBot - 6, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < Math.round(seeds / 3); i++) {
        const cx = x0 + 10 + (((i * 37) % 100) / 100) * (x1 - x0 - 20);
        ctx.strokeStyle = "#3f7a3a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, yBot);
        ctx.lineTo(cx, yBot - 10);
        ctx.stroke();
      }
      ctx.fillStyle = "#6b4f2a";
      ctx.fillRect(x0, yBot, x1 - x0, 8);
      // 層の名前
      LAYERS.forEach((L) => {
        const y = hy((L.lo + L.hi) / 2);
        text(ctx, L.name, 14, y + 4, { size: 12, bold: true });
        ctx.strokeStyle = COLORS.grid;
        ctx.beginPath();
        ctx.moveTo(14, hy(L.lo));
        ctx.lineTo(x1, hy(L.lo));
        ctx.stroke();
      });
      text(ctx, cut ? "（刈り取り）" : "（ササ）", 14, hy(1) + 20, { size: 12, color: COLORS.muted });
      // 高さ方向の光のグラフ（対数）
      const gx0 = 336,
        gx1 = 490;
      const lx = (v) => gx0 + (Math.log10(v) / 2) * (gx1 - gx0);
      ctx.strokeStyle = COLORS.grid;
      [1, 10, 100].forEach((v) => {
        ctx.beginPath();
        ctx.moveTo(lx(v), yTop);
        ctx.lineTo(lx(v), yBot);
        ctx.stroke();
        text(ctx, String(v), lx(v), yBot + 16, { size: 12, color: COLORS.muted, align: "center" });
      });
      [0, 5, 10, 15, 20, 25].forEach((h) => text(ctx, `${h}`, gx0 - 6, hy(h) + 4, { size: 12, color: COLORS.muted, align: "right" }));
      ctx.strokeStyle = COLORS.ink;
      ctx.beginPath();
      ctx.moveTo(gx0, yTop);
      ctx.lineTo(gx0, yBot);
      ctx.lineTo(gx1, yBot);
      ctx.stroke();
      text(ctx, "高さ（m）", gx0 - 26, yTop - 8, { size: 12, color: COLORS.muted });
      text(ctx, "光の強さ（林冠の上を100）", gx1 + 8, yBot + 34, { size: 12, color: COLORS.muted, align: "right" });
      const prof = PROFILE[st.plot];
      plotLine(
        ctx,
        prof.map(([h, v]) => [v, h]),
        lx,
        hy,
        { color: COLORS.orange },
      );
      const floor = prof[0][1];
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = COLORS.orange;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(lx(floor), hy(0), 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      text(ctx, `地表 ${floor}`, lx(floor) + 10, hy(0) - 22, { size: 13, bold: true, color: COLORS.orange });
      // 右：表の値の棒
      const X = 540;
      text(ctx, "3年後の結果（表の値）", X, 72, { size: 13, bold: true });
      row.forEach((r, i) => {
        const y = 100 + i * 92;
        text(ctx, r.label, X, y, { size: 12, bold: true });
        [
          ["対照区", r.control, COLORS.muted, !cut],
          ["刈り取り区", r.cut, COLORS.red, cut],
        ].forEach(([lab, v, col, on], j) => {
          const yy = y + 12 + j * 28;
          text(ctx, lab, X, yy + 14, { size: 12, color: on ? COLORS.ink : COLORS.muted, bold: on });
          ctx.fillStyle = col;
          const w = (130 * v) / r.max;
          ctx.fillRect(X + 70, yy + 2, w, 16);
          text(ctx, String(v), X + 76 + w, yy + 15, { size: 13, bold: true });
        });
      });
      text(ctx, "ササが光をさえぎる → ほかの草本や高木の芽ばえが育ちにくい", 14, 428, { size: 13, color: COLORS.red });
    }

    function drawSeason() {
      tagFor(st.data);
      const S = SEASONS[st.data];
      const f = S.forests[st.forest];
      const m = st.month;
      const light = interp(f.model, m);
      text(ctx, `${monthLabel(m)}　${f.name}`, 14, 42, { size: 15, bold: true });
      // 森林の絵
      const leaf = leafiness(light);
      const x0 = 14,
        x1 = 330,
        ground = 250;
      ctx.fillStyle = "#eef3f7";
      ctx.fillRect(x0, 56, x1 - x0, ground - 56);
      for (let i = 0; i < 4; i++) {
        const cx = x0 + 40 + i * 80;
        ctx.strokeStyle = "#6b4f2a";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(cx, ground);
        ctx.lineTo(cx, 110);
        ctx.stroke();
        ctx.lineWidth = 2;
        [-1, 1].forEach((s) => {
          ctx.beginPath();
          ctx.moveTo(cx, 130);
          ctx.lineTo(cx + s * 28, 92);
          ctx.stroke();
        });
        // 葉
        const nLeaf = Math.round(leaf * 14);
        for (let k = 0; k < nLeaf; k++) {
          const c = crown[(k * 2 + i * 5) % crown.length];
          ctx.fillStyle = f.type === "ever" ? "#2f5a34" : "#4f8a3a";
          ctx.beginPath();
          ctx.ellipse(cx + (c.x - 0.5) * 70, 76 + c.y * 50, 12, 8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // 林床に届く光
      ctx.fillStyle = `rgba(255,214,74,${0.15 + 0.6 * (light / 100)})`;
      ctx.fillRect(x0, ground - 14, x1 - x0, 14);
      ctx.fillStyle = "#6b4f2a";
      ctx.fillRect(x0, ground, x1 - x0, 40);
      // 春植物
      const P = S.plant;
      if (P) {
        const up = m >= P.from && m <= P.to;
        const px = x0 + 200;
        ctx.fillStyle = "#e8d9a0";
        ctx.beginPath();
        ctx.ellipse(px, ground + 22, 8, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, P.store, px + 12, ground + 26, { size: 12, color: "#fff" });
        if (up) {
          ctx.strokeStyle = "#3f7a3a";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px, ground + 16);
          ctx.lineTo(px, ground - 22);
          ctx.stroke();
          ctx.fillStyle = "#4f8a3a";
          ctx.beginPath();
          ctx.ellipse(px - 9, ground - 6, 9, 3.5, 0.4, 0, Math.PI * 2);
          ctx.ellipse(px + 9, ground - 6, 9, 3.5, -0.4, 0, Math.PI * 2);
          ctx.fill();
          if (Math.abs(m - P.flower) < 0.6) {
            ctx.fillStyle = "#c86fb0";
            ctx.beginPath();
            ctx.arc(px, ground - 24, 5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        text(ctx, `${P.name}：${up ? "地上に葉がある" : "地下の" + P.store + "だけ"}`, x0, ground + 62, {
          size: 13,
          bold: true,
          color: up ? COLORS.green : COLORS.muted,
        });
      }
      text(ctx, `林床の光 ${Math.round(light)}（林冠の上を100）`, x0, ground + (P ? 84 : 62), {
        size: 13,
        bold: true,
        color: COLORS.orange,
      });
      if (f.rain) {
        const wet = m >= f.rain[0] && m < f.rain[1] + 1;
        text(ctx, wet ? "雨季（5〜10月）" : "乾季（11〜4月）", x0, ground + (P ? 106 : 84), { size: 13, bold: true, color: COLORS.blue });
      }

      // グラフ
      const X = 380;
      const b = { x: X, y: 60, w: 350, h: 210 };
      const g = axes(ctx, b, {
        xMin: 1,
        xMax: 12.5,
        yMin: 0,
        yMax: 100,
        yLabel: "林床の光の強さ（林冠の上を100）",
        xTicks: [1, 3, 5, 7, 9, 11],
        yTicks: [0, 25, 50, 75, 100],
      });
      text(ctx, "月", b.x + b.w, b.y + b.h + 30, { size: 12, color: COLORS.muted, align: "right" });
      S.forests.forEach((ff, i) => {
        const col = FOREST_COLORS[i];
        plotLine(ctx, ff.model, g.px, g.py, { color: col, width: i === st.forest ? 2.5 : 1.5, dash: ff.table.length ? [] : [5, 4] });
        ff.table.forEach(([mm, v]) => {
          ctx.fillStyle = "#fff";
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(g.px(mm), g.py(v), 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      });
      // 春植物の期間
      if (P) {
        ctx.fillStyle = "rgba(79,138,58,0.15)";
        ctx.fillRect(g.px(P.from), b.y, g.px(P.to) - g.px(P.from), b.h);
        text(ctx, `${P.name}が葉を広げる期間`, g.px(P.from) + 4, b.y + 14, { size: 12, color: COLORS.green, bold: true });
      }
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(g.px(m), b.y);
      ctx.lineTo(g.px(m), b.y + b.h);
      ctx.stroke();
      ctx.setLineDash([]);
      // 凡例
      S.forests.forEach((ff, i) => {
        const y = 322 + i * 20;
        ctx.fillStyle = FOREST_COLORS[i];
        ctx.fillRect(X, y - 10, 12, 12);
        text(ctx, ff.name, X + 16, y, { size: 12, bold: i === st.forest });
      });
      // 高木の葉のようす
      const lf = leafiness(interp(f.model, m));
      const state =
        f.type === "ever"
          ? "一年中葉をつけている"
          : lf > 0.6
            ? "高木が葉を広げている"
            : lf < 0.25
              ? "高木が葉を落としている"
              : "高木が葉を広げはじめ／落としはじめ";
      text(ctx, `絵の森林：${state}`, X, 322 + S.forests.length * 20 + 8, { size: 12, color: COLORS.muted });
      const tip = P ? "高木が葉を広げる前の明るい時期に光合成 → 養分を地下にたくわえる" : "林床が明るい時期 ＝ 高木が葉を落としている時期";
      text(ctx, tip, 14, 428, { size: 13, color: COLORS.red });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "season") drawSeason();
      else drawLayers();
    }
    return { destroy: () => anim.stop() };
  },
};

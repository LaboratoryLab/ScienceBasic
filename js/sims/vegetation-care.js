// 植生の管理と遷移：火入れ・刈り取り・伐採で、草本の種数や木の被度、高さごとの被度がどう変わるか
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

// ---------- 草原の管理 ----------
// grassland-01：10年後の値（表）。途中の年はモデル（はじめは種数28・低木の被度2とした）。
export const GRASS_L = {
  years: 10,
  plots: [
    { name: "区画1", care: "毎年火入れ", species: 28, cover: 2 },
    { name: "区画2", care: "毎年刈り取り", species: 25, cover: 4 },
    { name: "区画3", care: "何もしない", species: 12, cover: 65 },
  ],
};
export const grassAt = (p, t) => {
  const f = clamp(t / GRASS_L.years, 0, 1);
  return { species: 28 + (p.species - 28) * f, cover: 2 + (p.cover - 2) * f * f };
};
// grassland-01-p：火入れをやめた区画（表）と、続けた区画（表は範囲だけ）
export const GRASS_P = {
  years: [0, 5, 10, 20, 30],
  species: [30, 27, 18, 9, 6],
  cover: [0, 5, 35, 70, 85],
  keepSpecies: [28, 31],
  keepCover: [0, 3],
};

// ---------- 高さごとの被度 ----------
export const SLOPES = {
  "slope-01": {
    label: "授業用の問題",
    surveys: [10, 20],
    known: true,
    plots: [
      {
        name: "区画P",
        care: "何もしない",
        v: [
          [60, 40, 10],
          [25, 30, 75],
        ],
      },
      {
        name: "区画Q",
        care: "毎年刈り取り",
        v: [
          [85, 0, 0],
          [85, 0, 0],
        ],
      },
      {
        name: "区画R",
        care: "10年後に1m以上の木を伐採",
        v: [
          [60, 40, 10],
          [70, 45, 0],
        ],
      },
    ],
  },
  "slope-01-p": {
    label: "問題演習",
    surveys: [15, 25],
    known: false,
    plots: [
      {
        name: "区画X",
        care: "",
        v: [
          [55, 45, 20],
          [75, 40, 0],
        ],
      },
      {
        name: "区画Y",
        care: "",
        v: [
          [90, 0, 0],
          [90, 0, 0],
        ],
      },
      {
        name: "区画Z",
        care: "",
        v: [
          [55, 45, 20],
          [20, 25, 80],
        ],
      },
    ],
  },
};
export const BANDS = ["0〜1 m", "1〜4 m", "4 m 以上"];
const BAND_COLORS = ["#a7c46a", "#6f9a4a", "#2f6b3a"];

export const PRESETS = ["grassland-01", "grassland-01-p", "slope-01", "slope-01-p"];

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 440, "管理の異なる区画の植生の図と、種数・被度のグラフ");
    const ui = controls(root);
    const first = PRESETS.includes(preset) ? preset : null;
    const st = { data: first || "grassland-01", year: 0, survey: 1 };
    select(ui, {
      label: "データ",
      value: st.data,
      options: [
        { value: "grassland-01", label: "授業用：草原の火入れ・刈り取り（10年後）" },
        { value: "grassland-01-p", label: "問題演習：火入れをやめた草原（30年間）" },
        { value: "slope-01", label: "授業用：造成地の斜面（高さごとの被度）" },
        { value: "slope-01-p", label: "問題演習：耕作放棄地（高さごとの被度）" },
      ],
      onChange: (v) => {
        st.data = v;
        setYearMax();
        show();
      },
    });
    const yearBox = document.createElement("span");
    ui.appendChild(yearBox);
    const yr = slider(yearBox, {
      label: "年数",
      min: 0,
      max: 10,
      step: 1,
      value: 0,
      format: (v) => `${v} 年`,
      onInput: (v) => (st.year = v),
    });
    const surveyBox = document.createElement("span");
    ui.appendChild(surveyBox);
    const sv = select(surveyBox, { label: "絵に描く調査", options: [], onChange: (v) => (st.survey = Number(v)) });
    function setYearMax() {
      const mx = st.data === "grassland-01" ? 10 : 30;
      yr.input.max = mx;
      st.year = Math.min(st.year, mx);
      yr.value = st.year;
      if (SLOPES[st.data]) {
        sv.innerHTML = "";
        SLOPES[st.data].surveys.forEach((y, i) => {
          const o = document.createElement("option");
          o.value = String(i);
          o.textContent = `${y}年後`;
          sv.appendChild(o);
        });
        sv.value = String(st.survey);
      }
    }
    function show() {
      yearBox.hidden = !!SLOPES[st.data];
      surveyBox.hidden = !SLOPES[st.data];
    }
    if (st.data === "grassland-01") st.year = 10;
    if (st.data === "grassland-01-p") st.year = 30;
    setYearMax();
    show();
    note(
      root,
      "草原や明るい場所の植生は、放っておくと<strong>遷移</strong>が進み、木が育って地表に届く光が弱くなるので、明るい場所を好む草本が育ちにくくなる。毎年の火入れや刈り取りは木の芽ばえや若い木を除き、遷移の進行をおさえて草原を保つ。高い木を伐採すると地表が明るくなり、土壌に残る種子（埋土種子）や切り株から出た芽、草本が育つ（<strong>二次遷移</strong>）。<strong>被度</strong>は、地面を上から見たとき、植物の葉がおおう面積の割合。表の値は○や棒の数値で示した。途中の年の値と絵はモデル。",
    );
    const anim = loop(root, () => draw());

    const R = rng(17);
    const spots = Array.from({ length: 80 }, () => ({ x: R(), y: R(), r: R() }));

    function tag() {
      if (first && st.data === first)
        text(ctx, `${first.endsWith("-p") ? "問題演習" : "授業用の問題"}の条件（表の値）`, 14, 18, {
          size: 12,
          color: COLORS.blue,
          bold: true,
        });
    }

    // 区画の絵：草（低い）・低木（中）・高木（高い）。cover は 0〜100。
    function plotPic(x, y, w, h, low, mid, high, burnt) {
      ctx.fillStyle = "#eef3f7";
      ctx.fillRect(x, y, w, h);
      const ground = y + h - 8;
      ctx.fillStyle = burnt ? "#5a4a3a" : "#8a6a3a";
      ctx.fillRect(x, ground, w, 8);
      const nH = Math.round(high / 12);
      for (let i = 0; i < nH; i++) {
        const s = spots[i];
        const cx = x + 14 + ((i + s.x * 0.6) / Math.max(nH, 1)) * (w - 28);
        ctx.fillStyle = "#6b4f2a";
        ctx.fillRect(cx - 2, ground - h * 0.6, 4, h * 0.6);
        ctx.fillStyle = BAND_COLORS[2];
        ctx.beginPath();
        ctx.ellipse(cx, ground - h * 0.7, 18, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const nM = Math.round(mid / 8);
      for (let i = 0; i < nM; i++) {
        const s = spots[i + 20];
        const cx = x + 10 + s.x * (w - 20);
        ctx.fillStyle = BAND_COLORS[1];
        ctx.beginPath();
        ctx.ellipse(cx, ground - 20 - s.r * 6, 11, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const nL = Math.round(low / 4);
      for (let i = 0; i < nL; i++) {
        const s = spots[i + 40 - (i >= 40 ? 40 : 0)];
        const cx = x + 4 + ((i + 0.5) / Math.max(nL, 1)) * (w - 8);
        ctx.strokeStyle = "#b8a24a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, ground);
        ctx.lineTo(cx - 3, ground - 10 - s.r * 6);
        ctx.moveTo(cx, ground);
        ctx.lineTo(cx + 3, ground - 9 - s.y * 6);
        ctx.stroke();
      }
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);
    }

    function drawGrassL() {
      tag();
      const t = st.year;
      text(ctx, `管理を始めてから ${t} 年${t === 10 ? "（調べた年・表の値）" : ""}`, 14, 42, { size: 15, bold: true });
      const w = 230;
      GRASS_L.plots.forEach((p, i) => {
        const x = 14 + i * (w + 16);
        const v = grassAt(p, t);
        text(ctx, `${p.name}：${p.care}`, x, 66, { size: 13, bold: true });
        plotPic(x, 74, w, 130, 100 - v.cover * 0.6, v.cover, 0, p.care.includes("火入れ"));
        // 棒
        const rows = [
          ["草本の種数", v.species, 35, COLORS.green, ""],
          ["低木の被度", v.cover, 100, "#6f9a4a", "％"],
        ];
        rows.forEach(([lab, val, mx, col, u], k) => {
          const y = 226 + k * 44;
          text(ctx, lab, x, y, { size: 12 });
          ctx.fillStyle = COLORS.grid;
          ctx.fillRect(x, y + 6, 170, 14);
          ctx.fillStyle = col;
          ctx.fillRect(x, y + 6, (170 * val) / mx, 14);
          text(ctx, `${Math.round(val)}${u}`, x + 176, y + 18, { size: 13, bold: true });
        });
      });
      const lines =
        t >= 10
          ? [
              "何もしない区画：遷移が進んで低木が増え（被度65％）、草本の種数は12に減った。",
              "火入れ・刈り取り：低木はほとんど育たず（2％・4％）、草本の種数は多いまま。",
              "→ 管理は遷移の進行をおさえて草原を保っている。木が増えると地表が暗くなる。",
            ]
          : ["年数を10年まで進めると、表の結果を比べられる。"];
      lines.forEach((l, k) => text(ctx, l, 14, 340 + k * 24, { size: 13, color: t >= 10 && k === 2 ? COLORS.red : COLORS.ink }));
    }

    function drawGrassP() {
      tag();
      const t = st.year;
      const sp = interp(
        GRASS_P.years.map((y, i) => [y, GRASS_P.species[i]]),
        t,
      );
      const cv = interp(
        GRASS_P.years.map((y, i) => [y, GRASS_P.cover[i]]),
        t,
      );
      text(ctx, `火入れをやめてから ${t} 年`, 14, 42, { size: 15, bold: true });
      text(ctx, "火入れをやめた区画", 14, 66, { size: 13, bold: true, color: COLORS.red });
      plotPic(14, 74, 210, 150, 100 - cv * 0.8, cv * 0.5, cv, false);
      text(ctx, `草本の種数 ${Math.round(sp)}　木の被度 ${Math.round(cv)}％`, 14, 246, { size: 13, bold: true });
      text(ctx, "火入れを続けた区画", 244, 66, { size: 13, bold: true });
      plotPic(244, 74, 210, 150, 100, 2, 0, true);
      text(ctx, "種数 28〜31　被度 0〜3％", 244, 246, { size: 13, bold: true });
      const lines = [
        "木（高さ2m以上）が育って被度が大きくなる → 地表に届く光が弱くなる",
        "→ 明るい場所を好む草本が育ちにくくなり、種数が減る",
        "火入れを続けた区画と比べると、変化が天候などではなく、",
        "火入れをやめたことによると判断しやすい",
      ];
      lines.forEach((l, k) => text(ctx, l, 14, 290 + k * 22, { size: 13, color: k < 2 ? COLORS.red : COLORS.ink }));
      // グラフ
      const X = 520;
      const b1 = { x: X, y: 56, w: 220, h: 130 };
      const g1 = axes(ctx, b1, {
        xMin: 0,
        xMax: 30,
        yMin: 0,
        yMax: 35,
        yLabel: "草本の種数",
        yTicks: [0, 10, 20, 30],
        xTicks: [0, 10, 20, 30],
      });
      ctx.fillStyle = "rgba(120,120,120,0.18)";
      ctx.fillRect(b1.x, g1.py(GRASS_P.keepSpecies[1]), b1.w, g1.py(GRASS_P.keepSpecies[0]) - g1.py(GRASS_P.keepSpecies[1]));
      const b2 = { x: X, y: 240, w: 220, h: 130 };
      const g2 = axes(ctx, b2, {
        xMin: 0,
        xMax: 30,
        yMin: 0,
        yMax: 100,
        xLabel: "火入れをやめてからの年数",
        yLabel: "木の被度（％）",
        yTicks: [0, 50, 100],
        xTicks: [0, 10, 20, 30],
      });
      ctx.fillStyle = "rgba(120,120,120,0.25)";
      ctx.fillRect(b2.x, g2.py(GRASS_P.keepCover[1]), b2.w, g2.py(GRASS_P.keepCover[0]) - g2.py(GRASS_P.keepCover[1]));
      [
        [g1, GRASS_P.species, COLORS.green],
        [g2, GRASS_P.cover, "#2f6b3a"],
      ].forEach(([g, vals, col]) => {
        const pts = GRASS_P.years.map((y, i) => [y, vals[i]]);
        const upto = pts.filter(([x]) => x <= t);
        upto.push([t, interp(pts, t)]);
        plotLine(ctx, upto, g.px, g.py, { color: col });
        pts.forEach(([x, y]) => ring(g.px(x), g.py(y), col));
      });
      [b1, b2].forEach((b, k) => {
        const g = k ? g2 : g1;
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(g.px(t), b.y);
        ctx.lineTo(g.px(t), b.y + b.h);
        ctx.stroke();
        ctx.setLineDash([]);
      });
      ctx.fillStyle = "rgba(120,120,120,0.25)";
      ctx.fillRect(X, 418, 14, 12);
      text(ctx, "灰色の帯：火入れを続けた区画の範囲", X + 18, 428, { size: 12, color: COLORS.muted });
    }

    function ring(x, y, col) {
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    function drawSlope() {
      tag();
      const S = SLOPES[st.data];
      const si = st.survey;
      text(ctx, `高さごとの被度（％）　絵は ${S.surveys[si]}年後`, 14, 42, { size: 15, bold: true });
      const w = 232;
      S.plots.forEach((p, i) => {
        const x = 14 + i * (w + 14);
        text(ctx, p.name, x, 66, { size: 13, bold: true });
        if (p.care) text(ctx, p.care, x + 50, 66, { size: 12, color: COLORS.muted });
        const v = p.v[si];
        plotPic(x, 74, w, 120, v[0], v[1], v[2], false);
        // 高さごとの棒（左：前の調査、右：後の調査）
        BANDS.forEach((bnd, k) => {
          const y = 214 + k * 40;
          text(ctx, bnd, x, y + 14, { size: 12 });
          p.v.forEach((vv, j) => {
            const yy = y + j * 16;
            ctx.fillStyle = COLORS.grid;
            ctx.fillRect(x + 62, yy + 2, 120, 13);
            ctx.fillStyle = BAND_COLORS[k];
            ctx.globalAlpha = j === si ? 1 : 0.45;
            ctx.fillRect(x + 62, yy + 2, (120 * vv[k]) / 100, 13);
            ctx.globalAlpha = 1;
            text(ctx, `${vv[k]}`, x + 188, yy + 13, { size: 12, bold: j === si });
          });
        });
        // 変化
        const a = p.v[0],
          b = p.v[1];
        const msg =
          b[2] > a[2] + 20
            ? "4 m以上が増え、低い層が減った"
            : a[1] === 0 && b[1] === 0
              ? "1 m以上がずっと0"
              : b[2] < a[2]
                ? "4 m以上がなくなり、低い層が増えた"
                : "";
        text(ctx, msg, x, 344, { size: 12, color: COLORS.red, bold: true });
      });
      text(ctx, `棒：上が${S.surveys[0]}年後、下が${S.surveys[1]}年後`, 744, 18, { size: 12, color: COLORS.muted, align: "right" });
      const notes = [
        "何もしない → 遷移が進み、4 m以上の木が増えて林床が暗くなり、低い植物が減る",
        "毎年刈り取る → 木の芽ばえや若い木が除かれ、1 m以上が育たない（草原のまま）",
        "途中で伐採する → 4 m以上がなくなり、明るくなって低い層・中ほどの層が育つ（二次遷移）",
      ];
      text(ctx, "管理ごとの特徴", 14, 372, { size: 12, color: COLORS.muted, bold: true });
      notes.forEach((l, k) => text(ctx, l, 14, 392 + k * 18, { size: 12 }));
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.data === "grassland-01") drawGrassL();
      else if (st.data === "grassland-01-p") drawGrassP();
      else drawSlope();
    }
    return { destroy: () => anim.stop() };
  },
};

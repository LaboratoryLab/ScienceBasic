// 植生の遷移（一次・二次・湿性）、ギャップでの陽樹・陰樹の苗木、埋土種子の発芽
import { createCanvas, controls, select, button, note, loop, text, axes, plotLine, rng, clamp, lerp, COLORS } from "./lib.js";

// 遷移の段階。p は遷移の進み具合（0〜1）。
export const STAGES = [
  { until: 0.08, label: "裸地・荒原", sub: "地衣類・コケ植物" },
  { until: 0.2, label: "草原", sub: "一年生草本 → ススキ・イタドリなど" },
  { until: 0.32, label: "低木林", sub: "ヤシャブシ・アカマツの若木など" },
  { until: 0.55, label: "陽樹林", sub: "アカマツ・コナラなど（林床に陰樹の幼木）" },
  { until: 0.8, label: "混交林", sub: "陽樹と陰樹がまじる" },
  { until: 1.01, label: "陰樹林（極相林）", sub: "スダジイ・タブノキなど" },
];
const WET_STAGES = [
  { until: 0.12, label: "湖沼", sub: "沈水植物・浮葉植物" },
  { until: 0.24, label: "湿原", sub: "ヨシ・ミズゴケなど（土砂や遺体がたまる）" },
  { until: 0.34, label: "草原", sub: "陸地になり、ススキなど" },
  ...STAGES.slice(2),
];
function piece(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return lerp(y0, y1, (x - x0) / (x1 - x0));
    }
  }
  return pts[pts.length - 1][1];
}
// 地表（林床）に届く光の強さ（%）
export const floorLight = (p) =>
  piece(
    [
      [0, 100],
      [0.08, 95],
      [0.2, 40],
      [0.32, 25],
      [0.55, 12],
      [0.8, 6],
      [1, 3],
    ],
    p,
  );
// 遷移の種類。pOf：年数→進み具合、light：年数→林床の光（%）、soil：年数→土壌の厚さ（cm）、org：年数→土壌の有機物（%）
export const KINDS = {
  primary: {
    label: "一次遷移（溶岩の上から）",
    years: 1000,
    pOf: [
      [0, 0],
      [1000, 1],
    ],
    soil: [
      [0, 0],
      [40, 2],
      [135, 8],
      [320, 20],
      [1000, 45],
    ],
    org: [
      [0, 0],
      [40, 1],
      [135, 4],
      [320, 7],
      [1000, 12],
    ],
  },
  secondary: {
    label: "二次遷移（山火事・伐採・耕作放棄の跡から）",
    years: 200,
    pOf: [
      [0, 0.08],
      [2, 0.1],
      [12, 0.26],
      [50, 0.5],
      [120, 0.8],
      [200, 1],
    ],
    light: [
      [0, 100],
      [2, 95],
      [12, 70],
      [50, 8],
      [120, 5],
      [200, 3],
    ],
    soil: [
      [0, 25],
      [200, 45],
    ],
    org: [
      [0, 5],
      [200, 12],
    ],
  },
  wet: {
    label: "湿性遷移（湖沼から）",
    years: 1000,
    wet: true,
    pOf: [
      [0, 0],
      [1000, 1],
    ],
    light: [
      [0, 100],
      [240, 100],
      [340, 60],
      [450, 30],
      [550, 15],
      [800, 6],
      [1000, 3],
    ],
    soil: [
      [0, 0],
      [240, 10],
      [1000, 45],
    ],
    org: [
      [0, 2],
      [240, 8],
      [1000, 12],
    ],
  },
};
export const pAt = (kind, year) => clamp(piece(KINDS[kind].pOf, year), 0, 1);
export const lightAt = (kind, year) => (KINDS[kind].light ? piece(KINDS[kind].light, year) : floorLight(pAt(kind, year)));
export const stageAt = (p, wet = false) => (wet ? WET_STAGES : STAGES).find((s) => p < s.until) || STAGES[STAGES.length - 1];
// 湿性遷移の水深（相対値 1→0）
const depthAt = (p) => clamp(1 - p / 0.24, 0, 1);

// 問題の地点（表の値）
const SITES_PRIMARY = {
  "primary-succession-01": {
    kind: "primary",
    label: "授業用の問題（地点A〜D）",
    marks: [
      { name: "B", year: 40, soil: 2, org: 1, light: 100, veg: "コケ植物・地衣類がまばら" },
      { name: "D", year: 135, soil: 8, org: 4, light: 70, veg: "ススキなどの草原" },
      { name: "C", year: 320, soil: 20, org: 7, light: 25, veg: "落葉広葉樹の低木と高木" },
      { name: "A", year: 1000, soil: 45, org: 12, light: 3, veg: "常緑広葉樹の高木の森林" },
    ],
  },
  "primary-succession-01-p": {
    kind: "secondary",
    label: "問題演習（地点P〜S）",
    marks: [
      { name: "P", year: 2, light: 95, veg: "一年生の草本" },
      { name: "Q", year: 12, light: 70, veg: "ススキなどの草本とアカマツなどの低木" },
      { name: "R", year: 50, light: 8, veg: "アカマツの高木林、林床にシイ・カシの幼木" },
      { name: "S", year: 200, light: 3, veg: "シイ・カシの高木林、林床にもシイ・カシの幼木" },
    ],
  },
};

// ギャップ実験の表の値（伸びは5年間の高さの増加量の相対値、dead は枯死）
export const GAPS = {
  "succession-01": {
    label: "授業用の問題（種X・種Y）",
    names: ["種X", "種Y"],
    light: [2, 10, 60],
    grow: [
      [null, 14, 72],
      [4, 19, 25],
    ],
  },
  "succession-01-p": {
    label: "問題演習（種U・種V）",
    names: ["種U", "種V"],
    light: [3, 15, 50],
    surv: [
      [70, 80, 85],
      [5, 40, 90],
    ],
    grow: [
      [3, 12, 22],
      [1, 10, 68],
    ],
  },
};
const SITE_NAMES = ["林内（林冠が閉じた所）", "小さなギャップ", "大きなギャップ"];
const SITE_SHORT = ["林内", "小ギャップ", "大ギャップ"];

// 埋土種子の発芽実験の表の値
export const SEEDS = {
  "seedbank-01": {
    label: "授業用の問題（表層の土・深い層の土）",
    rows: ["表層の土", "深い層の土"],
    cols: ["明所", "暗所"],
    v: [
      [85, 6],
      [40, 2],
    ],
    // 林床は暗所、ギャップは明所にあたる（列の番号）
    floorCol: 1,
    gapCol: 0,
  },
  "seedbank-01-p": {
    label: "問題演習（光と温度の変化）",
    rows: ["明所", "暗所"],
    cols: ["温度一定", "変温"],
    v: [
      [30, 75],
      [3, 20],
    ],
    // 林床は暗所・温度一定（行1列0）、ギャップは明所・変温（行0列1）
    floorCell: [1, 0],
    gapCell: [0, 1],
    swing: { floor: 3, gap: 14 },
  },
};

export const PRESETS = [...Object.keys(GAPS), ...Object.keys(SEEDS), ...Object.keys(SITES_PRIMARY), "grassland-01", "grassland-01-p"];

const LEAF = { sun: "#8cc66d", shade: "#2f6b45" };

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 440, "植生の断面図と、林床の光・土壌の変化のグラフ");
    const ui = controls(root);
    const st = { mode: "succession", kind: "primary", sites: null, gap: "succession-01", seed: "seedbank-01", place: "gap", site: 2, t: 0 };
    if (GAPS[preset]) Object.assign(st, { mode: "gap", gap: preset });
    else if (SEEDS[preset]) Object.assign(st, { mode: "seed", seed: preset });
    else if (SITES_PRIMARY[preset]) Object.assign(st, { kind: SITES_PRIMARY[preset].kind, sites: preset });
    else if (preset === "grassland-01") st.kind = "wet";
    else if (preset === "grassland-01-p") st.kind = "primary";
    const tag = preset ? (preset.endsWith("-p") ? "問題演習の条件" : "授業用の問題の条件") : "";

    select(ui, {
      label: "見るもの",
      value: st.mode,
      options: [
        { value: "succession", label: "遷移の進み方" },
        { value: "gap", label: "ギャップでの苗木の生存と成長" },
        { value: "seed", label: "埋土種子の発芽" },
      ],
      onChange: (v) => {
        st.mode = v;
        st.t = 0;
        show();
      },
    });
    const sucBox = document.createElement("span");
    ui.appendChild(sucBox);
    select(sucBox, {
      label: "遷移の種類",
      value: st.kind,
      options: Object.entries(KINDS).map(([value, k]) => ({ value, label: k.label })),
      onChange: (v) => {
        st.kind = v;
        if (st.sites && SITES_PRIMARY[st.sites].kind !== v) st.sites = null;
        st.t = 0;
        fillMarks();
      },
    });
    const markSel = select(sucBox, {
      label: "表の地点へ",
      value: "",
      options: [],
      onChange: (v) => {
        if (v === "") return;
        const m = SITES_PRIMARY[st.sites].marks.find((x) => x.name === v);
        st.t = m.year / KINDS[st.kind].years;
      },
    });
    function fillMarks() {
      markSel.innerHTML = "";
      const list = st.sites ? SITES_PRIMARY[st.sites].marks : [];
      for (const o of [
        { value: "", label: list.length ? "（選ぶ）" : "（問題の地点なし）" },
        ...list.map((m) => ({ value: m.name, label: `地点${m.name}（${m.year}年）` })),
      ]) {
        const el = document.createElement("option");
        el.value = o.value;
        el.textContent = o.label;
        markSel.appendChild(el);
      }
      markSel.parentNode.hidden = !list.length;
    }
    fillMarks();
    const gapBox = document.createElement("span");
    ui.appendChild(gapBox);
    select(gapBox, {
      label: "データ",
      value: st.gap,
      options: Object.entries(GAPS).map(([value, g]) => ({ value, label: g.label })),
      onChange: (v) => ((st.gap = v), (st.t = 0)),
    });
    select(gapBox, {
      label: "苗木を植えた場所",
      value: String(st.site),
      options: SITE_NAMES.map((label, i) => ({ value: String(i), label })),
      onChange: (v) => ((st.site = Number(v)), (st.t = 0)),
    });
    const seedBox = document.createElement("span");
    ui.appendChild(seedBox);
    select(seedBox, {
      label: "データ",
      value: st.seed,
      options: Object.entries(SEEDS).map(([value, g]) => ({ value, label: g.label })),
      onChange: (v) => (st.seed = v),
    });
    select(seedBox, {
      label: "場所",
      value: st.place,
      options: [
        { value: "floor", label: "林冠が閉じた林床" },
        { value: "gap", label: "ギャップ・伐採跡地" },
      ],
      onChange: (v) => (st.place = v),
    });
    button(ui, "はじめから", () => (st.t = 0), false);
    function show() {
      sucBox.hidden = st.mode !== "succession";
      gapBox.hidden = st.mode !== "gap";
      seedBox.hidden = st.mode !== "seed";
    }
    show();
    note(
      root,
      "「遷移の進み方」：遷移が進むと土壌が厚くなって有機物（腐植）が増え、水や栄養分を保つ力が高まる。森林が発達すると林床に届く光は弱くなり、光補償点の高い陽樹の幼木は育たず、光補償点の低い陰樹の幼木は育つので、最後は<strong>陰樹林（極相林）</strong>になる。二次遷移は土壌や埋土種子・根が残っているので一次遷移より速い。湖沼から始まる湿性遷移では、土砂や植物の遺体がたまって浅くなり、湿原・草原を経て森林になる。「ギャップ」：極相林で高木が倒れてできたギャップに苗木を植えた実験の表の値。「埋土種子」：土の中の種子は、光が当たる・地温の変化が大きいなどギャップの条件で発芽しやすい。年数や図の植生はモデル。",
    );

    const anim = loop(root, (dt) => {
      st.t = Math.min(1, st.t + dt / (st.mode === "gap" ? 8 : st.mode === "seed" ? 6 : 18));
      draw();
    });

    // ---------- 遷移 ----------
    const R = rng(7);
    const spots = Array.from({ length: 40 }, () => ({ x: 20 + R() * 360, r: R(), s: R() }));

    function clipPic(y0, y1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(10, y0, 380, y1 - y0);
      ctx.clip();
    }

    function tree(x, base, h, color, round) {
      ctx.fillStyle = "#7a5a3a";
      ctx.fillRect(x - 3, base - h * 0.45, 6, h * 0.45);
      ctx.fillStyle = color;
      ctx.beginPath();
      if (round) ctx.ellipse(x, base - h * 0.68, h * 0.24, h * 0.3, 0, 0, Math.PI * 2);
      else {
        ctx.moveTo(x, base - h);
        ctx.lineTo(x - h * 0.26, base - h * 0.35);
        ctx.lineTo(x + h * 0.26, base - h * 0.35);
        ctx.closePath();
      }
      ctx.fill();
    }

    function drawSuccession() {
      const k = KINDS[st.kind];
      const year = st.t * k.years;
      const p = pAt(st.kind, year);
      const s = stageAt(p, k.wet);
      const base = 300;
      const L = lightAt(st.kind, year);
      const soilCm = piece(k.soil, year);
      const soilH = 3 + soilCm * 0.7;
      clipPic(92, base + 46);
      ctx.fillStyle = "#eef6fb";
      ctx.fillRect(10, 92, 380, base - 92);
      ctx.fillStyle = "#a9a39b";
      ctx.fillRect(10, base, 380, 46);
      ctx.fillStyle = "#7b5b3c";
      ctx.fillRect(10, base, 380, Math.min(44, soilH));
      // 湿性遷移：水と堆積物
      const dep = k.wet ? depthAt(p) : 0;
      if (k.wet && dep > 0) {
        ctx.fillStyle = COLORS.water;
        ctx.fillRect(10, base - 70 * dep, 380, 70 * dep);
        if (p < 0.14) {
          ctx.strokeStyle = "#4f9a62";
          ctx.lineWidth = 2;
          for (let i = 0; i < 10; i++) {
            ctx.beginPath();
            ctx.moveTo(30 + i * 36, base);
            ctx.quadraticCurveTo(24 + i * 36, base - 25, 34 + i * 36, base - 70 * dep + 4);
            ctx.stroke();
            ctx.fillStyle = "#6aa84f";
            ctx.beginPath();
            ctx.ellipse(36 + i * 36, base - 70 * dep, 8, 3, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      const pv = k.wet ? Math.max(0, (p - 0.24) / 0.76) * 0.92 + 0.08 * (p >= 0.24) : p;
      const grass = clamp((pv - 0.05) / 0.1, 0, 1) * (1 - clamp((pv - 0.45) / 0.3, 0, 0.8));
      const shrub = clamp((pv - 0.17) / 0.12, 0, 1) * (1 - clamp((pv - 0.5) / 0.25, 0, 0.85));
      const sunN = Math.round(6 * clamp((pv - 0.28) / 0.2, 0, 1) * (1 - 0.85 * clamp((pv - 0.55) / 0.4, 0, 1)));
      const shadeN = Math.round(6 * clamp((pv - 0.45) / 0.45, 0, 1));
      const seedlings = clamp((pv - 0.38) / 0.1, 0, 1);
      spots.forEach((sp, i) => {
        if (!k.wet && (p < 0.2 || i % 3 === 0)) {
          ctx.fillStyle = "#9fae8c";
          ctx.beginPath();
          ctx.ellipse(sp.x, base - 2, 5 + sp.s * 5, 3, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // 湿原のヨシ
        if (k.wet && p >= 0.12 && p < 0.3 && sp.r < 0.8) {
          ctx.strokeStyle = "#8aa04f";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sp.x, base);
          ctx.lineTo(sp.x + 3, base - 40 - sp.s * 20);
          ctx.stroke();
        }
        if (sp.r < grass && !(k.wet && p < 0.24)) {
          ctx.strokeStyle = "#7fae4f";
          ctx.lineWidth = 2;
          for (let b = -1; b <= 1; b++) {
            ctx.beginPath();
            ctx.moveTo(sp.x, base);
            ctx.lineTo(sp.x + b * 6, base - 22 - sp.s * 14);
            ctx.stroke();
          }
        }
      });
      for (let i = 0; i < 6; i++) {
        if (i / 6 < shrub) {
          ctx.fillStyle = "#6fa055";
          ctx.beginPath();
          ctx.ellipse(42 + i * 62, base - 22, 22, 20, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (let i = 0; i < sunN; i++) tree(45 + i * 62, base, 160, LEAF.sun, true);
      for (let i = 0; i < shadeN; i++) tree(72 + i * 62, base, 190, LEAF.shade, false);
      // 林床の陰樹の幼木
      for (let i = 0; i < Math.round(7 * seedlings); i++) tree(30 + i * 52, base, 26, LEAF.shade, false);
      // 林床の光
      ctx.fillStyle = `rgba(255, 210, 60, ${0.15 + 0.6 * (L / 100)})`;
      ctx.fillRect(14, base - 10, 372, 8);
      ctx.restore();
      text(ctx, s.label, 16, 50, { size: 17, bold: true });
      text(ctx, s.sub, 16, 72, { size: 12, color: COLORS.muted });
      text(ctx, `${Math.round(year)}年後`, 388, 50, { size: 14, bold: true, align: "right" });
      text(ctx, `林床の光 ${Math.round(L)}%`, 388, 72, { size: 12, align: "right", color: COLORS.orange, bold: true });
      text(ctx, `土壌 ${soilCm.toFixed(0)} cm・有機物 ${piece(k.org, year).toFixed(0)}%`, 16, base + 38, {
        size: 12,
        color: "#ffffff",
        bold: true,
      });
      if (tag) text(ctx, tag, 16, 22, { size: 12, color: COLORS.blue, bold: true });
      if (st.kind === "primary" && p > 0.02 && p < 0.25)
        text(ctx, "マメ科植物（根粒菌と共生）が入ると、窒素を含む栄養分が土にふえる", 16, base + 66, { size: 12, color: COLORS.purple });
      if (p >= 0.38) text(ctx, "暗い林床でも陰樹の幼木は育つ（光補償点が低い）", 16, base + 66, { size: 12, color: LEAF.shade });

      // グラフ：林床の光と土壌
      const marks = st.sites && SITES_PRIMARY[st.sites].kind === st.kind ? SITES_PRIMARY[st.sites].marks : [];
      const X = 450,
        GW = 290;
      const b1 = { x: X, y: 40, w: GW, h: 130 };
      const xT = [0, k.years / 4, k.years / 2, (3 * k.years) / 4, k.years];
      const g1 = axes(ctx, b1, {
        xMin: 0,
        xMax: k.years,
        yMin: 0,
        yMax: 100,
        yLabel: "林床（地表）に届く光（%）",
        xTicks: xT,
        yTicks: [0, 50, 100],
      });
      const N = 120;
      const pts = (f) => Array.from({ length: N + 1 }, (_, i) => [(k.years * i) / N, f((k.years * i) / N)]);
      plotLine(
        ctx,
        pts((y) => lightAt(st.kind, y)),
        g1.px,
        g1.py,
        { color: COLORS.orange },
      );
      const b2 = { x: X, y: 220, w: GW, h: 120 };
      const g2 = axes(ctx, b2, {
        xMin: 0,
        xMax: k.years,
        yMin: 0,
        yMax: 50,
        xLabel: "年数（モデル）",
        yLabel: "土壌の厚さ（cm）・有機物（%）",
        xTicks: xT,
        yTicks: [0, 25, 50],
      });
      plotLine(
        ctx,
        pts((y) => piece(k.soil, y)),
        g2.px,
        g2.py,
        { color: "#7b5b3c" },
      );
      plotLine(
        ctx,
        pts((y) => piece(k.org, y)),
        g2.px,
        g2.py,
        { color: COLORS.purple, dash: [5, 4] },
      );
      text(ctx, "土壌の厚さ", g2.px(k.years) - 4, g2.py(45) - 6, { size: 12, color: "#7b5b3c", bold: true, align: "right" });
      text(ctx, "有機物", g2.px(k.years) - 4, g2.py(12) - 6, { size: 12, color: COLORS.purple, bold: true, align: "right" });
      [
        [g1, b1],
        [g2, b2],
      ].forEach(([g, b]) => {
        ctx.strokeStyle = COLORS.ink;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(g.px(year), b.y);
        ctx.lineTo(g.px(year), b.y + b.h);
        ctx.stroke();
        ctx.setLineDash([]);
      });
      // 表の地点
      marks.forEach((m) => {
        const near = Math.abs(m.year - year) < k.years * 0.02;
        ctx.fillStyle = near ? COLORS.red : COLORS.ink;
        ctx.beginPath();
        ctx.arc(g1.px(m.year), g1.py(m.light), 4.5, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, m.name, g1.px(m.year) + (m.year > k.years * 0.9 ? -8 : 7), g1.py(m.light) + (m.light > 80 ? 16 : -6), {
          size: 13,
          bold: true,
          color: ctx.fillStyle,
          align: m.year > k.years * 0.9 ? "right" : "left",
        });
        if (m.soil != null) {
          ctx.beginPath();
          ctx.arc(g2.px(m.year), g2.py(m.soil), 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(g2.px(m.year), g2.py(m.org), 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      const m = marks.find((x) => Math.abs(x.year - year) < k.years * 0.02);
      if (m) {
        const detail = m.soil != null ? `土壌 ${m.soil} cm・有機物 ${m.org}%・光 ${m.light}%` : `${m.year}年・光 ${m.light}%`;
        text(ctx, `地点${m.name}：${m.veg}`, X - 10, 386, { size: 13, bold: true, color: COLORS.red });
        text(ctx, detail, X - 10, 406, { size: 12, color: COLORS.red });
      } else if (marks.length) text(ctx, "●は問題の表の地点（「表の地点へ」で移動）", X - 10, 396, { size: 12, color: COLORS.muted });
    }

    // ---------- ギャップ ----------
    function drawGap() {
      const d = GAPS[st.gap];
      const si = st.site;
      const years = st.t * 5;
      const base = 300;
      const cx = 200;
      const gapW = [0, 80, 220][si];
      clipPic(92, base + 24);
      ctx.fillStyle = "#eef6fb";
      ctx.fillRect(10, 92, 380, base - 92);
      const gl = cx - gapW / 2;
      const gr = cx + gapW / 2;
      for (let x = 22; x < 390; x += 44) {
        if (gapW && x > gl - 20 && x < gr + 20) continue;
        tree(x, base, 200, LEAF.shade, false);
      }
      if (gapW) {
        ctx.fillStyle = "rgba(255, 220, 90, 0.35)";
        ctx.beginPath();
        ctx.moveTo(gl, 92);
        ctx.lineTo(gr, 92);
        ctx.lineTo(gr + 10, base);
        ctx.lineTo(gl - 10, base);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#7a5a3a";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(gr + 16, base - 4);
        ctx.lineTo(gr + 64, base - 22);
        ctx.stroke();
      }
      ctx.fillStyle = "#7b5b3c";
      ctx.fillRect(10, base, 380, 24);
      ctx.restore();
      // 苗木（10本ずつ。生存率の分だけ生き残る）
      const cols = [COLORS.blue, COLORS.green];
      [0, 1].forEach((sp) => {
        const g = d.grow[sp][si];
        const surv = d.surv ? d.surv[sp][si] / 10 : g == null ? 0 : 10;
        for (let i = 0; i < 10; i++) {
          const x = cx - 95 + sp * 100 + i * 9;
          const dead = i >= Math.round(surv) && years > 2.5 * (1 + (i % 3) * 0.3);
          const hgt = dead ? 6 : 10 + (g || 0) * 1.4 * (years / 5);
          ctx.strokeStyle = dead ? "#b9b2a6" : "#5a4630";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x, base);
          ctx.lineTo(x, base - hgt);
          ctx.stroke();
          ctx.fillStyle = dead ? "#c8c2b6" : cols[sp];
          ctx.beginPath();
          ctx.ellipse(x, base - hgt, 4, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        text(ctx, d.names[sp], cx - 55 + sp * 100, base + 17, { size: 12, bold: true, align: "center", color: "#ffffff" });
      });
      text(ctx, SITE_NAMES[si], 16, 50, { size: 17, bold: true });
      text(ctx, `${years.toFixed(1)}年後　光の強さ ${d.light[si]}（林冠の上を100）`, 16, 74, {
        size: 12,
        color: COLORS.orange,
        bold: true,
      });
      if (tag) text(ctx, tag, 16, 22, { size: 12, color: COLORS.blue, bold: true });
      text(ctx, "灰色：枯れた苗木", 16, base + 44, { size: 12, color: COLORS.muted });

      // 棒グラフ：伸び（と生存率）
      const X = 455;
      const drawBars = (box, key, yMax, title, unit) => {
        const { py } = axes(ctx, box, { xMin: 0, xMax: 1, yMin: 0, yMax, yLabel: title, yTicks: [0, yMax / 2, yMax] });
        [0, 1, 2].forEach((i) => {
          const x0 = box.x + 10 + i * 92;
          [0, 1].forEach((sp) => {
            const v = d[key][sp][i];
            ctx.fillStyle = cols[sp];
            ctx.globalAlpha = i === si ? 1 : 0.4;
            if (v != null) ctx.fillRect(x0 + sp * 34, py(v), 30, box.y + box.h - py(v));
            ctx.globalAlpha = 1;
            text(ctx, v == null ? "枯死" : `${v}${unit}`, x0 + sp * 34 + 15, (v == null ? py(0) : py(v)) - 4, {
              size: 12,
              align: "center",
              color: v == null ? COLORS.red : COLORS.ink,
              bold: i === si,
            });
          });
          text(ctx, SITE_SHORT[i], x0 + 32, box.y + box.h + 15, { size: 12, align: "center" });
          text(ctx, `光${d.light[i]}`, x0 + 32, box.y + box.h + 30, { size: 12, align: "center", color: COLORS.orange });
        });
      };
      if (d.surv) {
        drawBars({ x: X, y: 40, w: 280, h: 96 }, "surv", 100, "5年後の生存率（%）", "");
        drawBars({ x: X, y: 202, w: 280, h: 96 }, "grow", 80, "生き残った苗木の5年間の伸び", "");
      } else drawBars({ x: X, y: 50, w: 280, h: 250 }, "grow", 80, "5年間の伸び（相対値）", "");
      [0, 1].forEach((sp) => {
        ctx.fillStyle = cols[sp];
        ctx.fillRect(X + 150 + sp * 70, 22, 12, 12);
        text(ctx, d.names[sp], X + 168 + sp * 70, 33, { size: 12, bold: true });
      });
      // 読み取り
      const [a, b] = [0, 1].map((sp) => d.grow[sp][si]);
      let msg;
      if (d.surv) {
        const [sa, sb] = [0, 1].map((sp) => d.surv[sp][si]);
        msg = `生存率×伸び：${d.names[0]} ${sa}×${a}＝${sa * a}、${d.names[1]} ${sb}×${b}＝${sb * b}`;
      } else
        msg = `${d.names[0]} ${a == null ? "枯死" : a}、${d.names[1]} ${b}：${a == null || a < b ? d.names[1] : d.names[0]} のほうが大きく伸びる`;
      text(ctx, msg, X - 10, 384, { size: 12, bold: true });
      text(ctx, "大ギャップでよく伸び林内で枯れる：陽樹の性質", X - 10, 406, { size: 12, color: COLORS.muted });
      text(ctx, "林内でも生き残る：陰樹の性質（光補償点が低い）", X - 10, 426, { size: 12, color: COLORS.muted });
    }

    // ---------- 埋土種子 ----------
    const seedPos = Array.from({ length: 36 }, () => ({ x: R(), d: R(), s: R() }));
    function drawSeed() {
      const d = SEEDS[st.seed];
      const gap = st.place === "gap";
      const base = 220;
      clipPic(92, base);
      ctx.fillStyle = "#eef6fb";
      ctx.fillRect(10, 92, 380, base - 92);
      // 林冠
      for (let x = 22; x < 390; x += 44) {
        if (gap && x > 110 && x < 290) continue;
        tree(x, base, 124, LEAF.shade, false);
      }
      if (gap) {
        ctx.fillStyle = "rgba(255, 220, 90, 0.4)";
        ctx.fillRect(110, 92, 180, base - 92);
      }
      ctx.restore();
      // 土の断面（表層と深い層）
      ctx.fillStyle = "#7b5b3c";
      ctx.fillRect(10, base, 380, 40);
      ctx.fillStyle = "#5e4630";
      ctx.fillRect(10, base + 40, 380, 40);
      text(ctx, "表層", 16, base + 24, { size: 12, color: "#ffffff", bold: true });
      text(ctx, "深い層（古い種子）", 16, base + 64, { size: 12, color: "#ffffff", bold: true });
      const grow = gap ? clamp(st.t * 1.5, 0, 1) : 0;
      seedPos.forEach((sp, i) => {
        const x = 90 + sp.x * 290;
        const deep = i % 3 === 0;
        const y = base + (deep ? 46 + sp.d * 28 : 8 + sp.d * 26);
        const inGap = x > 110 && x < 290;
        const germ = gap && inGap && !deep && sp.s < 0.75;
        ctx.fillStyle = germ && grow > 0 ? "#c9b27a" : "#e7d39a";
        ctx.beginPath();
        ctx.ellipse(x, y, 3, 2, 0, 0, Math.PI * 2);
        ctx.fill();
        if (germ && grow > 0) {
          ctx.strokeStyle = "#5aa651";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x, base);
          ctx.lineTo(x, base - 20 * grow);
          ctx.stroke();
          ctx.fillStyle = "#5aa651";
          ctx.beginPath();
          ctx.ellipse(x - 4, base - 20 * grow, 4, 2, -0.5, 0, Math.PI * 2);
          ctx.ellipse(x + 4, base - 20 * grow, 4, 2, 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      text(ctx, gap ? "ギャップ・伐採跡地" : "林冠が閉じた林床", 16, 50, { size: 17, bold: true });
      text(
        ctx,
        gap ? "地表に光が届き、地温の昼夜の差が大きい → 埋土種子が発芽" : "地表は暗く、地温の変化が小さい → 種子は休眠したまま",
        16,
        74,
        {
          size: 12,
          color: gap ? COLORS.green : COLORS.muted,
          bold: true,
        },
      );
      if (tag) text(ctx, tag, 16, 22, { size: 12, color: COLORS.blue, bold: true });
      // 地温の1日の変化
      const swing = d.swing ? (gap ? d.swing.gap : d.swing.floor) : gap ? 14 : 3;
      const tb = { x: 50, y: 336, w: 150, h: 56 };
      const g = axes(ctx, tb, {
        xMin: 0,
        xMax: 24,
        yMin: 10,
        yMax: 30,
        xLabel: "時刻",
        yLabel: "地表付近の地温（℃）",
        xTicks: [0, 12, 24],
        yTicks: [10, 20, 30],
      });
      plotLine(
        ctx,
        Array.from({ length: 49 }, (_, i) => [i / 2, 20 + (swing / 2) * Math.sin(((i / 2 - 8) / 24) * 2 * Math.PI)]),
        g.px,
        g.py,
        { color: COLORS.red },
      );
      text(ctx, `1日の変化の幅 約${swing}℃${d.swing ? "" : "（例）"}`, tb.x + tb.w + 8, tb.y + 30, {
        size: 12,
        color: COLORS.red,
        bold: true,
      });
      // 種子の特徴
      text(ctx, "陽樹（先駆種）の種子：小さく軽い", 470, 404, { size: 12, color: COLORS.green, bold: true });
      text(ctx, "　→ 風などで遠くまで運ばれる", 470, 420, { size: 12, color: COLORS.green });
      text(ctx, "陰樹の種子：大きく重い → 親の近くに落ちる", 470, 436, { size: 12, color: LEAF.shade });

      // 実験の表（芽ばえの数の棒）
      const X = 470;
      const box = { x: X, y: 60, w: 260, h: 220 };
      const vmax = 100;
      const { py } = axes(ctx, box, { xMin: 0, xMax: 1, yMin: 0, yMax: vmax, yLabel: "発芽した芽ばえの数", yTicks: [0, 50, 100] });
      const match = (r, c) => {
        if (d.floorCell) return (gap ? d.gapCell : d.floorCell)[0] === r && (gap ? d.gapCell : d.floorCell)[1] === c;
        return c === (gap ? d.gapCol : d.floorCol);
      };
      const ccol = [COLORS.orange, COLORS.blue];
      d.rows.forEach((rname, r) => {
        const x0 = box.x + 18 + r * 125;
        d.cols.forEach((cname, c) => {
          const v = d.v[r][c];
          const hi = match(r, c);
          ctx.fillStyle = ccol[c];
          ctx.globalAlpha = hi ? 1 : 0.45;
          ctx.fillRect(x0 + c * 46, py(v), 40, box.y + box.h - py(v));
          ctx.globalAlpha = 1;
          if (hi) {
            ctx.strokeStyle = COLORS.red;
            ctx.lineWidth = 2.5;
            ctx.strokeRect(x0 + c * 46 - 2, py(v) - 2, 44, box.y + box.h - py(v) + 2);
          }
          text(ctx, String(v), x0 + c * 46 + 20, py(v) - 6, { size: 13, bold: true, align: "center" });
        });
        text(ctx, rname, x0 + 43, box.y + box.h + 16, { size: 12, align: "center", bold: true });
      });
      d.cols.forEach((cname, c) => {
        ctx.fillStyle = ccol[c];
        ctx.fillRect(X + c * 90, 318, 12, 12);
        text(ctx, cname, X + 18 + c * 90, 329, { size: 12 });
      });
      text(ctx, `赤枠：${gap ? "ギャップ" : "林床"}の条件にあたる結果`, X - 10, 352, { size: 12, color: COLORS.red, bold: true });
      const best = gap ? "光が当たる（と地温が変わる）と発芽しやすい" : "暗い（温度が一定の）林床ではほとんど発芽しない";
      text(ctx, best, X - 10, 372, { size: 12 });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "gap") drawGap();
      else if (st.mode === "seed") drawSeed();
      else drawSuccession();
    }

    return { destroy: () => anim.stop() };
  },
};

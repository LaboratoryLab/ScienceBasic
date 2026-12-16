// 暖かさの指数・寒さの指数とバイオーム（水平分布・垂直分布）、世界のバイオーム、湖の花粉から過去を読む
import { createCanvas, controls, slider, select, note, loop, text, axes, roundRect, COLORS } from "./lib.js";

export const LAPSE = 0.6; // 標高100 mあたりの気温の低下（℃）。ふつう使う値
// 月平均気温：1月が最も低く、7月が最も高い単純な波で近似する（例をつくるとき）
export function monthlyTemps(mean, range, elev = 0, lapse = LAPSE) {
  const base = mean - (lapse * elev) / 100;
  return Array.from({ length: 12 }, (_, i) => base - (range / 2) * Math.cos((2 * Math.PI * i) / 12));
}
export const warmthIndex = (temps) => temps.reduce((s, t) => s + Math.max(0, t - 5), 0);
// 寒さの指数：月平均気温が5℃以下の月について「月平均気温－5」を合計した値（0以下になる）
export const coldIndex = (temps) => temps.reduce((s, t) => s + Math.min(0, t - 5), 0);
// 寒さの指数が −10 を下回ると、照葉樹林をつくるシイ・カシ類は育たないとされる
export const COLD_LIMIT = -10;
// 日本のように降水量が十分な地域での目安
export const BIOMES = [
  {
    max: 15,
    name: "高山草原・ツンドラ",
    zone: "寒帯",
    vertical: "高山帯（森林限界より上）",
    trees: "ハイマツ・高山植物",
    color: "#9fb7a8",
  },
  {
    max: 45,
    name: "針葉樹林",
    zone: "亜寒帯",
    vertical: "亜高山帯",
    trees: "シラビソ・コメツガ（北海道はエゾマツ・トドマツ）",
    color: "#2f6b4f",
  },
  { max: 85, name: "夏緑樹林", zone: "冷温帯", vertical: "山地帯", trees: "ブナ・ミズナラ", color: "#8cc152" },
  { max: 180, name: "照葉樹林", zone: "暖温帯", vertical: "丘陵帯（低地帯）", trees: "スダジイ・タブノキ・カシ類", color: "#2d7a3a" },
  { max: 240, name: "亜熱帯多雨林", zone: "亜熱帯", vertical: "", trees: "ヘゴ・ガジュマル・アコウ", color: "#3c9a55" },
  { max: Infinity, name: "熱帯多雨林", zone: "熱帯", vertical: "", trees: "常緑広葉樹の高木", color: "#1f6f3c" },
];
export const biomeOf = (wi) => BIOMES.find((b) => wi < b.max);
// 暖かさの指数と寒さの指数の両方から、見られるバイオームを決める
export function biomeOfIndices(wi, ci) {
  const b = biomeOf(wi);
  if (b.name === "照葉樹林" && ci < COLD_LIMIT) return { ...BIOMES[2], byCold: true };
  return b;
}

// 問題の月平均気温（1月〜12月）
const DATA = {
  "biome-01": { label: "授業用の問題（地点X）", temps: [-3, -2, 2, 8, 13, 17, 21, 22, 18, 11, 5, 0] },
  "biome-01-p": { label: "問題演習（地点P）", temps: [4, 5, 8, 13, 18, 22, 26, 27, 23, 17, 12, 7] },
  "biome-03": {
    label: "授業用の問題（地域F）",
    temps: [-2, -1.5, 2, 8, 13, 17, 21, 22.5, 18.5, 12, 6, 0.5],
    extra: [{ name: "地域G", wi: 94, ci: -11 }],
  },
  "biome-03-p": { label: "問題演習（地点J・標高100 m）", temps: [3, 3.5, 6.5, 12, 16.5, 20, 24, 25.5, 22, 16, 10.5, 5.5], lapse: 0.5 },
};
// 本州中部の低地の月平均気温の形（例）。平均をずらして山の垂直分布に使う
const SHAPE = [5.4, 6.1, 9.4, 14.3, 18.8, 21.9, 25.7, 26.9, 23.3, 18, 12.5, 7.7];
const SHAPE_MEAN = SHAPE.reduce((a, b) => a + b, 0) / 12;
export const shapeTemps = (mean) => SHAPE.map((t) => mean + 0.89 * (t - SHAPE_MEAN));

// 湖の堆積物の花粉の割合（％）。[常緑針葉樹, 落葉広葉樹, 常緑広葉樹, 草本]
const POLLEN = {
  "pollen-01": {
    label: "授業用の問題（本州の低地の湖・現在は照葉樹林）",
    mean: 15.5,
    layers: [
      { name: "Ⅲ（浅い）", age: "約2000年前", v: [5, 20, 75, 0] },
      { name: "Ⅱ", age: "約8000年前", v: [15, 70, 15, 0] },
      { name: "Ⅰ（深い）", age: "約2万年前", v: [75, 25, 0, 0] },
    ],
  },
  "pollen-01-p": {
    label: "問題演習（本州中部の内陸の湖・現在は夏緑樹林）",
    mean: 10.5,
    layers: [
      { name: "Ⅲ（浅い）", age: "約3000年前", v: [10, 75, 5, 10] },
      { name: "Ⅱ", age: "約2万年前", v: [65, 10, 0, 25] },
      { name: "Ⅰ（深い）", age: "約12万年前", v: [5, 30, 60, 5] },
    ],
  },
};
const PGROUPS = [
  { name: "常緑針葉樹（トウヒ・モミ）", biome: "針葉樹林", wi: 30, color: "#2f6b4f" },
  { name: "落葉広葉樹（ブナ・ミズナラ）", biome: "夏緑樹林", wi: 65, color: "#8cc152" },
  { name: "常緑広葉樹（シイ・カシ）", biome: "照葉樹林", wi: 130, color: "#2d7a3a" },
  { name: "草本", biome: "", wi: 0, color: "#d9c27a" },
];

const MOUNT = {
  "biome-02": { label: "授業用の問題（本州中部の山）", mean: 16 },
  "biome-02-p": { label: "問題演習（ふもと 16.0 ℃）", mean: 16, elev: 2500, marks: [700, 1600, 2500] },
};

export const PRESETS = [...Object.keys(DATA), ...Object.keys(MOUNT), ...Object.keys(POLLEN)];

// 世界のバイオーム（年平均気温 T ℃、年降水量 P mm）。境界はおおよその目安
export const WORLD = {
  ツンドラ: { color: "#b9c9c2", desc: "地衣類・コケ植物（荒原）" },
  砂漠: { color: "#ead9a8", desc: "植物がまばら（荒原）。サボテンなど" },
  針葉樹林: { color: "#2f6b4f", desc: "常緑針葉樹（トウヒ・モミのなかま）" },
  ステップ: { color: "#d7d28a", desc: "温帯の草原。樹木はほとんどない" },
  夏緑樹林: { color: "#8cc152", desc: "冬に落葉する広葉樹（ブナ・ミズナラ）" },
  硬葉樹林: { color: "#a3a86a", desc: "夏に乾燥し冬に雨が多い地域。オリーブなど" },
  照葉樹林: { color: "#2d7a3a", desc: "常緑広葉樹（スダジイ・タブノキ・カシ類）" },
  サバンナ: { color: "#e0c46c", desc: "熱帯の草原に樹木がまばらに生える" },
  雨緑樹林: { color: "#7fa94a", desc: "雨季に葉を広げ、乾季に落葉（チークなど）" },
  亜熱帯多雨林: { color: "#3c9a55", desc: "ヘゴ・ガジュマル・アコウ" },
  熱帯多雨林: { color: "#1f6f3c", desc: "常緑広葉樹の高木、階層構造が発達" },
};
export function worldBiome(T, P) {
  if (T < -5) return "ツンドラ";
  if (P < 150 + 15 * Math.max(0, T)) return "砂漠";
  if (T < 5) return "針葉樹林";
  if (T < 13) return P < 800 ? "ステップ" : "夏緑樹林";
  if (T < 20) return P < 700 ? "ステップ" : P < 1200 ? "硬葉樹林" : "照葉樹林";
  if (P < 1200) return "サバンナ";
  if (P < 2200) return "雨緑樹林";
  return T < 24 ? "亜熱帯多雨林" : "熱帯多雨林";
}

const fmt = (v) => {
  const s = Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1);
  return s === "-0" ? "0" : s.replace("-", "−");
};

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 440, "月平均気温から暖かさの指数・寒さの指数を求め、バイオームを判定する図");
    const ui = controls(root);
    const st = {
      mode: "wi",
      data: "make",
      mean: 16,
      range: 21,
      lapse: LAPSE,
      elev: 0,
      up: 0,
      T: 15,
      P: 1500,
      layer: 0,
      pollen: "pollen-01",
    };
    if (DATA[preset]) Object.assign(st, { data: preset, lapse: DATA[preset].lapse || LAPSE });
    else if (MOUNT[preset]) Object.assign(st, { mode: "mountain", mean: MOUNT[preset].mean, elev: MOUNT[preset].elev || 0 });
    else if (POLLEN[preset]) Object.assign(st, { mode: "pollen", pollen: preset, layer: preset.endsWith("-p") ? 1 : 2 });
    const tag = preset ? (preset.endsWith("-p") ? "問題演習の条件" : "授業用の問題の条件") : "";

    select(ui, {
      label: "見るもの",
      value: st.mode,
      options: [
        { value: "wi", label: "暖かさの指数・寒さの指数" },
        { value: "mountain", label: "山の垂直分布と森林限界" },
        { value: "world", label: "世界のバイオーム（気温と降水量）" },
        { value: "pollen", label: "湖の花粉から過去のバイオーム" },
      ],
      onChange: (v) => {
        st.mode = v;
        show();
      },
    });
    const groups = {};
    const box = (k) => {
      const s = document.createElement("span");
      ui.appendChild(s);
      groups[k] = s;
      return s;
    };
    const gWi = box("wi");
    select(gWi, {
      label: "月平均気温",
      value: st.data,
      options: [
        { value: "make", label: "年平均気温と年較差でつくる" },
        ...Object.entries(DATA).map(([value, d]) => ({ value, label: d.label })),
      ],
      onChange: (v) => {
        st.data = v;
        st.lapse = (DATA[v] && DATA[v].lapse) || LAPSE;
        lapseSel.value = String(st.lapse);
        show();
      },
    });
    const gMake = box("make");
    slider(gMake, {
      label: "年平均気温",
      min: -5,
      max: 28,
      step: 0.5,
      value: st.mean,
      format: (v) => `${v} ℃`,
      onInput: (v) => (st.mean = v),
    });
    slider(gMake, {
      label: "気温の年較差",
      min: 4,
      max: 36,
      step: 1,
      value: st.range,
      format: (v) => `${v} ℃`,
      onInput: (v) => (st.range = v),
    });
    const gElev = box("elev");
    const sMean = slider(gElev, {
      label: "ふもとの年平均気温",
      min: 0,
      max: 22,
      step: 0.5,
      value: st.mean,
      format: (v) => `${v} ℃`,
      onInput: (v) => (st.mean = v),
    });
    const sElev = slider(gElev, {
      label: "標高差（もとの地点から上へ）",
      min: 0,
      max: 3500,
      step: 100,
      value: st.elev,
      format: (v) => `${v} m`,
      onInput: (v) => (st.elev = v),
    });
    const lapseSel = select(gElev, {
      label: "気温の下がり方",
      value: String(st.lapse),
      options: [
        { value: "0.6", label: "100 mごとに 0.6 ℃" },
        { value: "0.5", label: "100 mごとに 0.5 ℃" },
      ],
      onChange: (v) => (st.lapse = Number(v)),
    });
    slider(gElev, {
      label: "気温の変化（温暖化・寒冷化）",
      min: -8,
      max: 4,
      step: 0.5,
      value: 0,
      format: (v) => `${v > 0 ? "＋" : ""}${v} ℃`,
      onInput: (v) => (st.up = v),
    });
    const gWorld = box("world");
    slider(gWorld, { label: "年平均気温", min: -10, max: 31, step: 0.5, value: st.T, format: (v) => `${v} ℃`, onInput: (v) => (st.T = v) });
    slider(gWorld, { label: "年降水量", min: 0, max: 4500, step: 50, value: st.P, format: (v) => `${v} mm`, onInput: (v) => (st.P = v) });
    const gPollen = box("pollen");
    select(gPollen, {
      label: "データ",
      value: st.pollen,
      options: Object.entries(POLLEN).map(([value, d]) => ({ value, label: d.label })),
      onChange: (v) => (st.pollen = v),
    });
    select(gPollen, {
      label: "層",
      value: String(st.layer),
      options: [
        { value: "2", label: "Ⅰ（深い・古い）" },
        { value: "1", label: "Ⅱ" },
        { value: "0", label: "Ⅲ（浅い・新しい）" },
      ],
      onChange: (v) => (st.layer = Number(v)),
    });
    function show() {
      groups.wi.hidden = st.mode !== "wi";
      groups.make.hidden = !(st.mode === "wi" && st.data === "make");
      groups.elev.hidden = !(st.mode === "wi" || st.mode === "mountain");
      sMean.input.parentNode.hidden = st.mode !== "mountain";
      groups.world.hidden = st.mode !== "world";
      groups.pollen.hidden = st.mode !== "pollen";
    }
    show();
    note(
      root,
      "<strong>暖かさの指数</strong>＝月平均気温が5℃を超える月について「月平均気温－5」を1年分たしたもの。<strong>寒さの指数</strong>＝月平均気温が5℃以下の月の「月平均気温－5」の合計。降水量が十分な日本では、暖かさの指数 15〜45 が針葉樹林、45〜85 が夏緑樹林、85〜180 が照葉樹林、180〜240 が亜熱帯多雨林。寒さの指数が −10 を下回ると、暖かさの指数が照葉樹林の範囲でもシイ・カシ類が育たず夏緑樹林になる。標高が上がると気温が下がる（ふつう100 mごとに約0.6℃）ので、山ではバイオームが帯状に並ぶ（<strong>垂直分布</strong>）。暖かさの指数がおよそ15より小さい高さでは高木が育たない（<strong>森林限界</strong>）。世界のバイオームは年平均気温と年降水量で決まる（図の境界はおおよその目安）。",
    );

    const anim = loop(root, () => draw());

    // 今の条件の月平均気温
    function temps() {
      const base = st.data === "make" ? monthlyTemps(st.mean, st.range) : DATA[st.data].temps;
      return base.map((t) => t + st.up - (st.lapse * st.elev) / 100);
    }

    // ---------- 暖かさの指数 ----------
    function drawWI() {
      const ts = temps();
      const wi = warmthIndex(ts);
      const ci = coldIndex(ts);
      const b = biomeOfIndices(wi, ci);
      if (tag && st.data !== "make")
        text(ctx, `${tag}（${DATA[st.data].label.replace(/.*（|）/g, "")}）`, 16, 22, { size: 12, color: COLORS.blue, bold: true });
      const shift = st.up - (st.lapse * st.elev) / 100;
      if (shift)
        text(
          ctx,
          `すべての月が ${fmt(shift)} ℃ ずれる（標高差 ${st.elev} m × ${st.lapse}／100${st.up ? `、気温の変化 ${fmt(st.up)}` : ""}）`,
          16,
          40,
          { size: 12, color: COLORS.purple, bold: true },
        );
      const gb = { x: 50, y: 64, w: 360, h: 300 };
      const { px, py } = axes(ctx, gb, {
        xMin: 0,
        xMax: 12,
        yMin: -20,
        yMax: 35,
        xLabel: "",
        yLabel: "",
        yTicks: [-20, -10, 0, 5, 10, 20, 30],
      });
      text(ctx, "℃", gb.x - 30, gb.y - 6, { size: 12, color: COLORS.muted });
      ctx.strokeStyle = COLORS.red;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(gb.x, py(5));
      ctx.lineTo(gb.x + gb.w, py(5));
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, "5℃", gb.x + gb.w + 4, py(5) + 4, { size: 12, color: COLORS.red, bold: true });
      ts.forEach((t, i) => {
        const x = px(i + 0.12),
          w = px(i + 0.88) - x;
        const tc = Math.max(-20, Math.min(35, t));
        ctx.fillStyle = "#c8d6e5";
        ctx.fillRect(x, Math.min(py(0), py(tc)), w, Math.abs(py(tc) - py(0)));
        if (t > 5) {
          ctx.fillStyle = COLORS.orange;
          ctx.fillRect(x, py(tc), w, py(5) - py(tc));
          text(ctx, fmt(t - 5), x + w / 2, py(tc) - 4, { size: 12, align: "center", color: COLORS.orange, bold: true });
        } else {
          ctx.fillStyle = COLORS.blue;
          ctx.globalAlpha = 0.5;
          ctx.fillRect(x, py(5), w, py(tc) - py(5));
          ctx.globalAlpha = 1;
          text(ctx, fmt(t - 5), x + w / 2, py(tc) + 14, { size: 12, align: "center", color: COLORS.blue, bold: true });
        }
        text(ctx, fmt(t), x + w / 2, gb.y + gb.h + 30, { size: 12, align: "center", color: COLORS.ink });
        text(ctx, String(i + 1), x + w / 2, gb.y + gb.h + 14, { size: 12, align: "center", color: COLORS.muted });
      });
      text(ctx, "月", gb.x - 8, gb.y + gb.h + 14, { size: 12, color: COLORS.muted, align: "right" });
      text(ctx, "℃", gb.x - 8, gb.y + gb.h + 30, { size: 12, color: COLORS.muted, align: "right" });
      text(ctx, "オレンジ：月平均気温−5（5℃を超える月）　青：月平均気温−5（5℃以下の月）", 16, 430, { size: 12, color: COLORS.muted });

      // 右側：計算
      const x = 455;
      const warm = ts.filter((t) => t > 5).map((t) => fmt(t - 5));
      const cold = ts.filter((t) => t <= 5).map((t) => `(${fmt(t - 5)})`);
      text(ctx, "暖かさの指数", x, 52, { size: 13, color: COLORS.muted });
      text(ctx, fmt(wi), x + 92, 56, { size: 28, bold: true, color: COLORS.orange });
      const lines = (arr, n) => {
        if (!arr.length) return ["0"];
        const out = [];
        for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n).join(" + "));
        return out;
      };
      lines(warm, 6).forEach((l, i) => text(ctx, (i ? "+ " : "＝ ") + l, x, 78 + i * 16, { size: 12, color: COLORS.orange }));
      text(ctx, "寒さの指数", x, 130, { size: 13, color: COLORS.muted });
      text(ctx, fmt(ci), x + 80, 134, { size: 22, bold: true, color: ci < COLD_LIMIT ? COLORS.blue : COLORS.ink });
      lines(cold, 4).forEach((l, i) => text(ctx, (i ? "+ " : "＝ ") + l, x, 152 + i * 16, { size: 12, color: COLORS.blue }));
      text(ctx, `${b.zone}：${b.name}`, x, 214, { size: 17, bold: true, color: b.color });
      b.trees.split("（").forEach((t, i) => text(ctx, i ? `（${t}` : `代表的な樹木：${t}`, x, 232 + i * 16, { size: 12 }));
      if (b.byCold) text(ctx, "暖かさの指数は照葉樹林の範囲だが、寒さの", x, 252, { size: 12, color: COLORS.blue, bold: true });
      if (b.byCold) text(ctx, "指数が −10 を下回るので夏緑樹林になる", x, 268, { size: 12, color: COLORS.blue, bold: true });
      // 暖かさの指数×寒さの指数の図
      const cb = { x: x + 18, y: 296, w: 260, h: 90 };
      const c = axes(ctx, cb, {
        xMin: 0,
        xMax: 240,
        yMin: -40,
        yMax: 0,
        xLabel: "暖かさの指数",
        yLabel: "",
        xTicks: [15, 45, 85, 180, 240],
        yTicks: [-40, -10, 0],
      });
      text(ctx, "寒さの指数", cb.x - 6, cb.y - 8, { size: 12, color: COLORS.muted });
      BIOMES.slice(0, 5).forEach((bb, i) => {
        const lo = i ? BIOMES[i - 1].max : 0;
        ctx.fillStyle = bb.color;
        ctx.globalAlpha = 0.35;
        if (bb.name === "照葉樹林") {
          ctx.fillRect(c.px(lo), c.py(0), c.px(bb.max) - c.px(lo), c.py(-10) - c.py(0));
          ctx.fillStyle = BIOMES[2].color;
          ctx.fillRect(c.px(lo), c.py(-10), c.px(bb.max) - c.px(lo), c.py(-40) - c.py(-10));
        } else ctx.fillRect(c.px(lo), c.py(0), c.px(Math.min(bb.max, 240)) - c.px(lo), cb.h);
        ctx.globalAlpha = 1;
      });
      text(ctx, "照葉樹林", c.px(132), c.py(-4), { size: 12, align: "center", bold: true, color: "#1d5a28" });
      text(ctx, "夏緑樹林", c.px(132), c.py(-28), { size: 12, align: "center", bold: true, color: "#4d7a20" });
      text(ctx, "夏緑", c.px(65), c.py(-28), { size: 12, align: "center", bold: true, color: "#4d7a20" });
      text(ctx, "針葉", c.px(30), c.py(-28), { size: 12, align: "center", bold: true, color: "#ffffff" });
      const dot = (wi_, ci_, label, col) => {
        const cx = c.px(Math.min(240, wi_)),
          cy = c.py(Math.max(-40, ci_));
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(cx, cy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        text(ctx, label, cx + 7, cy + 4, { size: 12, bold: true, color: col });
      };
      (DATA[st.data] && DATA[st.data].extra ? DATA[st.data].extra : []).forEach((e) =>
        dot(e.wi, e.ci, `${e.name}(${e.wi}, ${e.ci})`, COLORS.purple),
      );
      dot(wi, ci, "いま", COLORS.red);
    }

    // ---------- 山の垂直分布 ----------
    // 標高 e での暖かさの指数（ふもとの年平均気温 mean、気温の下がり方 lapse、気温の変化 up）
    const wiAt = (mean, e, lapse, up = 0) => warmthIndex(shapeTemps(mean + up - (lapse * e) / 100));
    function bounds(mean, lapse, up = 0, maxE = 4000) {
      const out = [];
      let prev = biomeOf(wiAt(mean, 0, lapse, up));
      for (let e = 0; e <= maxE; e += 10) {
        const b = biomeOf(wiAt(mean, e, lapse, up));
        if (b !== prev) out.push({ e, from: prev, to: b });
        prev = b;
      }
      return out;
    }
    function mountain(bx, by, bw, bh, mean, lapse, up, maxE, { labels = true, marks = [], cursor = null } = {}) {
      const ey = (e) => by + bh - (e / maxE) * bh;
      // 山の形
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bx, by + bh);
      ctx.lineTo(bx + bw * 0.12, ey(maxE * 0.3));
      ctx.lineTo(bx + bw * 0.3, ey(maxE * 0.62));
      ctx.lineTo(bx + bw * 0.46, ey(maxE * 0.9));
      ctx.lineTo(bx + bw * 0.52, ey(maxE * 0.9));
      ctx.lineTo(bx + bw * 0.7, ey(maxE * 0.55));
      ctx.lineTo(bx + bw, by + bh);
      ctx.closePath();
      ctx.clip();
      for (let e = 0; e < maxE; e += 25) {
        ctx.fillStyle = biomeOf(wiAt(mean, e + 12, lapse, up)).color;
        ctx.fillRect(bx, ey(e + 25), bw, ey(e) - ey(e + 25) + 0.5);
      }
      ctx.restore();
      const bs = bounds(mean, lapse, up, maxE);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      bs.forEach((b) => {
        ctx.setLineDash(b.to === BIOMES[0] ? [6, 3] : [2, 3]);
        ctx.beginPath();
        ctx.moveTo(bx, ey(b.e));
        ctx.lineTo(bx + bw + 6, ey(b.e));
        ctx.stroke();
        ctx.setLineDash([]);
        if (labels)
          text(ctx, `${b.e} m${b.to === BIOMES[0] ? "（森林限界）" : ""}`, bx + bw + 8, ey(b.e) + 4, {
            size: 12,
            bold: b.to === BIOMES[0],
          });
      });
      // 帯の名前
      if (labels) {
        const edges = [0, ...bs.map((b) => b.e), maxE];
        for (let i = 0; i + 1 < edges.length; i++) {
          if (ey(edges[i]) - ey(edges[i + 1]) < 16) continue;
          const bb = biomeOf(wiAt(mean, (edges[i] + edges[i + 1]) / 2, lapse, up));
          const s = bb.vertical ? `${bb.vertical}：${bb.name}` : bb.name;
          const yy = (ey(edges[i]) + ey(edges[i + 1])) / 2 + 4;
          ctx.font = `700 12px sans-serif`;
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          roundRect(ctx, bx + 2, yy - 13, ctx.measureText(s).width + 8, 18, 4);
          ctx.fill();
          text(ctx, s, bx + 6, yy, { size: 12, bold: true, color: COLORS.ink });
        }
      }
      marks.forEach((m) => {
        ctx.fillStyle = COLORS.red;
        ctx.beginPath();
        ctx.moveTo(bx - 2, ey(m));
        ctx.lineTo(bx - 10, ey(m) - 5);
        ctx.lineTo(bx - 10, ey(m) + 5);
        ctx.fill();
      });
      if (cursor != null) {
        ctx.strokeStyle = COLORS.red;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx - 14, ey(cursor));
        ctx.lineTo(bx + bw, ey(cursor));
        ctx.stroke();
      }
      return ey;
    }
    function drawMountain() {
      const maxE = 3500;
      const m = MOUNT[preset];
      if (tag && m) text(ctx, `${tag}（${m.label.replace(/.*（|）/g, "")}）`, 16, 22, { size: 12, color: COLORS.blue, bold: true });
      const ey = mountain(70, 50, 290, 340, st.mean, st.lapse, st.up, maxE, { marks: m && m.marks ? m.marks : [], cursor: st.elev });
      [0, 1000, 2000, 3000].forEach((e) => text(ctx, `${e}`, 62, ey(e) + 4, { size: 12, color: COLORS.muted, align: "right" }));
      text(ctx, "標高（m）", 16, 44, { size: 12, color: COLORS.muted });
      if (m && m.marks) text(ctx, "▶ 問題の表の境界（700・1600・2500 m）", 70, 412, { size: 12, color: COLORS.red });
      const x = 500;
      const T = st.mean + st.up - (st.lapse * st.elev) / 100;
      const wi = wiAt(st.mean, st.elev, st.lapse, st.up);
      const b = biomeOf(wi);
      text(ctx, `標高 ${st.elev} m（赤い線）`, x, 60, { size: 15, bold: true, color: COLORS.red });
      text(ctx, "年平均気温", x, 90, { size: 12, color: COLORS.muted });
      text(ctx, `${fmt(st.mean + st.up)} − ${st.lapse} × ${st.elev}／100 ＝ ${T.toFixed(1)} ℃`, x, 112, { size: 14, bold: true });
      text(ctx, `暖かさの指数 約${Math.round(wi)}（月ごとの気温は例）`, x, 140, { size: 12 });
      text(ctx, b.name, x, 168, { size: 17, bold: true, color: b.color });
      b.trees.split("（").forEach((t, i) => text(ctx, i ? `（${t}` : t, x, 188 + i * 16, { size: 12 }));
      text(ctx, "森林限界より上（高山帯）：", x, 222, { size: 12, color: COLORS.muted });
      text(ctx, "気温が低く生育できる期間が短い", x, 240, { size: 12, color: COLORS.muted });
      text(ctx, "うえ風も強く、高木が育たない", x, 258, { size: 12, color: COLORS.muted });
      text(ctx, "→ ハイマツ（低木）と高山植物の草原", x, 276, { size: 12, color: COLORS.muted });
      text(ctx, "ふもとが寒い（緯度が高い）ほど、", x, 310, { size: 12, color: COLORS.purple, bold: true });
      text(ctx, "各帯と森林限界は低い標高に下がる", x, 328, { size: 12, color: COLORS.purple, bold: true });
      text(ctx, "（「ふもとの年平均気温」で確かめる）", x, 346, { size: 12, color: COLORS.purple });
    }

    // ---------- 世界のバイオーム ----------
    function drawWorld() {
      const gb = { x: 60, y: 40, w: 380, h: 340 };
      const g = axes(ctx, gb, {
        xMin: -10,
        xMax: 32,
        yMin: 0,
        yMax: 4500,
        xLabel: "年平均気温（℃）",
        yLabel: "年降水量（mm）",
        xTicks: [-10, 0, 10, 20, 30],
        yTicks: [0, 1000, 2000, 3000, 4000],
      });
      for (let T = -10; T < 32; T += 0.5)
        for (let P = 0; P < 4500; P += 50) {
          ctx.fillStyle = WORLD[worldBiome(T + 0.25, P + 25)].color;
          ctx.fillRect(g.px(T), g.py(P + 50), g.px(T + 0.5) - g.px(T) + 0.5, g.py(P) - g.py(P + 50) + 0.5);
        }
      const lab = [
        ["ツンドラ", -10, 1500],
        ["砂漠", 18, 180],
        ["針葉樹林", 0, 1500],
        ["ステップ", 9, 500],
        ["夏緑樹林", 9, 2000],
        ["照葉樹林", 16.5, 2600],
        ["硬葉樹林", 16.5, 950],
        ["サバンナ", 25, 800],
        ["雨緑樹林", 25, 1700],
        ["熱帯多雨林", 28, 2900],
        ["亜熱帯", 22, 3600],
        ["多雨林", 22, 3400],
      ];
      lab.forEach(([n, T, P]) =>
        text(ctx, n, g.px(T), g.py(P), {
          size: 12,
          bold: true,
          align: "center",
          color: ["針葉樹林", "照葉樹林", "熱帯多雨林", "亜熱帯", "多雨林"].includes(n) ? "#ffffff" : COLORS.ink,
        }),
      );
      ctx.fillStyle = COLORS.red;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(g.px(st.T), g.py(st.P), 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const b = worldBiome(st.T, st.P);
      const x = 470;
      text(ctx, `年平均気温 ${st.T} ℃・年降水量 ${st.P} mm`, x, 60, { size: 13, bold: true });
      text(ctx, b, x, 96, { size: 22, bold: true, color: WORLD[b].color === "#ead9a8" ? COLORS.orange : WORLD[b].color });
      text(ctx, WORLD[b].desc, x, 120, { size: 12 });
      const tips = [
        "気温が高く降水量が多い → 熱帯多雨林",
        "気温が高くても降水量が少ない → サバンナ・砂漠",
        "雨季と乾季がある熱帯 → 雨緑樹林",
        "温帯で降水量が少ない → ステップ",
        "寒冷な地域 → 針葉樹林・ツンドラ",
        "砂漠・ツンドラのように植物がまばら → 荒原",
        "日本は降水量が十分なので、気温だけで決まる",
        "（硬葉樹林は冬に雨が多く夏に乾燥する地域）",
      ];
      tips.forEach((t, i) => text(ctx, t, x, 160 + i * 22, { size: 12, color: COLORS.muted }));
    }

    // ---------- 花粉 ----------
    function drawPollen() {
      const d = POLLEN[st.pollen];
      if (tag && POLLEN[preset] && st.pollen === preset) text(ctx, tag, 16, 22, { size: 12, color: COLORS.blue, bold: true });
      text(ctx, d.label.replace(/（.*/, ""), 16, 44, { size: 13, bold: true });
      text(ctx, d.label.replace(/.*（|）/g, ""), 16, 62, { size: 12, color: COLORS.muted });
      // 堆積物の柱と割合の帯
      const x0 = 16,
        y0 = 80,
        rowH = 60;
      d.layers.forEach((l, i) => {
        const y = y0 + i * (rowH + 10);
        const on = i === st.layer;
        ctx.fillStyle = ["#c9b68f", "#a8936b", "#857150"][i];
        ctx.fillRect(x0, y, 70, rowH);
        if (on) {
          ctx.strokeStyle = COLORS.red;
          ctx.lineWidth = 3;
          ctx.strokeRect(x0 - 1, y - 1, 72, rowH + 2);
        }
        text(ctx, l.name, x0 + 35, y + 26, { size: 12, align: "center", bold: true, color: "#ffffff" });
        text(ctx, l.age, x0 + 35, y + 44, { size: 12, align: "center", color: "#ffffff" });
        let bx = x0 + 84;
        const bw = 300;
        l.v.forEach((v, k) => {
          if (!v) return;
          ctx.fillStyle = PGROUPS[k].color;
          ctx.globalAlpha = on ? 1 : 0.55;
          ctx.fillRect(bx, y + 14, (bw * v) / 100, 32);
          ctx.globalAlpha = 1;
          if (v >= 8)
            text(ctx, `${v}`, bx + (bw * v) / 200, y + 35, {
              size: 12,
              align: "center",
              color: k === 3 || k === 1 ? COLORS.ink : "#ffffff",
              bold: true,
            });
          bx += (bw * v) / 100;
        });
      });
      text(ctx, "↑ 浅い（新しい）　　↓ 深い（古い）", x0, y0 + 3 * (rowH + 10) + 8, { size: 12, color: COLORS.muted });
      PGROUPS.forEach((g, k) => {
        if (k === 3 && !d.layers.some((l) => l.v[3])) return;
        const lx = x0 + (k % 2) * 200,
          ly = 314 + Math.floor(k / 2) * 20;
        ctx.fillStyle = g.color;
        ctx.fillRect(lx, ly - 10, 12, 12);
        text(ctx, g.name, lx + 16, ly, { size: 12 });
      });
      // 選んだ層の読み取り
      const l = d.layers[st.layer];
      let top = 0;
      for (let k = 1; k < 3; k++) if (l.v[k] > l.v[top]) top = k;
      const biome = PGROUPS[top].biome;
      const now = d.layers[0];
      let nowTop = 0;
      for (let k = 1; k < 3; k++) if (now.v[k] > now.v[nowTop]) nowTop = k;
      // 低地の暖かさの指数がそのバイオームの中ほどになる気温の変化
      let dT = 0;
      for (let t = -12; t <= 6; t += 0.1) {
        if (warmthIndex(shapeTemps(d.mean + t)) >= PGROUPS[top].wi) {
          dT = t;
          break;
        }
      }
      let dNow = 0;
      for (let t = -12; t <= 6; t += 0.1) {
        if (warmthIndex(shapeTemps(d.mean + t)) >= PGROUPS[nowTop].wi) {
          dNow = t;
          break;
        }
      }
      const rel = dT - dNow;
      text(ctx, `層${l.name.replace(/（.*/, "")}：${PGROUPS[top].name.replace(/（.*/, "")}の花粉が最も多い（${l.v[top]}%）`, 16, 380, {
        size: 13,
        bold: true,
      });
      text(ctx, `→ まわりは ${biome}　気温は層Ⅲの時代より${Math.abs(rel) < 0.5 ? "同じくらい" : rel < 0 ? "低い" : "高い"}`, 16, 402, {
        size: 13,
        bold: true,
        color: COLORS.red,
      });
      text(ctx, "風で運ばれる花粉は多くつくられるので、割合は木の量と同じとは限らない", 16, 426, { size: 12, color: COLORS.muted });
      // 山の垂直分布の比較（層Ⅲの時代と選んだ層の時代）
      const maxE = 2500;
      text(ctx, "近くの山（標高 0〜2500 m）の垂直分布（モデル）", 440, 36, { size: 13, bold: true });
      mountain(440, 70, 130, 300, d.mean + dNow, LAPSE, 0, maxE, { labels: false });
      mountain(600, 70, 130, 300, d.mean + dT, LAPSE, 0, maxE, { labels: false });
      text(ctx, "層Ⅲの時代", 505, 392, { size: 12, align: "center", bold: true });
      text(ctx, `層${l.name.replace(/（.*/, "")}の時代`, 665, 392, { size: 12, align: "center", bold: true, color: COLORS.red });
      text(ctx, rel < -0.5 ? "寒いと各帯・森林限界が下がる" : rel > 0.5 ? "暖かいと各帯が上がる" : "", 665, 412, {
        size: 12,
        align: "center",
        color: COLORS.red,
      });
      // 凡例
      [BIOMES[3], BIOMES[2], BIOMES[1], BIOMES[0]].forEach((bb, i) => {
        ctx.fillStyle = bb.color;
        roundRect(ctx, 440 + i * 76, 52, 10, 10, 2);
        ctx.fill();
      });
      ["照葉", "夏緑", "針葉", "高山"].forEach((n, i) => text(ctx, n, 454 + i * 76, 62, { size: 12 }));
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "mountain") drawMountain();
      else if (st.mode === "world") drawWorld();
      else if (st.mode === "pollen") drawPollen();
      else drawWI();
    }

    return { destroy: () => anim.stop() };
  },
};

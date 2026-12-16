// 暖かさの指数とバイオーム（水平分布・垂直分布）
import { createCanvas, controls, slider, select, note, loop, text, axes, COLORS } from "./lib.js";

export const LAPSE = 0.6; // 標高100 mあたりの気温の低下（℃）。モデルの値。
// 月平均気温：1月が最も低く、7月が最も高い単純な波で近似する
export function monthlyTemps(mean, range, elev = 0) {
  const base = mean - (LAPSE * elev) / 100;
  return Array.from({ length: 12 }, (_, i) => base - (range / 2) * Math.cos((2 * Math.PI * i) / 12));
}
export const warmthIndex = (temps) => temps.reduce((s, t) => s + Math.max(0, t - 5), 0);
// 寒さの指数：月平均気温が5℃を下回る月について「月平均気温－5」を合計した値（0以下になる）
export const coldIndex = (temps) => temps.reduce((s, t) => s + Math.min(0, t - 5), 0);
// 寒さの指数が −10 を下回ると、照葉樹林をつくるシイ・カシ類は育たないとされる
export const COLD_LIMIT = -10;
// 暖かさの指数と寒さの指数の両方から、見られるバイオームを決める
export function biomeOfIndices(wi, ci) {
  const b = biomeOf(wi);
  if (b.name === "照葉樹林" && ci < COLD_LIMIT) return { ...BIOMES[2], byCold: true };
  return b;
}
// 日本のように降水量が十分な地域での目安
export const BIOMES = [
  { max: 15, name: "ツンドラ・高山草原", zone: "寒帯", vertical: "高山帯", color: "#9fb7a8" },
  { max: 45, name: "針葉樹林", zone: "亜寒帯", vertical: "亜高山帯", color: "#2f6b4f" },
  { max: 85, name: "夏緑樹林", zone: "冷温帯", vertical: "山地帯", color: "#6aa84f" },
  { max: 180, name: "照葉樹林", zone: "暖温帯", vertical: "丘陵帯", color: "#2d7a3a" },
  { max: 240, name: "亜熱帯多雨林", zone: "亜熱帯", vertical: "", color: "#3c9a55" },
  { max: Infinity, name: "熱帯多雨林", zone: "熱帯", vertical: "", color: "#1f6f3c" },
];
export const biomeOf = (wi) => BIOMES.find((b) => wi < b.max);

const PRESETS = {
  warm: { label: "例：暖かい地域の平地", mean: 16, range: 21, elev: 0 },
  cool: { label: "例：涼しい地域の平地", mean: 8, range: 25, elev: 0 },
  mountain: { label: "例：暖かい地域の高い山", mean: 16, range: 21, elev: 2500 },
  south: { label: "例：南の島の平地", mean: 23, range: 11, elev: 0 },
};

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "月平均気温の棒グラフと暖かさの指数、その地域で見られるバイオーム");
    const ui = controls(root);
    const st = { ...PRESETS.warm, up: 0 };
    const sMean = slider(ui, {
      label: "年平均気温（平地）",
      min: -5,
      max: 28,
      step: 0.5,
      value: st.mean,
      format: (v) => `${v} ℃`,
      onInput: (v) => (st.mean = v),
    });
    const sRange = slider(ui, {
      label: "気温の年較差",
      min: 4,
      max: 36,
      step: 1,
      value: st.range,
      format: (v) => `${v} ℃`,
      onInput: (v) => (st.range = v),
    });
    const sUp = slider(ui, {
      label: "気温の上昇（温暖化）",
      min: 0,
      max: 4,
      step: 0.5,
      value: 0,
      format: (v) => `＋${v} ℃`,
      onInput: (v) => (st.up = v),
    });
    const sElev = slider(ui, {
      label: "標高",
      min: 0,
      max: 3500,
      step: 100,
      value: st.elev,
      format: (v) => `${v} m`,
      onInput: (v) => (st.elev = v),
    });
    select(ui, {
      label: "例を選ぶ",
      options: Object.entries(PRESETS).map(([value, p]) => ({ value, label: p.label })),
      onChange: (v) => {
        Object.assign(st, PRESETS[v]);
        sMean.value = st.mean;
        sRange.value = st.range;
        sElev.value = st.elev;
        st.up = 0;
        sUp.value = 0;
      },
    });
    note(
      root,
      `<strong>暖かさの指数</strong>＝月平均気温が5℃を超える月について「月平均気温－5」を1年分たしたもの。植物の生育に必要な暖かさの目安で、降水量が十分な日本ではバイオームの分布とよく対応する。<strong>寒さの指数</strong>＝月平均気温が5℃を下回る月の「月平均気温－5」の合計。これが −10 を下回る地域では、暖かさの指数が照葉樹林の範囲でもシイ・カシ類が育たず、夏緑樹林になる。「気温の上昇」で、すべての月の気温を同じだけ上げたときの変化を確かめられる。標高が100 m上がるごとに気温が約${LAPSE}℃下がるとしたモデル（例の値は架空）。`,
    );

    const anim = loop(root, () => draw());

    function tree(x, y, kind, s = 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = "#7a5b3a";
      if (kind === 0) {
        ctx.fillStyle = "#b9c9a6";
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.ellipse(-20 + i * 10, 0, 6, 4, 0, Math.PI, 0);
          ctx.fill();
        }
        ctx.restore();
        return;
      }
      ctx.fillRect(-3, -20, 6, 20);
      if (kind === 1) {
        ctx.fillStyle = "#2f6b4f";
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(0, -78 + i * 18);
          ctx.lineTo(-18 - i * 5, -40 + i * 14);
          ctx.lineTo(18 + i * 5, -40 + i * 14);
          ctx.fill();
        }
      } else {
        const col = kind === 2 ? "#8cc152" : kind === 3 ? "#2d7a3a" : "#1f6f3c";
        const h = kind >= 4 ? 1.35 : 1;
        if (kind >= 4) ctx.fillRect(-3, -50, 6, 30);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, -42 * h, 26, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(-16, -30 * h, 16, 13, 0, 0, Math.PI * 2);
        ctx.ellipse(16, -30 * h, 16, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        if (kind === 3) {
          // 照葉樹林：葉の表面の光沢
          ctx.fillStyle = "rgba(255,255,255,0.25)";
          ctx.beginPath();
          ctx.ellipse(-8, -50 * h, 8, 4, -0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const temps = monthlyTemps(st.mean + st.up, st.range, st.elev);
      const wi = warmthIndex(temps);
      const ci = coldIndex(temps);
      const b = biomeOfIndices(wi, ci);
      const idx = BIOMES.findIndex((x) => x.name === b.name);

      const box = { x: 55, y: 40, w: 340, h: 270 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: 12,
        yMin: -25,
        yMax: 35,
        xLabel: "月",
        yLabel: "月平均気温（℃）",
        yTicks: [-20, -10, 0, 5, 10, 20, 30],
      });
      ctx.strokeStyle = COLORS.red;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(box.x, py(5));
      ctx.lineTo(box.x + box.w, py(5));
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, "5℃", box.x + box.w + 4, py(5) + 4, { size: 11, color: COLORS.red, bold: true });
      temps.forEach((t, i) => {
        const x = px(i + 0.15),
          w = px(i + 0.85) - x;
        const tc = Math.max(-25, Math.min(35, t));
        ctx.fillStyle = "#c8d6e5";
        ctx.fillRect(x, Math.min(py(0), py(tc)), w, Math.abs(py(tc) - py(0)));
        if (t > 5) {
          ctx.fillStyle = COLORS.orange;
          ctx.fillRect(x, py(Math.min(35, t)), w, py(5) - py(Math.min(35, t)));
          text(ctx, String(Math.round(t - 5)), x + w / 2, py(Math.min(35, t)) - 4, { size: 11, align: "center", color: COLORS.orange });
        }
        text(ctx, String(i + 1), x + w / 2, box.y + box.h + 14, { size: 11, align: "center", color: COLORS.muted });
      });

      // 右側
      const x = 440;
      text(ctx, "暖かさの指数", x, 52, { size: 13, color: COLORS.muted });
      text(ctx, wi.toFixed(0), x, 92, { size: 34, bold: true, color: COLORS.orange });
      text(ctx, "（オレンジの数値の合計）", x + 80, 88, { size: 12, color: COLORS.muted });
      text(ctx, `寒さの指数 ${ci.toFixed(1)}`, x, 116, { size: 13, color: ci < COLD_LIMIT ? COLORS.blue : COLORS.muted, bold: ci < COLD_LIMIT });
      text(ctx, b.byCold ? b.name : `${b.zone}：${b.name}`, x, 142, { size: 17, bold: true, color: b.color });
      if (b.byCold) text(ctx, "寒さの指数が −10 未満でシイ・カシが育たない", x, 164, { size: 12, color: COLORS.blue });
      else if (st.elev > 0 && b.vertical) text(ctx, `垂直分布では ${b.vertical}`, x, 164, { size: 13 });
      text(ctx, `平地より ${((LAPSE * st.elev) / 100).toFixed(1)}℃ 低い${st.up ? `／温暖化で ＋${st.up}℃` : ""}`, x, 184, { size: 12, color: COLORS.muted });
      // 植生の絵
      ctx.fillStyle = "#efe7d6";
      ctx.fillRect(x - 10, 290, 280, 16);
      const n = idx === 0 ? 1 : idx >= 4 ? 4 : 5;
      for (let i = 0; i < n; i++) tree(x + 30 + i * (idx >= 4 ? 70 : 55), 290, Math.min(idx, 4), idx >= 4 ? 1.1 : 1);
      // 区分の帯
      const bx = x - 10,
        bw = 280,
        maxWI = 280;
      BIOMES.forEach((bb, i) => {
        const lo = i ? BIOMES[i - 1].max : 0;
        const hi = Math.min(bb.max, maxWI);
        ctx.fillStyle = bb.color;
        ctx.globalAlpha = bb === biomeOf(wi) ? 1 : 0.35;
        ctx.fillRect(bx + (lo / maxWI) * bw, 330, ((hi - lo) / maxWI) * bw - 1, 12);
        ctx.globalAlpha = 1;
      });
      [15, 45, 85, 180, 240].forEach((v) =>
        text(ctx, String(v), bx + (v / maxWI) * bw, 358, { size: 11, align: "center", color: COLORS.muted }),
      );
      const mx = bx + (Math.min(wi, maxWI) / maxWI) * bw;
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      ctx.moveTo(mx, 328);
      ctx.lineTo(mx - 5, 318);
      ctx.lineTo(mx + 5, 318);
      ctx.fill();
    }

    return { destroy: () => anim.stop() };
  },
};

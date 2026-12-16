// 植生の遷移と、ギャップでの陽樹・陰樹の苗木の成長
import { createCanvas, controls, select, button, note, loop, text, axes, plotLine, rng, clamp, lerp, COLORS } from "./lib.js";
import { PLANTS, net } from "./light-curve.js";

// 遷移の段階。p は遷移の進み具合（0〜1）。
export const STAGES = [
  { until: 0.08, label: "裸地・荒原", sub: "地衣類・コケ植物" },
  { until: 0.2, label: "草原", sub: "ススキ・イタドリなど" },
  { until: 0.32, label: "低木林", sub: "ヤシャブシ・ウツギなど" },
  { until: 0.55, label: "陽樹林", sub: "アカマツ・コナラなど" },
  { until: 0.8, label: "混交林", sub: "陽樹と陰樹がまじる" },
  { until: 1.01, label: "陰樹林（極相林）", sub: "スダジイ・タブノキなど" },
];
export const KINDS = {
  primary: { label: "一次遷移（溶岩の上から）", years: 1000, p0: 0 },
  secondary: { label: "二次遷移（山火事・伐採の跡から）", years: 150, p0: 0.08 },
};

function piece(pts, p) {
  for (let i = 1; i < pts.length; i++) {
    if (p <= pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return lerp(y0, y1, (p - x0) / (x1 - x0));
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
// 土壌の発達（相対値 0〜1）。二次遷移は土壌が残っているところから始まる。
export const soil = (p, kind = "primary") => {
  const v = piece(
    [
      [0, 0],
      [0.08, 0.05],
      [0.2, 0.25],
      [0.32, 0.45],
      [0.55, 0.7],
      [0.8, 0.9],
      [1, 1],
    ],
    p,
  );
  return kind === "secondary" ? Math.max(v, 0.6) : v;
};
export const progress = (kind, year) => {
  const k = KINDS[kind];
  return clamp(k.p0 + (1 - k.p0) * (year / k.years), 0, 1);
};
export const stageAt = (p) => STAGES.find((s) => p < s.until) || STAGES[STAGES.length - 1];

// ギャップ実験：全天の光を 50 キロルクスとして、林床に届く割合
export const SITES = {
  forest: { label: "林内（林冠が閉じた所）", ratio: 0.02, gap: 0 },
  small: { label: "小さなギャップ", ratio: 0.1, gap: 70 },
  large: { label: "大きなギャップ", ratio: 0.6, gap: 220 },
};
export const FULL_LIGHT = 50;
export const GAP_YEARS = 5;
// 苗木が1年に伸びる量（見かけの光合成速度に比例。負なら枯れる）
export const growth = (plant, site) => net(PLANTS[plant], FULL_LIGHT * SITES[site].ratio);

const LEAF = { sun: "#8cc66d", shade: "#2f6b45" };

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "植生の断面図と、林床の光・土壌の変化のグラフ");
    const ui = controls(root);
    const st = { mode: "succession", kind: "primary", site: "large", t: 0 };
    select(ui, {
      label: "見るもの",
      options: [
        { value: "succession", label: "遷移の進み方" },
        { value: "gap", label: "ギャップでの苗木の成長" },
      ],
      onChange: (v) => {
        st.mode = v;
        st.t = 0;
      },
    });
    select(ui, {
      label: "遷移の種類",
      options: Object.entries(KINDS).map(([value, k]) => ({ value, label: k.label })),
      onChange: (v) => {
        st.kind = v;
        st.t = 0;
      },
    });
    select(ui, {
      label: "苗木を植える場所",
      value: st.site,
      options: Object.entries(SITES).map(([value, s]) => ({ value, label: s.label })),
      onChange: (v) => {
        st.site = v;
        st.t = 0;
      },
    });
    button(ui, "はじめから", () => (st.t = 0), false);
    note(
      root,
      "「遷移の進み方」：遷移が進むと土壌が厚くなり、林床に届く光は弱くなる。陽樹の幼木は暗い林床では育たず、陰樹の幼木は育つので、最後は<strong>陰樹林（極相林）</strong>になる。二次遷移は土壌や種子（埋土種子）・根が残っているので速い。「ギャップでの苗木の成長」：極相林の木が倒れてできた<strong>ギャップ</strong>に陽樹と陰樹の苗木を植え、5年間の伸びを比べる。伸びは光-光合成曲線のモデル（見かけの光合成速度）から計算した相対値。",
    );

    const anim = loop(root, (dt) => {
      st.t = Math.min(1, st.t + dt / (st.mode === "gap" ? 8 : 18));
      draw();
    });

    // ---------- 遷移 ----------
    const R = rng(7);
    const spots = Array.from({ length: 40 }, () => ({ x: 20 + R() * 340, r: R(), s: R() }));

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
      const p = progress(st.kind, year);
      const s = stageAt(p);
      const base = 300;
      const soilH = 4 + 28 * soil(p, st.kind);
      // 空と光
      const L = floorLight(p);
      ctx.fillStyle = "#eef6fb";
      ctx.fillRect(10, 40, 360, base - 40);
      // 岩と土壌
      ctx.fillStyle = "#a9a39b";
      ctx.fillRect(10, base, 360, 50);
      ctx.fillStyle = "#7b5b3c";
      ctx.fillRect(10, base, 360, soilH);
      // 植物
      const grass = clamp((p - 0.05) / 0.1, 0, 1) * (1 - clamp((p - 0.45) / 0.3, 0, 0.8));
      const shrub = clamp((p - 0.17) / 0.12, 0, 1) * (1 - clamp((p - 0.5) / 0.25, 0, 0.85));
      const sunN = Math.round(6 * clamp((p - 0.28) / 0.2, 0, 1) * (1 - 0.85 * clamp((p - 0.55) / 0.4, 0, 1)));
      const shadeN = Math.round(6 * clamp((p - 0.45) / 0.45, 0, 1));
      spots.forEach((sp, i) => {
        if (p < 0.2 || i % 3 === 0) {
          ctx.fillStyle = "#9fae8c";
          ctx.beginPath();
          ctx.ellipse(sp.x, base - 2, 5 + sp.s * 5, 3, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (sp.r < grass) {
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
          ctx.ellipse(40 + i * 58, base - 22, 22, 20, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (let i = 0; i < sunN; i++) tree(45 + i * 58, base, 170, LEAF.sun, true);
      for (let i = 0; i < shadeN; i++) tree(70 + i * 58, base, 200, LEAF.shade, false);
      // 林床の光のメーター
      ctx.fillStyle = `rgba(255, 210, 60, ${0.15 + 0.6 * (L / 100)})`;
      ctx.fillRect(14, base - 12, 352, 10);
      text(ctx, `${s.label}`, 20, 30, { size: 17, bold: true });
      text(ctx, s.sub, 20 + ctx.measureText(s.label).width + 12, 30, { size: 12, color: COLORS.muted });
      text(ctx, `${Math.round(year)}年後`, 366, 64, { size: 14, bold: true, align: "right" });
      text(ctx, `林床の光 ${Math.round(L)}%`, 366, 84, { size: 12, align: "right", color: COLORS.orange });
      text(ctx, "土壌", 16, base + soilH - 4, { size: 12, color: "#ffffff" });

      // グラフ
      const box = { x: 440, y: 60, w: 250, h: 240 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: k.years,
        yMin: 0,
        yMax: 100,
        xLabel: "年",
        yLabel: "相対値",
        xTicks: [0, k.years / 2, k.years],
        yTicks: [0, 50, 100],
      });
      const N = 60;
      const lp = [];
      const sp2 = [];
      for (let i = 0; i <= N; i++) {
        const y = (k.years * i) / N;
        const pp = progress(st.kind, y);
        lp.push([y, floorLight(pp)]);
        sp2.push([y, 100 * soil(pp, st.kind)]);
      }
      plotLine(ctx, lp, px, py, { color: COLORS.orange });
      plotLine(ctx, sp2, px, py, { color: "#7b5b3c" });
      ctx.strokeStyle = COLORS.ink;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px(year), box.y);
      ctx.lineTo(px(year), box.y + box.h);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, "林床の光（%）", 450, 340, { size: 12, color: COLORS.orange, bold: true });
      text(ctx, "土壌の発達", 570, 340, { size: 12, color: "#7b5b3c", bold: true });
      text(ctx, `${k.label}`, 440, 30, { size: 13, bold: true });
    }

    // ---------- ギャップ ----------
    function drawGap() {
      const site = SITES[st.site];
      const years = st.t * GAP_YEARS;
      const base = 320;
      const cx = 200;
      ctx.fillStyle = "#eef6fb";
      ctx.fillRect(10, 40, 380, base - 40);
      // 林冠（ギャップの部分は空いている）
      const gl = cx - site.gap / 2;
      const gr = cx + site.gap / 2;
      for (let x = 22; x < 390; x += 44) {
        if (x > gl - 20 && x < gr + 20 && site.gap) continue;
        tree(x, base, 250, LEAF.shade, false);
      }
      if (site.gap) {
        ctx.fillStyle = "rgba(255, 220, 90, 0.35)";
        ctx.beginPath();
        ctx.moveTo(gl, 40);
        ctx.lineTo(gr, 40);
        ctx.lineTo(gr + 10, base);
        ctx.lineTo(gl - 10, base);
        ctx.closePath();
        ctx.fill();
        // 倒れた木
        ctx.strokeStyle = "#7a5a3a";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(gr + 18, base - 4);
        ctx.lineTo(gr + 70, base - 22);
        ctx.stroke();
      }
      ctx.fillStyle = "#7b5b3c";
      ctx.fillRect(10, base, 380, 24);
      // 苗木
      [
        ["sun", cx - 30],
        ["shade", cx + 30],
      ].forEach(([pl, x]) => {
        const g = growth(pl, st.site);
        const dead = g <= 0;
        const h = dead ? Math.max(6, 16 - years * 3) : 16 + 4 * g * years;
        ctx.strokeStyle = dead ? "#9aa59f" : "#5a4630";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, base);
        ctx.lineTo(x, base - h);
        ctx.stroke();
        ctx.fillStyle = dead ? "#c8c2b6" : LEAF[pl];
        ctx.beginPath();
        ctx.ellipse(x, base - h, 9, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, pl === "sun" ? "陽樹" : "陰樹", x, base + 16, { size: 12, bold: true, align: "center", color: "#ffffff" });
      });
      text(ctx, site.label, 20, 30, { size: 17, bold: true });
      text(ctx, `${years.toFixed(1)}年後　林床の光 ${Math.round(site.ratio * 100)}%`, 386, 64, {
        size: 12,
        align: "right",
        color: COLORS.orange,
      });

      // 棒グラフ：5年間の伸び
      const box = { x: 450, y: 70, w: 240, h: 220 };
      const { py } = axes(ctx, box, { xMin: 0, xMax: 1, yMin: 0, yMax: 80, yLabel: "5年間の伸び（相対値）", yTicks: [0, 40, 80] });
      Object.keys(SITES).forEach((key, i) => {
        const x0 = box.x + 12 + i * 78;
        ["sun", "shade"].forEach((pl, j) => {
          const g = growth(pl, key) * GAP_YEARS;
          const v = Math.max(0, g);
          ctx.fillStyle = LEAF[pl];
          ctx.globalAlpha = key === st.site ? 1 : 0.4;
          ctx.fillRect(x0 + j * 26, py(v), 22, box.y + box.h - py(v));
          ctx.globalAlpha = 1;
          if (g <= 0) text(ctx, "枯死", x0 + j * 26 + 11, py(0) - 6, { size: 11, align: "center", color: COLORS.red });
        });
        text(ctx, ["林内", "小ギャップ", "大ギャップ"][i], x0 + 24, box.y + box.h + 16, { size: 11, align: "center" });
      });
      ctx.fillStyle = LEAF.sun;
      ctx.fillRect(452, 340, 12, 12);
      text(ctx, "陽樹", 470, 351, { size: 12 });
      ctx.fillStyle = LEAF.shade;
      ctx.fillRect(520, 340, 12, 12);
      text(ctx, "陰樹", 538, 351, { size: 12 });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "gap") drawGap();
      else drawSuccession();
    }

    return { destroy: () => anim.stop() };
  },
};

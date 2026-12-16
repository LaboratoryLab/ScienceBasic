// 動物の食性の季節変化：糞やペリットの分析結果（割合）を季節ごとの積み上げ棒で示し、
// ある食物が減ったとき、どの季節への影響が大きいかを見る。
import { createCanvas, controls, select, slider, note, text, arrow, roundRect, COLORS } from "./lib.js";

const SEASONS = ["春", "夏", "秋", "冬"];
const SETS = {
  "diet-01": {
    title: "授業用の問題：哺乳類Xの糞の中身（体積の％）",
    unit: "体積の％",
    foods: [
      { name: "草本の葉", v: [60, 35, 10, 15], c: COLORS.green },
      { name: "木の実", v: [5, 10, 65, 20], c: COLORS.orange },
      { name: "昆虫", v: [10, 45, 15, 0], c: COLORS.purple },
      { name: "樹皮・枝", v: [25, 10, 10, 65], c: "#8a6a4a" },
    ],
    groups: [{ name: "植物（昆虫以外）", items: [0, 1, 3] }],
    cut: 0,
    cause: "シカが増えて林床の草本が減る",
    chain: null,
  },
  "diet-01-p": {
    title: "問題演習：フクロウのペリットの獲物（個体数の％）",
    unit: "個体数の％",
    foods: [
      { name: "ネズミ類", v: [55, 30, 50, 80], c: "#8a6a4a" },
      { name: "モグラ類", v: [15, 10, 20, 15], c: COLORS.muted },
      { name: "小鳥類", v: [20, 15, 10, 5], c: COLORS.blue },
      { name: "昆虫類", v: [10, 45, 20, 0], c: COLORS.purple },
    ],
    groups: [{ name: "哺乳類（ネズミ類＋モグラ類）", items: [0, 1] }],
    cut: 0,
    cause: "草地が開発されてネズミ類が減る",
    chain: ["植物の葉", "昆虫", "小鳥", "フクロウ"],
  },
};
export const PRESETS = Object.keys(SETS);

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(
      root,
      760,
      440,
      "季節ごとの食物の割合を積み上げ棒グラフで示し、ある食物が減ったときの影響を季節ごとに比べる図",
    );
    const st = { set: SETS[preset] ? preset : "diet-01", cut: 0, rate: 50, group: "none" };
    const ui = controls(root);
    select(ui, {
      label: "資料",
      value: st.set,
      options: Object.entries(SETS).map(([value, s]) => ({ value, label: s.title.split("：")[0] })),
      onChange: (v) => {
        st.set = v;
        st.cut = SETS[v].cut;
        st.group = "none";
        rebuild();
        draw();
      },
    });
    const ui2 = controls(root);
    let cutSel, groupSel;
    function rebuild() {
      ui2.innerHTML = "";
      const s = SETS[st.set];
      cutSel = select(ui2, {
        label: "減る食物",
        value: String(st.cut),
        options: s.foods.map((f, i) => ({ value: String(i), label: f.name })),
        onChange: (v) => ((st.cut = +v), draw()),
      });
      slider(ui2, {
        label: "減る割合",
        min: 0,
        max: 100,
        step: 10,
        value: st.rate,
        format: (v) => `${v}％`,
        onInput: (v) => ((st.rate = v), draw()),
      });
      groupSel = select(ui2, {
        label: "合計を見る",
        value: st.group,
        options: [{ value: "none", label: "なし" }, ...s.groups.map((g, i) => ({ value: String(i), label: g.name }))],
        onChange: (v) => ((st.group = v), draw()),
      });
    }
    note(
      root,
      "表の値は問題の結果。「減る食物」は、その食物が手に入らなくなる程度を「減る割合」で表し、季節ごとに<strong>その季節の食物のうち失われる分（割合 × 減る割合）</strong>を比べるモデル。ほかの食物で補えるかどうかは考えていない。糞やペリットには消化されにくい部分が残るので、消化されやすいものや骨の残りにくいものは少なく見積もられることがある。",
    );

    function draw() {
      const s = SETS[st.set];
      ctx.clearRect(0, 0, W, H);
      text(ctx, s.title, 14, 22, { size: 13, color: COLORS.muted });
      // 積み上げ棒
      const bx = 60,
        by = 74,
        bh = 266,
        bw = 70,
        gap = 34;
      const py = (p) => by + bh - (p / 100) * bh;
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      for (let p = 0; p <= 100; p += 25) {
        ctx.beginPath();
        ctx.moveTo(bx - 6, py(p));
        ctx.lineTo(bx + 4 * (bw + gap), py(p));
        ctx.stroke();
        text(ctx, String(p), bx - 10, py(p) + 4, { size: 12, color: COLORS.muted, align: "right" });
      }
      const g = st.group === "none" ? null : s.groups[+st.group];
      SEASONS.forEach((sea, j) => {
        const x = bx + 10 + j * (bw + gap);
        let acc = 0;
        s.foods.forEach((f, i) => {
          const v = f.v[j];
          if (!v) return;
          const y1 = py(acc + v),
            y0 = py(acc);
          ctx.fillStyle = f.c;
          ctx.globalAlpha = i === st.cut ? 1 : 0.45;
          ctx.fillRect(x, y1, bw, y0 - y1);
          ctx.globalAlpha = 1;
          // 減る分を斜線で
          if (i === st.cut && st.rate > 0) {
            const lost = v * (st.rate / 100);
            const yl = py(acc + lost);
            ctx.save();
            ctx.beginPath();
            ctx.rect(x, yl, bw, y0 - yl);
            ctx.clip();
            ctx.strokeStyle = "rgba(255,255,255,0.75)";
            ctx.lineWidth = 2;
            const hh = y0 - yl;
            for (let k = -hh; k < bw; k += 8) {
              ctx.beginPath();
              ctx.moveTo(x + k, yl);
              ctx.lineTo(x + k + hh, yl + hh);
              ctx.stroke();
            }
            ctx.restore();
          }
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y1, bw, y0 - y1);
          if (v >= 8) text(ctx, String(v), x + bw / 2, (y0 + y1) / 2 + 5, { size: 13, align: "center", bold: true, color: "#ffffff" });
          acc += v;
        });
        text(ctx, sea, x + bw / 2, by + bh + 20, { size: 14, align: "center", bold: true });
        // いちばん多い食物
        let mi = 0;
        s.foods.forEach((f, i) => f.v[j] > s.foods[mi].v[j] && (mi = i));
        text(ctx, `最多：${s.foods[mi].name}`, x + bw / 2, by + bh + 40, { size: 12, align: "center", color: COLORS.muted });
        if (g) {
          const sum = g.items.reduce((a, i) => a + s.foods[i].v[j], 0);
          roundRect(ctx, x + 6, by - 36, bw - 12, 22, 5);
          ctx.fillStyle = "#fff4e2";
          ctx.fill();
          text(ctx, `${sum}％`, x + bw / 2, by - 20, { size: 13, align: "center", bold: true, color: COLORS.orange });
        }
      });
      if (g) text(ctx, "合計", bx - 6, by - 20, { size: 12, color: COLORS.orange, align: "right", bold: true });
      // 凡例
      s.foods.forEach((f, i) => {
        const x = bx + i * 104,
          y = 418;
        ctx.fillStyle = f.c;
        ctx.globalAlpha = i === st.cut ? 1 : 0.45;
        ctx.fillRect(x, y - 11, 14, 14);
        ctx.globalAlpha = 1;
        text(ctx, f.name, x + 18, y, { size: 12, bold: i === st.cut });
      });

      // ---- 影響 ----
      const x0 = 500;
      ctx.fillStyle = "#f6f9f7";
      ctx.fillRect(x0 - 10, 36, W - x0 + 4, s.chain ? 250 : 380);
      const f = s.foods[st.cut];
      text(ctx, `${f.name}が${st.rate}％減ると`, x0, 60, { size: 14, bold: true });
      text(ctx, `失われる割合 ＝ ${f.name}の割合 × ${st.rate}％`, x0, 80, { size: 12, color: COLORS.muted });
      const loss = f.v.map((v) => (v * st.rate) / 100);
      const maxL = Math.max(...loss);
      SEASONS.forEach((sea, j) => {
        const y = 106 + j * 32;
        text(ctx, sea, x0, y + 13, { size: 13, bold: true });
        ctx.fillStyle = loss[j] === maxL && maxL > 0 ? COLORS.red : COLORS.line;
        ctx.fillRect(x0 + 26, y, (loss[j] / 100) * 180, 18);
        const vs = Number.isInteger(loss[j]) ? loss[j] : loss[j].toFixed(1);
        text(ctx, `${vs}％`, x0 + 32 + (loss[j] / 100) * 180, y + 14, { size: 12, color: COLORS.muted });
      });
      const top = SEASONS.filter((_, j) => loss[j] === maxL && maxL > 0);
      text(ctx, maxL > 0 ? `影響がいちばん大きい季節：${top.join("・")}` : "影響なし", x0, 252, {
        size: 13,
        bold: true,
        color: COLORS.red,
      });
      text(ctx, `資料：${s.cause}`, x0, 274, { size: 12, color: COLORS.muted });
      if (!s.chain) {
        text(ctx, "食物の割合が大きい季節ほど、", x0, 310, { size: 13 });
        text(ctx, "その食物が減ったときに困る。", x0, 330, { size: 13 });
        const zero = SEASONS.filter((_, j) => f.v[j] === 0);
        if (zero.length) text(ctx, `${zero.join("・")}は${f.name}を食べていない（0％）。`, x0, 356, { size: 12, color: COLORS.muted });
      } else {
        // 食物連鎖
        text(ctx, "食物連鎖", x0, 316, { size: 14, bold: true });
        text(ctx, "（↓ 食べられる → 食べる）", x0 + 64, 316, { size: 12, color: COLORS.muted });
        const roles = ["生産者", "一次消費者", "二次消費者", "三次消費者"];
        s.chain.forEach((n, i) => {
          const y = 328 + i * 28;
          ctx.fillStyle = i === 3 ? "#fff4e2" : "#ffffff";
          roundRect(ctx, x0, y, 92, 20, 5);
          ctx.fill();
          ctx.strokeStyle = i === 3 ? COLORS.orange : COLORS.line;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          text(ctx, n, x0 + 46, y + 15, { size: 13, align: "center", bold: i === 3 });
          text(ctx, roles[i], x0 + 104, y + 15, { size: 13, color: i === 3 ? COLORS.orange : COLORS.muted, bold: i === 3 });
          if (i < 3) arrow(ctx, x0 + 46, y + 20, x0 + 46, y + 28, { color: COLORS.muted, width: 1.5, head: 5 });
        });
      }
    }
    rebuild();
    draw();
    return { destroy() {} };
  },
};

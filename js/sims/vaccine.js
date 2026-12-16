// 予防接種と血清療法：接種の回数・間隔と抗体の量、資料（発症者数・重症者数）の割り算、
// ワクチン（mRNAワクチンを含む）と血清療法のしくみのちがい
import { createCanvas, controls, slider, select, note, text, axes, plotLine, arrow, roundRect, COLORS, FONT } from "./lib.js";

// 単調な3次補間（行きすぎて負にならない）
function pchip(xs, ys) {
  const n = xs.length;
  const h = [],
    d = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(xs[i + 1] - xs[i]);
    d.push((ys[i + 1] - ys[i]) / h[i]);
  }
  const m = new Array(n).fill(0);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else {
      const w1 = 2 * h[i] + h[i - 1],
        w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i];
    const t2 = t * t,
      t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}
// 点を補間し、最後の点のあとは半減期 half 日で減る曲線
function curve(pts, half) {
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  const f = pchip(xs, ys);
  const last = xs[xs.length - 1];
  return (t) => (t < 0 ? 0 : t <= last ? Math.max(0, f(t)) : ys[ys.length - 1] * Math.pow(0.5, (t - last) / half));
}

const SETS = {
  "vaccine-01": {
    title: "授業用の問題（資料1・資料2）",
    t2: 28,
    tMax: 70,
    ticksX: [0, 14, 28, 42, 56, 70],
    yMax: 12,
    ticksY: [0, 2, 4, 6, 8, 10, 12],
    // 1回目の接種後（2週間で少し増え、ゆっくり減る）
    first: [
      [0, 0],
      [7, 0.3],
      [14, 1],
      [21, 0.8],
      [28, 0.6],
      [35, 0.45],
    ],
    firstHalf: 14,
    // 2回目の接種後（接種日からの日数：抗体の量の合計）。合計が資料どおりになるよう1回目の残りを引いて使う
    second: [
      [0, 0],
      [3, 2.5],
      [7, 10],
      [14, 8.2],
      [28, 5.2],
    ],
    secondHalf: 21,
    serum: 6,
    table1: null,
    vaccineRow: ["病原体の一部など（抗原）を接種", "自分の免疫細胞がはたらく", "記憶細胞ができる", "効果が長い（予防）"],
    bars: [
      ["0回", 120],
      ["1回", 45],
      ["2回", 8],
    ],
    barLabel: "発症者数（人口10万人あたり）",
  },
  "vaccine-01-p": {
    title: "問題演習（mRNAワクチン）",
    t2: 35,
    tMax: 98,
    ticksX: [0, 14, 28, 42, 56, 70, 84, 98],
    yMax: 60,
    ticksY: [0, 10, 20, 30, 40, 50, 60],
    first: [
      [0, 0],
      [7, 1],
      [14, 4],
      [28, 2],
      [35, 1],
    ],
    firstHalf: 7,
    second: [
      [0, 1],
      [7, 50],
      [14, 40],
      [28, 25],
    ],
    secondHalf: 21,
    serum: 30,
    table1: {
      first: [
        [0, 0],
        [7, 1],
        [14, 4],
        [28, 2],
      ],
      second: [
        [0, 1],
        [7, 50],
        [14, 40],
        [28, 25],
      ],
    },
    vaccineRow: ["mRNAを接種", "細胞で翻訳される", "病原体のタンパク質（抗原）", "獲得免疫がはたらく", "抗体と記憶細胞"],
    bars: [
      ["0回", 36],
      ["1回", 18],
      ["2回", 6],
      ["3回", 3],
    ],
    barLabel: "重症者数（10万人あたり）",
  },
};
export const PRESETS = Object.keys(SETS);

// 2回目の分は「合計 − 1回目の残り」として持つ（既定の間隔で資料の値に一致させる）
function build(set) {
  const first = curve(set.first, set.firstHalf);
  const secPts = set.second.map(([u, v]) => [u, Math.max(0, v - first(set.t2 + u))]);
  secPts[0][1] = 0;
  const second = curve(secPts, set.secondHalf);
  return { first, second };
}

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(
      root,
      760,
      540,
      "ワクチンの接種と血清療法で、血液中の抗体の量がどう変わるかを示すグラフと、接種回数ごとの患者数の棒グラフ",
    );
    const st = { set: SETS[preset] ? preset : "vaccine-01", mode: "two", t2: 0, day: 0, pair: 0 };
    let model;
    const ui = controls(root);
    select(ui, {
      label: "資料",
      value: st.set,
      options: Object.entries(SETS).map(([value, s]) => ({ value, label: s.title })),
      onChange: (v) => {
        st.set = v;
        reset();
      },
    });
    select(ui, {
      label: "方法",
      value: st.mode,
      options: [
        { value: "two", label: "ワクチンを2回接種" },
        { value: "one", label: "ワクチンを1回だけ接種" },
        { value: "serum", label: "血清療法（他の動物でつくった抗体を注射）" },
      ],
      onChange: (v) => ((st.mode = v), draw()),
    });
    const ui2 = controls(root);
    const t2s = slider(ui2, {
      label: "2回目の接種",
      min: 14,
      max: 56,
      step: 7,
      value: 28,
      format: (v) => `${v}日目`,
      onInput: (v) => ((st.t2 = v), draw()),
    });
    const days = slider(ui2, {
      label: "見る日",
      min: 0,
      max: 98,
      step: 1,
      value: 14,
      format: (v) => `${v}日目`,
      onInput: (v) => ((st.day = v), draw()),
    });
    const ui3 = controls(root);
    const pairSel = select(ui3, {
      label: "資料2の割り算",
      value: "0",
      options: [{ value: "0", label: "-" }],
      onChange: (v) => ((st.pair = +v), draw()),
    });
    note(
      root,
      "抗体の量は相対値。授業用の曲線は資料1の文章に合わせたモデル、問題演習の●は資料1の表の値で、曲線は表の値を通るようにつないだもの。2回目の接種日を変えると、2回目の山はそのままの形でずれる（モデル）。<strong>予防接種</strong>は抗原を入れて自分に記憶細胞をつくらせる（予防・長く続く）。<strong>血清療法</strong>は他の動物の抗体を入れる（治療・すぐ効くが短く、記憶細胞はできない）。",
    );

    function pairs() {
      const b = SETS[st.set].bars;
      const out = [];
      for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) out.push([i, j]);
      return out;
    }
    function reset() {
      const s = SETS[st.set];
      model = build(s);
      st.t2 = s.t2;
      t2s.value = s.t2;
      days.input.max = s.tMax;
      st.day = 14;
      days.value = st.day;
      const b = s.bars;
      pairSel.innerHTML = "";
      pairs().forEach(([i, j], k) => {
        const o = document.createElement("option");
        o.value = String(k);
        o.textContent = `${b[i][0]} ÷ ${b[j][0]}`;
        pairSel.append(o);
      });
      // はじめは 0回 ÷ 2回
      const k0 = pairs().findIndex(([i, j]) => i === 0 && j === 2);
      st.pair = k0;
      pairSel.value = String(k0);
      draw();
    }

    function amount(t) {
      const s = SETS[st.set];
      if (st.mode === "serum") return t < 0 ? 0 : s.serum * Math.pow(0.5, t / 7);
      const a = model.first(t);
      if (st.mode === "one") return a;
      return a + (t >= st.t2 ? model.second(t - st.t2) : 0);
    }
    const fmt = (v) => (v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1).replace(/\.0$/, "") : v < 0.05 ? "0" : v.toFixed(1));

    function chain(x, y, items, color, on) {
      ctx.font = `13px ${FONT}`;
      const gap = 22;
      let xx = x;
      ctx.globalAlpha = on ? 1 : 0.4;
      items.forEach((s, i) => {
        const w = ctx.measureText(s).width + 16;
        ctx.fillStyle = on ? "#ffffff" : "#f4f6f5";
        roundRect(ctx, xx, y, w, 30, 6);
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = on ? 2 : 1;
        ctx.stroke();
        text(ctx, s, xx + w / 2, y + 20, { size: 13, align: "center" });
        xx += w;
        if (i < items.length - 1) {
          arrow(ctx, xx + 3, y + 15, xx + gap - 3, y + 15, { color, width: 1.5, head: 6 });
          xx += gap;
        }
      });
      ctx.globalAlpha = 1;
    }

    function draw() {
      const s = SETS[st.set];
      ctx.clearRect(0, 0, W, H);
      text(ctx, `${s.title}`, 14, 20, { size: 13, color: COLORS.muted });
      // ---- 資料1：抗体の量 ----
      const box = { x: 62, y: 56, w: 380, h: 210 };
      text(ctx, "資料1　血液中の抗体の量（相対値）", box.x - 48, 42, { size: 13, bold: true });
      const { px, py } = axes(ctx, box, { xMin: 0, xMax: s.tMax, yMin: 0, yMax: s.yMax, xTicks: s.ticksX, yTicks: s.ticksY });
      text(ctx, "1回目の接種からの日数（日）", box.x + box.w / 2, box.y + box.h + 32, { size: 12, color: COLORS.muted, align: "center" });
      // 接種の印
      const shot = (t, label) => {
        ctx.strokeStyle = COLORS.green;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(px(t), box.y);
        ctx.lineTo(px(t), box.y + box.h);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, label, px(t) + 4, box.y + 14, { size: 12, color: COLORS.green, bold: true });
      };
      if (st.mode === "serum") shot(0, "抗体を注射");
      else {
        shot(0, "1回目");
        if (st.mode === "two") shot(st.t2, "2回目");
      }
      const pts = [];
      for (let t = 0; t <= s.tMax; t += 0.5) pts.push([t, amount(t)]);
      plotLine(ctx, pts, px, py, { color: st.mode === "serum" ? COLORS.purple : COLORS.blue });
      // 資料の表の値
      const tableOk = s.table1 && st.mode !== "serum" && st.t2 === s.t2;
      if (s.table1 && st.mode !== "serum") {
        const dots = [...s.table1.first.map(([d, v]) => [d, v])];
        if (st.mode === "two") dots.push(...s.table1.second.map(([d, v]) => [st.t2 + d, v]));
        for (const [d, v] of dots) {
          if (d > s.t2 && !tableOk) continue;
          ctx.fillStyle = COLORS.orange;
          ctx.beginPath();
          ctx.arc(px(d), py(v), 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // 見る日
      const v = amount(st.day);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px(st.day), box.y);
      ctx.lineTo(px(st.day), box.y + box.h);
      ctx.stroke();
      ctx.fillStyle = COLORS.red;
      ctx.beginPath();
      ctx.arc(px(st.day), py(Math.min(v, s.yMax)), 5, 0, Math.PI * 2);
      ctx.fill();
      // 記憶細胞の帯
      const my = box.y + box.h + 44;
      text(ctx, "記憶細胞", box.x - 8, my + 10, { size: 12, align: "right", color: COLORS.muted });
      if (st.mode === "serum") text(ctx, "できない（自分の免疫ははたらいていない）", box.x + 4, my + 10, { size: 12, color: COLORS.red });
      else {
        ctx.fillStyle = "rgba(47,125,91,0.25)";
        ctx.fillRect(px(10), my, px(s.tMax) - px(10), 14);
        text(ctx, "1回目の接種のあとにでき、からだに残る", px(12), my + 11, { size: 12, color: COLORS.green });
      }

      // 読み取り
      const rx = box.x - 48,
        ry = my + 40;
      let line1 = `${st.day}日目の抗体の量：${fmt(v)}`;
      if (st.mode !== "serum" && st.day >= st.t2 && st.mode === "two") line1 += `（2回目の接種から${st.day - st.t2}日後）`;
      text(ctx, line1, rx, ry, { size: 13, bold: true, color: COLORS.red });
      let line2 = "";
      if (st.mode === "serum") line2 = "注射した直後がいちばん多く、あとは減るだけ。";
      else {
        let m1 = 0,
          d1 = 0;
        for (let t = 0; t < (st.mode === "two" ? st.t2 : s.tMax); t += 0.5) if (amount(t) > m1) ((m1 = amount(t)), (d1 = t));
        if (st.mode === "one") line2 = `1回目の最大値：${fmt(m1)}（${d1.toFixed(0)}日目）。そのあとゆっくり減る。`;
        else {
          const u = 7;
          const m2 = amount(st.t2 + u);
          line2 = `1回目の最大 ${fmt(m1)}（${d1.toFixed(0)}日目）→ 2回目の${u}日後 ${fmt(m2)}：${fmt(m2)} ÷ ${fmt(m1)} ＝ 約${(m2 / m1).toFixed(1).replace(/\.0$/, "")}倍`;
        }
      }
      text(ctx, line2, rx, ry + 20, { size: 13 });
      if (s.table1 && st.mode !== "serum" && !tableOk)
        text(ctx, "※ 2回目の接種日が資料（35日目）とちがうので、2回目の●は消している", rx, ry + 40, { size: 12, color: COLORS.muted });
      else if (s.table1 && st.mode !== "serum")
        text(ctx, "● 資料1の表の値（2回目は接種日からの日数 0・7・14・28日）", rx, ry + 40, { size: 12, color: COLORS.orange });

      // ---- 資料2：棒グラフ ----
      const bx = 500,
        bw = 240,
        by = 56,
        bh = 210;
      text(ctx, `資料2　${s.barLabel}`, bx - 16, 42, { size: 13, bold: true });
      const maxV = s.bars[0][1];
      const [pi, pj] = pairs()[st.pair] || [0, 2];
      const cw = bw / s.bars.length;
      s.bars.forEach(([lab, val], i) => {
        const h = (val / maxV) * (bh - 24);
        const x = bx + i * cw + cw * 0.2;
        ctx.fillStyle = i === pi || i === pj ? COLORS.orange : COLORS.line;
        ctx.fillRect(x, by + bh - h, cw * 0.6, h);
        text(ctx, String(val), x + cw * 0.3, by + bh - h - 6, { size: 13, align: "center", bold: true });
        text(ctx, lab, x + cw * 0.3, by + bh + 16, { size: 12, align: "center", color: COLORS.muted });
      });
      ctx.strokeStyle = COLORS.ink;
      ctx.beginPath();
      ctx.moveTo(bx, by + bh);
      ctx.lineTo(bx + bw, by + bh);
      ctx.stroke();
      text(ctx, "接種の回数", bx + bw / 2, by + bh + 32, { size: 12, color: COLORS.muted, align: "center" });
      const a = s.bars[pi],
        b = s.bars[pj];
      const r = a[1] / b[1];
      const rs = Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/0$/, "");
      text(ctx, `${a[0]} ÷ ${b[0]}：${a[1]} ÷ ${b[1]} ＝ ${rs} 倍`, bx - 16, by + bh + 58, { size: 13, bold: true, color: COLORS.orange });
      const last = s.bars[s.bars.length - 1];
      text(ctx, `${last[0]}でも ${last[1]}人（0人ではない）`, bx - 16, by + bh + 78, { size: 12, color: COLORS.muted });

      // ---- しくみのちがい ----
      const y0 = 425;
      ctx.strokeStyle = COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(14, y0 - 12);
      ctx.lineTo(W - 14, y0 - 12);
      ctx.stroke();
      const vacOn = st.mode !== "serum";
      text(ctx, st.set === "vaccine-01-p" ? "mRNAワクチン（予防接種）" : "予防接種", 14, y0 + 4, {
        size: 13,
        bold: true,
        color: vacOn ? COLORS.blue : COLORS.muted,
      });
      chain(14, y0 + 12, s.vaccineRow, COLORS.blue, vacOn);
      text(ctx, "血清療法", 14, y0 + 66, { size: 13, bold: true, color: !vacOn ? COLORS.purple : COLORS.muted });
      chain(14, y0 + 74, ["他の動物の抗体を含む血清を注射", "すぐ効く（治療）", "記憶細胞はできない", "効果は短い"], COLORS.purple, !vacOn);
    }
    reset();
    return { destroy() {} };
  },
};

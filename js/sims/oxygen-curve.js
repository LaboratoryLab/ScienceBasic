// ヘモグロビンの酸素解離曲線：肺胞で酸素を受け取り、組織で渡す。
// 問題の表の値を点で置き、その値で「離した割合」と「渡す酸素の量（mL）」を順に計算する。
import { createCanvas, controls, slider, select, note, loop, text, axes, plotLine, roundRect, COLORS, FONT } from "./lib.js";

// 酸素ヘモグロビンの割合（％）。n はS字の急さ、p50 は半分が結合する酸素分圧
export const hill = (p, n, p50) => (100 * Math.pow(p, n)) / (Math.pow(p, n) + Math.pow(p50, n));
// 表の1点 (p, s％) を通る曲線の p50
const fitP50 = (p, s, n) => p / Math.pow(s / (100 - s), 1 / n);

// 自由に動かすときのモデル：二酸化炭素分圧が高いほど右にずれる
const FREE_N = 2.4;
const freeP50 = (co2) => 26.7 + 0.38 * (co2 - 40);
export const sat = (p, co2 = 40) => hill(p, FREE_N, freeP50(co2));

// 問題の表（％は表の値をそのまま使う）。曲線は表の点を通るように描く
const DATA = {
  "oxygen-01": {
    title: "授業用の問題の表",
    n: 2.405,
    blood: 100,
    lung: { name: "肺胞", p: 100, co2: 40, s: 96 },
    tissues: [
      { name: "組織", p: 30, co2: 70, s: 36 },
      { name: "組織と同じ酸素分圧で CO₂ が少ないとき", short: "CO₂ が少ないとき", p: 30, co2: 40, s: 57 },
    ],
  },
  "oxygen-01-p": {
    title: "問題演習の表",
    n: 2.227,
    blood: 1000,
    lung: { name: "肺胞", p: 100, co2: 40, s: 95 },
    tissues: [
      { name: "運動中の筋肉", p: 20, co2: 70, s: 19 },
      { name: "安静時の筋肉", p: 40, co2: 46, s: 70 },
    ],
  },
};
export const PRESETS = Object.keys(DATA);

const MAX_O2 = 20; // 血液100 mLのヘモグロビンがすべて結合したときの酸素（mL）
const r1 = (v) => String(Math.round(v * 10) / 10);

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(
      root,
      760,
      460,
      "酸素解離曲線と、肺胞と組織での酸素ヘモグロビンの割合から、渡す酸素の量を求める様子",
    );
    const ui = controls(root);
    const st = {
      data: DATA[preset] ? preset : "free",
      tissue: 0,
      pl: 100,
      pt: 30,
      co2: 70,
      blood: DATA[preset] ? DATA[preset].blood : 100,
    };
    select(ui, {
      label: "使う値",
      value: st.data,
      options: [
        ...Object.entries(DATA).map(([value, d]) => ({ value, label: d.title })),
        { value: "free", label: "自由に（モデルの曲線）" },
      ],
      onChange: (v) => {
        st.data = v;
        st.tissue = 0;
        if (DATA[v]) bloodS.value = st.blood = DATA[v].blood;
        fillTissues();
        show();
        draw();
      },
    });
    const tissueSel = select(ui, { label: "組織", options: [], onChange: (v) => ((st.tissue = Number(v)), draw()) });
    function fillTissues() {
      tissueSel.innerHTML = "";
      (DATA[st.data] ? DATA[st.data].tissues : []).forEach((t, i) => {
        const o = document.createElement("option");
        o.value = String(i);
        o.textContent = `${t.name}（O₂ ${t.p}・CO₂ ${t.co2}）`;
        tissueSel.appendChild(o);
      });
      tissueSel.value = String(st.tissue);
    }
    const free = controls(root);
    const sl = [
      slider(free, {
        label: "肺胞の酸素分圧",
        min: 50,
        max: 110,
        value: st.pl,
        format: (v) => `${v} mmHg`,
        onInput: (v) => ((st.pl = v), draw()),
      }),
      slider(free, {
        label: "組織の酸素分圧",
        min: 10,
        max: 60,
        value: st.pt,
        format: (v) => `${v} mmHg`,
        onInput: (v) => ((st.pt = v), draw()),
      }),
      slider(free, {
        label: "組織の二酸化炭素分圧",
        min: 30,
        max: 80,
        value: st.co2,
        format: (v) => `${v} mmHg`,
        onInput: (v) => ((st.co2 = v), draw()),
      }),
    ];
    const ui2 = controls(root);
    const bloodS = slider(ui2, {
      label: "流れる血液の量",
      min: 100,
      max: 1000,
      step: 100,
      value: st.blood,
      format: (v) => `${v} mL`,
      onInput: (v) => ((st.blood = v), draw()),
    });
    function show() {
      const table = !!DATA[st.data];
      tissueSel.parentNode.hidden = !table;
      free.hidden = table;
    }
    fillTissues();
    show();
    note(
      root,
      "ヘモグロビンは、酸素分圧が高い肺胞で酸素と結合して<strong>酸素ヘモグロビン</strong>になり、酸素分圧が低い組織で酸素を離す。二酸化炭素分圧が高いと曲線は右にずれ、同じ酸素分圧でも酸素を離しやすくなる。<br>離した割合（％）＝（肺胞での割合 − 組織での割合）÷ <strong>肺胞での割合</strong> × 100。渡す酸素（mL）＝ 100 mLあたりの最大結合量（20 mL）×（肺胞 − 組織）÷ 100 × 血液の量の倍率。表を選んだときは表の値で計算し、曲線は表の点を通るように描いたモデル。",
    );

    // いまの肺胞・組織の値
    function values() {
      const d = DATA[st.data];
      if (d) {
        const t = d.tissues[st.tissue];
        return { lung: d.lung, tissue: t, others: d.tissues.filter((x) => x !== t), n: d.n };
      }
      const lung = { name: "肺胞", p: st.pl, co2: 40, s: Math.round(sat(st.pl, 40) * 10) / 10 };
      const tissue = { name: "組織", p: st.pt, co2: st.co2, s: Math.round(sat(st.pt, st.co2) * 10) / 10 };
      return { lung, tissue, others: [], n: FREE_N };
    }

    // 線の上に重ねても読めるよう、白い下地をつけた文字
    function tag(s, x, y, o) {
      ctx.font = `${o.bold ? "700 " : ""}${o.size}px ${FONT}`;
      const w = ctx.measureText(s).width;
      const left = o.align === "right" ? x - w : x;
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.fillRect(left - 3, y - o.size, w + 6, o.size + 5);
      text(ctx, s, x, y, o);
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const v = values();
      const d = DATA[st.data];
      const { lung, tissue } = v;
      const box = { x: 60, y: 50, w: 340, h: 300 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: 110,
        yMin: 0,
        yMax: 100,
        xLabel: "酸素分圧（mmHg）",
        yLabel: "酸素ヘモグロビンの割合（％）",
        xTicks: [0, 20, 40, 60, 80, 100],
        yTicks: [0, 20, 40, 60, 80, 100],
      });
      text(ctx, d ? `${d.title}の値` : "モデルの曲線（自由に動かす）", 14, 22, { size: 14, bold: true, color: COLORS.green });
      // 曲線：肺胞と同じCO₂（赤）と組織のCO₂（青の点線）。表のほかの行のCO₂は灰色
      const curveOf = (co2) => {
        if (!d) return (p) => sat(p, co2);
        const pt = [d.lung, ...d.tissues].find((x) => x.co2 === co2);
        const p50 = fitP50(pt.p, pt.s, d.n);
        return (p) => hill(p, d.n, p50);
      };
      const pts = (f) => Array.from({ length: 111 }, (_, p) => [p, f(p)]);
      for (const o of v.others)
        if (o.co2 !== lung.co2 && o.co2 !== tissue.co2) plotLine(ctx, pts(curveOf(o.co2)), px, py, { color: COLORS.line, width: 2 });
      plotLine(ctx, pts(curveOf(lung.co2)), px, py, { color: COLORS.red });
      if (tissue.co2 !== lung.co2) plotLine(ctx, pts(curveOf(tissue.co2)), px, py, { color: COLORS.blue, dash: [6, 4] });
      text(ctx, `CO₂ ${lung.co2}`, px(62), py(curveOf(lung.co2)(62)) - 8, { size: 12, color: COLORS.red, align: "right", bold: true });
      if (tissue.co2 !== lung.co2)
        text(ctx, `CO₂ ${tissue.co2}`, px(58), py(curveOf(tissue.co2)(58)) + 20, { size: 12, color: COLORS.blue, bold: true });
      // ほかの行の点（白抜き）
      for (const o of v.others) {
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px(o.p), py(o.s), 5, 0, Math.PI * 2);
        ctx.stroke();
        tag(`${o.short || o.name} ${o.s}％`, px(o.p) + 8, py(o.s) - 8, { size: 12, color: COLORS.muted });
      }
      // 肺胞と組織の点、割合を縦軸まで読む線
      const dot = (o, col, label, dy) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(box.x, py(o.s));
        ctx.lineTo(px(o.p), py(o.s));
        ctx.lineTo(px(o.p), box.y + box.h);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(px(o.p), py(o.s), 6, 0, Math.PI * 2);
        ctx.fill();
        tag(label, px(o.p) + (o.p > 80 ? -8 : 8), py(o.s) + dy, { size: 13, color: col, bold: true, align: o.p > 80 ? "right" : "left" });
      };
      dot(lung, COLORS.red, `${lung.name} ${r1(lung.s)}％`, 20);
      dot(tissue, COLORS.blue, `${tissue.short || tissue.name} ${r1(tissue.s)}％`, 20);
      // 縦軸の上で、離した分（差）を示す
      const bx = box.x + 8;
      ctx.fillStyle = "rgba(123,75,179,0.25)";
      ctx.fillRect(bx, py(lung.s), 8, py(tissue.s) - py(lung.s));
      text(ctx, `差 ${r1(lung.s - tissue.s)}`, bx + 12, (py(lung.s) + py(tissue.s)) / 2 + 4, {
        size: 12,
        color: COLORS.purple,
        bold: true,
      });

      // 右：計算の道筋
      const x0 = 440;
      const a = lung.s,
        b = tissue.s;
      const rel = ((a - b) / a) * 100;
      const per100 = (MAX_O2 * (a - b)) / 100;
      const k = st.blood / 100;
      text(ctx, `肺胞 → ${tissue.name}`, x0, 72, { size: 14, bold: true });
      text(ctx, `① 肺胞で結合している割合：${r1(a)}％`, x0, 100, { size: 13 });
      text(ctx, `② ${tissue.short || tissue.name}での割合：${r1(b)}％`, x0, 122, { size: 13 });
      text(ctx, "③ 離した割合（分母は肺胞の値）", x0, 152, { size: 13, bold: true, color: COLORS.purple });
      text(ctx, `＝（${r1(a)} − ${r1(b)}）÷ ${r1(a)} × 100 ＝ ${r1(rel)}％`, x0 + 14, 174, { size: 13, color: COLORS.purple });
      text(ctx, "④ 血液100 mLが渡す酸素", x0, 204, { size: 13, bold: true, color: COLORS.orange });
      text(ctx, `＝ ${MAX_O2} ×（${r1(a)} − ${r1(b)}）÷ 100 ＝ ${r1(per100)} mL`, x0 + 14, 226, { size: 13, color: COLORS.orange });
      text(ctx, `⑤ 血液 ${st.blood} mL（100 mLの${k}倍）`, x0, 256, { size: 13, bold: true, color: COLORS.orange });
      text(ctx, `＝ ${r1(per100)} × ${k} ＝ ${r1(per100 * k)} mL`, x0 + 14, 278, { size: 14, bold: true, color: COLORS.orange });

      // ヘモグロビン全体を100としたときの帯
      const bw = 290,
        by = 304;
      const bxx = (s) => x0 + (s / 100) * bw;
      ctx.fillStyle = COLORS.grid;
      ctx.fillRect(x0, by, bw, 22);
      ctx.fillStyle = "rgba(208,71,58,0.85)";
      ctx.fillRect(x0, by, bxx(b) - x0, 22);
      ctx.fillStyle = "rgba(123,75,179,0.55)";
      ctx.fillRect(bxx(b), by, bxx(a) - bxx(b), 22);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.strokeRect(x0, by, bw, 22);
      text(ctx, "0", x0, by + 38, { size: 12, color: COLORS.muted, align: "center" });
      text(ctx, "100％", x0 + bw, by + 38, { size: 12, color: COLORS.muted, align: "center" });
      text(ctx, "ヘモグロビン全体（100 mLあたり最大 20 mLの酸素）", x0, by - 8, { size: 12, color: COLORS.muted });
      text(ctx, "■ 組織でも結合したまま", x0, by + 58, { size: 12, color: COLORS.red });
      text(ctx, "■ 組織で離した分", x0 + 168, by + 58, { size: 12, color: COLORS.purple });

      // 血液の遠心分離（ヘモグロビンのある場所）
      const tx = x0 + 6,
        ty = 384,
        tw = 26,
        th = 62;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      roundRect(ctx, tx, ty, tw, th, 8);
      ctx.stroke();
      ctx.fillStyle = "#f2e2a6";
      ctx.fillRect(tx + 2, ty + 6, tw - 4, 24);
      ctx.fillStyle = "#f4f4f0";
      ctx.fillRect(tx + 2, ty + 30, tw - 4, 3);
      ctx.fillStyle = "#b02a2a";
      roundRect(ctx, tx + 2, ty + 33, tw - 4, th - 35, 7);
      ctx.fill();
      ["遠心分離した血液：上から血しょう、", "白血球・血小板（ごく薄い層）、赤血球。", "ヘモグロビンは赤血球の中にある。"].forEach((s, i) =>
        text(ctx, s, tx + tw + 10, ty + 16 + i * 19, { size: 12, color: COLORS.muted }),
      );
    }
    const anim = loop(root, () => draw());
    return { destroy: () => anim.stop() };
  },
};

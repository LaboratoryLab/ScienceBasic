// 細胞周期と細胞1個あたりのDNA量：DNA量ごとの細胞数から各時期の長さを求め、薬剤で細胞周期を止めたときの分布の変化を見る。
// 細胞1個ずつの DNA 量とタンパク質の量（散布図）も見られる。
import { createCanvas, controls, select, slider, button, note, loop, text, axes, COLORS } from "./lib.js";

const PHASE_STYLE = [
  { key: "G1", label: "G₁期", color: "#7fb3d5" },
  { key: "S", label: "S期", color: COLORS.orange },
  { key: "G2", label: "G₂期", color: "#9bc59d" },
  { key: "M", label: "M期", color: COLORS.red },
];

// 細胞周期の条件。len は G₁・S・G₂・M の長さ（時間）、n は細胞の数、scale は G₁期の DNA 量、ask は計算の例に出す時期
const CONDS = {
  model: {
    label: "モデル（20時間：G₁8・S6・G₂4・M2時間、400個）",
    cycle: 20,
    len: [8, 6, 4, 2],
    n: 400,
    scale: 2,
    graph: "count",
    ask: "S",
  },
  "cellcycle-01": {
    label: "授業用の問題（20時間・800個）",
    tag: "授業用の問題の条件",
    cycle: 20,
    len: [9, 7, 3, 1],
    n: 800,
    scale: 2,
    graph: "count",
    ask: "S",
  },
  "cellcycle-01-p": {
    label: "問題演習（24時間・1000個・M期1.2時間）",
    tag: "問題演習の条件",
    cycle: 24,
    len: [12, 7.2, 3.6, 1.2],
    n: 1000,
    scale: 2,
    graph: "count",
    ask: "G2",
    mKnown: true,
  },
  "cellcycle-02": {
    label: "授業用の問題（タンパク質P・20時間・8000個）",
    tag: "授業用の問題の条件",
    cycle: 20,
    len: [11, 5, 3, 1],
    n: 8000,
    scale: 1,
    graph: "P",
    ask: "S",
  },
  "cellcycle-02-p": {
    label: "問題演習（タンパク質X・18時間・6000個）",
    tag: "問題演習の条件",
    cycle: 18,
    len: [9.9, 4.5, 2.7, 0.9],
    n: 6000,
    scale: 1,
    graph: "X",
    ask: "G1",
  },
};

// 問題データの simPresets で選べる名前
export const PRESETS = Object.keys(CONDS).filter((k) => k !== "model");

export const DRUGS = {
  none: { label: "何も加えない", short: "何も加えない" },
  dna: { label: "DNAの合成を止める薬剤", short: "DNAの合成を止める" },
  spindle: { label: "紡錘体ができないようにする薬剤", short: "紡錘体をできなくする" },
  noX: { label: "Xを合成できなくする（G₂期からM期に進めない）", short: "Xを合成できなくする" },
};

// 条件から時期の境目を求める
export function bounds(c) {
  const [g1, s, g2] = c.len;
  return { g1, s: g1 + s, g2: g1 + s + g2, cyc: c.cycle };
}
// 年齢 a（G₁期のはじめからの時間）の細胞の時期（0:G₁ 1:S 2:G₂ 3:M）と、その時期の中の進み具合 p
export function stageOf(a, b) {
  if (a <= b.g1) return { k: 0, p: a / b.g1 };
  if (a < b.s) return { k: 1, p: (a - b.g1) / (b.s - b.g1) };
  if (a < b.g2) return { k: 2, p: (a - b.s) / (b.g2 - b.s) };
  return { k: 3, p: (a - b.g2) / (b.cyc - b.g2) };
}

// 薬剤を加えてから step 時間進める
function advance(cells, b, drug, step) {
  const next = [];
  for (let a of cells) {
    if (drug === "dna" && a >= b.g1 && a < b.s) {
      next.push(a);
      continue;
    }
    if (drug === "spindle" && a >= b.g2) {
      next.push(Math.min(a, b.cyc - 1e-6));
      continue;
    }
    const before = a;
    a += step;
    if (drug === "dna" && before < b.g1 && a >= b.g1) a = b.g1;
    if (drug === "noX" && before < b.g2 && a >= b.g2) a = b.g2 - 1e-6;
    if (a >= b.cyc) next.push(a - b.cyc, a - b.cyc);
    else next.push(a);
  }
  return next;
}

// 0.5時間ごとの細胞の年齢の一覧（はじめは周期の中にばらばらに一様に分布）
const STEP = 0.25;
function makeHistory(c, drug) {
  const b = bounds(c);
  const first = Array.from({ length: c.n }, (_, i) => ((i + 0.5) / c.n) * c.cycle);
  const states = [first];
  return {
    at(T) {
      const k = Math.round(T * 2);
      while (states.length <= k) states.push(advance(advance(states.at(-1), b, drug, STEP), b, drug, STEP));
      return states[k];
    },
  };
}

// 細胞ごとのタンパク質の量（説明用のモデル）。i は細胞の番号（ばらつき用）
const jit = (i, k = 1) => (((i * 7919 + k * 104729) % 1000) / 1000 - 0.5) * 0.08;
function proteinP(g, i) {
  if (g.k === 0) {
    const tot = 0.2 + 0.8 * g.p + jit(i);
    return { tot, bound: tot * 0.95 + jit(i, 2) * 0.5 };
  }
  if (g.k === 1) return { tot: 1 + jit(i), bound: Math.max(0, 1 - g.p + jit(i, 2)) };
  return { tot: 1 + jit(i), bound: Math.max(0, 0.03 + jit(i, 2) * 0.4) };
}
function proteinX(g, i, drug) {
  if (drug === "noX") return Math.max(0, 0.02 + jit(i) * 0.3);
  if (g.k === 0) return Math.max(0, 0.03 + jit(i) * 0.4);
  if (g.k === 1) return 0.1 + 0.4 * g.p + jit(i);
  if (g.k === 2) return 0.5 + 0.5 * g.p + jit(i);
  return 1 + jit(i) * 0.6;
}

const fmtH = (h) => `${Math.round(h * 100) / 100}`;
function niceMax(v) {
  for (const s of [50, 100, 200, 500, 1000, 2000, 5000]) if (v <= s * 4) return { max: Math.max(s, Math.ceil(v / s) * s), step: s };
  return { max: Math.ceil(v / 10000) * 10000, step: 10000 };
}

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(
      root,
      720,
      420,
      "細胞1個あたりのDNA量ごとの細胞数と、各時期の長さの求め方。細胞1個ずつのDNA量とタンパク質の量",
    );
    const ui = controls(root);
    const first = CONDS[preset] ? preset : "model";
    const st = { cond: first, graph: CONDS[first].graph, scale: CONDS[first].scale, drug: "none", T: 0, play: false };
    let hist = null;
    const resetHist = () => (hist = makeHistory(CONDS[st.cond], st.drug));
    resetHist();

    select(ui, {
      label: "条件",
      value: st.cond,
      options: Object.entries(CONDS).map(([value, c]) => ({ value, label: c.label })),
      onChange: (v) => {
        st.cond = v;
        st.graph = CONDS[v].graph;
        st.scale = CONDS[v].scale;
        graphSel.value = st.graph;
        scaleSel.value = String(st.scale);
        st.T = 0;
        sl.value = 0;
        resetHist();
      },
    });
    const graphSel = select(ui, {
      label: "グラフ",
      value: st.graph,
      options: [
        { value: "count", label: "DNA量ごとの細胞数" },
        { value: "P", label: "細胞1個ずつ：DNA量とタンパク質P" },
        { value: "X", label: "細胞1個ずつ：DNA量とタンパク質X" },
      ],
      onChange: (v) => (st.graph = v),
    });
    const scaleSel = select(ui, {
      label: "G₁期のDNA量",
      value: String(st.scale),
      options: [
        { value: "2", label: "2 とする（2→4）" },
        { value: "1", label: "1 とする（1→2）" },
      ],
      onChange: (v) => (st.scale = Number(v)),
    });
    const ui2 = controls(root);
    select(ui2, {
      label: "加える薬剤",
      value: st.drug,
      options: Object.entries(DRUGS).map(([value, d]) => ({ value, label: d.label })),
      onChange: (v) => {
        st.drug = v;
        st.T = 0;
        sl.value = 0;
        st.play = true;
        resetHist();
      },
    });
    const sl = slider(ui2, {
      label: "加えてからの時間",
      min: 0,
      max: 24,
      step: 0.5,
      value: 0,
      format: (v) => `${v}時間`,
      onInput: (v) => ((st.T = v), (st.play = false)),
    });
    button(ui2, "はじめから", () => ((st.T = 0), (sl.value = 0), (st.play = true)), false);
    note(
      root,
      "細胞周期は G₁期 → S期（DNAの複製）→ G₂期 → M期（分裂期）の順に進む。DNA量は G₁期を2とすると、S期で2と4の間、G₂期とM期で4になり、分裂すると2にもどる（G₁期を1とすれば 1→2）。周期がそろっていない集団では、<strong>ある時期の細胞数の割合 ＝ その時期の長さの割合</strong>なので、<strong>時期の長さ ＝ 細胞周期 × その時期の細胞数 ÷ 全細胞数</strong>。DNA量が2倍の細胞には G₂期とM期が混ざる。薬剤を加えると、細胞は止まる時期にたまり、割合は時期の長さを表さなくなる。タンパク質の量は説明用のモデル。",
    );

    const anim = loop(root, (dt) => {
      if (st.play) {
        st.T = Math.min(24, st.T + dt * 3);
        sl.value = Math.round(st.T * 2) / 2;
        if (st.T >= 24) st.play = false;
      }
      draw();
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const c = CONDS[st.cond];
      const b = bounds(c);
      const T = Math.round(st.T * 2) / 2;
      const cells = hist.at(T);
      const s = st.scale;
      const stages = cells.map((a) => stageOf(a, b));
      const groups = [0, 0, 0];
      const byPhase = [0, 0, 0, 0];
      stages.forEach((g) => {
        groups[g.k === 0 ? 0 : g.k === 1 ? 1 : 2]++;
        byPhase[g.k]++;
      });
      if (c.tag) text(ctx, c.tag, 14, 22, { size: 13, bold: true, color: COLORS.blue });

      if (st.graph === "count") drawHistogram(stages, s);
      else drawScatter(cells, stages, s);

      // 右：細胞数と時期の長さ
      const x0 = 452;
      const N = cells.length;
      text(ctx, `細胞の総数：${N}個`, x0, 44, { size: 15, bold: true });
      text(ctx, st.drug === "none" && T === 0 ? "（はじめの集団）" : `（${DRUGS[st.drug].short}・${T}時間後）`, x0, 64, {
        size: 12,
        color: COLORS.muted,
      });
      const fresh = T === 0;
      const rows = [
        [`DNA量 ${s}（G₁期）`, groups[0], PHASE_STYLE[0].color],
        [`${s}と${2 * s}の間（S期）`, groups[1], PHASE_STYLE[1].color],
        [`DNA量 ${2 * s}（G₂期＋M期）`, groups[2], COLORS.green],
      ];
      text(ctx, "細胞数", x0 + 196, 92, { size: 12, color: COLORS.muted, align: "right" });
      if (fresh) text(ctx, "時期の長さ", x0 + 262, 92, { size: 12, color: COLORS.muted, align: "right" });
      rows.forEach(([lab, n, col], i) => {
        const y = 118 + i * 28;
        ctx.fillStyle = col;
        ctx.fillRect(x0, y - 13, 14, 14);
        text(ctx, lab, x0 + 20, y, { size: 13 });
        text(ctx, `${n}`, x0 + 196, y, { size: 14, bold: true, align: "right" });
        if (fresh) text(ctx, `${fmtH((c.cycle * n) / N)}時間`, x0 + 262, y, { size: 13, align: "right" });
      });
      text(ctx, `内訳：G₂期 ${byPhase[2]}個・M期 ${byPhase[3]}個`, x0 + 20, 118 + 3 * 28 - 4, { size: 12, color: COLORS.muted });

      const y = 226;
      if (fresh) {
        text(ctx, `時期の長さ ＝ ${c.cycle}時間 × 細胞数 ÷ ${N}`, x0, y, { size: 13, bold: true, color: COLORS.purple });
        if (c.ask === "G2") {
          const gm = (c.cycle * groups[2]) / N;
          text(ctx, `G₂期＋M期 ＝ ${c.cycle} × ${groups[2]} ÷ ${N}`, x0, y + 26, { size: 13 });
          text(ctx, `　　　　 ＝ ${fmtH(gm)}時間`, x0, y + 46, { size: 13 });
          text(ctx, `M期は ${fmtH(c.len[3])}時間なので`, x0, y + 68, { size: 13 });
          text(ctx, `G₂期 ＝ ${fmtH(gm)} − ${fmtH(c.len[3])} ＝ ${fmtH(gm - c.len[3])}時間`, x0, y + 90, { size: 13, bold: true });
        } else {
          const gi = c.ask === "G1" ? 0 : 1;
          const name = c.ask === "G1" ? "G₁期" : "S期";
          text(ctx, `${name} ＝ ${c.cycle} × ${groups[gi]} ÷ ${N}`, x0, y + 26, { size: 13 });
          text(ctx, `　 ＝ ${fmtH((c.cycle * groups[gi]) / N)}時間`, x0, y + 48, { size: 13, bold: true });
        }
        text(ctx, `DNA量${2 * s}の細胞は G₂期とM期の合計`, x0, y + 122, { size: 12, color: COLORS.muted });
      } else {
        text(ctx, "時期の長さは、薬剤を加える前", x0, y, { size: 13, color: COLORS.muted });
        text(ctx, "（0時間）の細胞数で求める。", x0, y + 20, { size: 13, color: COLORS.muted });
        const msg = {
          none: ["何も加えなければ、分裂して", "数が増え続ける。"],
          dna: [`DNA量${s}の細胞と、S期の途中の`, `細胞がたまる。DNA量${2 * s}の細胞は`, "いなくなる。"],
          spindle: [`M期（DNA量${2 * s}）で止まってたまり、`, `DNA量${s}の細胞が減る。`, "細胞数は増えなくなる。"],
          noX: [`G₂期の終わり（DNA量${2 * s}）で止まり、`, "M期（染色体が凝縮した細胞）が", "いなくなる。"],
        }[st.drug];
        msg.forEach((l, k) => text(ctx, l, x0, y + 48 + k * 20, { size: 13, bold: true }));
      }
    }

    // DNA量ごとの細胞数（G₁期は s ちょうど、S期は s と 2s の間の9本、G₂期・M期は 2s）
    function drawHistogram(stages, s) {
      const bins = Array.from({ length: 11 }, () => 0);
      stages.forEach((g) => {
        if (g.k === 0) bins[0]++;
        else if (g.k === 1) bins[1 + Math.min(8, Math.floor(g.p * 9))]++;
        else bins[10]++;
      });
      const { max, step } = niceMax(Math.max(...bins));
      const yTicks = [];
      for (let v = 0; v <= max; v += step) yTicks.push(v);
      const box = { x: 78, y: 54, w: 340, h: 286 };
      const { px, py } = axes(ctx, box, {
        xMin: s * 0.85,
        xMax: s * 2.15,
        yMin: 0,
        yMax: max,
        xLabel: "細胞1個あたりのDNA量（相対値）",
        yLabel: "細胞数",
        xTicks: s === 2 ? [2, 3, 4] : [1, 1.5, 2],
        yTicks,
      });
      const w = (px(s * 1.1) - px(s)) * 0.8;
      bins.forEach((n, i) => {
        const x = s * (1 + i / 10);
        ctx.fillStyle = i === 0 ? PHASE_STYLE[0].color : i === 10 ? COLORS.green : PHASE_STYLE[1].color;
        ctx.fillRect(px(x) - w / 2, py(n), w, py(0) - py(n));
      });
      text(ctx, "G₁期", px(s), box.y + box.h + 50, { size: 12, align: "center", color: COLORS.muted });
      text(ctx, "S期（複製の途中）", px(s * 1.5), box.y + box.h + 50, { size: 12, align: "center", color: COLORS.muted });
      text(ctx, "G₂期・M期", px(s * 2), box.y + box.h + 50, { size: 12, align: "center", color: COLORS.muted });
    }

    // 細胞1個ずつの DNA 量とタンパク質の量（多いときは間引いて描く）
    function drawScatter(cells, stages, s) {
      const box = { x: 78, y: 54, w: 340, h: 270 };
      const { px, py } = axes(ctx, box, {
        xMin: s * 0.85,
        xMax: s * 2.15,
        yMin: 0,
        yMax: 1.3,
        xLabel: "細胞1個あたりのDNA量（相対値）",
        yLabel: st.graph === "P" ? "タンパク質Pの量（相対値）" : "タンパク質Xの量（相対値）",
        xTicks: s === 2 ? [2, 3, 4] : [1, 1.5, 2],
        yTicks: [0, 0.5, 1],
      });
      const every = Math.max(1, Math.floor(cells.length / 260));
      const dnaX = (g, i) => (g.k === 0 ? s : g.k === 1 ? s * (1 + g.p) : 2 * s) + (g.k === 1 ? 0 : jit(i, 3) * s * 0.5);
      for (let i = 0; i < cells.length; i += every) {
        const g = stages[i];
        const x = px(dnaX(g, i));
        if (st.graph === "P") {
          const { tot, bound } = proteinP(g, i);
          ctx.fillStyle = COLORS.blue;
          ctx.beginPath();
          ctx.arc(x, py(Math.max(0, tot)), 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = COLORS.orange;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x, py(Math.max(0, bound)), 3, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const v = proteinX(g, i, st.drug);
          if (g.k === 3) {
            ctx.fillStyle = COLORS.red;
            ctx.beginPath();
            ctx.moveTo(x, py(v) - 4);
            ctx.lineTo(x + 4, py(v) + 3);
            ctx.lineTo(x - 4, py(v) + 3);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillStyle = COLORS.purple;
            ctx.beginPath();
            ctx.arc(x, py(v), 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      // 凡例
      const ly = box.y + box.h + 58;
      if (st.graph === "P") {
        ctx.fillStyle = COLORS.blue;
        ctx.beginPath();
        ctx.arc(box.x + 4, ly - 4, 3, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, "Pの総量", box.x + 12, ly, { size: 12 });
        ctx.strokeStyle = COLORS.orange;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(box.x + 92, ly - 4, 3.5, 0, Math.PI * 2);
        ctx.stroke();
        text(ctx, "DNAに結合しているP", box.x + 100, ly, { size: 12 });
      } else {
        ctx.fillStyle = COLORS.purple;
        ctx.beginPath();
        ctx.arc(box.x + 4, ly - 4, 3, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, "G₁・S・G₂期の細胞", box.x + 12, ly, { size: 12 });
        ctx.fillStyle = COLORS.red;
        ctx.beginPath();
        ctx.moveTo(box.x + 150, ly - 9);
        ctx.lineTo(box.x + 154, ly - 2);
        ctx.lineTo(box.x + 146, ly - 2);
        ctx.fill();
        text(ctx, "染色体が凝縮した細胞（M期）", box.x + 160, ly, { size: 12 });
      }
      if (every > 1) text(ctx, `${every}個に1個を表示`, box.x + box.w, box.y - 8, { size: 12, color: COLORS.muted, align: "right" });
    }

    return { destroy: () => anim.stop() };
  },
};

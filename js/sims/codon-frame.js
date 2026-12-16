// 人工mRNAとコドン：くり返し配列を読みはじめの位置ごとに3塩基ずつ区切ると、どんなコドンが並ぶか。
// 場面②では、実験1〜3の結果を突き合わせて、コドンとアミノ酸の対応を1段階ずつ決める。
import { createCanvas, controls, select, button, note, loop, text, roundRect, COLORS, FONT } from "./lib.js";
import { CODE } from "./transcription.js";

export const REPEATS = {
  UUC: { label: "UUC のくり返し（3塩基）", unit: "UUC" },
  UC: { label: "UC のくり返し（2塩基）", unit: "UC" },
  AAC: { label: "AAC のくり返し（3塩基）", unit: "AAC" },
  AC: { label: "AC のくり返し（2塩基）", unit: "AC" },
  AAG: { label: "AAG のくり返し（3塩基）", unit: "AAG" },
  AG: { label: "AG のくり返し（2塩基）", unit: "AG" },
  AAAG: { label: "AAAG のくり返し（4塩基）", unit: "AAAG" },
  U: { label: "U だけ（1塩基）", unit: "U" },
};
const JA = {
  Phe: "フェニルアラニン",
  Leu: "ロイシン",
  Ile: "イソロイシン",
  Met: "メチオニン",
  Val: "バリン",
  Ser: "セリン",
  Pro: "プロリン",
  Thr: "トレオニン",
  Ala: "アラニン",
  Tyr: "チロシン",
  His: "ヒスチジン",
  Gln: "グルタミン",
  Asn: "アスパラギン",
  Lys: "リシン",
  Asp: "アスパラギン酸",
  Glu: "グルタミン酸",
  Cys: "システイン",
  Trp: "トリプトファン",
  Arg: "アルギニン",
  Gly: "グリシン",
  終止: "終止",
};
export const aminoOf = (codon) => JA[CODE[codon]];

export const seqOf = (unit, n = 24) => unit.repeat(Math.ceil(n / unit.length) + 1).slice(0, n);
// 読みはじめの位置 start（0,1,2）から3塩基ずつ区切ったコドンの並び
export function codons(seq, start) {
  const out = [];
  for (let i = start; i + 3 <= seq.length; i += 3) out.push(seq.slice(i, i + 3));
  return out;
}
// くり返しの単位が与えられたとき、どの読み枠でも現れるコドンの種類
export function codonSet(unit) {
  const seq = seqOf(unit, 48);
  return [0, 1, 2].map((s) => [...new Set(codons(seq, s))]);
}
const DNA_PAIR = { A: "T", U: "A", G: "C", C: "G" };
export const templateOf = (rna) => [...rna].map((b) => DNA_PAIR[b]).join("");

// 問題の実験（実験1・2：くり返しの人工mRNA、実験3：3塩基の mRNA に結合した tRNA）
const DATA = {
  "codon-01": {
    head: "授業用の配列（実験1：UUC のくり返し、実験2：UC のくり返し）",
    reps: ["UUC", "UC"],
    exps: [
      { name: "実験1", unit: "UUC", aas: ["フェニルアラニン", "セリン", "ロイシン"], how: "1種類ずつのポリペプチドが3種類" },
      { name: "実験2", unit: "UC", aas: ["セリン", "ロイシン"], how: "2種類が交互のポリペプチド1種類" },
    ],
    facts: [
      ["UUC", "フェニルアラニン"],
      ["UCU", "セリン"],
    ],
    ask: "ロイシン",
  },
  "codon-01-p": {
    head: "問題演習の配列（実験1：AAC のくり返し、実験2：AC のくり返し）",
    reps: ["AAC", "AC"],
    exps: [
      { name: "実験1", unit: "AAC", aas: ["アスパラギン", "トレオニン", "グルタミン"], how: "1種類ずつのポリペプチドが3種類" },
      { name: "実験2", unit: "AC", aas: ["トレオニン", "ヒスチジン"], how: "2種類が交互のポリペプチド" },
    ],
    facts: [
      ["CAC", "ヒスチジン"],
      ["AAC", "アスパラギン"],
    ],
  },
};
// 問題データの simPresets で選べる名前
export const PRESETS = Object.keys(DATA);

// 実験1〜3から対応を決める手順（各段階の「候補」の表と説明）
export function deduce(d) {
  const groups = d.exps.map((e) => ({ ...e, codons: [...new Set(codonSet(e.unit).flat())] }));
  const rows = [...new Set(groups.flatMap((g) => g.codons))];
  const cols = [...new Set(groups.flatMap((g) => g.aas))];
  const poss = {};
  const steps = [];
  const snap = (title, why, hiExp = -1, hiRows = []) =>
    steps.push({ title, why, hiExp, hiRows, poss: Object.fromEntries(Object.entries(poss).map(([k, v]) => [k, [...v]])) });
  snap("表の見方", "縦にコドン、横にアミノ酸。「？」は候補、「○」は決まった対応、「×」は候補から外れたもの。");
  groups.forEach((g, i) => {
    for (const c of g.codons) poss[c] = poss[c] ? poss[c].filter((a) => g.aas.includes(a)) : [...g.aas];
    const both = g.codons.filter((c) => groups.slice(0, i).some((h) => h.codons.includes(c)));
    snap(
      `${g.name}：${g.unit} のくり返し → コドン ${g.codons.join("・")}`,
      `コドン ${g.codons.join("・")} とアミノ酸 ${g.aas.join("・")} が1対1で対応するが、どれがどれかはまだわからない。` +
        (both.length ? `${both.join("・")} は実験1にも出るので、両方に共通するアミノ酸だけが候補に残る。` : ""),
      i,
      g.codons,
    );
  });
  for (const [c, a] of d.facts) poss[c] = [a];
  snap(
    `実験3：${d.facts.map(([c, a]) => `${c} ＝ ${a}`).join("、")}`,
    "3塩基だけの mRNA に結合した tRNA のアミノ酸から、この2つのコドンが確実に決まる。",
    2,
    d.facts.map(([c]) => c),
  );
  // 1対1の対応を使って消去する
  for (let guard = 0; guard < 10; guard++) {
    let changed = false;
    for (const g of groups) {
      for (const c of g.codons) {
        if (poss[c].length <= 1) continue;
        const fixed = g.codons.filter((o) => o !== c && poss[o].length === 1);
        const taken = fixed.map((o) => poss[o][0]);
        const next = poss[c].filter((a) => !taken.includes(a));
        if (next.length < poss[c].length) {
          poss[c] = next;
          snap(
            `${g.name}の1対1の対応から：${c} ＝ ${next.join("・")}`,
            `${g.name}のコドンのうち ${fixed.map((o) => `${o} ＝ ${poss[o][0]}`).join("、")} と決まったので、残る ${c} は ${next.join("・")}。`,
            groups.indexOf(g),
            [c],
          );
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  return { rows, cols, steps, groups };
}

// 幅 maxW で折り返して書く（戻り値は書いた行数）
function wrap(ctx, s, x, y, maxW, lineH, o = {}) {
  ctx.font = `${o.bold ? "700 " : ""}${Math.max(o.size || 13, 12)}px ${FONT}`;
  const lines = [];
  let cur = "";
  for (const ch of s) {
    if (ctx.measureText(cur + ch).width > maxW && cur) {
      lines.push(cur);
      cur = ch;
    } else cur += ch;
  }
  lines.push(cur);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineH, o));
  return lines.length;
}

const BASE_COLOR = { A: "#e07b6a", U: "#c49a12", G: "#5aa36b", C: "#5b8fd1", T: "#a8800a" };
const AA_COLORS = ["#f2c94c", "#9ad0f5", "#b7e4a8", "#f5b7c5", "#d7c3f0", "#f7c59f"];

const EXTRACTS = {
  normal: { label: "そのまま（人工mRNAを加える）" },
  nomrna: { label: "人工mRNAを加えない（アミノ酸だけ加える）" },
  heated: { label: "90℃で10分加熱して冷ましてから人工mRNAを加える" },
};

export default {
  mount(root, { preset } = {}) {
    const D = DATA[preset];
    const { ctx, W, H } = createCanvas(
      root,
      760,
      470,
      "くり返し配列の人工mRNAを、読みはじめの位置を変えて3塩基ずつ区切る様子と、実験からコドンとアミノ酸の対応を決める表",
    );
    const ui = controls(root);
    const st = { scene: "frame", rep: D ? D.reps[0] : "AAG", t: 0, names: false, ext: "normal", data: D ? preset : "codon-01", step: 0 };
    let ded = deduce(DATA[st.data]);
    select(ui, {
      label: "場面",
      value: st.scene,
      options: [
        { value: "frame", label: "① 読みはじめの位置と区切り" },
        { value: "deduce", label: "② 実験1〜3から対応を決める" },
      ],
      onChange: (v) => ((st.scene = v), show()),
    });
    const repWrap = select(ui, {
      label: "人工mRNA",
      value: st.rep,
      options: Object.entries(REPEATS).map(([value, r]) => ({ value, label: r.label })),
      onChange: (v) => ((st.rep = v), (st.t = 0)),
    }).parentNode;
    const nameWrap = select(ui, {
      label: "アミノ酸の名前",
      value: "off",
      options: [
        { value: "off", label: "かくす（コドンだけ）" },
        { value: "on", label: "表示する" },
      ],
      onChange: (v) => (st.names = v === "on"),
    }).parentNode;
    const extWrap = select(ui, {
      label: "抽出液",
      value: st.ext,
      options: Object.entries(EXTRACTS).map(([value, e]) => ({ value, label: e.label })),
      onChange: (v) => ((st.ext = v), (st.t = 0)),
    }).parentNode;
    const dataWrap = select(ui, {
      label: "実験",
      value: st.data,
      options: Object.keys(DATA).map((value) => ({ value, label: value.endsWith("-p") ? "問題演習（AAC・AC）" : "授業用（UUC・UC）" })),
      onChange: (v) => ((st.data = v), (ded = deduce(DATA[v])), (st.step = 0)),
    }).parentNode;
    const restart = button(ui, "はじめから", () => (st.t = 0), false);
    const nav = controls(root);
    const back = button(nav, "← 前へ", () => (st.step = Math.max(0, st.step - 1)));
    const fwd = button(nav, "次へ →", () => (st.step = Math.min(ded.steps.length - 1, st.step + 1)), false);
    function show() {
      const f = st.scene === "frame";
      repWrap.hidden = nameWrap.hidden = extWrap.hidden = !f;
      dataWrap.hidden = nav.hidden = f;
    }
    show();
    note(
      root,
      "細胞の中では開始コドンから読みはじめるが、大腸菌をすりつぶした抽出液に人工mRNAを加えると、<strong>どこからでも</strong>読みはじめて3塩基ずつ区切ってアミノ酸をつなぐ。<strong>3塩基のくり返し</strong>では、読みはじめの位置ごとに1種類のコドンだけが並ぶので、1種類のアミノ酸だけがつながったポリペプチドが3種類できる。<strong>2塩基のくり返し</strong>では、どこから読んでも2種類のコドンが交互に並ぶので、2種類のアミノ酸が交互につながったポリペプチド1種類になる。上の段は、この人工mRNAを転写でつくるときの<strong>鋳型DNA鎖</strong>（mRNAに相補的。U の向かいは A、A の向かいは T）。場面②では、実験1〜3を突き合わせ、確実にわかる対応から消去法でコドンを決める。",
    );
    const anim = loop(root, (dt) => {
      if (st.scene === "frame") st.t = Math.min(12, st.t + dt * 1.5);
      draw();
    });

    function base(b, x, y, alpha = 1) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = BASE_COLOR[b];
      roundRect(ctx, x, y, 22, 22, 4);
      ctx.fill();
      text(ctx, b, x + 11, y + 16, { size: 13, color: "#fff", bold: true, align: "center" });
      ctx.globalAlpha = 1;
    }

    function drawFrames() {
      const unit = REPEATS[st.rep].unit;
      const seq = seqOf(unit, 24);
      const x0 = 120;
      const dx = 24;
      const noMRNA = st.ext === "nomrna";
      text(ctx, "鋳型DNA鎖", 14, 72, { size: 13, bold: true, color: COLORS.muted });
      [...templateOf(seq)].forEach((b, i) => base(b, x0 + i * dx, 56, noMRNA ? 0.25 : 0.8));
      text(ctx, "…", x0 + 24 * dx + 4, 72, { size: 14, color: COLORS.muted });
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 24; i++) {
        ctx.beginPath();
        ctx.moveTo(x0 + i * dx + 11, 79);
        ctx.lineTo(x0 + i * dx + 11, 92);
        ctx.stroke();
      }
      text(ctx, "人工mRNA", 14, 109, { size: 13, bold: true });
      [...seq].forEach((b, i) => base(b, x0 + i * dx, 93, noMRNA ? 0.15 : 1));
      text(ctx, "…", x0 + 24 * dx + 4, 109, { size: 14, color: COLORS.muted });
      if (noMRNA) text(ctx, "（加えない）", x0 + 12 * dx, 109, { size: 14, bold: true, color: COLORS.red, align: "center" });

      const cols = {};
      [0, 1, 2].forEach((s, r) => {
        const y = 128 + r * 86;
        text(ctx, `${s + 1}番目の塩基から`, 14, y + 18, { size: 12, color: COLORS.muted });
        text(ctx, "読んだ場合", 14, y + 34, { size: 12, color: COLORS.muted });
        if (noMRNA) return;
        const cs = codons(seq, s);
        const shown = Math.max(0, Math.min(cs.length, Math.floor((st.t - r * 1.2) * 2)));
        for (let k = 0; k < shown; k++) {
          const x = x0 + (s + k * 3) * dx;
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 1.2;
          roundRect(ctx, x - 2, y + 2, dx * 3 - 2, 26, 5);
          ctx.stroke();
          text(ctx, cs[k], x + dx * 1.5 - 3, y + 20, { size: 13, align: "center", bold: true });
          if (st.ext === "heated") continue;
          if (!(cs[k] in cols)) cols[cs[k]] = AA_COLORS[Object.keys(cols).length % AA_COLORS.length];
          ctx.fillStyle = cols[cs[k]];
          ctx.beginPath();
          ctx.arc(x + dx * 1.5 - 3, y + 46, 11, 0, Math.PI * 2);
          ctx.fill();
          if (k) {
            ctx.strokeStyle = COLORS.muted;
            ctx.beginPath();
            ctx.moveTo(x - dx * 1.5 + 8, y + 46);
            ctx.lineTo(x + dx * 1.5 - 14, y + 46);
            ctx.stroke();
          }
        }
        if (shown >= cs.length && st.ext !== "heated") {
          const kinds = [...new Set(cs)];
          const names = kinds.map((c) => (st.names ? aminoOf(c) : `${c} のアミノ酸`));
          const msg = kinds.length === 1 ? `→ ${names[0]}だけがつながる` : `→ ${names.join("と")}が交互につながる`;
          text(ctx, msg, x0, y + 76, { size: 12, color: COLORS.purple });
        }
      });

      const y = 404;
      if (noMRNA) {
        text(ctx, "人工mRNAがないので、ポリペプチドはごくわずかしかできない。", 14, y, { size: 14, bold: true, color: COLORS.red });
        text(ctx, "わずかにできるのは、抽出液に大腸菌自身の mRNA が少し残っていて、それが翻訳されるため。", 14, y + 24, { size: 13 });
        return;
      }
      if (st.ext === "heated") {
        if (st.t >= 4) {
          text(ctx, "加熱した抽出液では、ポリペプチドはできない。", 14, y, { size: 14, bold: true, color: COLORS.red });
          text(ctx, "リボソームや酵素などのタンパク質が熱で変性し、アミノ酸をつなぐしくみがはたらかなくなるため。", 14, y + 24, {
            size: 13,
          });
        }
        return;
      }
      if (st.t >= 7) {
        const sets = codonSet(unit);
        const kinds = new Set(sets.map((s) => [...s].sort().join("・")));
        let msg;
        if (unit.length % 3 === 0)
          msg = `読みはじめの位置ごとに ${sets.map((s) => s.join("")).join("・")} の1種類ずつ → 1種類のアミノ酸だけのポリペプチドが3種類`;
        else if (kinds.size === 1)
          msg = `どこから読んでも ${sets[0].join("・")} が交互にくり返す → ポリペプチドは1種類（コドン${sets[0].length}種類）`;
        else msg = "読みはじめの位置でコドンの並びが変わる";
        text(ctx, msg, 14, y, { size: 13, bold: true, color: COLORS.green });
        text(ctx, `鋳型DNA鎖は ${templateOf(unit)} のくり返し（DNAには U がなく T がある）`, 14, y + 24, { size: 12, color: COLORS.muted });
      }
    }

    function drawDeduce() {
      const d = DATA[st.data];
      const s = ded.steps[st.step];
      back.disabled = st.step === 0;
      fwd.disabled = st.step === ded.steps.length - 1;
      text(ctx, `${s.title}（${st.step + 1}/${ded.steps.length}）`, 14, 58, { size: 14, bold: true, color: COLORS.green });
      const lines = [
        ...d.exps.map((e, i) => [`${e.name}：${e.unit} のくり返し → ${e.aas.join("・")}（${e.how}）`, i]),
        [`実験3：${d.facts.map(([c, a]) => `${c} に ${a}`).join("、")} の tRNA が結合`, 2],
      ];
      lines.forEach(([t, i], k) =>
        text(ctx, t, 14, 86 + k * 20, { size: 12, bold: i === s.hiExp, color: i === s.hiExp ? COLORS.blue : COLORS.muted }),
      );

      const x0 = 110,
        y0 = 172,
        cw = 150,
        rh = 40;
      const cols = ded.cols;
      cols.forEach((a, j) => text(ctx, a, x0 + j * cw + cw / 2, y0 - 10, { size: 13, bold: true, align: "center" }));
      ded.rows.forEach((c, i) => {
        const y = y0 + i * rh;
        if (s.hiRows.includes(c)) {
          ctx.fillStyle = "rgba(47,111,179,0.10)";
          ctx.fillRect(14, y, x0 - 14 + cols.length * cw, rh);
        }
        [...c].forEach((b, k) => base(b, 22 + k * 24, y + 9));
        cols.forEach((a, j) => {
          const x = x0 + j * cw;
          ctx.strokeStyle = COLORS.line;
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, cw, rh);
          const p = s.poss[c];
          if (!p) return;
          let mark = "";
          let col = COLORS.muted;
          if (p.includes(a)) [mark, col] = p.length === 1 ? ["○", COLORS.green] : ["？", COLORS.orange];
          else if (ded.steps.slice(0, st.step + 1).some((q) => q.poss[c] && q.poss[c].includes(a))) [mark, col] = ["×", COLORS.red];
          if (mark) text(ctx, mark, x + cw / 2, y + 27, { size: 18, bold: true, align: "center", color: col });
        });
      });
      let yb = y0 + ded.rows.length * rh + 30;
      yb += (wrap(ctx, s.why, 14, yb, 730, 20, { size: 13 }) - 1) * 20;
      if (st.step === ded.steps.length - 1) {
        const byAa = {};
        ded.rows.forEach((c) => s.poss[c] && s.poss[c].length === 1 && (byAa[s.poss[c][0]] = [...(byAa[s.poss[c][0]] || []), c]));
        const sum = Object.entries(byAa)
          .map(([a, cs]) => `${a}：${cs.join("・")}`)
          .join("　");
        text(ctx, `決まった対応　${sum}`, 14, yb + 28, { size: 13, bold: true, color: COLORS.green });
        if (d.ask && byAa[d.ask])
          text(
            ctx,
            `${d.ask}を指定するコドンは ${byAa[d.ask].join(" と ")}（1つのアミノ酸を複数のコドンが指定することがある）`,
            14,
            yb + 52,
            {
              size: 13,
              color: COLORS.purple,
            },
          );
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (D) text(ctx, D.head, 14, 24, { size: 13, bold: true, color: COLORS.purple });
      if (st.scene === "frame") drawFrames();
      else drawDeduce();
    }
    return { destroy: () => anim.stop() };
  },
};

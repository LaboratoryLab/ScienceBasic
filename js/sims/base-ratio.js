// 塩基の割合と塩基数の計算：mRNA の塩基組成 → DNA の各鎖と2本鎖の組成、アミノ酸の数 ⇔ 塩基数、ゲノムの大きさ ⇔ 遺伝子の数
import { createCanvas, controls, slider, select, button, note, text, roundRect, COLORS } from "./lib.js";

const CONFIGS = {
  "gene-calc-01": {
    head: "授業用の条件",
    ratio: { known: "AU", A: 18, U: 26, G: 22, C: 30 },
    count: { mode: "aa", aa: 450, bases: 1353, stop: "no" },
    genome: { mode: "genes", genes: 3000, man: 320, aa: 300, coding: 85 },
  },
  "gene-calc-01-p": {
    head: "問題演習の条件",
    ratio: { known: "GC", A: 18, U: 26, G: 22, C: 30 },
    count: { mode: "bases", aa: 500, bases: 1503, stop: "yes" },
    genome: { mode: "size", genes: 25000, man: 12000, aa: 400, coding: 25 },
  },
};
// 問題データの simPresets で選べる名前
export const PRESETS = Object.keys(CONFIGS);

const BASE_COLOR = { A: "#e07b6a", T: "#c99a0a", U: "#a8800a", G: "#4f9a62", C: "#4f84c8" };

// mRNA の2つの塩基の割合から、各鎖・2本鎖の割合（わからない2つは合計だけ）
export function composition(known, v1, v2) {
  const rest = 100 - v1 - v2;
  if (known === "AU") {
    return {
      mrna: [
        ["A", v1],
        ["U", v2],
        ["G＋C", rest],
      ],
      non: [
        ["A", v1],
        ["T", v2],
        ["G＋C", rest],
      ],
      tmp: [
        ["A", v2],
        ["T", v1],
        ["G＋C", rest],
      ],
      dbl: [
        ["A", (v1 + v2) / 2],
        ["T", (v1 + v2) / 2],
        ["G", rest / 2],
        ["C", rest / 2],
      ],
    };
  }
  return {
    mrna: [
      ["A＋U", rest],
      ["G", v1],
      ["C", v2],
    ],
    non: [
      ["A＋T", rest],
      ["G", v1],
      ["C", v2],
    ],
    tmp: [
      ["A＋T", rest],
      ["G", v2],
      ["C", v1],
    ],
    dbl: [
      ["A", rest / 2],
      ["T", rest / 2],
      ["G", (v1 + v2) / 2],
      ["C", (v1 + v2) / 2],
    ],
  };
}
const fmtP = (v) => `${+v.toFixed(1)}%`;
// 大きな数を「万・億」と指数で
export function ja(n) {
  if (n >= 1e8) return `${+(n / 1e8).toFixed(2)}億`;
  if (n >= 1e4) return `${+(n / 1e4).toFixed(1)}万`;
  return String(Math.round(n));
}
export function sci(n) {
  const e = Math.floor(Math.log10(n));
  const m = n / Math.pow(10, e);
  const sup = String(e)
    .split("")
    .map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d])
    .join("");
  return `${+m.toFixed(2)}×10${sup}`;
}

const STEPS = [
  "① mRNA：わかっていない塩基の割合の合計を求める",
  "② 非鋳型鎖：mRNA と同じ並び（U を T にする）",
  "③ 鋳型鎖：mRNA に相補的（A↔U(T)、G↔C を入れかえる）",
  "④ 2本鎖DNA：2本の鎖の平均（A＝T、G＝C になる）",
];

export default {
  mount(root, { preset } = {}) {
    const P = CONFIGS[preset];
    const base = CONFIGS["gene-calc-01"];
    const st = {
      scene: "ratio",
      step: P ? 0 : 3,
      ...structuredClone({ ratio: (P || base).ratio, count: (P || base).count, genome: (P || base).genome }),
    };
    const { ctx, W, H } = createCanvas(
      root,
      760,
      440,
      "塩基の割合を、mRNA・DNAの各鎖・2本鎖で比べる図と、塩基数・アミノ酸の数・遺伝子の数の計算",
    );
    const top = controls(root);
    select(top, {
      label: "場面",
      value: st.scene,
      options: [
        { value: "ratio", label: "① 塩基の割合（mRNA → DNA）" },
        { value: "count", label: "② アミノ酸の数と塩基数" },
        { value: "genome", label: "③ ゲノムの大きさと遺伝子の数" },
      ],
      onChange: (v) => ((st.scene = v), show(), draw()),
    });

    // ① の操作
    const c1 = controls(root);
    select(c1, {
      label: "mRNAでわかっている塩基",
      value: st.ratio.known,
      options: [
        { value: "AU", label: "A と U" },
        { value: "GC", label: "G と C" },
      ],
      onChange: (v) => ((st.ratio.known = v), (st.step = 0), relabel(), draw()),
    });
    const sl = {};
    for (const b of ["A", "U", "G", "C"])
      sl[b] = slider(c1, {
        label: `mRNAの${b}`,
        min: 5,
        max: 45,
        step: 1,
        value: st.ratio[b],
        format: (v) => `${v}%`,
        onInput: (v) => ((st.ratio[b] = v), draw()),
      });
    function relabel() {
      const au = st.ratio.known === "AU";
      sl.A.input.parentNode.hidden = sl.U.input.parentNode.hidden = !au;
      sl.G.input.parentNode.hidden = sl.C.input.parentNode.hidden = au;
    }
    const nav = controls(root);
    const back = button(nav, "← 前へ", () => ((st.step = Math.max(0, st.step - 1)), draw()));
    const fwd = button(nav, "次へ →", () => ((st.step = Math.min(STEPS.length - 1, st.step + 1)), draw()), false);

    // ② の操作
    const c2 = controls(root);
    select(c2, {
      label: "求めるもの",
      value: st.count.mode,
      options: [
        { value: "aa", label: "アミノ酸の数 → 塩基数" },
        { value: "bases", label: "塩基数 → アミノ酸の数" },
      ],
      onChange: (v) => ((st.count.mode = v), draw()),
    });
    slider(c2, {
      label: "アミノ酸の数",
      min: 50,
      max: 1000,
      step: 10,
      value: st.count.aa,
      format: (v) => `${v}個`,
      onInput: (v) => ((st.count.aa = v), draw()),
    });
    slider(c2, {
      label: "mRNAの塩基数",
      min: 150,
      max: 3003,
      step: 3,
      value: st.count.bases,
      format: (v) => `${v}`,
      onInput: (v) => ((st.count.bases = v), draw()),
    });
    select(c2, {
      label: "終止コドン",
      value: st.count.stop,
      options: [
        { value: "no", label: "塩基数に含めない" },
        { value: "yes", label: "塩基数に含める" },
      ],
      onChange: (v) => ((st.count.stop = v), draw()),
    });

    // ③ の操作
    const c3 = controls(root);
    select(c3, {
      label: "求めるもの",
      value: st.genome.mode,
      options: [
        { value: "genes", label: "遺伝子の数 → ゲノムの大きさ" },
        { value: "size", label: "ゲノムの大きさ → 遺伝子の数" },
      ],
      onChange: (v) => ((st.genome.mode = v), draw()),
    });
    slider(c3, {
      label: "遺伝子の数",
      min: 500,
      max: 30000,
      step: 500,
      value: st.genome.genes,
      format: (v) => `${v}個`,
      onInput: (v) => ((st.genome.genes = v), draw()),
    });
    slider(c3, {
      label: "ゲノムの大きさ",
      min: 100,
      max: 30000,
      step: 10,
      value: st.genome.man,
      format: (v) => `${ja(v * 1e4)}塩基対`,
      onInput: (v) => ((st.genome.man = v), draw()),
    });
    slider(c3, {
      label: "1遺伝子のアミノ酸の数（平均）",
      min: 100,
      max: 600,
      step: 50,
      value: st.genome.aa,
      format: (v) => `${v}個`,
      onInput: (v) => ((st.genome.aa = v), draw()),
    });
    slider(c3, {
      label: "アミノ酸配列を指定する部分",
      min: 5,
      max: 95,
      step: 5,
      value: st.genome.coding,
      format: (v) => `${v}%`,
      onInput: (v) => ((st.genome.coding = v), draw()),
    });

    note(
      root,
      "DNAの2本の鎖では A と T、G と C が対になる。mRNA は鋳型鎖に相補的なので、塩基の並びは<strong>非鋳型鎖と同じ</strong>（T が U になる）。2本鎖全体の割合は2本の鎖の平均で、<strong>A＝T、G＝C</strong> になる。1つのアミノ酸はコドン（<strong>塩基3個</strong>）で指定され、<strong>終止コドン</strong>はアミノ酸を指定しない。ゲノムの大きさは塩基対の数で表し、遺伝子としてはたらく（アミノ酸配列を指定する）のはその一部である。",
    );
    function show() {
      c1.hidden = nav.hidden = st.scene !== "ratio";
      c2.hidden = st.scene !== "count";
      c3.hidden = st.scene !== "genome";
    }
    relabel();
    show();

    function bar(label, segs, y, { dim = false, hi = false } = {}) {
      const x0 = 150,
        w = 520;
      text(ctx, label, 14, y + 22, { size: 13, bold: true, color: hi ? COLORS.blue : COLORS.ink });
      let x = x0;
      ctx.globalAlpha = dim ? 0.25 : 1;
      for (const [b, v] of segs) {
        const ww = (w * v) / 100;
        ctx.fillStyle = BASE_COLOR[b] || "#9aa7a0";
        ctx.fillRect(x, y, ww, 32);
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, ww, 32);
        if (ww > 30) text(ctx, `${b} ${fmtP(v)}`, x + ww / 2, y + 21, { size: 13, color: "#fff", bold: true, align: "center" });
        x += ww;
      }
      ctx.globalAlpha = 1;
    }

    function drawRatio() {
      const { known } = st.ratio;
      const [v1, v2] = known === "AU" ? [st.ratio.A, st.ratio.U] : [st.ratio.G, st.ratio.C];
      const c = composition(known, v1, v2);
      const step = st.step;
      back.disabled = step === 0;
      fwd.disabled = step === STEPS.length - 1;
      text(ctx, `${STEPS[step]}（${step + 1}/${STEPS.length}）`, 14, 62, { size: 14, bold: true, color: COLORS.green });
      const ys = [86, 146, 206, 266];
      bar("mRNA", c.mrna, ys[0], { hi: step === 0 });
      bar("非鋳型鎖", c.non, ys[1], { dim: step < 1, hi: step === 1 });
      bar("鋳型鎖", c.tmp, ys[2], { dim: step < 2, hi: step === 2 });
      bar("2本鎖DNA", c.dbl, ys[3], { dim: step < 3, hi: step === 3 });
      text(ctx, "（2本の鎖の塩基を合わせた割合）", 150, ys[3] + 50, { size: 12, color: COLORS.muted });
      const rest = 100 - v1 - v2;
      const restName = known === "AU" ? "G＋C" : "A＋U";
      const lines = [
        `mRNA：${restName} ＝ 100 − (${v1} ＋ ${v2}) ＝ ${rest}%（${restName === "G＋C" ? "G と C" : "A と U"} それぞれの割合はわからない）`,
        "非鋳型鎖は mRNA と同じ割合（U を T と読みかえる）",
        known === "AU"
          ? `鋳型鎖：A ＝ mRNA の U ＝ ${v2}%、T ＝ mRNA の A ＝ ${v1}%、G＋C ＝ ${rest}%`
          : `鋳型鎖：G ＝ mRNA の C ＝ ${v2}%、C ＝ mRNA の G ＝ ${v1}%`,
        known === "AU"
          ? `2本鎖：G＋C ＝ (${rest} ＋ ${rest}) ÷ 2 ＝ ${rest}%（G ＝ C ＝ ${fmtP(rest / 2)}）、A ＝ T ＝ (${v1} ＋ ${v2}) ÷ 2 ＝ ${fmtP((v1 + v2) / 2)}`
          : `2本鎖：G ＝ (非鋳型鎖の G ${v1} ＋ 鋳型鎖の G ${v2}) ÷ 2 ＝ ${fmtP((v1 + v2) / 2)}、C も同じ、A ＝ T ＝ ${fmtP(rest / 2)}`,
      ];
      lines
        .slice(0, step + 1)
        .forEach((l, i) => text(ctx, l, 14, 348 + i * 21, { size: 13, color: i === step ? COLORS.ink : COLORS.muted, bold: i === step }));
    }

    function drawCount() {
      const { mode, aa, bases, stop } = st.count;
      const withStop = stop === "yes";
      let nAA, nCodon, nBase;
      if (mode === "aa") {
        nAA = aa;
        nCodon = aa + (withStop ? 1 : 0);
        nBase = nCodon * 3;
      } else {
        nBase = bases;
        nCodon = bases / 3;
        nAA = nCodon - (withStop ? 1 : 0);
      }
      // コドンの列（先頭と最後だけ描き、間は省略）
      const y = 110;
      const show = [0, 1, 2, 3, -1, nCodon - 3, nCodon - 2, nCodon - 1];
      let x = 30;
      text(ctx, "mRNA（アミノ酸配列を指定する部分）", 30, 80, { size: 13, bold: true });
      for (const k of show) {
        if (k === -1) {
          text(ctx, "…", x + 20, y + 24, { size: 18, color: COLORS.muted });
          x += 50;
          continue;
        }
        const isStop = withStop && k === nCodon - 1;
        ctx.fillStyle = isStop ? "#f4d4cf" : "#f6dd8a";
        roundRect(ctx, x, y, 78, 34, 6);
        ctx.fill();
        text(ctx, isStop ? "終止" : `${k + 1}番目`, x + 39, y + 22, {
          size: 12,
          align: "center",
          bold: true,
          color: isStop ? COLORS.red : COLORS.ink,
        });
        text(ctx, "塩基3個", x + 39, y + 52, { size: 12, align: "center", color: COLORS.muted });
        text(ctx, isStop ? "アミノ酸なし" : "アミノ酸1個", x + 39, y + 70, {
          size: 12,
          align: "center",
          color: isStop ? COLORS.red : COLORS.green,
        });
        x += 86;
      }
      const L = [];
      if (mode === "aa") {
        L.push(`アミノ酸 ${nAA}個 → コドン ${nAA}個${withStop ? ` ＋ 終止コドン1個 ＝ ${nCodon}個` : "（終止コドンは含めない）"}`);
        L.push(`塩基数 ＝ コドンの数 × 3 ＝ ${nCodon} × 3 ＝ ${nBase}`);
      } else {
        const ok = Number.isInteger(nCodon);
        L.push(`コドンの数 ＝ 塩基数 ÷ 3 ＝ ${nBase} ÷ 3 ＝ ${ok ? nCodon : nCodon.toFixed(1)}個`);
        L.push(
          withStop
            ? `終止コドンはアミノ酸を指定しないので、アミノ酸 ＝ ${nCodon} − 1 ＝ ${nAA}個`
            : `終止コドンを含まないので、アミノ酸 ＝ ${nCodon}個`,
        );
      }
      L.push("DNA では、この部分は同じ数の塩基対（2本鎖）にあたる。");
      L.forEach((l, i) =>
        text(ctx, l, 30, 240 + i * 26, { size: i < 2 ? 15 : 13, bold: i < 2, color: i === 1 ? COLORS.green : COLORS.ink }),
      );
    }

    function drawGenome() {
      const { mode, genes, man, aa, coding } = st.genome;
      const perGene = aa * 3;
      const L = [];
      let size, nGenes;
      if (mode === "genes") {
        nGenes = genes;
        const cod = genes * perGene;
        size = cod / (coding / 100);
        L.push(`1遺伝子のアミノ酸配列を指定する部分 ＝ ${aa} × 3 ＝ ${perGene} 塩基対`);
        L.push(`指定する部分の合計 ＝ ${genes} × ${perGene} ＝ ${sci(cod)}（${ja(cod)}）塩基対`);
        L.push(`これがゲノムの ${coding}% なので、ゲノム ＝ ${sci(cod)} ÷ ${coding / 100} ≒ ${sci(size)}（約${ja(size)}）塩基対`);
      } else {
        size = man * 1e4;
        const cod = size * (coding / 100);
        nGenes = cod / perGene;
        L.push(`指定する部分 ＝ ${ja(size)} × ${coding / 100} ＝ ${sci(cod)}（${ja(cod)}）塩基対`);
        L.push(`1遺伝子あたり ${aa} × 3 ＝ ${perGene} 塩基対`);
        L.push(`遺伝子の数 ＝ ${sci(cod)} ÷ ${perGene} ≒ ${sci(nGenes)}（約${ja(nGenes)}）個`);
      }
      // ゲノムの帯：指定する部分（色）と、それ以外（灰色）
      const x0 = 30,
        w = 700,
        y = 100;
      text(ctx, `ゲノム全体（約${ja(size)}塩基対）`, x0, y - 14, { size: 13, bold: true });
      ctx.fillStyle = "#dfe5e1";
      ctx.fillRect(x0, y, w, 40);
      const n = 40;
      for (let i = 0; i < n; i++) {
        const gx = x0 + (i / n) * w;
        ctx.fillStyle = i % 2 ? "#6fb07f" : "#4f9a62";
        ctx.fillRect(gx + 2, y + 4, ((w / n) * coding) / 100 - 2, 32);
      }
      text(ctx, `緑：アミノ酸配列を指定する部分（${coding}%）　灰色：それ以外（${100 - coding}%）`, x0, y + 62, {
        size: 12,
        color: COLORS.muted,
      });
      text(ctx, `緑の1区切り ＝ 遺伝子1個ぶん（${perGene} 塩基対）とすると、全部で約${ja(nGenes)}個`, x0, y + 82, {
        size: 12,
        color: COLORS.muted,
      });
      L.forEach((l, i) =>
        text(ctx, l, x0, 240 + i * 28, { size: i === 2 ? 15 : 14, bold: i === 2, color: i === 2 ? COLORS.green : COLORS.ink }),
      );
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      text(ctx, P ? `${P.head}（問題の数値で開いています）` : "数値を変えて確かめる", 14, 26, {
        size: 13,
        bold: true,
        color: P ? COLORS.purple : COLORS.muted,
      });
      if (st.scene === "ratio") drawRatio();
      else if (st.scene === "count") drawCount();
      else drawGenome();
    }
    draw();
    return { destroy() {} };
  },
};

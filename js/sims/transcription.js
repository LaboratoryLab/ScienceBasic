// 転写と翻訳：与えられたDNAの鎖 → もう一方の鎖 → mRNA → コドン → アミノ酸
// 問題で鋳型鎖が与えられた場合も、非鋳型鎖が与えられた場合も、解き方の順に1段階ずつ見る。
import { createCanvas, controls, select, button, note, text, roundRect, arrow, COLORS } from "./lib.js";

// 遺伝暗号表（64コドン）
const AA = {
  F: "Phe",
  L: "Leu",
  I: "Ile",
  M: "Met",
  V: "Val",
  S: "Ser",
  P: "Pro",
  T: "Thr",
  A: "Ala",
  Y: "Tyr",
  H: "His",
  Q: "Gln",
  N: "Asn",
  K: "Lys",
  D: "Asp",
  E: "Glu",
  C: "Cys",
  W: "Trp",
  R: "Arg",
  G: "Gly",
  "*": "終止",
};
const B = "UCAG";
const TABLE = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG";
export const CODE = {};
for (let i = 0; i < 64; i++) CODE[B[i >> 4] + B[(i >> 2) & 3] + B[i & 3]] = AA[TABLE[i]];

const PAIR = { A: "T", T: "A", G: "C", C: "G" };
export const template = (dna) => [...dna].map((b) => PAIR[b]).join("");
export const toMRNA = (dna) => dna.replaceAll("T", "U");
// 終止コドンの手前までのアミノ酸。stop は終止コドンが何番目のコドンか（0から。なければ -1）
export function translate(mrna) {
  const out = [];
  for (let i = 0; i + 3 <= mrna.length; i += 3) {
    const aa = CODE[mrna.slice(i, i + 3)];
    if (aa === "終止") return Object.assign(out, { stop: i / 3 });
    out.push(aa);
  }
  return Object.assign(out, { stop: -1 });
}

// 非鋳型鎖（mRNAと同じ並びで T が U に変わる）。最初の4コドンは問題文と同じ並び
const SEQS = {
  "transcription-01": {
    label: "授業用の問題（鋳型鎖 TAC CGA AAG TTT …）",
    given: "template",
    dna: "ATGGCTTTCAAATGGTAA",
    muts: {
      silent: { label: "置換：2番目のコドンの3つめ T→C（同じアミノ酸）", pos: 5, to: "C" },
      stop: { label: "置換：5番目のコドン UGG→UGA（終止コドン）", pos: 14, to: "A" },
      del: { label: "欠失：3番目のコドンの1つめの塩基がなくなる", pos: 6 },
    },
  },
  "transcription-01-p": {
    label: "問題演習（非鋳型鎖 ATG AAC TGG CCT …）",
    given: "nontemplate",
    dna: "ATGAACTGGCCTGGATAG",
    muts: {
      silent: { label: "置換：2番目のコドンの3つめ C→T（同じアミノ酸）", pos: 5, to: "T" },
      stop: { label: "置換：3番目のコドン UGG→UAG（終止コドン）", pos: 7, to: "A" },
      del: { label: "欠失：3番目のコドンの1つめの塩基がなくなる", pos: 6 },
    },
  },
};

// 問題データの simPresets で選べる名前（授業用・問題演習の配列で開く）
export const PRESETS = Object.keys(SEQS);

const STEPS = [
  "① 問題で与えられた鎖を読む",
  "② もう一方の鎖を求める（A↔T、G↔C）",
  "③ 転写：鋳型鎖に相補的な mRNA",
  "④ mRNA を3塩基ずつ区切る（コドン）",
  "⑤ 翻訳：コドンごとにアミノ酸",
];

const BASE_COLOR = { A: "#e07b6a", T: "#c99a0a", U: "#a8800a", G: "#4f9a62", C: "#4f84c8" };

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 470, "与えられたDNAの鎖からもう一方の鎖、mRNA、コドン、アミノ酸の並びを順に求める様子");
    const first = SEQS[preset] ? preset : "transcription-01";
    const st = { seq: first, given: SEQS[first].given, mut: "none", step: 0 };
    const ui = controls(root);
    select(ui, {
      label: "配列",
      value: st.seq,
      options: Object.entries(SEQS).map(([value, s]) => ({ value, label: s.label })),
      onChange: (v) => {
        st.seq = v;
        st.given = SEQS[v].given;
        givenSel.value = st.given;
        st.mut = "none";
        fillMuts();
        st.step = 0;
        draw();
      },
    });
    const givenSel = select(ui, {
      label: "問題で与えられた鎖",
      value: st.given,
      options: [
        { value: "template", label: "鋳型鎖" },
        { value: "nontemplate", label: "非鋳型鎖（鋳型にならない鎖）" },
      ],
      onChange: (v) => ((st.given = v), (st.step = 0), draw()),
    });
    const mutSel = select(ui, { label: "塩基の変化", value: "none", options: [], onChange: (v) => ((st.mut = v), (st.step = 0), draw()) });
    function fillMuts() {
      mutSel.innerHTML = "";
      const opts = [
        { value: "none", label: "なし" },
        ...Object.entries(SEQS[st.seq].muts).map(([value, m]) => ({ value, label: m.label })),
      ];
      for (const o of opts) {
        const el = document.createElement("option");
        el.value = o.value;
        el.textContent = o.label;
        mutSel.appendChild(el);
      }
      mutSel.value = st.mut;
    }
    fillMuts();
    const nav = controls(root);
    const back = button(nav, "← 前へ", () => ((st.step = Math.max(0, st.step - 1)), draw()));
    const fwd = button(nav, "次へ →", () => ((st.step = Math.min(STEPS.length - 1, st.step + 1)), draw()), false);
    button(nav, "はじめから", () => ((st.step = 0), draw()));
    note(
      root,
      "<strong>転写</strong>：DNAの2本鎖のうち一方（<strong>鋳型鎖</strong>）の塩基に相補的な塩基をもつRNAのヌクレオチドがつながり、mRNAができる（A→U、T→A、G→C、C→G）。もう一方の<strong>非鋳型鎖</strong>は鋳型鎖に相補的なので、<strong>mRNAの並びは非鋳型鎖の T を U にしたもの</strong>と同じになる。<strong>翻訳</strong>：mRNAの塩基3つの並び（<strong>コドン</strong>）ごとに1つのアミノ酸が指定される。<strong>終止コドン</strong>（UAA・UAG・UGA）に対応するアミノ酸はないので、アミノ酸の数は「コドンの数 − 1」。塩基の<strong>置換</strong>はそのコドンだけが変わり、<strong>欠失</strong>はそこから後ろの区切り（読み枠）がずれる。",
    );

    // 塩基の位置（コドンごとに少しすき間をあける）
    const X0 = 132,
      DX = 28,
      GAP = 9;
    const bx = (i) => X0 + i * DX + Math.floor(i / 3) * GAP;
    const Y = { tmp: 40, non: 80, mrna: 140, num: 186, aa: 222, orig: 268, count: 318 };

    function box(b, x, y, { hi = false, hidden = false } = {}) {
      if (hidden) {
        ctx.strokeStyle = COLORS.line;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        roundRect(ctx, x, y, 24, 24, 4);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, "?", x + 12, y + 17, { size: 13, color: COLORS.muted, align: "center" });
        return;
      }
      ctx.fillStyle = BASE_COLOR[b];
      roundRect(ctx, x, y, 24, 24, 4);
      ctx.fill();
      text(ctx, b, x + 12, y + 17, { size: 14, color: "#fff", bold: true, align: "center" });
      if (hi) {
        ctx.strokeStyle = COLORS.red;
        ctx.lineWidth = 2.5;
        roundRect(ctx, x - 3, y - 3, 30, 30, 5);
        ctx.stroke();
      }
    }

    function aaRow(list, stop, y, codons) {
      for (let k = 0; k < codons; k++) {
        if (stop >= 0 && k > stop) continue;
        const cx = bx(k * 3) + 40;
        const isStop = k === stop;
        ctx.fillStyle = isStop ? "#f4d4cf" : "#f6dd8a";
        roundRect(ctx, cx - 36, y - 16, 72, 26, 13);
        ctx.fill();
        text(ctx, isStop ? "終止" : list[k], cx, y + 3, { size: 13, align: "center", bold: true, color: isStop ? COLORS.red : COLORS.ink });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const s = SEQS[st.seq];
      const m = s.muts[st.mut];
      let dna = s.dna;
      let hiPos = -1;
      if (m && m.to) {
        dna = dna.slice(0, m.pos) + m.to + dna.slice(m.pos + 1);
        hiPos = m.pos;
      } else if (m) dna = dna.slice(0, m.pos) + dna.slice(m.pos + 1);
      const tmp = template(dna);
      const mrna = toMRNA(dna);
      const step = st.step;
      const givenNon = st.given === "nontemplate";
      back.disabled = step === 0;
      fwd.disabled = step === STEPS.length - 1;

      text(ctx, `${STEPS[step]}（${step + 1}/${STEPS.length}）`, 14, 22, { size: 14, bold: true, color: COLORS.green });

      // DNAの2本鎖（与えられた鎖を青で示す）
      for (const [row, seq, label] of [
        ["tmp", tmp, "鋳型鎖"],
        ["non", dna, "非鋳型鎖"],
      ]) {
        const y = Y[row];
        const isGiven = (row === "non") === givenNon;
        text(ctx, label, 14, y + 17, { size: 13, bold: true, color: isGiven ? COLORS.blue : COLORS.ink });
        if (isGiven) text(ctx, "問題の鎖", 76, y + 17, { size: 12, color: COLORS.blue });
        [...seq].forEach((b, i) => box(b, bx(i), y, { hidden: !isGiven && step < 1, hi: i === hiPos }));
      }
      if (step >= 1) {
        ctx.strokeStyle = COLORS.line;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < dna.length; i++) {
          ctx.beginPath();
          ctx.moveTo(bx(i) + 12, Y.tmp + 25);
          ctx.lineTo(bx(i) + 12, Y.non - 1);
          ctx.stroke();
        }
      }
      if (m && !m.to && step >= 1) text(ctx, "▲欠失した位置", bx(m.pos) - 4, Y.non + 40, { size: 12, color: COLORS.red, align: "center" });

      // mRNA
      text(ctx, "mRNA", 14, Y.mrna + 17, { size: 13, bold: true });
      if (step >= 2) {
        if (step === 2) {
          // 鋳型鎖の右端から mRNA の右端へ「転写」の矢印（非鋳型鎖の列はまたがない）
          const xr = bx(dna.length - 1) + 30,
            xv = xr + 20;
          ctx.strokeStyle = COLORS.purple;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(xr, Y.tmp + 12);
          ctx.lineTo(xv, Y.tmp + 12);
          ctx.lineTo(xv, Y.mrna + 12);
          ctx.stroke();
          arrow(ctx, xv, Y.mrna + 12, xr, Y.mrna + 12, { color: COLORS.purple, width: 2, head: 8 });
          text(ctx, "転写", xv + 6, (Y.tmp + Y.mrna) / 2 + 18, { size: 13, color: COLORS.purple, bold: true });
          text(ctx, "mRNA は鋳型鎖に相補的（A→U、T→A、G→C、C→G）＝ 非鋳型鎖の T を U にした並び", 14, Y.mrna + 50, {
            size: 13,
            color: COLORS.purple,
            bold: true,
          });
        }
        [...mrna].forEach((b, i) => box(b, bx(i), Y.mrna, { hi: i === hiPos }));
      } else {
        [...mrna].forEach((b, i) => box(b, bx(i), Y.mrna, { hidden: true }));
      }

      // コドンの区切りと番号
      const codons = Math.floor(mrna.length / 3);
      if (step >= 3) {
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.5;
        for (let k = 0; k < codons; k++) {
          const x1 = bx(k * 3) - 3,
            x2 = bx(k * 3 + 2) + 27;
          roundRect(ctx, x1, Y.mrna - 4, x2 - x1, 32, 6);
          ctx.stroke();
          text(ctx, `${k + 1}番目`, (x1 + x2) / 2, Y.num + 6, { size: 12, color: COLORS.muted, align: "center" });
        }
        const rest = mrna.length - codons * 3;
        if (rest) text(ctx, `余り${rest}`, bx(mrna.length - 1) + 30, Y.mrna + 17, { size: 12, color: COLORS.muted });
      }

      // 翻訳
      const aas = translate(mrna);
      if (step >= 4) {
        text(ctx, "アミノ酸", 14, Y.aa + 3, { size: 13, bold: true });
        aaRow(aas, aas.stop, Y.aa, codons);
        if (m) {
          const o = translate(toMRNA(s.dna));
          text(ctx, "変化前", 14, Y.orig + 3, { size: 13, color: COLORS.muted });
          ctx.globalAlpha = 0.55;
          aaRow(o, o.stop, Y.orig, s.dna.length / 3);
          ctx.globalAlpha = 1;
        }
        let line;
        if (aas.stop >= 0) {
          const nc = aas.stop + 1;
          line = `コドン ${nc}個（終止コドンを含む）→ アミノ酸 ${nc} − 1 ＝ ${aas.length}個　（塩基 ${nc * 3} ÷ 3 − 1 ＝ ${aas.length}）`;
        } else line = `この範囲には終止コドンがない（アミノ酸 ${aas.length}個まで見える。翻訳はさらに後ろへ続く）`;
        text(ctx, line, 14, Y.count + 10, { size: 13, bold: true });
        let msg = "";
        if (st.mut === "silent") msg = "置換したコドンは別の並びになったが、同じアミノ酸を指定するので、タンパク質は変わらない。";
        else if (st.mut === "stop")
          msg = `途中のコドンが終止コドンになり、そこで翻訳が終わる。アミノ酸 ${aas.length}個の短いポリペプチドになる。`;
        else if (st.mut === "del") msg = "欠失した位置から後ろは区切りがずれ、アミノ酸の並びが大きく変わる。前のコドンは変わらない。";
        if (msg) text(ctx, msg, 14, Y.count + 38, { size: 13, color: COLORS.red, bold: true });
      } else if (step === 3) {
        text(
          ctx,
          `mRNA ${mrna.length}塩基 ÷ 3 ＝ コドン ${codons}個${mrna.length % 3 ? `（余り${mrna.length % 3}塩基）` : ""}`,
          14,
          Y.count + 10,
          { size: 13, bold: true },
        );
      }

      const tips = [
        givenNon
          ? "この問題では非鋳型鎖が与えられている。mRNA は鋳型鎖からつくられるので、まず鋳型鎖を求める。"
          : "この問題では鋳型鎖が与えられている。mRNA は鋳型鎖に相補的な並びになる。",
        givenNon
          ? "非鋳型鎖の A↔T、G↔C を入れかえると鋳型鎖。これが転写の鋳型になる。"
          : "非鋳型鎖は鋳型鎖の A↔T、G↔C を入れかえた並び（参考）。",
        "RNA には T がなく U がある。鋳型鎖の A の向かいには U が入る。",
        "最初のコドンから3塩基ずつ区切り、何番目のコドンかを数える。",
        "コドンごとにアミノ酸が決まる。終止コドンにはアミノ酸がない。",
      ];
      text(ctx, tips[step], 14, H - 22, { size: 13, color: COLORS.muted });
    }
    draw();
    return { destroy() {} };
  },
};

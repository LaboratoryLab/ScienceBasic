// 転写と翻訳：DNAの塩基配列 → mRNA → アミノ酸の並び
import { createCanvas, controls, select, button, note, loop, text, roundRect, COLORS } from "./lib.js";

export const CODE = { AUG: "Met", GCU: "Ala", GCC: "Ala", UUC: "Phe", AAA: "Lys", GGA: "Gly", UGG: "Trp", UAA: "終止", UAG: "終止", UGA: "終止", CAU: "His" };
// 鋳型にならない側の鎖（mRNAと同じ並び。T が U に変わる）
export const SEQS = {
  normal: { label: "もとの遺伝子", dna: "ATGGCTTTCAAAGGATGGTAA" },
  silent: { label: "6番目の塩基 T→C", dna: "ATGGCCTTCAAAGGATGGTAA" },
  stop: { label: "8番目の塩基 T→A（途中に終止コドン）", dna: "ATGGCTTAGAAAGGATGGTAA" },
};
const PAIR = { A: "T", T: "A", G: "C", C: "G" };
export const template = (dna) => [...dna].map((b) => PAIR[b]).join("");
export const toMRNA = (dna) => dna.replaceAll("T", "U");
export function translate(mrna) {
  const out = [];
  for (let i = 0; i + 3 <= mrna.length; i += 3) {
    const aa = CODE[mrna.slice(i, i + 3)] || "?";
    if (aa === "終止") break;
    out.push(aa);
  }
  return out;
}

const BASE_COLOR = { A: "#e07b6a", T: "#e0b416", U: "#c49a12", G: "#5aa36b", C: "#5b8fd1" };

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "DNAからmRNAがつくられ、mRNAのコドンに対応するアミノ酸がつながる様子");
    const ui = controls(root);
    const st = { seq: "normal", t: 0 };
    select(ui, { label: "遺伝子", value: st.seq, options: Object.entries(SEQS).map(([value, s]) => ({ value, label: s.label })), onChange: (v) => ((st.seq = v), (st.t = 0)) });
    button(ui, "はじめから", () => (st.t = 0), false);
    note(
      root,
      "<strong>転写</strong>：DNAの2本鎖の一方（鋳型鎖）の塩基に相補的な塩基をもつRNAのヌクレオチドがつながり、mRNAができる（A→U、T→A、G→C、C→G）。<strong>翻訳</strong>：mRNAの塩基3つの並び（<strong>コドン</strong>）ごとに1つのアミノ酸が指定され、つながってタンパク質になる。<strong>終止コドン</strong>（UAA・UAG・UGA）に対応するアミノ酸はなく、そこで翻訳が終わる。塩基が1つ変わっても、同じアミノ酸を指定するコドンになればタンパク質は変わらない。",
    );
    const anim = loop(root, (dt) => {
      st.t = Math.min(16, st.t + dt * 1.6);
      draw();
    });

    function base(b, x, y, show = true) {
      if (!show) return;
      ctx.fillStyle = BASE_COLOR[b];
      roundRect(ctx, x, y, 26, 24, 4);
      ctx.fill();
      text(ctx, b, x + 13, y + 17, { size: 14, color: "#fff", bold: true, align: "center" });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const dna = SEQS[st.seq].dna;
      const tmp = template(dna);
      const mrna = toMRNA(dna);
      const n = dna.length;
      const x0 = 96,
        dx = 29;
      const tx = Math.min(n, (st.t / 6) * n); // 転写の進み
      text(ctx, "DNA", 14, 62, { size: 13, bold: true });
      text(ctx, "鋳型鎖", 14, 100, { size: 12, color: COLORS.muted });
      [...dna].forEach((b, i) => base(b, x0 + i * dx, 44));
      [...tmp].forEach((b, i) => base(b, x0 + i * dx, 82));
      // RNAポリメラーゼ
      if (st.t < 6.2) {
        ctx.fillStyle = "rgba(123, 75, 179, 0.25)";
        ctx.beginPath();
        ctx.ellipse(x0 + tx * dx, 112, 34, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, "RNAポリメラーゼ", Math.min(x0 + tx * dx, 660), 160, { size: 12, color: COLORS.purple, align: "center" });
      }
      text(ctx, "mRNA", 14, 196, { size: 13, bold: true });
      [...mrna].forEach((b, i) => base(b, x0 + i * dx, 178, i < tx));
      // コドンの区切り
      if (st.t >= 6) {
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1;
        for (let i = 0; i <= n; i += 3) {
          ctx.beginPath();
          ctx.moveTo(x0 + i * dx - 2, 172);
          ctx.lineTo(x0 + i * dx - 2, 208);
          ctx.stroke();
        }
      }
      // 翻訳
      const aas = translate(mrna);
      const codons = n / 3;
      const k = st.t < 7 ? -1 : Math.min(codons - 1, Math.floor(((st.t - 7) / 7) * codons));
      if (k >= 0) {
        const rx = x0 + k * 3 * dx + 40;
        ctx.fillStyle = "rgba(47, 125, 91, 0.22)";
        ctx.beginPath();
        ctx.ellipse(rx, 196, 52, 32, 0, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, "リボソーム", rx, 244, { size: 12, color: COLORS.green, align: "center" });
        const made = Math.min(aas.length, k + 1);
        text(ctx, "アミノ酸の並び", 14, 300, { size: 13, bold: true });
        for (let i = 0; i < made; i++) {
          const cx = x0 + 20 + i * 62;
          ctx.fillStyle = "#f2c94c";
          ctx.beginPath();
          ctx.arc(cx, 296, 22, 0, Math.PI * 2);
          ctx.fill();
          text(ctx, aas[i], cx, 301, { size: 13, align: "center", bold: true });
          if (i) {
            ctx.strokeStyle = COLORS.ink;
            ctx.beginPath();
            ctx.moveTo(cx - 40, 296);
            ctx.lineTo(cx - 22, 296);
            ctx.stroke();
          }
        }
        if (k >= aas.length) text(ctx, `終止コドン ${mrna.slice(aas.length * 3, aas.length * 3 + 3)} で翻訳が終わる。アミノ酸 ${aas.length}個`, 14, 360, { size: 14, color: COLORS.red, bold: true });
      } else {
        text(ctx, st.t < 6 ? "転写中…" : "mRNAが完成", 14, 300, { size: 14, color: COLORS.muted });
      }
    }
    return { destroy: () => anim.stop() };
  },
};

// 人工mRNAとコドン：くり返し配列を読みはじめの位置ごとに3塩基ずつ区切ると、どんなコドンが並ぶか
import { createCanvas, controls, select, button, note, loop, text, roundRect, COLORS } from "./lib.js";

export const REPEATS = {
  AAG: { label: "AAG のくり返し（3塩基）", unit: "AAG" },
  AG: { label: "AG のくり返し（2塩基）", unit: "AG" },
  AAAG: { label: "AAAG のくり返し（4塩基）", unit: "AAAG" },
  U: { label: "U だけ（1塩基）", unit: "U" },
};
// このシミュレーションで使うコドンだけの対応表
export const AMINO = { AAG: "リシン", AAA: "リシン", AGA: "アルギニン", GAA: "グルタミン酸", GAG: "グルタミン酸", UUU: "フェニルアラニン" };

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

const BASE_COLOR = { A: "#e07b6a", U: "#c49a12", G: "#5aa36b", C: "#5b8fd1" };

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "くり返し配列の人工mRNAを、読みはじめの位置を変えて3塩基ずつ区切る様子");
    const ui = controls(root);
    const st = { rep: "AAG", t: 0, names: false };
    select(ui, {
      label: "人工mRNA",
      value: st.rep,
      options: Object.entries(REPEATS).map(([value, r]) => ({ value, label: r.label })),
      onChange: (v) => {
        st.rep = v;
        st.t = 0;
      },
    });
    select(ui, {
      label: "アミノ酸の名前",
      value: "off",
      options: [
        { value: "off", label: "かくす（コドンだけ）" },
        { value: "on", label: "表示する" },
      ],
      onChange: (v) => (st.names = v === "on"),
    });
    button(ui, "はじめから", () => (st.t = 0), false);
    note(
      root,
      "細胞の中では開始コドンから読みはじめるが、大腸菌をすりつぶした抽出液に人工mRNAを加えると、<strong>どこからでも</strong>読みはじめて3塩基ずつ区切ってアミノ酸をつなぐ。<strong>3塩基のくり返し</strong>では、読みはじめの位置ごとに1種類のコドンだけが並ぶので、1種類のアミノ酸だけがつながったポリペプチドが3種類できる。<strong>2塩基のくり返し</strong>では、どこから読んでも2種類のコドンが交互に並ぶので、2種類のアミノ酸が交互につながったポリペプチド1種類になる。",
    );
    const anim = loop(root, (dt) => {
      st.t = Math.min(12, st.t + dt * 1.5);
      draw();
    });

    function base(b, x, y) {
      ctx.fillStyle = BASE_COLOR[b];
      roundRect(ctx, x, y, 22, 22, 4);
      ctx.fill();
      text(ctx, b, x + 11, y + 16, { size: 13, color: "#fff", bold: true, align: "center" });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const unit = REPEATS[st.rep].unit;
      const seq = seqOf(unit, 24);
      const x0 = 100;
      const dx = 24;
      text(ctx, "人工mRNA", 14, 52, { size: 13, bold: true });
      [...seq].forEach((b, i) => base(b, x0 + i * dx, 36));
      text(ctx, "…", x0 + 24 * dx + 4, 52, { size: 14, color: COLORS.muted });

      const rows = [0, 1, 2];
      rows.forEach((s, r) => {
        const y = 100 + r * 88;
        text(ctx, `${s + 1}番目の塩基から`, 14, y + 18, { size: 12, color: COLORS.muted });
        text(ctx, "読んだ場合", 14, y + 34, { size: 12, color: COLORS.muted });
        const cs = codons(seq, s);
        // 区切りが1つずつ順に現れる
        const shown = Math.max(0, Math.min(cs.length, Math.floor((st.t - r * 1.2) * 2)));
        for (let k = 0; k < shown; k++) {
          const x = x0 + (s + k * 3) * dx;
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 1.2;
          roundRect(ctx, x - 2, y + 2, dx * 3 - 2, 26, 5);
          ctx.stroke();
          text(ctx, cs[k], x + dx * 1.5 - 3, y + 20, { size: 13, align: "center", bold: true });
          const aa = st.names ? AMINO[cs[k]] || "?" : "";
          // アミノ酸（丸）。同じコドンには同じ色
          const hue = { AAG: "#f2c94c", AAA: "#f2c94c", AGA: "#9ad0f5", GAA: "#b7e4a8", GAG: "#b7e4a8", UUU: "#f5b7c5" }[cs[k]] || "#ddd";
          ctx.fillStyle = hue;
          ctx.beginPath();
          ctx.arc(x + dx * 1.5 - 3, y + 50, 12, 0, Math.PI * 2);
          ctx.fill();
          if (k) {
            ctx.strokeStyle = COLORS.muted;
            ctx.beginPath();
            ctx.moveTo(x - dx * 1.5 + 9 - 3, y + 50);
            ctx.lineTo(x + dx * 1.5 - 15, y + 50);
            ctx.stroke();
          }
          if (aa) text(ctx, aa.slice(0, 3), x + dx * 1.5 - 3, y + 72, { size: 10, align: "center", color: COLORS.muted });
        }
      });

      // まとめ
      if (st.t >= 7) {
        const sets = codonSet(unit);
        const kinds = new Set(sets.map((s) => [...s].sort().join("・")));
        const y = 372;
        let msg;
        if (unit.length % 3 === 0) msg = `読みはじめの位置ごとに ${sets.map((s) => s.join("")).join("・")} の1種類ずつ → 1種類のアミノ酸だけからなるポリペプチドが最大3種類`;
        else if (kinds.size === 1) msg = `どこから読んでも ${sets[0].join("・")} が順にくり返す → ポリペプチドは1種類（${sets[0].length}種類のコドンがくり返す）`;
        else msg = "読みはじめの位置でコドンの並びが変わる";
        text(ctx, msg, 14, y, { size: 13, bold: true, color: COLORS.green });
      }
    }
    return { destroy: () => anim.stop() };
  },
};

// 実践問題：沈殿滴定（塩化物イオンの定量）・陽イオン交換樹脂・エタノール水溶液の蒸留・宇宙船内の空気の再生・
// 硝酸の反応と発生する気体・イオン結晶の溶解と濃度。
// 各実験の gen() は、試料・手順・データの形がちがう場面を毎回えらび、小問の候補から3つを出す。数値・文章はすべてオリジナル。
// 新しい形の小問：係数決定・酸化数・正誤の組合せ・会話文（問題文の一部が先生と生徒の会話）・2つの実験の結果を組み合わせる問。
import { pick, shuffle, clean, giv, fits3, need, answer, eq, VM, STD, fmtSig, sciStr } from "../calc-gen.js";
import { numChoices, textChoices, graphChoices, axis, pickQuestions } from "./util.js";

// ---------- 小さな道具 ----------
const s3 = (x) => Number(x).toPrecision(3); // 0.02 → "0.0200", 10 → "10.0"
const r2 = (x) => clean(Math.round(x * 100 + 1e-7) / 100);
const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const plain = (v) => String(clean(v));
// 答え（10 の負の指数で表示される小さな値はつくり直す）
const ans = (v, o) => {
  const a = answer(v, o);
  need(!/\^\{-/.test(a.display));
  return a;
};
const f3 = (x) => fmtSig(x, 3);
const mini = (x, y, series) => ({ kind: "line", x, y, series });
const ln = (points, ref = false) =>
  ref
    ? { name: "", points, legend: false, marker: "none", ref: true }
    : { name: "", points, legend: false, marker: "none", style: "solid" };

// 正誤の組合せ（ア〜ウ）。trues・falses は { t: 記述, why: 理由 } の配列
const KANA = ["ア", "イ", "ウ"];
const COMBOS = ["正・正・正", "正・正・誤", "正・誤・正", "正・誤・誤", "誤・正・正", "誤・正・誤", "誤・誤・正", "誤・誤・誤"];
function seigo(trues, falses, head = "次の記述ア〜ウの正誤の組合せとして最も適当なものを選べ。") {
  const patterns =
    Math.random() < 0.85
      ? [
          [1, 1, 0],
          [1, 0, 1],
          [0, 1, 1],
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ]
      : [
          [1, 1, 1],
          [0, 0, 0],
        ];
  const pat = pick(patterns);
  const nt = pat.filter((x) => x).length;
  need(nt <= trues.length && 3 - nt <= falses.length);
  const T = shuffle(trues);
  const F = shuffle(falses);
  let ti = 0;
  let fi = 0;
  const st = pat.map((ok) => (ok ? { ...T[ti++], ok: true } : { ...F[fi++], ok: false }));
  const key = st.map((s) => (s.ok ? "正" : "誤")).join("・");
  return {
    prompt: `${head}\n${st.map((s, i) => `${KANA[i]}　${s.t}`).join("\n")}`,
    choices: COMBOS,
    correct: COMBOS.indexOf(key) + 1,
    steps: st.map((s, i) => `${KANA[i]}：${s.ok ? "正" : "誤"}。${s.why}`),
  };
}

// 係数の組合せの選択肢
const coefText = (arr) => arr.map((v, i) => `${"abcde"[i]}＝${v}`).join("、");
const coefChoices = (correct, wrongs) => textChoices(coefText(correct), wrongs.map(coefText));

// ====================================================================
// 1. 沈殿滴定による塩化物イオンの定量（モール法）
// ====================================================================
const mohr = {
  id: "mohr-chloride",
  name: "沈殿滴定による塩化物イオンの定量",
  gen() {
    const kind = pick(["soy", "sea", "soup"]);
    const mode = pick(["plain", "std", "blank"]);
    let c0;
    let dil;
    let intro;
    let dish = "";
    if (kind === "soy") {
      c0 = (rnd(14.5, 17.5) * 10) / 58.5;
      dil = pick([
        { D: 100, take: "2.00", flask: 200 },
        { D: 50, take: "5.00", flask: 250 },
        { D: 100, take: "1.00", flask: 100 },
        { D: 50, take: "2.00", flask: 100 },
      ]);
      intro = "こいくちしょうゆに含まれる塩化物イオン Cl^{-} の量を調べるため、次の実験を行った。";
    } else if (kind === "sea") {
      c0 = rnd(0.5, 0.57);
      dil = pick([
        { D: 10, take: "10.0", flask: 100 },
        { D: 5, take: "20.0", flask: 100 },
        { D: 25, take: "10.0", flask: 250 },
        { D: 20, take: "5.00", flask: 100 },
      ]);
      intro = "海水に含まれる塩化物イオン Cl^{-} の濃度を調べるため、次の実験を行った。";
    } else {
      c0 = rnd(0.12, 0.21);
      dil = pick([{ D: 1 }, { D: 2, take: "50.0", flask: 100 }, { D: 4, take: "25.0", flask: 100 }]);
      dish = pick(["みそ汁", "コンソメスープ", "中華スープ"]);
      intro = `インスタントの${dish}をお湯に溶かしてつくり、ろ過したろ液を試料として、含まれる塩化物イオン Cl^{-} の量を調べるため、次の実験を行った。`;
    }
    const D = dil.D;
    const A = D > 1 ? "水溶液A" : "試料";
    const nominal = pick([0.02, 0.05, 0.1]);
    const Vs = pick([10, 20]);
    const cTrue = mode === "std" ? nominal * rnd(0.96, 1.04) : nominal;
    const Vnet = r2(((c0 / D) * Vs * rnd(0.99, 1.01)) / cTrue);
    need(Vnet >= 8 && Vnet <= 26);
    let cAg = nominal;
    let cStd = 0;
    let wStd = "";
    let Va = 0;
    let Vstd = 0;
    if (mode === "std") {
      cStd = pick([0.01, 0.02]);
      wStd = cStd === 0.01 ? "0.117" : "0.234";
      Va = pick([10, 20]);
      Vstd = r2((cStd * Va) / cTrue);
      need(Vstd >= 8 && Vstd <= 26);
      cAg = (cStd * Va) / Vstd;
    }
    const Vb = mode === "blank" ? pick([0.05, 0.06, 0.08, 0.1, 0.12]) : 0;
    const Vread = r2(Vnet + Vb);
    const nAg = (cAg * Vnet) / 1000;
    const cA = nAg / (Vs / 1000);
    const c0m = cA * D;
    const sample = kind === "soy" ? "しょうゆ" : kind === "sea" ? "海水" : "試料（ろ液）";

    const ops = [];
    let k = 1;
    if (D > 1) {
      ops.push(
        `操作${k}　試料 ${dil.take} mL をホールピペットではかり取って ${dil.flask} mL のメスフラスコに入れ、標線まで水を加えて水溶液Aとした。`,
      );
      k++;
    }
    const titOp = k;
    ops.push(
      `操作${k}　${A} ${s3(Vs)} mL をホールピペットでコニカルビーカーにとり、K_{2}CrO_{4} 水溶液を少量加えた。これに${
        mode === "std" ? "実験Ⅰの AgNO_{3} 水溶液" : ` ${s3(nominal)} mol/L の硝酸銀 AgNO_{3} 水溶液`
      }をビュレットから滴下したところ、${Vread.toFixed(2)} mL で終点に達した（3回の平均）。`,
    );
    k++;
    if (mode === "blank")
      ops.push(
        `操作${k}　${A}のかわりに純水 ${s3(Vs)} mL を用いて、操作${titOp}と同じ操作（空試験）を行ったところ、終点までに ${Vb.toFixed(2)} mL を要した。計算には、操作${titOp}の滴下量から空試験の滴下量を差し引いた値を用いる。`,
      );
    const note = `硝酸銀 AgNO_{3} 水溶液を加えると、Ag^{+} は Cl^{-} と反応して白色の塩化銀 AgCl が沈殿する。
Ag^{+} ＋ Cl^{-} → AgCl
指示薬としてクロム酸カリウム K_{2}CrO_{4} を加えておくと、Ag^{+} はクロム酸イオン CrO_{4}^{2-} とも反応して赤褐色のクロム酸銀 Ag_{2}CrO_{4} の沈殿をつくる。ただし、Cl^{-} が残っている間は AgCl だけが沈殿する。`;
    let body;
    if (mode === "std") {
      body = `実験Ⅰ　濃度が約 ${s3(nominal)} mol/L の AgNO_{3} 水溶液の正確な濃度を求めるため、塩化ナトリウム NaCl ${wStd} g を水に溶かして 200 mL とした水溶液から ${s3(Va)} mL をホールピペットでとり、K_{2}CrO_{4} 水溶液を少量加えて、この AgNO_{3} 水溶液をビュレットから滴下した。終点までに ${Vstd.toFixed(2)} mL を要した。

実験Ⅱ
${ops.join("\n")}`;
    } else body = ops.join("\n");
    const lead = `${intro}
${note}

${body}

原子量は Na＝23, Cl＝35.5, Ag＝108 とする。試料中の Cl^{-} はすべて NaCl に由来するものとする。`;

    const pool = [];
    // AgNO3 の標定
    pool.push(() => {
      need(mode === "std");
      const a = ans(cAg, { unit: "mol/L", sig: 3 });
      return {
        prompt: "実験Ⅰの結果から、AgNO_{3} 水溶液の正確なモル濃度は何 mol/L か。",
        ...a,
        steps: [
          `NaCl 水溶液の濃度 ＝ ${wStd} g ÷ 58.5 g/mol ÷ 0.200 L ＝ ${s3(cStd)} mol/L`,
          `とった NaCl ＝ ${s3(cStd)} × ${s3(Va)}/1000 ＝ ${sciStr((cStd * Va) / 1000, 3)} mol（＝ Cl^{-}）`,
          `Ag^{+} ＝ Cl^{-} より、AgNO_{3} の濃度 ＝ ${sciStr((cStd * Va) / 1000, 3)} mol ÷ ${Vstd.toFixed(2)}/1000 L ＝ ${eq(cAg, a)} mol/L`,
        ],
        explanation:
          "濃度が正確にわかっている NaCl 水溶液で AgNO_{3} 水溶液の濃度を決める（標定）。Ag^{+} と Cl^{-} は 1 : 1 で反応するので、終点では両者の物質量が等しい。",
      };
    });
    // もとの試料の Cl- の濃度
    pool.push(() => {
      const a = ans(c0m, { unit: "mol/L" });
      const steps = [];
      if (mode === "std") steps.push(`実験Ⅰより、AgNO_{3} 水溶液は ${f3(cAg)} mol/L`);
      if (mode === "blank") steps.push(`計算に使う滴下量 ＝ ${Vread.toFixed(2)} − ${Vb.toFixed(2)} ＝ ${Vnet.toFixed(2)} mL`);
      steps.push(
        `Ag^{+} ＝ ${f3(cAg)} × ${Vnet.toFixed(2)}/1000 ＝ ${sciStr(nAg, 3)} mol ＝ ${A} ${s3(Vs)} mL 中の Cl^{-}`,
        D > 1
          ? `${A}：${sciStr(nAg, 3)} ÷ ${giv(Vs / 1000)} L ＝ ${f3(cA)} mol/L → もとの試料はその ${D} 倍：${eq(c0m, a)} mol/L`
          : `${sciStr(nAg, 3)} mol ÷ ${giv(Vs / 1000)} L ＝ ${eq(c0m, a)} mol/L`,
      );
      return {
        prompt: `${sample}中の Cl^{-} のモル濃度は何 mol/L か。`,
        ...a,
        steps,
        explanation: `終点では Ag^{+} と Cl^{-} の物質量が等しい。${D > 1 ? `滴定したのは ${D} 倍にうすめた水溶液Aなので、最後に ${D} 倍するのを忘れないこと。` : ""}${mode === "std" ? "AgNO_{3} の濃度は「約」の値ではなく、実験Ⅰで求めた値を使う。" : ""}${mode === "blank" ? "空試験の滴下量を差し引いてから計算する。" : ""}`,
      };
    });
    // 食塩の量
    pool.push(() => {
      let val;
      let prompt;
      let last;
      let unit;
      if (kind === "soy") {
        val = c0m * 0.015 * 58.5;
        unit = "g";
        prompt = "しょうゆ大さじ1杯（15 mL）に含まれる NaCl は何 g か。";
        last = (a) => `NaCl ＝ ${f3(c0m)} mol/L × 0.015 L × 58.5 g/mol ＝ ${eq(val, a)} g`;
      } else if (kind === "sea") {
        val = ((c0m * 58.5) / 1020) * 100;
        unit = "％";
        prompt = "海水の密度を 1.02 g/cm^{3} とすると、海水中の NaCl の質量パーセント濃度は何％か。";
        last = (a) =>
          `海水 1 L（1020 g）中の NaCl ＝ ${f3(c0m)} × 58.5 ＝ ${f3(c0m * 58.5)} g → ${f3(c0m * 58.5)} ÷ 1020 × 100 ＝ ${eq(val, a)} ％`;
      } else {
        const bowl = pick([150, 160, 180, 200]);
        val = c0m * (bowl / 1000) * 58.5;
        unit = "g";
        prompt = `この${dish}1杯分（${bowl} mL）に含まれる NaCl は何 g か。ろ過で取り除いたものには NaCl は含まれないものとする。`;
        last = (a) => `NaCl ＝ ${f3(c0m)} mol/L × ${giv(bowl / 1000)} L × 58.5 g/mol ＝ ${eq(val, a)} g`;
      }
      const a = ans(val, { unit });
      return {
        prompt,
        ...a,
        steps: [
          `Ag^{+} ＝ ${sciStr(nAg, 3)} mol（${A} ${s3(Vs)} mL 中の Cl^{-}）→ ${sample}中の Cl^{-} ＝ ${f3(c0m)} mol/L`,
          `Cl^{-} 1 mol は NaCl 1 mol（58.5 g）に相当する`,
          last(a),
        ],
        explanation: `まず Cl^{-} のモル濃度を出し、それを NaCl の質量に直す。${D > 1 ? `うすめた倍率（${D} 倍）をかけ忘れると 1/${D} の値になる。` : ""}`,
      };
    });
    // AgCl の沈殿の質量
    pool.push(() => {
      const m = nAg * 143.5 * 1000;
      const a = ans(m, { unit: "mg" });
      return {
        prompt: `操作${titOp}の滴定1回分で、終点までに生じた AgCl の沈殿は何 mg か。Ag_{2}CrO_{4} の量は無視できるものとする。`,
        ...a,
        steps: [
          `${mode === "blank" ? `差し引いた滴下量 ${Vnet.toFixed(2)} mL を使う。` : ""}Ag^{+} ＝ ${f3(cAg)} × ${Vnet.toFixed(2)}/1000 ＝ ${sciStr(nAg, 3)} mol`,
          "AgCl のモル質量 ＝ 108 ＋ 35.5 ＝ 143.5 g/mol",
          `${sciStr(nAg, 3)} × 143.5 × 1000 ＝ ${eq(m, a)} mg`,
        ],
        explanation: "反応した Ag^{+} 1 mol から AgCl が 1 mol できる。g を mg に直すときは 1000 倍する。",
      };
    });
    // 終点の判断
    pool.push(() => {
      const q = textChoices("白色の沈殿に加えて赤褐色の沈殿が生じ、振り混ぜてもその色が消えなくなったとき", [
        "白色の沈殿が生じはじめたとき",
        "白色の沈殿がすべて溶けて、溶液が無色透明になったとき",
        "溶液が無色から赤紫色に変わり、その色が消えなくなったとき",
        "赤褐色の沈殿が生じはじめ、その後白色に変わったとき",
      ]);
      return {
        prompt: "この滴定の終点の判断として最も適当なものを選べ。",
        ...q,
        steps: [
          "Cl^{-} が残っている間は、加えた Ag^{+} は白色の AgCl になる",
          "Cl^{-} がほぼなくなると、Ag^{+} が CrO_{4}^{2-} と反応して赤褐色の Ag_{2}CrO_{4} が生じる → このときが終点",
        ],
        explanation:
          "指示薬の K_{2}CrO_{4} は、Cl^{-} がなくなってはじめて Ag^{+} と沈殿をつくる。白色の沈殿が生じはじめるのは滴定の最初で、終点ではない。",
      };
    });
    // 空試験の理由
    pool.push(() => {
      need(mode === "blank");
      const q = textChoices(
        "Cl^{-} がなくても、赤褐色の沈殿が見えるようになるまでに少量の AgNO_{3} 水溶液が必要であり、その分を滴下量から除くため",
        [
          "K_{2}CrO_{4} が Cl^{-} と反応して沈殿をつくるので、その分の Cl^{-} を求めて加えるため",
          "ビュレットの先に残った AgNO_{3} 水溶液の分を、滴下量に加えるため",
          "AgCl の沈殿が光で分解した分を補うため",
          "AgNO_{3} 水溶液が空気中の二酸化炭素と反応した分を差し引くため",
        ],
      );
      return {
        prompt: `操作${titOp + 1}で空試験を行い、その滴下量を差し引く理由として最も適当なものを選べ。`,
        ...q,
        steps: [
          "純水には Cl^{-} がないのに、終点の色が見えるまでに AgNO_{3} 水溶液が少し必要になる",
          "その分は Cl^{-} との反応に使われたものではないので、試料の滴下量から差し引く",
        ],
        explanation:
          "空試験は、試料がなくても必要になる滴下量（指示薬の色が見えるようになるための分）を調べる操作。CrO_{4}^{2-} は Cl^{-} とは反応しない。",
      };
    });
    // 2倍にうすめたときのグラフ
    pool.push(() => {
      need(mode !== "blank");
      const m = nAg * 143.5 * 1000;
      const X = { label: "加えた AgNO3 水溶液の体積（mL）", ...axis(Vnet * 2, 1.15) };
      const Y = { label: "AgCl の質量（mg）", ...axis(m * 2, 1.1) };
      const g = (ve, me) =>
        mini(X, Y, [
          ln(
            [
              [0, 0],
              [ve, me],
              [X.max, me],
            ].map((p) => p.map((v) => clean(Number(v.toPrecision(4))))),
          ),
        ]);
      return {
        prompt: `${A}を純水で正確に2倍にうすめた液 ${s3(Vs)} mL を用いて、操作${titOp}と同じ滴定を行った。加えた AgNO_{3} 水溶液の体積と、生じた AgCl の沈殿の質量の関係を表すグラフとして最も適当なものを選べ。`,
        ...graphChoices(g(Vnet / 2, m / 2), [g(Vnet, m), g(Vnet, m / 2), g(Vnet * 2, m * 2)]),
        steps: [
          "Cl^{-} の物質量が半分 → 終点の滴下量も、生じる AgCl の最大量も半分",
          "終点までは、加えた Ag^{+} がすべて AgCl になるので、1 mL あたりの AgCl の増え方（傾き）はもとと同じ",
        ],
        explanation:
          "傾きは AgNO_{3} 水溶液の濃度で決まり、試料をうすめても変わらない。変わるのは折れ曲がる点（終点）の位置で、体積も質量も半分になる。",
      };
    });
    // 正誤
    pool.push(() => {
      const trues = [
        {
          t: "ビュレットは、内部を滴下する AgNO_{3} 水溶液で数回すすいでから用いる。",
          why: "純水でぬれたまま使うと AgNO_{3} 水溶液がうすまり、滴下量が大きくなってしまう。",
        },
        {
          t: "終点までに生じる沈殿の大部分は白色の AgCl である。",
          why: "Cl^{-} が残っている間は AgCl だけが沈殿し、赤褐色の Ag_{2}CrO_{4} は終点で少し生じるだけ。",
        },
      ];
      if (D > 1)
        trues.push({
          t: "メスフラスコは、内部が純水でぬれたまま用いてもよい。",
          why: "あとで標線まで純水を加えるので、はじめに水が残っていても濃度は変わらない。",
        });
      const falses = [
        {
          t: "ホールピペットは、内部が純水でぬれたまま用いてもよい。",
          why: "はかり取る液がうすまるので、はかり取る液で共洗いしてから使う。",
        },
        {
          t: "終点の直前までは、AgNO_{3} 水溶液を加えるたびに赤褐色の沈殿だけが生じる。",
          why: "Cl^{-} が残っている間に生じるのは白色の AgCl だけ。",
        },
        {
          t: "試料に硝酸イオン NO_{3}^{-} が含まれていると、その分だけ終点までの滴下量が大きくなる。",
          why: "NO_{3}^{-} は Ag^{+} と沈殿をつくらない（AgNO_{3} は水に溶ける）ので、滴下量に影響しない。",
        },
      ];
      if (Math.random() < 0.5)
        trues.push({
          t: "AgNO_{3} 水溶液の濃度を半分にすると、終点までの滴下量はおよそ2倍になる。",
          why: "必要な Ag^{+} の物質量は Cl^{-} の物質量で決まるので、濃度が半分なら体積は2倍になる。",
        });
      else
        falses.push({
          t: "同じ試料を濃度が2倍の AgNO_{3} 水溶液で滴定すると、終点までの滴下量も2倍になる。",
          why: "濃度が2倍なら、同じ物質量の Ag^{+} を加えるのに必要な体積は半分になる。",
        });
      const s = seigo(trues, falses, "この実験に関する次の記述ア〜ウの正誤の組合せとして最も適当なものを選べ。");
      return {
        ...s,
        explanation:
          "器具の共洗い（ビュレット・ホールピペットは使う液で、メスフラスコは不要）と、濃度と滴下量の関係（反比例）を整理しておくこと。",
      };
    });
    const title =
      kind === "soy"
        ? "しょうゆに含まれる塩化物イオンの定量"
        : kind === "sea"
          ? "海水に含まれる塩化物イオンの定量"
          : `${dish}に含まれる塩化物イオンの定量`;
    return { title, lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 2. 陽イオン交換樹脂と中和滴定
// ====================================================================
const SALT = {
  NaCl: { f: "NaCl", name: "塩化ナトリウム", M: 58.5, z: 1, cat: "Na^{+}", an: "Cl^{-}" },
  KCl: { f: "KCl", name: "塩化カリウム", M: 74.5, z: 1, cat: "K^{+}", an: "Cl^{-}" },
  KNO3: { f: "KNO_{3}", name: "硝酸カリウム", M: 101, z: 1, cat: "K^{+}", an: "NO_{3}^{-}" },
  CaCl2: { f: "CaCl_{2}", name: "塩化カルシウム", M: 111, z: 2, cat: "Ca^{2+}", an: "Cl^{-}" },
  MgCl2: { f: "MgCl_{2}", name: "塩化マグネシウム", M: 95, z: 2, cat: "Mg^{2+}", an: "Cl^{-}" },
  MgSO4: { f: "MgSO_{4}", name: "硫酸マグネシウム", M: 120, z: 2, cat: "Mg^{2+}", an: "SO_{4}^{2-}" },
  Na2SO4: { f: "Na_{2}SO_{4}", name: "硫酸ナトリウム", M: 142, z: 2, cat: "Na^{+}", an: "SO_{4}^{2-}" },
  CuSO4: { f: "CuSO_{4}", name: "硫酸銅(Ⅱ)", M: 160, z: 2, cat: "Cu^{2+}", an: "SO_{4}^{2-}", blue: true },
};
// 1 mol あたり出る H+ の説明
const zWhy = (S) =>
  S.f === "Na_{2}SO_{4}"
    ? "Na_{2}SO_{4} 1 mol には Na^{+} が 2 mol 含まれ、Na^{+} 1 個は H^{+} 1 個と交換される"
    : S.z === 2
      ? `${S.cat} 1 個は正の電荷が2つ分なので、H^{+} 2 個と交換される`
      : `${S.cat} 1 個は H^{+} 1 個と交換される`;

const ionExchange = {
  id: "ion-exchange-resin",
  name: "陽イオン交換樹脂と中和滴定",
  gen() {
    const mode = pick(["conc", "conc", "identify", "mix"]);
    const talk = mode === "conc" && Math.random() < 0.5;
    let S; // 実験に使う塩（mix では2つ目の塩）
    let S1 = null;
    let cN;
    let Vt;
    let nH;
    let lead = "";
    let c = 0;
    let Vsalt = 0;
    let w = 0;
    let x = 0;
    let y = 0;
    if (mode === "conc") {
      S = SALT[pick(["NaCl", "KCl", "KNO3", "CaCl2", "MgSO4", "CuSO4", "Na2SO4"])];
      Vsalt = pick([10, 20]);
      cN = pick([0.1, 0.05]);
      const cTrue = rnd(0.02, 0.12);
      Vt = r2(((S.z * cTrue * Vsalt) / cN) * rnd(0.995, 1.005));
      need(Vt >= 8 && Vt <= 26);
      nH = (cN * Vt) / 1000;
      c = nH / S.z / (Vsalt / 1000);
    } else if (mode === "identify") {
      S = SALT[pick(["NaCl", "KCl", "KNO3", "CaCl2", "MgSO4", "Na2SO4", "MgCl2"])];
      cN = pick([0.1, 0.2]);
      w = rint(100, 320) / 1000;
      Vt = r2(((w * S.z) / S.M / cN) * 1000);
      need(Vt >= 8 && Vt <= 26);
      nH = (cN * Vt) / 1000;
    } else {
      const pair = pick([
        ["KCl", "CaCl2"],
        ["KNO3", "MgCl2"],
        ["KNO3", "CaCl2"],
        ["KCl", "MgCl2"],
        ["NaCl", "KNO3"],
      ]);
      S1 = SALT[pair[0]];
      S = SALT[pair[1]];
      cN = pick([0.1, 0.2]);
      const xt = rint(40, 200) / 1000;
      const yt = rint(40, 200) / 1000;
      w = clean(xt + yt);
      need(fits3(w));
      Vt = r2((((xt * S1.z) / S1.M + (yt * S.z) / S.M) / cN) * 1000);
      need(Vt >= 8 && Vt <= 26);
      nH = (cN * Vt) / 1000;
      const a1 = S1.z / S1.M;
      const a2 = S.z / S.M;
      // x：S1 の質量、y：S の質量（測定値から求めた値）
      x = (nH - a2 * w) / (a1 - a2);
      y = w - x;
      need(x > 0.02 && y > 0.02 && Math.abs(x - xt) < 0.03 * xt);
    }
    const involved = mode === "mix" ? [S1, S] : [S];
    const ex = involved.some((s) => s.cat === "Na^{+}")
      ? { name: "塩化カリウム", cat: "K^{+}", m: "K" }
      : { name: "塩化ナトリウム", cat: "Na^{+}", m: "Na" };
    const intro = `陽イオン交換樹脂は、樹脂に結合している水素イオン H^{+} を、水溶液中の陽イオンと交換するはたらきをもつ。たとえば${ex.name}水溶液を通すと、次のように ${ex.cat} が樹脂に結合し、かわりに H^{+} が流れ出る（R は樹脂の本体を表す）。
R–SO_{3}H ＋ ${ex.cat} → R–SO_{3}${ex.m} ＋ H^{+}
樹脂は十分な量があり、水溶液中の陽イオンはすべて H^{+} と交換されるものとする。`;
    const titr = `フェノールフタレイン溶液を加え、${s3(cN)} mol/L の水酸化ナトリウム NaOH 水溶液で滴定したところ、終点までに ${Vt.toFixed(2)} mL を要した。`;
    if (mode === "conc" && !talk) {
      lead = `${intro}

濃度のわからない${S.name}（${S.f}）水溶液がある。この水溶液 ${s3(Vsalt)} mL をホールピペットではかり取り、陽イオン交換樹脂を詰めたカラムに通した。続いて純水を流して樹脂を十分に洗い、流出液と洗液をすべてコニカルビーカーに集めた。これに${titr}`;
    } else if (mode === "conc") {
      const resin = pick([15, 20, 25, 30]);
      const tot = pick([60, 80, 100]);
      lead = `${intro}

濃度のわからない${S.name}（${S.f}）水溶液について、先生と生徒が次のような会話をした。
生徒「この水溶液を ${s3(Vsalt)} mL ホールピペットではかり取って、陽イオン交換樹脂を詰めたカラムに通しました。樹脂はカラムに約 ${resin} mL 詰めてあります。」
先生「流れ出た液と、樹脂を純水で洗った液は、すべて集めましたか。」
生徒「はい。集めた液は全部で約 ${tot} mL になりました。フェノールフタレイン溶液を加えて、${s3(cN)} mol/L の NaOH 水溶液で滴定したら、${Vt.toFixed(2)} mL 加えたところでうすい赤色が消えなくなりました。」
先生「では、流れ出た H^{+} の量から、もとの水溶液の濃度を求めてみましょう。${ex.name}なら、${ex.cat} 1 個が H^{+} 1 個と交換されるのでしたね。」`;
    } else if (mode === "identify") {
      lead = `${intro}

ある白色の固体は、次の表のいずれか1種類の塩である。この固体 ${w.toFixed(3)} g をはかり取って少量の水に溶かし、陽イオン交換樹脂を詰めたカラムに通した。続いて純水を流して樹脂を十分に洗い、流出液と洗液をすべてコニカルビーカーに集めた。これに${titr}`;
    } else {
      lead = `${intro}

${S1.name}（${S1.f}）と${S.name}（${S.f}）の混合物がある。この混合物の組成を調べるため、次の実験を行った。
実験Ⅰ　混合物の質量をはかると ${w.toFixed(3)} g であった。
実験Ⅱ　実験Ⅰの混合物をすべて少量の水に溶かし、陽イオン交換樹脂を詰めたカラムに通した。続いて純水を流して樹脂を十分に洗い、流出液と洗液をすべてコニカルビーカーに集めた。これに${titr}`;
    }
    // 塩を当てる問の候補（表）
    let cands = [];
    if (mode === "identify") {
      const others = shuffle(
        ["NaCl", "KCl", "KNO3", "CaCl2", "MgSO4", "Na2SO4", "MgCl2"]
          .map((k) => SALT[k])
          .filter((s) => s !== S && Math.abs(s.M / s.z / (S.M / S.z) - 1) > 0.04),
      );
      need(others.length >= 3);
      cands = shuffle([S, ...others.slice(0, 3)]);
      lead = lead.replace(
        "次の表のいずれか1種類の塩である。",
        `次の4種類の塩のうちのいずれか1種類である。
| 塩 | ${cands.map((s) => s.f).join(" | ")} |
| 式量 | ${cands.map((s) => plain(s.M)).join(" | ")} |
`,
      );
    }

    const pool = [];
    // 1 mol あたりの H+
    pool.push(() => {
      let T = involved.find((s) => s.z === 2);
      const other = !T || Math.random() < 0.3;
      if (other) T = SALT[pick(["CaCl2", "MgSO4", "Na2SO4", "MgCl2"].filter((k) => !involved.includes(SALT[k])))];
      const q = numChoices(T.z, [0.5, 1, 3, 4], plain, "mol");
      return {
        prompt: other
          ? `この実験と同じ方法で、${T.name}（${T.f}）水溶液を陽イオン交換樹脂に通した。${T.f} 1 mol あたり流れ出る H^{+} は何 mol か。最も適当なものを選べ。`
          : `この実験で、${T.f} 1 mol あたり流れ出る H^{+} は何 mol か。最も適当なものを選べ。`,
        ...q,
        steps: ["陽イオンは、正の電荷の量が等しくなるように H^{+} と交換される", `${zWhy(T)} → ${T.z} mol`],
        explanation: "交換は「イオンの数」ではなく「電荷の量」がそろうように起こる。2価の陽イオン 1 個は、樹脂の H^{+} 2 個と入れかわる。",
      };
    });
    // 濃度
    pool.push(() => {
      need(mode === "conc");
      const a = ans(c, { unit: "mol/L" });
      return {
        prompt: `もとの${S.name}水溶液のモル濃度は何 mol/L か。`,
        ...a,
        steps: [
          `流れ出た H^{+} ＝ 中和した NaOH ＝ ${s3(cN)} × ${Vt.toFixed(2)}/1000 ＝ ${sciStr(nH, 3)} mol`,
          `${zWhy(S)} → ${S.f} ＝ ${sciStr(nH, 3)} ÷ ${S.z} ＝ ${sciStr(nH / S.z, 3)} mol`,
          `${sciStr(nH / S.z, 3)} mol ÷ ${giv(Vsalt / 1000)} L ＝ ${eq(c, a)} mol/L`,
        ],
        explanation: `NaOH で中和されるのは、樹脂から出てきた H^{+}。${S.z === 2 ? `${S.f} 1 mol から H^{+} は 2 mol 出るので、2 で割るのを忘れないこと。` : `${S.f} 1 mol から H^{+} は 1 mol 出る。`}${talk ? "会話に出てくる樹脂の体積や集めた液の全体積は、計算には使わない。" : ""}`,
      };
    });
    // 含まれていた塩の質量
    pool.push(() => {
      need(mode === "conc");
      const m = (nH / S.z) * S.M * 1000;
      const a = ans(m, { unit: "mg" });
      return {
        prompt: `カラムに通した ${s3(Vsalt)} mL の水溶液に含まれていた ${S.f}（式量 ${plain(S.M)}）は何 mg か。`,
        ...a,
        steps: [
          `H^{+} ＝ ${sciStr(nH, 3)} mol`,
          `${S.f} ＝ ${sciStr(nH, 3)} ÷ ${S.z} ＝ ${sciStr(nH / S.z, 3)} mol`,
          `${sciStr(nH / S.z, 3)} × ${plain(S.M)} × 1000 ＝ ${eq(m, a)} mg`,
        ],
        explanation: "H^{+} の物質量 → 塩の物質量（陽イオンの電荷で割る）→ 質量、の順に考える。",
      };
    });
    // H+ の物質量（固体の塩）
    pool.push(() => {
      need(mode === "identify");
      const a = ans(nH, { unit: "mol" });
      return {
        prompt: "樹脂から流れ出た H^{+} の物質量は何 mol か。",
        ...a,
        steps: [
          "中和の終点では、H^{+} の物質量 ＝ 加えた OH^{-} の物質量",
          `${s3(cN)} mol/L × ${Vt.toFixed(2)}/1000 L ＝ ${eq(nH, a)} mol`,
        ],
        explanation: "樹脂から出た H^{+} は、すべて NaOH の OH^{-} で中和される。",
      };
    });
    // どの塩か
    pool.push(() => {
      need(mode === "identify");
      const q = textChoices(
        `${S.name}（${S.f}）`,
        cands.filter((s) => s !== S).map((s) => `${s.name}（${s.f}）`),
      );
      return {
        prompt: "この固体の塩として最も適当なものを選べ。",
        ...q,
        steps: [
          `流れ出た H^{+} ＝ ${s3(cN)} × ${Vt.toFixed(2)}/1000 ＝ ${sciStr(nH, 3)} mol`,
          `それぞれの塩 ${w.toFixed(3)} g から出る H^{+}：${cands.map((s) => `${s.f} ${sciStr((w / s.M) * s.z, 3)} mol`).join("、")}`,
          `一致するのは ${S.f}`,
        ],
        explanation:
          "塩の質量 ÷ 式量 × （1 mol から出る H^{+} の数）を計算して、測定値と比べる。2価の陽イオンを含む塩（や Na_{2}SO_{4}）は 1 mol から H^{+} が 2 mol 出ることに注意。",
      };
    });
    // 混合物の組成
    pool.push(() => {
      need(mode === "mix");
      const askFirst = Math.random() < 0.5;
      const T = askFirst ? S1 : S;
      const val = askFirst ? x : y;
      const a = ans(val, { unit: "g" });
      return {
        prompt: `実験Ⅰと実験Ⅱの結果から、混合物に含まれていた ${T.f} の質量は何 g か。`,
        ...a,
        steps: [
          `H^{+} ＝ ${s3(cN)} × ${Vt.toFixed(2)}/1000 ＝ ${sciStr(nH, 3)} mol`,
          `${S1.f} を x g、${S.f} を y g とすると、実験Ⅰより x ＋ y ＝ ${w.toFixed(3)}`,
          `実験Ⅱより ${S1.z === 1 ? "" : `${S1.z} × `}x/${plain(S1.M)} ＋ ${S.z === 1 ? "" : `${S.z} × `}y/${plain(S.M)} ＝ ${sciStr(nH, 3)}`,
          `これを解くと x ≒ ${f3(x)}、y ≒ ${f3(y)} → ${T.f} は ${a.display} g`,
        ],
        explanation: `質量（実験Ⅰ）と、流れ出た H^{+} の物質量（実験Ⅱ）の2つの式を立てて連立させる。${S.z === 2 ? `${S.f} は 1 mol から H^{+} が 2 mol 出ることを式に入れ忘れないこと。` : ""}`,
      };
    });
    // 正誤
    pool.push(() => {
      const trues = [
        { t: "樹脂から流れ出た液（流出液と洗液を合わせたもの）は酸性を示す。", why: "陽イオンのかわりに H^{+} が流れ出るから。" },
        {
          t:
            mode === "identify"
              ? "流出液には、もとの水溶液に含まれていた陰イオンがそのまま含まれている。"
              : `流出液には、もとの水溶液に含まれていた陰イオン（${[...new Set(involved.map((s) => s.an))].join("、")}）がそのまま含まれている。`,
          why: "陽イオン交換樹脂は陽イオンだけを交換し、陰イオンはそのまま通り抜ける。",
        },
        {
          t: "Na_{2}SO_{4} 1 mol を含む水溶液を通すと、H^{+} が 2 mol 流れ出る。",
          why: "Na_{2}SO_{4} 1 mol には Na^{+} が 2 mol 含まれる。",
        },
        { t: "CuSO_{4} 水溶液を通すと、流出液は青色ではなくなる。", why: "青色のもとの Cu^{2+} が H^{+} と交換されて樹脂にとどまる。" },
      ];
      const falses = [
        {
          t: "同じ物質量の KCl と CaCl_{2} をそれぞれ通すと、流れ出る H^{+} の物質量は等しい。",
          why: "Ca^{2+} 1 mol は H^{+} 2 mol と交換されるので、CaCl_{2} のほうが2倍になる。",
        },
        {
          t: "流れ出る H^{+} の物質量は、どの塩でも、通した水溶液中の陽イオンの物質量と等しい。",
          why: "2価の陽イオン 1 mol は H^{+} 2 mol と交換される。",
        },
      ];
      if (!involved.some((s) => s.blue))
        falses.push({
          t: "樹脂に通す前の水溶液を同じ NaOH 水溶液で滴定しても、ほぼ同じ滴下量で終点に達する。",
          why: `樹脂に通す前の${mode === "identify" ? "塩" : ` ${involved.map((s) => s.f).join("・")} `}の水溶液はほぼ中性で、NaOH と中和する H^{+} を含まない。`,
        });
      const s = seigo(trues, falses, "陽イオン交換樹脂を用いた実験に関する次の記述ア〜ウの正誤の組合せとして最も適当なものを選べ。");
      return {
        ...s,
        explanation:
          "陽イオン交換樹脂は陽イオンを電荷の量に応じて H^{+} と入れかえる。陰イオンはそのまま流れ出るので、流出液はその陰イオンを含む酸の水溶液になる。",
      };
    });
    // 別の塩にしたときのグラフ
    pool.push(() => {
      need(mode === "conc");
      const O = S.z === 1 ? SALT[pick(["CaCl2", "MgCl2", "MgSO4"])] : SALT[pick(["NaCl", "KCl", "KNO3"])];
      const r = O.z / S.z;
      const ratios = r === 2 ? [2, 1, 0.5, 4] : [0.5, 1, 2, 0.25];
      const b = S.z * c; // 1 mL あたりの H+（×10^-3 mol）
      const X = { label: "通した水溶液の体積（mL）", min: 0, max: 20, step: 5 };
      const Y = { label: "H+ の物質量（×10^-3 mol）", ...axis(20 * b * Math.max(...ratios), 1.05) };
      const g = (k) =>
        mini(X, Y, [
          ln(
            [
              [0, 0],
              [20, clean(Number((20 * b).toPrecision(4)))],
            ],
            true,
          ),
          ln([
            [0, 0],
            [20, clean(Number((20 * b * k).toPrecision(4)))],
          ]),
        ]);
      return {
        prompt: `この実験で用いた${S.name}水溶液と、それと同じモル濃度の${O.name}（${O.f}）水溶液について、樹脂に通す体積を変えて、流れ出る H^{+} の物質量を調べた。通した水溶液の体積と流れ出た H^{+} の物質量の関係を、${S.f} 水溶液の場合を破線（灰色）、${O.f} 水溶液の場合を実線で表したグラフとして最も適当なものを選べ。`,
        ...graphChoices(g(r), ratios.slice(1).map(g)),
        steps: [
          `同じモル濃度・同じ体積なら、塩の物質量は等しい`,
          `${zWhy(S)}。${zWhy(O)} → ${O.f} の直線の傾きは ${S.f} の ${r === 2 ? "2倍" : "半分"}`,
        ],
        explanation: "流れ出る H^{+} の物質量は、陽イオンの電荷の総量に比例する。陽イオンの数ではなく電荷で比べること。",
      };
    });
    const title =
      mode === "identify"
        ? "陽イオン交換樹脂による塩の決定"
        : mode === "mix"
          ? "陽イオン交換樹脂による混合物の組成"
          : "陽イオン交換樹脂による塩の濃度の決定";
    return { title, lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 3. エタノール水溶液の蒸留
// ====================================================================
const DENS = { 0: 1.0, 10: 0.98, 20: 0.97, 30: 0.95, 40: 0.94, 50: 0.91, 60: 0.89, 70: 0.87, 80: 0.84, 90: 0.82, 100: 0.79 };
// 濃度と密度の表（使う濃度を含む6つの値）
function densTable(used) {
  const set = new Set([0, 100, ...used]);
  const rest = shuffle([10, 20, 30, 40, 50, 60, 70, 80, 90].filter((p) => !set.has(p)));
  while (set.size < 6) set.add(rest.pop());
  const cols = [...set].sort((a, b) => a - b);
  return `表　エタノール水溶液の質量パーセント濃度と密度（20℃）
| 質量パーセント濃度（％） | ${cols.join(" | ")} |
| 密度（g/cm^{3}） | ${cols.map((p) => DENS[p].toFixed(2)).join(" | ")} |`;
}
const APP_OK = "球部：枝の付け根の高さ　冷却水：下の口から入れて上の口から出す";
const APP_NG = [
  "球部：枝の付け根の高さ　冷却水：上の口から入れて下の口から出す",
  "球部：フラスコ内の液の中　冷却水：下の口から入れて上の口から出す",
  "球部：フラスコ内の液の中　冷却水：上の口から入れて下の口から出す",
  "球部：フラスコの底に触れる位置　冷却水：下の口から入れて上の口から出す",
];
const APP_TRUE = [
  { t: "沸騰石を入れるのは、突沸（急激な沸騰）を防ぐためである。", why: "沸騰石の小さな穴から泡が出て、穏やかに沸騰する。" },
  { t: "フラスコに入れる液の量は、フラスコの容量の半分程度以下にする。", why: "多すぎると沸騰した液が枝に入りこむおそれがある。" },
  { t: "温度計の球部は、枝付きフラスコの枝の付け根の高さに合わせる。", why: "枝へ出ていく蒸気の温度をはかるため。" },
  { t: "蒸留は、物質の沸点の違いを利用して混合物を分離する方法である。", why: "沸点の低いエタノールが先に多く蒸発する。" },
];
const APP_FALSE = [
  { t: "温度計の球部は、フラスコ内の液の中に入れる。", why: "球部は枝の付け根の高さにして、出ていく蒸気の温度をはかる。" },
  { t: "冷却水は、冷却器の上の口から入れて下の口から出す。", why: "下から入れて上から出すと、冷却器の中が水で満たされてよく冷える。" },
  { t: "留出液を集める三角フラスコは、ゴム栓で密閉しておく。", why: "密閉すると装置内の圧力が高くなって危険なので、密閉しない。" },
  {
    t: "加熱を始めてから沸騰石を入れ忘れたことに気づいたら、すぐに沸騰石を加える。",
    why: "熱い液に入れると突沸するおそれがあるので、いったん冷ましてから加える。",
  },
];
const appChoice = () => {
  const q = textChoices(APP_OK, APP_NG);
  return {
    prompt: "この蒸留での、温度計の球部の位置と、リービッヒ冷却器に流す冷却水の向きの組合せとして最も適当なものを選べ。",
    ...q,
    steps: [
      "温度計は、枝へ出ていく蒸気の温度をはかる → 球部は枝の付け根の高さ",
      "冷却水は下の口から入れて上の口から出す → 冷却器の内部が水で満たされ、蒸気がよく冷える",
    ],
    explanation:
      "液の温度ではなく、出ていく蒸気（留出する物質）の温度をはかる。冷却水を上から入れると冷却器の中に空気が残り、冷却が不十分になる。",
  };
};

const distill = {
  id: "ethanol-distillation",
  name: "エタノール水溶液の蒸留",
  gen() {
    const mode = pick(["frac", "frac", "known", "known", "prep"]);
    const pool = [];
    let lead;
    let title;
    if (mode === "frac") {
      const S = pick([
        { name: "赤ワイン", Vs: 100, T0: 88, lo: 10, hi: 14, p1s: [40, 50] },
        { name: "白ワイン", Vs: 100, T0: 88, lo: 10, hi: 14, p1s: [40, 50] },
        { name: "日本酒", Vs: 100, T0: 87, lo: 14, hi: 17, p1s: [40, 50] },
        { name: "焼酎", Vs: 50, T0: 84, lo: 20, hi: 27, p1s: [50, 60] },
      ]);
      let p;
      let Vv;
      let d;
      let m;
      let E;
      let Et;
      let volpct;
      let ok = false;
      for (let t = 0; t < 300 && !ok; t++) {
        p = [pick(S.p1s), pick([20, 30]), 10];
        Vv = [rint(10, 40) / 2, rint(10, 30) / 2, rint(10, 30) / 2];
        d = p.map((q) => DENS[q]);
        m = Vv.map((v, i) => v * d[i]);
        E = m.map((mm, i) => (mm * p[i]) / 100);
        Et = E[0] + E[1] + E[2];
        volpct = (Et / 0.79 / S.Vs) * 100;
        ok = volpct >= S.lo && volpct <= S.hi;
      }
      need(ok);
      const T = [S.T0, S.T0 + 3, S.T0 + 7, 98];
      title = `${S.name}の蒸留`;
      lead = `${S.name} ${giv(S.Vs)} mL を枝付きフラスコに入れ、沸騰石を加えて穏やかに加熱し、蒸留した。温度計の示す温度で区切って、留出液を3つの留分に分けて集め、それぞれの体積と密度を 20℃ で測定した。温度計が 98℃ を示したところで加熱をやめた。フラスコに残った液には、エタノールはほとんど含まれていなかった。

| 留分 | 留分1 | 留分2 | 留分3 |
| 温度計の示した温度（℃） | ${T[0]}〜${T[1]} | ${T[1]}〜${T[2]} | ${T[2]}〜${T[3]} |
| 体積（mL） | ${Vv.map((v) => v.toFixed(1)).join(" | ")} |
| 密度（g/cm^{3}） | ${d.map((v) => v.toFixed(2)).join(" | ")} |

${densTable(p)}

留分はエタノールと水だけからなるものとし、エタノール C_{2}H_{5}OH の分子量は 46 とする。`;
      const readStep = (i) =>
        `留分${i + 1}：密度 ${d[i].toFixed(2)} g/cm^{3} → 表より ${p[i]}％、質量 ＝ ${Vv[i].toFixed(1)} × ${d[i].toFixed(2)} ＝ ${f3(m[i])} g`;
      pool.push(() => {
        const i = pick([0, 1]);
        const a = ans(E[i], { unit: "g" });
        return {
          prompt: `留分${i + 1}に含まれるエタノールは何 g か。`,
          ...a,
          steps: [readStep(i), `エタノール ＝ ${f3(m[i])} × ${p[i]}/100 ＝ ${eq(E[i], a)} g`],
          explanation:
            "密度から表で質量パーセント濃度を読み、体積 × 密度で留分の質量を出してから濃度をかける。体積に濃度を直接かけないこと。",
        };
      });
      pool.push(() => {
        const n = Et / 46;
        const a = ans(n, { unit: "mol" });
        return {
          prompt: "留分1〜3に含まれるエタノールの物質量の合計は何 mol か。",
          ...a,
          steps: [...[0, 1, 2].map((i) => `${readStep(i)} → エタノール ${f3(E[i])} g`), `合計 ${f3(Et)} g ÷ 46 g/mol ＝ ${eq(n, a)} mol`],
          explanation: "各留分のエタノールの質量を足してから物質量に直す。濃度（％）どうしを足しても意味がない。",
        };
      });
      pool.push(() => {
        const a = ans(volpct, { unit: "％" });
        return {
          prompt: `この${S.name}に含まれていたエタノールがすべて留分1〜3に集められたとすると、もとの${S.name}のエタノールの体積パーセント濃度は何％か。純粋なエタノールの密度は表の値を用いよ。`,
          ...a,
          steps: [
            `留分1〜3のエタノールの合計 ＝ ${E.map((e) => f3(e)).join(" ＋ ")} ＝ ${f3(Et)} g`,
            `体積 ＝ ${f3(Et)} g ÷ 0.79 g/cm^{3} ＝ ${f3(Et / 0.79)} mL`,
            `${f3(Et / 0.79)} ÷ ${giv(S.Vs)} × 100 ＝ ${eq(volpct, a)} ％`,
          ],
          explanation:
            "体積パーセント濃度は「純粋なエタノールの体積 ÷ 全体の体積」。エタノールの質量を純粋なエタノールの密度 0.79 g/cm^{3} で体積に直す。",
        };
      });
      pool.push(() => {
        const pct = ((E[0] + E[1]) / (m[0] + m[1])) * 100;
        const a = ans(pct, { unit: "％" });
        return {
          prompt: "留分1と留分2をすべて混ぜ合わせた液の、エタノールの質量パーセント濃度は何％か。",
          ...a,
          steps: [
            readStep(0),
            readStep(1),
            `エタノール ＝ ${f3(E[0])} ＋ ${f3(E[1])} ＝ ${f3(E[0] + E[1])} g、液 ＝ ${f3(m[0])} ＋ ${f3(m[1])} ＝ ${f3(m[0] + m[1])} g`,
            `${f3(E[0] + E[1])} ÷ ${f3(m[0] + m[1])} × 100 ＝ ${eq(pct, a)} ％`,
          ],
          explanation: `濃度の平均 (${p[0]} ＋ ${p[1]}) ÷ 2 ではない。混ぜた液のエタノールの質量と、液全体の質量を求めて割る。`,
        };
      });
      pool.push(appChoice);
      pool.push(() => {
        const trues = [
          ...APP_TRUE,
          {
            t: "留分1は、留分2よりもエタノールの質量パーセント濃度が大きい。",
            why: `密度が小さい留分1（${d[0].toFixed(2)}）のほうが、表より濃度が大きい。`,
          },
        ];
        const falses = [
          ...APP_FALSE,
          {
            t: "密度が大きい留分ほど、エタノールの質量パーセント濃度が大きい。",
            why: "エタノールの密度は水より小さいので、密度が大きいほど濃度は小さい。",
          },
        ];
        const s = seigo(trues, falses, "この実験に関する次の記述ア〜ウの正誤の組合せとして最も適当なものを選べ。");
        return {
          ...s,
          explanation:
            "蒸留装置の基本（温度計の位置・沸騰石・冷却水の向き・密閉しない）と、表の読み取り（密度が小さいほどエタノールが多い）を確認しておくこと。",
        };
      });
    } else {
      const prep = mode === "prep";
      const talk = !prep && Math.random() < 0.5;
      let E0;
      let m0;
      let P0;
      let xE = 0;
      let yW = 0;
      if (prep) {
        xE = pick([10, 12, 15, 20, 25]);
        yW = pick([50, 60, 75, 80, 100]);
        E0 = xE * 0.79;
        m0 = E0 + yW;
        P0 = (E0 / m0) * 100;
        need(P0 >= 8 && P0 <= 26);
      } else {
        P0 = pick([10, 15, 20, 25, 30]);
        m0 = pick([50, 80, 100, 120, 150]);
        E0 = (m0 * P0) / 100;
      }
      const p = pick([30, 40, 50, 60, 70].filter((q) => q >= P0 + 20 && q <= P0 + 35));
      const d = DENS[p];
      const V = Math.round(((rnd(0.55, 0.9) * E0) / ((d * p) / 100)) * 2) / 2;
      need(V >= 5);
      const E = (V * d * p) / 100;
      const rr = E / E0;
      need(rr >= 0.5 && rr <= 0.93);
      const mR = m0 - V * d;
      const ER = E0 - E;
      const pR = (ER / mR) * 100;
      need(pR >= 0.5);
      const Ts = pick([90, 92, 95]);
      title = prep ? "調製したエタノール水溶液の蒸留" : "エタノール水溶液の蒸留";
      const tbl = densTable([p]);
      if (prep) {
        lead = `エタノール水溶液を調製し、蒸留によってエタノールを取り出す実験を行った。
実験Ⅰ　エタノール ${xE.toFixed(1)} mL と水 ${yW.toFixed(1)} mL をはかり取って混ぜ、エタノール水溶液をつくった。
実験Ⅱ　実験Ⅰの水溶液をすべて枝付きフラスコに入れ、沸騰石を加えて加熱し、蒸留した。温度計が ${Ts}℃ を示したところで加熱をやめた。得られた留出液の体積は ${V.toFixed(1)} mL、密度は ${d.toFixed(2)} g/cm^{3} であった（20℃）。

${tbl}

純粋なエタノールの密度は 0.79 g/cm^{3}、水の密度は 1.00 g/cm^{3} とし、エタノール C_{2}H_{5}OH の分子量は 46 とする。`;
      } else if (talk) {
        lead = `エタノール水溶液の蒸留について、先生と生徒が次のような会話をした。
先生「質量パーセント濃度 ${P0}％ のエタノール水溶液 ${giv(m0)} g を、枝付きフラスコで蒸留してみましょう。容量 ${m0 <= 80 ? 200 : 500} mL のフラスコを使います。」
生徒「沸騰石を入れて加熱しました。温度計が ${Ts}℃ を示したところで加熱をやめます。」
先生「留出液はどれだけ得られましたか。」
生徒「${V.toFixed(1)} mL です。20℃ で密度をはかると ${d.toFixed(2)} g/cm^{3} でした。」
先生「では、下の表を使って、留出液にどれだけエタノールが集まったか考えてみましょう。」

${tbl}

エタノール C_{2}H_{5}OH の分子量は 46 とする。`;
      } else {
        lead = `質量パーセント濃度 ${P0}％ のエタノール水溶液 ${giv(m0)} g を枝付きフラスコに入れ、沸騰石を加えて加熱し、蒸留した。温度計が ${Ts}℃ を示したところで加熱をやめた。得られた留出液の体積は ${V.toFixed(1)} mL、密度は ${d.toFixed(2)} g/cm^{3} であった（20℃）。

${tbl}

エタノール C_{2}H_{5}OH の分子量は 46 とする。`;
      }
      const sE0 = prep
        ? `実験Ⅰのエタノール ＝ ${xE.toFixed(1)} × 0.79 ＝ ${f3(E0)} g（水溶液全体 ${f3(E0)} ＋ ${yW.toFixed(1)} ＝ ${f3(m0)} g）`
        : `はじめのエタノール ＝ ${giv(m0)} × ${P0}/100 ＝ ${f3(E0)} g`;
      const sE = `留出液：密度 ${d.toFixed(2)} → 表より ${p}％、質量 ${V.toFixed(1)} × ${d.toFixed(2)} ＝ ${f3(V * d)} g → エタノール ${f3(E)} g`;
      if (prep)
        pool.push(() => {
          const a = ans(P0, { unit: "％" });
          return {
            prompt: "実験Ⅰでつくったエタノール水溶液の質量パーセント濃度は何％か。",
            ...a,
            steps: [
              `エタノール ＝ ${xE.toFixed(1)} mL × 0.79 g/cm^{3} ＝ ${f3(E0)} g、水 ＝ ${yW.toFixed(1)} g`,
              `${f3(E0)} ÷ (${f3(E0)} ＋ ${yW.toFixed(1)}) × 100 ＝ ${eq(P0, a)} ％`,
            ],
            explanation: "体積を密度で質量に直してから割合を出す。分母は水の質量ではなく、水溶液全体（エタノール＋水）の質量。",
          };
        });
      pool.push(() => {
        const a = ans(E, { unit: "g" });
        return {
          prompt: "留出液に含まれるエタノールは何 g か。",
          ...a,
          steps: [
            `密度 ${d.toFixed(2)} g/cm^{3} → 表より質量パーセント濃度 ${p}％`,
            `留出液の質量 ＝ ${V.toFixed(1)} × ${d.toFixed(2)} ＝ ${f3(V * d)} g`,
            `${f3(V * d)} × ${p}/100 ＝ ${eq(E, a)} g`,
          ],
          explanation: "体積 × 密度で質量を出してから質量パーセント濃度をかける。体積（mL）にそのまま濃度をかけないこと。",
        };
      });
      pool.push(() => {
        const a = ans(rr * 100, { unit: "％" });
        return {
          prompt: `はじめの水溶液に含まれていたエタノールのうち、留出液に集められたのは質量で何％か。`,
          ...a,
          steps: [sE0, sE, `${f3(E)} ÷ ${f3(E0)} × 100 ＝ ${eq(rr * 100, a)} ％`],
          explanation: "留出液のエタノールの質量と、はじめのエタノールの質量を比べる。留出液の濃度（％）とはじめの濃度を比べるのではない。",
        };
      });
      pool.push(() => {
        const a = ans(pR, { unit: "％" });
        return {
          prompt:
            "加熱をやめたとき、フラスコに残った液のエタノールの質量パーセント濃度は何％か。蒸発した物質はすべて留出液として集められたものとする。",
          ...a,
          steps: [
            sE0,
            sE,
            `残った液：エタノール ${f3(E0)} − ${f3(E)} ＝ ${f3(ER)} g、液全体 ${f3(m0)} − ${f3(V * d)} ＝ ${f3(mR)} g`,
            `${f3(ER)} ÷ ${f3(mR)} × 100 ＝ ${eq(pR, a)} ％`,
          ],
          explanation: "エタノールも液全体も、留出液の分だけ減る。分母から留出液の質量を引き忘れないこと。",
        };
      });
      pool.push(() => {
        const n = E / 46;
        const a = ans(n, { unit: "mol" });
        return {
          prompt: "留出液に含まれるエタノールの物質量は何 mol か。",
          ...a,
          steps: [sE, `${f3(E)} g ÷ 46 g/mol ＝ ${eq(n, a)} mol`],
          explanation: "密度と表から質量パーセント濃度を読み取り、エタノールの質量を出してから分子量で割る。",
        };
      });
      pool.push(appChoice);
      pool.push(() => {
        const trues = [
          ...APP_TRUE,
          {
            t: "留出液のエタノールの質量パーセント濃度は、蒸留前の水溶液より大きい。",
            why: `表より留出液は ${p}％ で、蒸留前（約 ${Math.round(P0)}％）より大きい。`,
          },
        ];
        const falses = [
          ...APP_FALSE,
          {
            t: "加熱を続けると、温度計の示す温度はしだいに低くなっていく。",
            why: "エタノールが減るにつれて、温度はしだいに高くなり、水の沸点に近づく。",
          },
        ];
        const s = seigo(trues, falses, "この実験に関する次の記述ア〜ウの正誤の組合せとして最も適当なものを選べ。");
        return {
          ...s,
          explanation:
            "蒸留装置の基本（温度計の位置・沸騰石・冷却水の向き・密閉しない）と、沸点の低いエタノールが先に多く出てくることを確認しておくこと。",
        };
      });
    }
    return { title, lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 4. 宇宙船内の空気の再生
// ====================================================================
const PEROX = {
  KO2: {
    f: "KO_{2}",
    name: "超酸化カリウム",
    M: 71,
    full: "4KO_{2} ＋ 2CO_{2} → 2K_{2}CO_{3} ＋ 3O_{2}",
    letters: "aKO_{2} ＋ bCO_{2} → cK_{2}CO_{3} ＋ dO_{2}（a〜d は係数）",
    coef: [4, 2, 2, 3],
    wrongs: [
      [2, 1, 1, 1],
      [4, 2, 2, 1],
      [4, 4, 2, 3],
      [2, 2, 1, 1],
    ],
    per: 2, // CO2 1 mol あたりの物質量
    o2: 1.5, // CO2 1 mol あたりの O2
    ox: "−1/2",
  },
  Na2O2: {
    f: "Na_{2}O_{2}",
    name: "過酸化ナトリウム",
    M: 78,
    full: "2Na_{2}O_{2} ＋ 2CO_{2} → 2Na_{2}CO_{3} ＋ O_{2}",
    letters: "aNa_{2}O_{2} ＋ bCO_{2} → cNa_{2}CO_{3} ＋ dO_{2}（a〜d は係数）",
    coef: [2, 2, 2, 1],
    wrongs: [
      [1, 1, 1, 1],
      [2, 2, 2, 2],
      [1, 2, 1, 1],
      [2, 1, 2, 1],
    ],
    per: 1,
    o2: 0.5,
    ox: "−1",
  },
};
const OXN = ["−2", "−1", "−1/2", "0", "＋1/2", "＋1", "＋2"];

const spacecraft = {
  id: "spacecraft-air",
  name: "宇宙船内の空気の再生",
  gen() {
    const mode = pick(["lioh", "perox", "electro"]);
    const blank = mode !== "lioh" && Math.random() < 0.5;
    const nC = pick([20, 22, 22.5, 25]);
    const nO = pick([24, 25, 26, 27, 28]);
    need(nO / nC >= 1.08 && nO / nC <= 1.3);
    const N = pick([2, 3, 4, 6]);
    const Dd = pick([3, 5, 7, 10]);
    const mC = s3((nC * 44) / 1000);
    const mO = s3((nO * 32) / 1000);
    const P = PEROX[pick(["KO2", "Na2O2"])];
    let lead;
    let title;
    const stepC = `1人1日の CO_{2} ＝ ${mC} kg ＝ ${giv(nC * 44)} g ÷ 44 g/mol ＝ ${plain(nC)} mol`;
    const stepO = `1人1日の O_{2} ＝ ${mO} kg ＝ ${giv(nO * 32)} g ÷ 32 g/mol ＝ ${plain(nO)} mol`;
    if (mode === "lioh") {
      title = "宇宙船内の二酸化炭素の除去";
      lead = `宇宙船の中では、乗組員の呼吸で生じる二酸化炭素 CO_{2} を取り除き続ける必要がある。乗組員1人は、1日あたり CO_{2} を ${mC} kg 排出するものとする。
CO_{2} は、水酸化リチウム LiOH を詰めたカートリッジに船内の空気を通して、次の反応で取り除く。
2LiOH ＋ CO_{2} → Li_{2}CO_{3} ＋ H_{2}O
この宇宙船には ${N} 人の乗組員が乗り、${Dd} 日間の飛行を行う。原子量は Li＝7.0 とする。`;
    } else if (mode === "perox") {
      title = `${P.name}による空気の再生`;
      lead = `宇宙船の中では、乗組員の呼吸で生じる二酸化炭素 CO_{2} を取り除き、酸素 O_{2} を補う必要がある。乗組員1人は、1日あたり O_{2} を ${mO} kg 消費し、CO_{2} を ${mC} kg 排出するものとする。
${P.name} ${P.f} は、次の反応で CO_{2} を吸収し、O_{2} を放出する。
${blank ? P.letters : P.full}
この宇宙船には ${N} 人の乗組員が乗り、${Dd} 日間の飛行を行う。`;
    } else {
      title = "水の電気分解による空気の再生";
      lead = `宇宙船の中では、乗組員の呼吸で生じる二酸化炭素 CO_{2} を取り除き、酸素 O_{2} を補う必要がある。乗組員1人は、1日あたり O_{2} を ${mO} kg 消費し、CO_{2} を ${mC} kg 排出するものとする。
この宇宙船では、消費される O_{2} を、水の電気分解（2H_{2}O → 2H_{2} ＋ O_{2}）でつくって補う。電気分解で同時に生じた水素 H_{2} はすべて、次の反応(1)で CO_{2} と反応させ、CO_{2} の除去に利用する。反応(1)で除ききれない CO_{2} は、別の方法で取り除く。
(1)　${blank ? "aCO_{2} ＋ bH_{2} → cCH_{4} ＋ dH_{2}O（a〜d は係数）" : "CO_{2} ＋ 4H_{2} → CH_{4} ＋ 2H_{2}O"}
この宇宙船には ${N} 人の乗組員が乗っている。`;
    }
    const pool = [];
    // 係数
    pool.push(() => {
      need(blank);
      const sab = mode === "electro";
      const q = sab
        ? coefChoices(
            [1, 4, 1, 2],
            [
              [1, 2, 1, 1],
              [1, 4, 1, 1],
              [2, 4, 1, 2],
              [1, 3, 1, 2],
            ],
          )
        : coefChoices(P.coef, P.wrongs);
      return {
        prompt: `${sab ? "反応(1)" : `${P.f} と CO_{2} の反応`}の化学反応式の係数 a〜d の組合せとして正しいものを選べ。`,
        ...q,
        steps: sab
          ? [
              "C をそろえる：a ＝ c ＝ 1",
              "O をそろえる：CO_{2} の O 2個 → H_{2}O 2個（d ＝ 2）",
              "H をそろえる：CH_{4} の 4 ＋ H_{2}O の 4 ＝ 8 → H_{2} 4個（b ＝ 4）",
            ]
          : P.coef[0] === 4
            ? [
                "K と C をそろえる：KO_{2} 4個 → K_{2}CO_{3} 2個、CO_{2} 2個",
                "O を数える：左辺 4×2 ＋ 2×2 ＝ 12、右辺 K_{2}CO_{3} の 6 → 残り 6 は O_{2} 3個",
              ]
            : [
                "Na と C をそろえる：Na_{2}O_{2} 2個 → Na_{2}CO_{3} 2個、CO_{2} 2個",
                "O を数える：左辺 2×2 ＋ 2×2 ＝ 8、右辺 Na_{2}CO_{3} の 6 → 残り 2 は O_{2} 1個",
              ],
        explanation: "金属や C のように1つの物質にしか出てこない原子から係数を決め、最後に O_{2} のような単体で数を合わせる。",
      };
    });
    // 酸化数
    pool.push(() => {
      if (mode === "lioh") {
        const q = textChoices("どの原子の酸化数も変化しない", [
          "Li の酸化数が増加し、C の酸化数が減少する",
          "C の酸化数が ＋4 から ＋2 に減少する",
          "O の一部の酸化数が増加し、一部が減少する",
          "H の酸化数が ＋1 から 0 に減少する",
        ]);
        return {
          prompt: "LiOH が CO_{2} を吸収する反応で、反応の前後での酸化数の変化について述べた文として最も適当なものを選べ。",
          ...q,
          steps: ["Li：LiOH でも Li_{2}CO_{3} でも ＋1", "C：CO_{2} でも CO_{3}^{2-} でも ＋4、O は −2、H は ＋1 のまま"],
          explanation: "この反応は、塩基（LiOH）と酸性酸化物（CO_{2}）の中和反応とみなせる。酸化数が変化しないので酸化還元反応ではない。",
        };
      }
      if (mode === "electro") {
        const q = textChoices("＋4 から −4 に変化する", [
          "＋4 から ＋2 に変化する",
          "−4 から ＋4 に変化する",
          "＋2 から −4 に変化する",
          "＋4 のまま変化しない",
        ]);
        return {
          prompt: "反応(1)で、C 原子の酸化数はどのように変化するか。最も適当なものを選べ。",
          ...q,
          steps: ["CO_{2}：C ＋ (−2)×2 ＝ 0 → C は ＋4", "CH_{4}：C ＋ (＋1)×4 ＝ 0 → C は −4"],
          explanation: "C の酸化数が減少するので、CO_{2} は還元される（H_{2} が還元剤）。化合物中の H は ＋1、O は −2 として計算する。",
        };
      }
      const q = textChoices(
        P.ox,
        OXN.filter((v) => v !== P.ox),
      );
      return {
        prompt: `${P.f} 中の O 原子の酸化数として最も適当なものを選べ。`,
        ...q,
        steps:
          P.ox === "−1"
            ? ["Na の酸化数は ＋1", "2 × (＋1) ＋ 2x ＝ 0 → x ＝ −1（過酸化物の O は −1）"]
            : ["K の酸化数は ＋1", "(＋1) ＋ 2x ＝ 0 → x ＝ −1/2"],
        explanation:
          "化合物中の O はふつう −2 だが、過酸化物・超酸化物では例外になる。アルカリ金属を ＋1 とし、全体で 0 になるように求める。",
      };
    });
    // LiOH の質量
    pool.push(() => {
      need(mode === "lioh");
      const kg = (2 * nC * 24 * N * Dd) / 1000;
      const a = ans(kg, { unit: "kg" });
      return {
        prompt: `${Dd} 日間の飛行で ${N} 人が排出する CO_{2} をすべて取り除くのに必要な LiOH は、少なくとも何 kg か。`,
        ...a,
        steps: [
          stepC,
          `全体の CO_{2} ＝ ${plain(nC)} × ${N} × ${Dd} ＝ ${plain(nC * N * Dd)} mol → LiOH はその2倍：${plain(2 * nC * N * Dd)} mol`,
          `LiOH ＝ 24 g/mol → ${plain(2 * nC * N * Dd)} × 24 ÷ 1000 ＝ ${eq(kg, a)} kg`,
        ],
        explanation: "反応式より LiOH : CO_{2} ＝ 2 : 1。LiOH の式量は 7.0 ＋ 16 ＋ 1.0 ＝ 24。人数と日数をかけ忘れないこと。",
      };
    });
    // カートリッジ1個で何時間
    pool.push(() => {
      need(mode === "lioh");
      const Wc = pick([1.2, 1.5, 2.4, 3.0, 3.6]);
      const h = (Wc * 1000) / (2 * N * nC);
      need(h >= 3 && h <= 40);
      const a = ans(h, { unit: "時間" });
      return {
        prompt: `LiOH を ${s3(Wc)} kg 含むカートリッジ1個で、${N} 人が排出する CO_{2} を何時間取り除き続けることができるか。カートリッジ中の LiOH はすべて反応するものとする。`,
        ...a,
        steps: [
          `LiOH ＝ ${giv(Wc * 1000)} g ÷ 24 g/mol ＝ ${f3((Wc * 1000) / 24)} mol → 吸収できる CO_{2} はその半分 ${f3((Wc * 1000) / 48)} mol`,
          `${N} 人が1時間に出す CO_{2} ＝ ${plain(nC)} × ${N} ÷ 24 ＝ ${f3((nC * N) / 24)} mol（${stepC.split("＝").pop().trim()}／人・日）`,
          `${f3((Wc * 1000) / 48)} ÷ ${f3((nC * N) / 24)} ＝ ${eq(h, a)} 時間`,
        ],
        explanation:
          "1日（24時間）あたりの排出量を1時間あたりに直してから割る。LiOH 2 mol で CO_{2} 1 mol なので、LiOH の物質量の半分が吸収できる CO_{2}。",
      };
    });
    // カートリッジの質量の増加
    pool.push(() => {
      need(mode === "lioh");
      const kg = (N * nC * 26) / 1000;
      const a = ans(kg, { unit: "kg" });
      return {
        prompt: `生じた H_{2}O はすべてカートリッジから取り除かれるものとすると、${N} 人が1日に排出する CO_{2} を吸収したとき、カートリッジの質量は何 kg 増加するか。`,
        ...a,
        steps: [
          stepC,
          "CO_{2} 1 mol あたり：LiOH 2 mol（48 g）が Li_{2}CO_{3} 1 mol（74 g）に変わる → 74 − 48 ＝ 26 g 増加",
          `${plain(nC)} × ${N} × 26 ÷ 1000 ＝ ${eq(kg, a)} kg`,
        ],
        explanation:
          "吸収した CO_{2} の質量（44 g/mol）がそのまま増えるのではない。生じた H_{2}O（18 g/mol）が出ていく分、44 − 18 ＝ 26 g/mol だけ増える。Li_{2}CO_{3} の式量は 7.0×2 ＋ 12 ＋ 16×3 ＝ 74。",
      };
    });
    // 過酸化物の質量
    pool.push(() => {
      need(mode === "perox");
      const kg = (nC * P.per * P.M * N * Dd) / 1000;
      const a = ans(kg, { unit: "kg" });
      return {
        prompt: `${Dd} 日間の飛行で ${N} 人が排出する CO_{2} をすべて ${P.f}（式量 ${P.M}）で吸収するには、${P.f} が少なくとも何 kg 必要か。`,
        ...a,
        steps: [
          stepC,
          `反応式より ${P.f} : CO_{2} ＝ ${P.coef[0]} : ${P.coef[1]} → ${P.f} ＝ ${plain(nC)} × ${P.per} × ${N} × ${Dd} ＝ ${plain(nC * P.per * N * Dd)} mol`,
          `${plain(nC * P.per * N * Dd)} × ${P.M} ÷ 1000 ＝ ${eq(kg, a)} kg`,
        ],
        explanation: `係数の比 ${P.f} : CO_{2} ＝ ${P.coef[0]} : ${P.coef[1]} を使う。人数と日数をかけ忘れないこと。`,
      };
    });
    // 発生する O2 の体積
    pool.push(() => {
      need(mode === "perox");
      const L = nC * P.o2 * VM;
      const a = ans(L, { unit: "L" });
      return {
        prompt: `乗組員1人が1日に排出する CO_{2} をすべて ${P.f} で吸収したとき、放出される O_{2} の体積は ${STD} で何 L か。`,
        ...a,
        steps: [
          stepC,
          `反応式より CO_{2} : O_{2} ＝ ${P.coef[1]} : ${P.coef[3]} → O_{2} ＝ ${plain(nC * P.o2)} mol`,
          `${plain(nC * P.o2)} × 22.4 ＝ ${eq(L, a)} L`,
        ],
        explanation: `CO_{2} と O_{2} の係数の比（${P.coef[1]} : ${P.coef[3]}）を使う。${P.f} の物質量を経由しなくても求められる。`,
      };
    });
    // 2つの量の結合：O2 の過不足
    pool.push(() => {
      need(mode === "perox");
      const r = (nC * P.o2) / nO;
      const a = ans(r, { unit: "倍" });
      return {
        prompt: `乗組員が排出する CO_{2} をすべて ${P.f} で吸収したとき、放出される O_{2} の物質量は、乗組員が消費する O_{2} の物質量の何倍か。`,
        ...a,
        steps: [
          stepC,
          stepO,
          `放出される O_{2} ＝ ${plain(nC)} × ${plain(P.o2)} ＝ ${plain(nC * P.o2)} mol → ${plain(nC * P.o2)} ÷ ${plain(nO)} ＝ ${eq(r, a)} 倍`,
        ],
        explanation: `排出する CO_{2} と消費する O_{2} は物質量が等しくない（呼吸では O_{2} のほうが多く使われる）。それぞれを物質量に直してから比べる。${r >= 1 ? "1 倍をこえるので、この反応だけで O_{2} はまかなえる。" : "1 倍に届かないので、O_{2} は別に補う必要がある。"}`,
      };
    });
    // 電気分解する水
    pool.push(() => {
      need(mode === "electro");
      const kg = (2 * nO * 18 * N) / 1000;
      const a = ans(kg, { unit: "kg" });
      return {
        prompt: `${N} 人が1日に消費する O_{2} をすべて水の電気分解でつくるには、1日あたり何 kg の水を電気分解する必要があるか。`,
        ...a,
        steps: [
          stepO,
          `2H_{2}O → 2H_{2} ＋ O_{2} より H_{2}O は O_{2} の2倍：${plain(2 * nO)} mol × ${N} 人 ＝ ${plain(2 * nO * N)} mol`,
          `${plain(2 * nO * N)} × 18 ÷ 1000 ＝ ${eq(kg, a)} kg`,
        ],
        explanation: "O_{2} 1 mol をつくるのに H_{2}O は 2 mol 必要。人数をかけ忘れないこと。",
      };
    });
    // 生じる H2 の体積
    pool.push(() => {
      need(mode === "electro");
      const m3 = (2 * nO * VM) / 1000;
      const a = ans(m3, { unit: "m^{3}" });
      return {
        prompt: `乗組員1人が1日に消費する O_{2} を水の電気分解でつくるとき、同時に生じる H_{2} の体積は ${STD} で何 m^{3} か。1 m^{3} ＝ 1000 L とする。`,
        ...a,
        steps: [
          stepO,
          `H_{2} は O_{2} の2倍：${plain(2 * nO)} mol`,
          `${plain(2 * nO)} × 22.4 ＝ ${f3(2 * nO * VM)} L ＝ ${eq(m3, a)} m^{3}`,
        ],
        explanation: "水の電気分解では H_{2} と O_{2} が 2 : 1 の物質量の比（同温・同圧で体積の比）で生じる。",
      };
    });
    // 2つの反応の結合：反応(1)で除ける CO2 の割合
    pool.push(() => {
      need(mode === "electro");
      const pct = (nO / 2 / nC) * 100;
      const a = ans(pct, { unit: "％" });
      return {
        prompt: "乗組員が排出する CO_{2} のうち、反応(1)によって取り除かれるのは物質量で何％か。",
        ...a,
        steps: [
          stepO + `、${stepC}`,
          `電気分解で生じる H_{2} ＝ ${plain(2 * nO)} mol → 反応(1)より CO_{2} : H_{2} ＝ 1 : 4 → CO_{2} ＝ ${plain(nO / 2)} mol`,
          `${plain(nO / 2)} ÷ ${plain(nC)} × 100 ＝ ${eq(pct, a)} ％`,
        ],
        explanation:
          "水の電気分解（O_{2} の量 → H_{2} の量）と反応(1)（H_{2} の量 → CO_{2} の量）の2つの反応式をつなげて考える。H_{2} 4 mol で CO_{2} は 1 mol しか除けない。",
      };
    });
    // 生じる CH4
    pool.push(() => {
      need(mode === "electro");
      const L = (nO / 2) * VM;
      const a = ans(L, { unit: "L" });
      return {
        prompt: `乗組員1人あたり、反応(1)で1日に生じるメタン CH_{4} の体積は ${STD} で何 L か。`,
        ...a,
        steps: [
          stepO,
          `H_{2} ＝ ${plain(2 * nO)} mol → 反応(1)より CH_{4} は H_{2} の 1/4：${plain(nO / 2)} mol`,
          `${plain(nO / 2)} × 22.4 ＝ ${eq(L, a)} L`,
        ],
        explanation: "電気分解で生じた H_{2} の量が、反応(1)の進む量を決める。CO_{2} は H_{2} に対して十分にある。",
      };
    });
    // 吸収剤の比較
    pool.push(() => {
      const most = Math.random() < 0.6 ? "小さい" : "大きい";
      const list = [
        { s: "水酸化リチウム LiOH", m: 48 },
        { s: "水酸化ナトリウム NaOH", m: 80 },
        { s: "水酸化カリウム KOH", m: 112 },
        { s: "水酸化カルシウム Ca(OH)_{2}", m: 74 },
      ];
      const ans = list.reduce((a, b) => (most === "小さい" ? (b.m < a.m ? b : a) : b.m > a.m ? b : a));
      const q = textChoices(
        ans.s,
        list.filter((l) => l !== ans).map((l) => l.s),
      );
      return {
        prompt: `CO_{2} を吸収する物質として、次の4つを考える。それぞれ次の反応で CO_{2} を吸収するとき、CO_{2} 1 mol を吸収するのに必要な質量が最も${most}ものを選べ。${mode === "lioh" ? "" : "原子量は Li＝7.0 とする。"}
2LiOH ＋ CO_{2} → Li_{2}CO_{3} ＋ H_{2}O
2NaOH ＋ CO_{2} → Na_{2}CO_{3} ＋ H_{2}O
2KOH ＋ CO_{2} → K_{2}CO_{3} ＋ H_{2}O
Ca(OH)_{2} ＋ CO_{2} → CaCO_{3} ＋ H_{2}O`,
        ...q,
        steps: [
          "CO_{2} 1 mol あたりに必要な量：LiOH・NaOH・KOH は 2 mol、Ca(OH)_{2} は 1 mol",
          "LiOH 24×2 ＝ 48 g、NaOH 40×2 ＝ 80 g、KOH 56×2 ＝ 112 g、Ca(OH)_{2} 74×1 ＝ 74 g",
        ],
        explanation:
          "式量だけで比べず、CO_{2} 1 mol に対して何 mol 必要か（係数）もかける。Ca(OH)_{2} は式量は大きいが 1 mol で CO_{2} 1 mol を吸収できる。宇宙船では、軽い LiOH が使われる。",
      };
    });
    // 正誤
    pool.push(() => {
      const trues = [{ t: "CO_{2} は水に少し溶けて、弱い酸性を示す。", why: "CO_{2} は酸性酸化物で、水と反応して炭酸を生じる。" }];
      const falses = [];
      if (mode === "lioh") {
        trues.push(
          {
            t: "LiOH が CO_{2} を吸収する反応は、塩基と酸性酸化物の中和反応とみなせる。",
            why: "どの原子の酸化数も変化せず、塩と水が生じる。",
          },
          { t: "生じる Li_{2}CO_{3} は正塩である。", why: "Li_{2}CO_{3} には酸の H も塩基の OH も残っていない。" },
        );
        falses.push(
          { t: "LiOH が CO_{2} を吸収する反応で、Li の酸化数は増加する。", why: "Li は LiOH でも Li_{2}CO_{3} でも ＋1 で変化しない。" },
          { t: "LiOH 1 mol は、CO_{2} を 1 mol 吸収する。", why: "反応式より LiOH 2 mol で CO_{2} 1 mol を吸収する。" },
        );
      }
      if (mode === "perox") {
        trues.push(
          {
            t: `${P.f} と CO_{2} の反応では、${P.f} 中の O の一部は酸化され、一部は還元される。`,
            why: `O は ${P.ox} から、O_{2} では 0（増加）、炭酸塩では −2（減少）になる。`,
          },
          { t: `生じる ${P.f === "KO_{2}" ? "K_{2}CO_{3}" : "Na_{2}CO_{3}"} は正塩である。`, why: "酸の H も塩基の OH も残っていない。" },
        );
        falses.push(
          { t: `${P.f} と CO_{2} の反応で、C の酸化数は変化する。`, why: "C は CO_{2} でも炭酸塩でも ＋4 のまま。" },
          {
            t: `${P.f} と CO_{2} の反応で、吸収される CO_{2} と放出される O_{2} の物質量は等しい。`,
            why: `反応式より CO_{2} : O_{2} ＝ ${P.coef[1]} : ${P.coef[3]}。`,
          },
        );
      }
      if (mode === "electro") {
        trues.push(
          {
            t: "水の電気分解で生じる H_{2} と O_{2} の体積の比は、同温・同圧で 2 : 1 である。",
            why: "係数の比が物質量の比、つまり同温・同圧での体積の比。",
          },
          { t: "反応(1)で、CO_{2} は還元される。", why: "C の酸化数が ＋4 から −4 に減少する。" },
        );
        falses.push(
          { t: "反応(1)で、H_{2} は酸化剤としてはたらく。", why: "H の酸化数は 0 から ＋1 に増加するので、H_{2} は還元剤。" },
          {
            t: "水の電気分解で生じる H_{2} と O_{2} の質量の比は 2 : 1 である。",
            why: "物質量の比は 2 : 1 だが、質量の比は 2×2 : 32 ＝ 1 : 8。",
          },
          {
            t: "反応(1)で生じる H_{2}O の物質量は、反応した CO_{2} の物質量と等しい。",
            why: "反応式より CO_{2} 1 mol から H_{2}O は 2 mol 生じる。",
          },
        );
      }
      const s = seigo(trues, falses, "空気の再生に関わる物質や反応についての次の記述ア〜ウの正誤の組合せとして最も適当なものを選べ。");
      return {
        ...s,
        explanation:
          "酸化数が変化するかどうかで、酸化還元反応か（中和反応か）を判断する。過酸化物や超酸化物の O は −2 ではないことに注意。",
      };
    });
    return { title, lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 5. 硝酸の反応と発生する気体
// ====================================================================
const CUHNO3 = {
  dil: {
    acid: "希硝酸",
    gas: "NO",
    gasName: "一酸化窒素",
    full: "3Cu ＋ 8HNO_{3} → 3Cu(NO_{3})_{2} ＋ 2NO ＋ 4H_{2}O",
    letters: "aCu ＋ bHNO_{3} → cCu(NO_{3})_{2} ＋ dNO ＋ eH_{2}O（a〜e は係数）",
    coef: [3, 8, 3, 2, 4],
    wrongs: [
      [3, 8, 3, 2, 2],
      [1, 4, 1, 2, 2],
      [2, 6, 2, 2, 3],
      [3, 8, 3, 4, 4],
    ],
    g: 2 / 3, // Cu 1 mol あたりの気体
    h: 8 / 3, // Cu 1 mol あたりの HNO3
    frac: "1/4",
    gN: "＋2",
  },
  conc: {
    acid: "濃硝酸",
    gas: "NO_{2}",
    gasName: "二酸化窒素",
    full: "Cu ＋ 4HNO_{3} → Cu(NO_{3})_{2} ＋ 2NO_{2} ＋ 2H_{2}O",
    letters: "aCu ＋ bHNO_{3} → cCu(NO_{3})_{2} ＋ dNO_{2} ＋ eH_{2}O（a〜e は係数）",
    coef: [1, 4, 1, 2, 2],
    wrongs: [
      [1, 2, 1, 2, 1],
      [1, 4, 1, 1, 2],
      [2, 4, 2, 2, 2],
      [1, 6, 1, 4, 3],
    ],
    g: 2,
    h: 4,
    frac: "1/2",
    gN: "＋4",
  },
};
const FRACS = ["1/4", "1/3", "1/2", "2/3", "3/4"];
const BROWN = () => {
  const q = textChoices("光が当たると分解しやすいから", [
    "空気中の酸素と反応しやすいから",
    "ガラスの成分を溶かすから",
    "空気中の二酸化炭素を吸収しやすいから",
    "空気中の水蒸気を吸収して濃度が大きくなるから",
  ]);
  return {
    prompt: "硝酸は、ふつう褐色のびんに入れて保存する。その理由として最も適当なものを選べ。",
    ...q,
    steps: ["硝酸は光や熱で分解する：4HNO_{3} → 4NO_{2} ＋ O_{2} ＋ 2H_{2}O", "褐色のびんは光を通しにくい"],
    explanation:
      "ガラスを溶かすのはフッ化水素酸、CO_{2} を吸収しやすいのは NaOH などの塩基。硝酸は光で分解して NO_{2} を生じ、黄色っぽくなる。",
  };
};

const nitric = {
  id: "nitric-acid-gas",
  name: "硝酸の反応と発生する気体",
  gen() {
    const mode = pick(["dil", "conc", "compare", "decomp"]);
    const blank = mode !== "compare" && Math.random() < 0.5;
    const pool = [];
    const NC = [0.005, 0.0075, 0.01, 0.015, 0.02, 0.025, 0.03];
    let lead;
    let title;
    if (mode === "dil" || mode === "conc") {
      const R = CUHNO3[mode];
      const nCu = pick(NC);
      const w = clean(nCu * 64);
      const nG = nCu * R.g;
      const vol = nG * VM * 1000;
      title = `銅と${R.acid}の反応`;
      lead = `銅 Cu と${R.acid}の反応で発生する気体の量を調べるため、次の実験を行った。
銅片 ${s3(w)} g を三角フラスコに入れ、十分な量の${R.acid}を加えたところ、銅片はすべて溶けて溶液は青色になり、${mode === "dil" ? "無色" : "赤褐色"}の気体が発生した。発生した気体は、適切な方法で集めた。この反応は次の化学反応式で表される。
${blank ? R.letters : R.full}
気体の体積は ${STD} での値とし、${mode === "conc" ? "NO_{2} はすべて NO_{2} の分子として存在するものとする。" : "集めた気体は NO だけとする。"}`;
      const stepCu = `Cu ＝ ${s3(w)} g ÷ 64 g/mol ＝ ${sciStr(nCu, 3)} mol`;
      pool.push(() => {
        need(blank);
        const q = coefChoices(R.coef, R.wrongs);
        return {
          prompt: "化学反応式の係数 a〜e の組合せとして正しいものを選べ。",
          ...q,
          steps:
            mode === "dil"
              ? [
                  "電子の数をそろえる：Cu → Cu^{2+} ＋ 2e^{-}、HNO_{3} ＋ 3H^{+} ＋ 3e^{-} → NO ＋ 2H_{2}O",
                  "Cu 3 個（6e^{-}）と NO 2 個 → Cu(NO_{3})_{2} 3 個に NO_{3}^{-} 6 個 → HNO_{3} は 2 ＋ 6 ＝ 8、H_{2}O は 4",
                ]
              : [
                  "電子の数をそろえる：Cu → Cu^{2+} ＋ 2e^{-}、HNO_{3} ＋ H^{+} ＋ e^{-} → NO_{2} ＋ H_{2}O",
                  "Cu 1 個（2e^{-}）と NO_{2} 2 個 → Cu(NO_{3})_{2} に NO_{3}^{-} 2 個 → HNO_{3} は 2 ＋ 2 ＝ 4、H_{2}O は 2",
                ],
          explanation:
            "半反応式で電子の数をそろえて足すと確実。HNO_{3} は、酸化剤として気体になる分と、Cu(NO_{3})_{2} の NO_{3}^{-} になる分の両方に使われる。",
        };
      });
      pool.push(() => {
        const a = ans(vol, { unit: "mL" });
        return {
          prompt: `発生した${R.gasName} ${R.gas} の体積は何 mL か。`,
          ...a,
          steps: [
            stepCu,
            `反応式より Cu : ${R.gas} ＝ ${R.coef[0]} : ${R.coef[3]} → ${R.gas} ＝ ${sciStr(nG, 3)} mol`,
            `${sciStr(nG, 3)} × 22.4 × 1000 ＝ ${eq(vol, a)} mL`,
          ],
          explanation: `Cu と ${R.gas} の係数の比 ${R.coef[0]} : ${R.coef[3]} を使う。${mode === "dil" ? "HNO_{3} の係数 8 と比べないこと。" : "Cu 1 mol から NO_{2} は 2 mol 発生する。"}`,
        };
      });
      pool.push(() => {
        const n = nCu * R.h;
        const a = ans(n, { unit: "mol" });
        return {
          prompt: "この反応で消費された HNO_{3} は何 mol か。",
          ...a,
          steps: [
            stepCu,
            `反応式より Cu : HNO_{3} ＝ ${R.coef[0]} : ${R.coef[1]}`,
            `${sciStr(nCu, 3)} × ${R.coef[1]}/${R.coef[0]} ＝ ${eq(n, a)} mol`,
          ],
          explanation:
            "消費された HNO_{3} には、気体になった分（酸化剤）と、Cu(NO_{3})_{2} の NO_{3}^{-} として残った分（酸としてはたらいた分）の両方が含まれる。",
        };
      });
      pool.push(() => {
        const q = textChoices(
          R.frac,
          FRACS.filter((f) => f !== R.frac),
        );
        return {
          prompt:
            "この反応で消費された HNO_{3} のうち、酸化剤としてはたらいた（N の酸化数が変化した）ものの物質量の割合として最も適当なものを選べ。",
          ...q,
          steps: [
            `反応式より、HNO_{3} ${R.coef[1]} 個のうち ${R.gas} になるのは ${R.coef[3]} 個`,
            `残りの ${R.coef[1] - R.coef[3]} 個は Cu(NO_{3})_{2} の NO_{3}^{-}（N は ＋5 のまま）→ ${R.coef[3]}/${R.coef[1]} ＝ ${R.frac}`,
          ],
          explanation:
            "N の酸化数が変わるのは気体になった HNO_{3} だけ。NO_{3}^{-} として塩に残った分は酸としてはたらいただけで、酸化数は ＋5 のまま。",
        };
      });
      pool.push(() => {
        const ok = `HNO_{3}：＋5、${R.gas}：${R.gN}`;
        const q = textChoices(
          ok,
          ["＋5", "＋3", "＋6", "−3"]
            .flatMap((h) => ["＋2", "＋4", "−2", "0"].map((g) => `HNO_{3}：${h}、${R.gas}：${g}`))
            .filter((s) => s !== ok),
        );
        return {
          prompt: `HNO_{3} と、発生した ${R.gas} について、それぞれに含まれる N 原子の酸化数の組合せとして正しいものを選べ。`,
          ...q,
          steps: [
            "HNO_{3}：(＋1) ＋ x ＋ (−2)×3 ＝ 0 → x ＝ ＋5",
            mode === "dil" ? "NO：x ＋ (−2) ＝ 0 → x ＝ ＋2" : "NO_{2}：x ＋ (−2)×2 ＝ 0 → x ＝ ＋4",
          ],
          explanation:
            "化合物中の H は ＋1、O は −2 として、全体で 0 になるように求める。N の酸化数が減少しているので、HNO_{3} は酸化剤としてはたらいている。",
        };
      });
      pool.push(() => {
        const m = nCu * 188;
        const a = ans(m, { unit: "g" });
        return {
          prompt:
            "反応後の溶液を加熱して水と残った硝酸を蒸発させると、硝酸銅(Ⅱ) Cu(NO_{3})_{2}（式量 188）が得られた。得られた Cu(NO_{3})_{2} は何 g か。水和水は考えないものとする。",
          ...a,
          steps: [stepCu, "Cu 原子は保存される → Cu(NO_{3})_{2} も同じ物質量", `${sciStr(nCu, 3)} × 188 ＝ ${eq(m, a)} g`],
          explanation:
            "銅はすべて Cu(NO_{3})_{2} になるので、Cu と Cu(NO_{3})_{2} の物質量は等しい。反応式の係数を見ても Cu : Cu(NO_{3})_{2} ＝ 1 : 1。",
        };
      });
      pool.push(BROWN);
      pool.push(() => {
        const toConc = mode === "dil";
        const k1 = (R.g / 64) * VM * 1000; // mL/g
        const r = toConc ? 3 : 1 / 3;
        const ratios = toConc ? [3, 1, 1 / 3, 1.5] : [1 / 3, 1, 3, 2 / 3];
        const X = { label: "銅の質量（g）", min: 0, max: 2, step: 0.5 };
        const Y = { label: "気体の体積（mL）", ...axis(2 * k1 * Math.max(...ratios), 1.05) };
        const pt = (k) => [
          [0, 0],
          [2, clean(Number((2 * k1 * k).toPrecision(4)))],
        ];
        const g = (k) => mini(X, Y, [ln(pt(1), true), ln(pt(k))]);
        const other = CUHNO3[toConc ? "conc" : "dil"];
        return {
          prompt: `${R.acid}のかわりに十分な量の${other.acid}を用いて、銅の質量を変えて同様の実験を行い、発生した気体の体積を測定した。銅の質量と発生した気体の体積の関係を、${R.acid}の場合を破線（灰色）、${other.acid}の場合を実線で表したグラフとして最も適当なものを選べ。ただし、${other.acid}の反応は「${other.full}」で表されるものとする。`,
          ...graphChoices(g(r), ratios.slice(1).map(g)),
          steps: [
            `Cu 1 mol あたりの気体：${R.acid}では ${R.gas} ${mode === "dil" ? "2/3" : "2"} mol、${other.acid}では ${other.gas} ${toConc ? "2" : "2/3"} mol`,
            `→ ${other.acid}の直線の傾きは${R.acid}の ${toConc ? "3倍" : "1/3"}`,
          ],
          explanation:
            "同じ質量の銅でも、濃硝酸（NO_{2}）と希硝酸（NO）では発生する気体の物質量が 3 : 1 になる。銅が少ないほど気体も少ないので、どちらも原点を通る直線。",
        };
      });
      pool.push(() => {
        const trues = [
          { t: "NO は水に溶けにくいので、水上置換で集めることができる。", why: "NO は水に溶けにくい無色の気体。" },
          {
            t: "銅は塩酸や希硫酸には溶けないが、硝酸には溶ける。",
            why: "Cu は H_{2} よりイオン化傾向が小さいが、酸化力の強い硝酸には溶ける。",
          },
          { t: "反応後の溶液が青色を示すのは、Cu^{2+} を含むためである。", why: "Cu^{2+} を含む水溶液は青色。" },
        ];
        const falses = [
          {
            t: "NO_{2} は水に溶けにくいので、水上置換で集めるのがよい。",
            why: "NO_{2} は水によく溶けて反応するので、水上置換では集められない（下方置換で集める）。",
          },
          { t: "この反応で、HNO_{3} は還元剤としてはたらいている。", why: "N の酸化数が減少しているので、HNO_{3} は酸化剤。" },
          {
            t: "同じ質量の銅を反応させると、希硝酸と濃硝酸とで発生する気体の物質量は等しい。",
            why: "Cu 1 mol から、希硝酸では NO が 2/3 mol、濃硝酸では NO_{2} が 2 mol 発生する。",
          },
          { t: "この反応で、Cu の酸化数は ＋2 から 0 に変化する。", why: "Cu は単体（0）から Cu^{2+}（＋2）に変化し、酸化される。" },
        ];
        const s = seigo(trues, falses, "銅と硝酸の反応に関する次の記述ア〜ウの正誤の組合せとして最も適当なものを選べ。");
        return {
          ...s,
          explanation:
            "気体の集め方は水への溶けやすさで決まる（NO は水上置換、NO_{2} は下方置換）。硝酸は酸化剤として、H_{2} よりイオン化傾向の小さい銅も溶かす。",
        };
      });
    } else if (mode === "compare") {
      const n1 = pick(NC);
      const n2 = pick(NC.filter((v) => v !== n1));
      const w1 = clean(n1 * 64);
      const w2 = clean(n2 * 64);
      const v1 = n1 * 2 * VM * 1000;
      const v2 = n2 * (2 / 3) * VM * 1000;
      title = "銅と濃硝酸・希硝酸の反応の比較";
      lead = `銅と硝酸の反応で発生する気体の量を比べるため、次の実験を行った。気体の体積は ${STD} での値とし、NO_{2} はすべて NO_{2} の分子として存在するものとする。
実験Ⅰ　銅片 ${s3(w1)} g に十分な量の濃硝酸を加えると、銅片はすべて溶けて、赤褐色の気体 NO_{2} が発生した。
Cu ＋ 4HNO_{3} → Cu(NO_{3})_{2} ＋ 2NO_{2} ＋ 2H_{2}O
実験Ⅱ　銅片 ${s3(w2)} g に十分な量の希硝酸を加えると、銅片はすべて溶けて、無色の気体 NO が発生した。
3Cu ＋ 8HNO_{3} → 3Cu(NO_{3})_{2} ＋ 2NO ＋ 4H_{2}O`;
      pool.push(() => {
        const first = Math.random() < 0.5;
        const vol = first ? v1 : v2;
        const a = ans(vol, { unit: "mL" });
        return {
          prompt: `実験${first ? "Ⅰ" : "Ⅱ"}で発生した${first ? " NO_{2}" : " NO"} の体積は何 mL か。`,
          ...a,
          steps: first
            ? [
                `Cu ＝ ${s3(w1)} ÷ 64 ＝ ${sciStr(n1, 3)} mol → NO_{2} はその2倍 ${sciStr(n1 * 2, 3)} mol`,
                `${sciStr(n1 * 2, 3)} × 22.4 × 1000 ＝ ${eq(vol, a)} mL`,
              ]
            : [
                `Cu ＝ ${s3(w2)} ÷ 64 ＝ ${sciStr(n2, 3)} mol → NO はその 2/3 倍 ${sciStr((n2 * 2) / 3, 3)} mol`,
                `${sciStr((n2 * 2) / 3, 3)} × 22.4 × 1000 ＝ ${eq(vol, a)} mL`,
              ],
          explanation: "Cu と気体の係数の比を使う（濃硝酸 1 : 2、希硝酸 3 : 2）。",
        };
      });
      pool.push(() => {
        const r = v2 / v1;
        const a = ans(r, { unit: "倍" });
        return {
          prompt: "実験Ⅱで発生した NO の体積は、実験Ⅰで発生した NO_{2} の体積の何倍か。",
          ...a,
          steps: [
            `実験Ⅰ：NO_{2} ＝ ${sciStr(n1, 3)} × 2 ＝ ${sciStr(n1 * 2, 3)} mol`,
            `実験Ⅱ：NO ＝ ${sciStr(n2, 3)} × 2/3 ＝ ${sciStr((n2 * 2) / 3, 3)} mol`,
            `同温・同圧では体積の比 ＝ 物質量の比 → ${eq(r, a)} 倍`,
          ],
          explanation:
            "2つの実験それぞれで気体の物質量を求めて比べる。同じ質量の銅なら NO は NO_{2} の 1/3 になるが、ここでは銅の質量も違うことに注意。",
        };
      });
      pool.push(() => {
        const n = n1 * 4 + (n2 * 8) / 3;
        const a = ans(n, { unit: "mol" });
        return {
          prompt: "実験Ⅰと実験Ⅱで消費された HNO_{3} の物質量の合計は何 mol か。",
          ...a,
          steps: [
            `実験Ⅰ：Cu ${sciStr(n1, 3)} mol × 4 ＝ ${sciStr(n1 * 4, 3)} mol`,
            `実験Ⅱ：Cu ${sciStr(n2, 3)} mol × 8/3 ＝ ${sciStr((n2 * 8) / 3, 3)} mol`,
            `合計 ＝ ${eq(n, a)} mol`,
          ],
          explanation: "反応式の Cu と HNO_{3} の係数の比（1 : 4 と 3 : 8）をそれぞれの実験に使う。",
        };
      });
      pool.push(() => {
        const q = textChoices("NO_{2}：＋4、NO：＋2", [
          "NO_{2}：＋2、NO：＋4",
          "NO_{2}：＋4、NO：＋1",
          "NO_{2}：−4、NO：−2",
          "NO_{2}：＋2、NO：＋1",
          "NO_{2}：＋5、NO：＋2",
        ]);
        return {
          prompt: "実験Ⅰと実験Ⅱで発生した気体に含まれる N 原子の酸化数の組合せとして正しいものを選べ。",
          ...q,
          steps: ["NO_{2}：x ＋ (−2)×2 ＝ 0 → ＋4", "NO：x ＋ (−2) ＝ 0 → ＋2（HNO_{3} の N は ＋5）"],
          explanation:
            "希硝酸のほうが N の酸化数が大きく減少する（＋5 → ＋2）。そのため、Cu 1 mol あたりに生じる気体の物質量は希硝酸のほうが少ない。",
        };
      });
      pool.push(() => {
        const q = textChoices(
          "1/2",
          FRACS.filter((f) => f !== "1/2"),
        );
        return {
          prompt:
            "実験Ⅰで消費された HNO_{3} のうち、酸化剤としてはたらいた（N の酸化数が変化した）ものの物質量の割合として最も適当なものを選べ。",
          ...q,
          steps: ["HNO_{3} 4 個のうち NO_{2} になるのは 2 個", "残りの 2 個は Cu(NO_{3})_{2} の NO_{3}^{-}（N は ＋5 のまま）→ 2/4 ＝ 1/2"],
          explanation: "気体になった HNO_{3} だけが還元されている。Cu(NO_{3})_{2} の NO_{3}^{-} として残った分は酸としてはたらいただけ。",
        };
      });
      pool.push(BROWN);
      pool.push(() => {
        const trues = [
          { t: "実験Ⅱで発生した気体は、水上置換で集めることができる。", why: "NO は水に溶けにくい。" },
          { t: "実験Ⅰ、実験Ⅱのどちらでも、銅は酸化されている。", why: "Cu の酸化数は 0 から ＋2 に増加する。" },
          {
            t: "同じ質量の銅を反応させると、実験Ⅰの方法のほうが多くの物質量の気体が発生する。",
            why: "Cu 1 mol あたり NO_{2} 2 mol と NO 2/3 mol。",
          },
        ];
        const falses = [
          { t: "実験Ⅰで発生した気体は、水上置換で集めるのがよい。", why: "NO_{2} は水によく溶けて反応するので、下方置換で集める。" },
          {
            t: "実験Ⅰ、実験Ⅱのどちらでも、HNO_{3} は還元剤としてはたらいている。",
            why: "N の酸化数が減少しているので、HNO_{3} は酸化剤。",
          },
          {
            t: "同じ質量の銅を溶かすのに必要な HNO_{3} の物質量は、実験Ⅱの方法のほうが多い。",
            why: "Cu 1 mol あたり、実験Ⅰは 4 mol、実験Ⅱは 8/3 mol で、実験Ⅰのほうが多い。",
          },
        ];
        const s = seigo(trues, falses, "実験Ⅰ・Ⅱに関する次の記述ア〜ウの正誤の組合せとして最も適当なものを選べ。");
        return {
          ...s,
          explanation: "2つの反応式の係数を比べると、気体の量・必要な硝酸の量の違いがわかる。気体の集め方は水への溶けやすさで決まる。",
        };
      });
    } else {
      const ac = pick([
        { p: 60, d: 1.37 },
        { p: 62, d: 1.38 },
        { p: 65, d: 1.39 },
        { p: 68, d: 1.41 },
      ]);
      const Vn = pick([5, 10, 20]);
      const nHNO3 = (Vn * ac.d * ac.p) / 100 / 63;
      const Vg = Number((((nHNO3 * rnd(0.008, 0.03) * 5) / 4) * VM * 1000).toPrecision(3));
      need(Vg >= 30 && Vg <= 300);
      const nG = Vg / 22400;
      const nNO2 = (nG * 4) / 5;
      const nO2 = nG / 5;
      title = "硝酸の分解と発生する気体";
      lead = `濃硝酸（HNO_{3} の質量パーセント濃度 ${ac.p}％、密度 ${ac.d.toFixed(2)} g/cm^{3}）${s3(Vn)} mL を無色透明のガラス容器に入れて密閉し、日光の当たる窓辺にしばらく置いたところ、溶液がうすい黄色を帯び、容器内に気体がたまった。この気体を集めて調べると、二酸化窒素 NO_{2} と酸素 O_{2} の混合気体で、その体積は ${STD} で ${giv(Vg)} mL であった。
HNO_{3} は次の反応で分解したものとする。また、NO_{2} はすべて NO_{2} の分子として存在し、液には溶けていないものとする。
${blank ? "aHNO_{3} → bNO_{2} ＋ cO_{2} ＋ dH_{2}O（a〜d は係数）" : "4HNO_{3} → 4NO_{2} ＋ O_{2} ＋ 2H_{2}O"}
HNO_{3} の分子量は 63 とする。`;
      const stepG = `混合気体 ＝ ${giv(Vg)} mL ÷ 22400 mL/mol ＝ ${sciStr(nG, 3)} mol（NO_{2} : O_{2} ＝ 4 : 1）`;
      pool.push(() => {
        need(blank);
        const q = coefChoices(
          [4, 4, 1, 2],
          [
            [2, 2, 1, 1],
            [4, 4, 2, 2],
            [2, 2, 1, 2],
            [4, 2, 1, 2],
          ],
        );
        return {
          prompt: "HNO_{3} の分解を表す化学反応式の係数 a〜d の組合せとして正しいものを選べ。",
          ...q,
          steps: [
            "N をそろえる：a ＝ b、H をそろえる：a ＝ 2d",
            "O を数える：3a ＝ 2b ＋ 2c ＋ d → a ＝ 4 とすると b ＝ 4、d ＝ 2、12 ＝ 8 ＋ 2c ＋ 2 → c ＝ 1",
          ],
          explanation: "N と H から a・b・d の関係を決め、最後に O で c を決める。係数は最も簡単な整数の比にする。",
        };
      });
      pool.push(() => {
        const v = Vg / 5;
        const a = ans(v, { unit: "mL" });
        return {
          prompt: "集めた混合気体に含まれる O_{2} の体積は、何 mL か。",
          ...a,
          steps: [
            "反応式より NO_{2} : O_{2} ＝ 4 : 1（物質量の比 ＝ 同温・同圧での体積の比）",
            `O_{2} ＝ ${giv(Vg)} × 1/5 ＝ ${eq(v, a)} mL`,
          ],
          explanation: "混合気体全体のうち O_{2} は 1/(4＋1) ＝ 1/5。1/4 としないこと。",
        };
      });
      pool.push(() => {
        const a = ans(nNO2, { unit: "mol" });
        return {
          prompt: "分解した HNO_{3} の物質量は何 mol か。",
          ...a,
          steps: [
            stepG,
            `NO_{2} ＝ ${sciStr(nG, 3)} × 4/5 ＝ ${sciStr(nNO2, 3)} mol`,
            `反応式より HNO_{3} : NO_{2} ＝ 1 : 1 → ${eq(nNO2, a)} mol`,
          ],
          explanation: "混合気体の物質量のうち 4/5 が NO_{2}。HNO_{3} と NO_{2} は同じ物質量。",
        };
      });
      pool.push(() => {
        const pct = (nNO2 / nHNO3) * 100;
        const a = ans(pct, { unit: "％" });
        return {
          prompt: "容器に入れた HNO_{3} のうち、分解したのは物質量で何％か。",
          ...a,
          steps: [
            `はじめの HNO_{3} ＝ ${s3(Vn)} × ${ac.d.toFixed(2)} × ${ac.p}/100 ＝ ${f3((Vn * ac.d * ac.p) / 100)} g ÷ 63 ＝ ${f3(nHNO3)} mol`,
            `分解した HNO_{3} ＝ 混合気体 ${sciStr(nG, 3)} mol × 4/5 ＝ ${sciStr(nNO2, 3)} mol`,
            `${sciStr(nNO2, 3)} ÷ ${f3(nHNO3)} × 100 ＝ ${eq(pct, a)} ％`,
          ],
          explanation:
            "はじめの HNO_{3} の物質量は「体積 × 密度 × 質量パーセント濃度 ÷ 分子量」。分解した量は気体から求める（2つの情報を組み合わせる）。",
        };
      });
      pool.push(() => {
        const mg = (nNO2 * 46 + nO2 * 32) * 1000;
        const a = ans(mg, { unit: "mg" });
        return {
          prompt: "集めた混合気体の質量は何 mg か。",
          ...a,
          steps: [
            stepG,
            `NO_{2} ＝ ${sciStr(nNO2, 3)} mol × 46、O_{2} ＝ ${sciStr(nO2, 3)} mol × 32`,
            `(${f3(nNO2 * 46 * 1000)} ＋ ${f3(nO2 * 32 * 1000)}) mg ＝ ${eq(mg, a)} mg`,
          ],
          explanation: "それぞれの気体の物質量にモル質量をかけて足す。混合気体全体を NO_{2} だけとみなさないこと。",
        };
      });
      pool.push(() => {
        const ok = "N：＋5 → ＋4、O：−2 → 0";
        const q = textChoices(ok, [
          "N：＋5 → ＋4、O：変化しない",
          "N：＋3 → ＋4、O：−2 → 0",
          "N：＋5 → ＋2、O：0 → −2",
          "N：変化しない、O：−2 → 0",
          "N：＋4 → ＋5、O：0 → −2",
        ]);
        return {
          prompt: "HNO_{3} の分解で、酸化数が変化する原子とその変化の組合せとして正しいものを選べ。",
          ...q,
          steps: ["N：HNO_{3} で ＋5、NO_{2} で ＋4（減少）", "O：HNO_{3} の一部の O（−2）が O_{2}（0）になる（増加）。H は ＋1 のまま"],
          explanation: "1種類の物質の中で、N は還元され、O の一部は酸化されている。単体の O_{2} の酸化数は 0。",
        };
      });
      pool.push(() => {
        const trues = [
          { t: "硝酸は光で分解しやすいので、褐色のびんに入れて保存する。", why: "褐色のびんは光を通しにくい。" },
          { t: "同温・同圧で、集めた混合気体中の NO_{2} の体積は O_{2} の体積の4倍である。", why: "反応式の係数の比 4 : 1 が体積の比。" },
          { t: "生じた O_{2} は、HNO_{3} 中の O 原子が酸化されてできたものである。", why: "O の酸化数が −2 から 0 に増加している。" },
        ];
        const falses = [
          { t: "発生した NO_{2} は無色の気体である。", why: "NO_{2} は赤褐色の気体。無色なのは NO。" },
          { t: "集めた混合気体中の NO_{2} と O_{2} の物質量の比は 1 : 4 である。", why: "係数の比より NO_{2} : O_{2} ＝ 4 : 1。" },
          { t: "この分解反応では、どの原子の酸化数も変化しない。", why: "N は ＋5 → ＋4、O の一部は −2 → 0 に変化する酸化還元反応。" },
        ];
        const s = seigo(trues, falses, "この実験に関する次の記述ア〜ウの正誤の組合せとして最も適当なものを選べ。");
        return {
          ...s,
          explanation: "硝酸は光や熱で分解して NO_{2} と O_{2} を生じる。NO_{2}（赤褐色）と NO（無色）の色の違いも確認しておくこと。",
        };
      });
    }
    return { title, lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 6. イオン結晶の溶解と濃度（溶解度の表・冷却による再結晶）
// ====================================================================
const TEMPS = [0, 20, 40, 60, 80];
const SOL = {
  KNO3: {
    f: "KNO_{3}",
    name: "硝酸カリウム",
    M: 101,
    ions: 2,
    ratio: "1 : 1",
    s: [13, 32, 64, 109, 169],
    d20: 1.16,
    Mstep: "39 ＋ 14 ＋ 16×3 ＝ 101",
  },
  KCl: {
    f: "KCl",
    name: "塩化カリウム",
    M: 74.5,
    ions: 2,
    ratio: "1 : 1",
    s: [28, 34, 40, 46, 51],
    d20: 1.17,
    Mstep: "39 ＋ 35.5 ＝ 74.5",
  },
  NaCl: {
    f: "NaCl",
    name: "塩化ナトリウム",
    M: 58.5,
    ions: 2,
    ratio: "1 : 1",
    s: [36, 36, 36, 37, 38],
    d20: 1.2,
    Mstep: "23 ＋ 35.5 ＝ 58.5",
  },
  NH4Cl: {
    f: "NH_{4}Cl",
    name: "塩化アンモニウム",
    M: 53.5,
    ions: 2,
    ratio: "1 : 1",
    s: [29, 37, 46, 55, 66],
    d20: 1.08,
    Mstep: "14 ＋ 1.0×4 ＋ 35.5 ＝ 53.5",
  },
  K2SO4: {
    f: "K_{2}SO_{4}",
    name: "硫酸カリウム",
    M: 174,
    ions: 3,
    ratio: "2 : 1",
    s: [7.4, 11, 15, 18, 21],
    d20: 1.08,
    Mstep: "39×2 ＋ 32 ＋ 16×4 ＝ 174",
  },
};
const sol = (X, T) => X.s[TEMPS.indexOf(T)];
function solTable(list) {
  return `表　水 100 g に溶ける溶質の最大の質量（g）
| 物質 | ${TEMPS.map((t) => `${t}℃`).join(" | ")} |
${list.map((X) => `| ${X.f} | ${X.s.map((v) => plain(v)).join(" | ")} |`).join("\n")}`;
}

const ionicSol = {
  id: "ionic-crystal-solubility",
  name: "イオン結晶の溶解と濃度",
  gen() {
    const mode = pick(["sat", "dissolve", "dissolve", "mix"]);
    let main;
    let lead;
    let title;
    const pool = [];
    if (mode === "mix") main = SOL.KNO3;
    else if (mode === "sat") main = SOL[pick(["KNO3", "KCl", "NH4Cl", "K2SO4"])];
    else main = SOL[pick(["KNO3", "NH4Cl", "KCl"])];
    const others = shuffle(Object.values(SOL).filter((X) => X !== main && !(mode === "mix" && X === SOL.NaCl)));
    const list = mode === "mix" ? [main, SOL.NaCl, ...others.slice(0, 2)] : [main, ...others.slice(0, 3)];
    const table = solTable(list);
    const sMain = (T) => sol(main, T);

    if (mode === "sat") {
      const T = pick([60, 80]);
      const T2 = pick([0, 20]);
      const ks = [0.5, 1, 1.5, 2, 2.5, 3].filter((kk) => {
        const ms = clean(kk * (100 + sMain(T)));
        return fits3(ms) && ms >= 50 && ms <= 500;
      });
      need(ks.length > 0);
      const k = pick(ks);
      const msat = clean(k * (100 + sMain(T)));
      const water = 100 * k;
      const solute = k * sMain(T);
      title = `${main.name}の飽和水溶液の冷却`;
      lead = `${T}℃ で${main.name}（${main.f}）の飽和水溶液 ${s3(msat)} g をつくった。この水溶液を ${T2}℃ まで冷却すると結晶が析出したので、ろ過して結晶とろ液に分けた。析出した結晶は水を含まないものとする。${T2 === 20 ? `20℃ における ${main.f} の飽和水溶液の密度は ${main.d20.toFixed(2)} g/cm^{3} とする。` : ""}

${table}`;
      const stepSplit = `${T}℃ の飽和水溶液 ${plain(100 + sMain(T))} g 中に ${main.f} ${plain(sMain(T))} g → ${s3(msat)} g（${k === 1 ? "そのまま" : `その ${plain(k)} 倍`}）では ${main.f} ${f3(solute)} g、水 ${f3(water)} g`;
      pool.push(() => {
        const pct = (sMain(T) / (100 + sMain(T))) * 100;
        const a = ans(pct, { unit: "％" });
        return {
          prompt: `${T}℃ における ${main.f} の飽和水溶液の質量パーセント濃度は何％か。`,
          ...a,
          steps: [
            `${T}℃ では水 100 g に ${plain(sMain(T))} g まで溶ける → 飽和水溶液 ${plain(100 + sMain(T))} g`,
            `${plain(sMain(T))} ÷ ${plain(100 + sMain(T))} × 100 ＝ ${eq(pct, a)} ％`,
          ],
          explanation: "分母は水 100 g ではなく、水溶液全体（水 ＋ 溶質）の質量。",
        };
      });
      pool.push(() => {
        const c = k * (sMain(T) - sMain(T2));
        const a = ans(c, { unit: "g" });
        return {
          prompt: `${T2}℃ まで冷却したときに析出した ${main.f} の結晶は何 g か。`,
          ...a,
          steps: [
            stepSplit,
            `${T2}℃ で水 ${f3(water)} g に溶けるのは ${plain(sMain(T2))} × ${f3(water)}/100 ＝ ${f3(k * sMain(T2))} g`,
            `析出量 ＝ ${f3(solute)} − ${f3(k * sMain(T2))} ＝ ${eq(c, a)} g`,
          ],
          explanation:
            "水の質量は冷却しても変わらない。まず飽和水溶液を溶質と水に分け、低温で水に溶けきれなくなった分が結晶になる。溶解度の差をそのまま答えないこと。",
        };
      });
      pool.push(() => {
        need(T2 === 20);
        const c = ((sMain(20) / (100 + sMain(20))) * main.d20 * 1000) / main.M;
        const a = ans(c, { unit: "mol/L" });
        return {
          prompt: `ろ過して得たろ液の ${main.f} のモル濃度は何 mol/L か。`,
          ...a,
          steps: [
            "結晶が析出したあとのろ液は、20℃ の飽和水溶液",
            `1 L（${giv(main.d20 * 1000)} g）中の ${main.f} ＝ ${giv(main.d20 * 1000)} × ${plain(sMain(20))}/${plain(100 + sMain(20))} ＝ ${f3((main.d20 * 1000 * sMain(20)) / (100 + sMain(20)))} g`,
            `式量 ${main.Mstep} → ${f3((main.d20 * 1000 * sMain(20)) / (100 + sMain(20)))} ÷ ${plain(main.M)} ＝ ${eq(c, a)} mol/L`,
          ],
          explanation:
            "結晶が出ている（または出た直後の）水溶液は、その温度での飽和水溶液。密度から 1 L の質量を出し、溶質の質量 → 物質量 と直す。",
        };
      });
      pool.push(() => {
        const n = (solute / main.M) * main.ions;
        const a = ans(n, { unit: "mol" });
        return {
          prompt: `はじめにつくった ${T}℃ の飽和水溶液 ${s3(msat)} g 中に含まれる、陽イオンと陰イオンの物質量の合計は何 mol か。`,
          ...a,
          steps: [
            stepSplit,
            `式量 ${main.Mstep} → ${f3(solute)} ÷ ${plain(main.M)} ＝ ${f3(solute / main.M)} mol`,
            `${main.f} 1 mol からイオンは ${main.ions} mol → ${eq(n, a)} mol`,
          ],
          explanation: `${main.f} は水中で ${main.ions === 3 ? "2K^{+} ＋ SO_{4}^{2-}" : "陽イオン1個と陰イオン1個"} に電離する。組成式 1 mol から生じるイオンの数をかける。`,
        };
      });
    } else if (mode === "dissolve") {
      const W = pick([50, 100, 200]);
      const Ts = pick([20, 40, 60]);
      const w = clean((sMain(Ts) * W) / 100);
      need(fits3(w));
      const T2 = pick(TEMPS.filter((t) => t < Ts));
      const talk = Math.random() < 0.5;
      title = `${main.name}水溶液の冷却と再結晶`;
      if (talk) {
        lead = `${main.name}（${main.f}）の水溶液を冷却する実験について、先生と生徒が次のような会話をした。
生徒「${main.f} を ${s3(w)} g はかり取って、水 ${s3(W)} g に入れて 80℃ まで温めたら、全部溶けました。容量 ${W >= 200 ? 500 : 300} mL のビーカーを使っています。」
先生「では、ゆっくり冷やしていくとどうなるか、表の値を使って考えてみましょう。」
生徒「冷やしていくと、ある温度で結晶が出はじめました。そのまま ${T2 === 0 ? "氷水で 0℃" : `${T2}℃`} まで冷やすと、結晶がさらに増えました。」
先生「析出した結晶は水を含まないものとして考えましょう。水の蒸発も無視してかまいません。」

${table}`;
      } else {
        lead = `${main.name}（${main.f}）${s3(w)} g を水 ${s3(W)} g に加え、80℃ に加熱してすべて溶かした。この水溶液をゆっくり冷却していくと、ある温度で結晶が析出しはじめた。さらに ${T2}℃ まで冷却した。析出した結晶は水を含まないものとし、水の蒸発は無視できるものとする。

${table}`;
      }
      const per100 = clean((w * 100) / W);
      const st0 = W === 100 ? `水 100 g に ${s3(w)} g 溶けている` : `水 100 g あたりに直すと ${s3(w)} × 100/${s3(W)} ＝ ${plain(per100)} g`;
      pool.push(() => {
        const q = textChoices(
          `${Ts}℃`,
          TEMPS.filter((t) => t !== Ts).map((t) => `${t}℃`),
        );
        return {
          prompt: "結晶が析出しはじめる温度として最も適当なものを選べ。",
          ...q,
          steps: [st0, `表で ${main.f} の溶解度が ${plain(per100)} g になるのは ${Ts}℃ → この温度で飽和に達する`],
          explanation:
            "溶けている量（水 100 g あたり）が溶解度と等しくなる温度で、結晶が析出しはじめる。水の量が 100 g でないときは、100 g あたりに直して表と比べる。",
        };
      });
      pool.push(() => {
        const c = w - (sMain(T2) * W) / 100;
        const a = ans(c, { unit: "g" });
        return {
          prompt: `${T2}℃ まで冷却したときに析出した結晶は何 g か。`,
          ...a,
          steps: [
            `${T2}℃ で水 ${s3(W)} g に溶けるのは ${plain(sMain(T2))} × ${s3(W)}/100 ＝ ${f3((sMain(T2) * W) / 100)} g`,
            `析出量 ＝ ${s3(w)} − ${f3((sMain(T2) * W) / 100)} ＝ ${eq(c, a)} g`,
          ],
          explanation: `${W === 100 ? "水 100 g に溶けていられる量は溶解度そのもの" : `水 ${s3(W)} g に溶けていられる量は、溶解度（水 100 g あたり）の ${plain(W / 100)} 倍`}。溶けていた量との差が結晶になる。`,
        };
      });
      pool.push(() => {
        const add = (w * 100) / sMain(T2) - W;
        const a = ans(add, { unit: "g" });
        return {
          prompt: `はじめの水溶液を ${T2}℃ まで冷却しても結晶が析出しないようにするには、あらかじめ水を少なくとも何 g 加えておけばよいか。`,
          ...a,
          steps: [
            `${T2}℃ で ${s3(w)} g を溶かすのに必要な水 ＝ ${s3(w)} × 100/${plain(sMain(T2))} ＝ ${f3((w * 100) / sMain(T2))} g`,
            `加える水 ＝ ${f3((w * 100) / sMain(T2))} − ${s3(W)} ＝ ${eq(add, a)} g`,
          ],
          explanation: "溶解度は水 100 g あたりの値なので、溶かしたい質量に必要な水の量を比で求め、はじめの水の量を差し引く。",
        };
      });
      pool.push(() => {
        const pct = (w / (w + W)) * 100;
        const a = ans(pct, { unit: "％" });
        return {
          prompt: "80℃ ですべて溶かしたときの水溶液の質量パーセント濃度は何％か。",
          ...a,
          steps: [`水溶液 ＝ ${s3(w)} ＋ ${s3(W)} ＝ ${s3(w + W)} g`, `${s3(w)} ÷ ${s3(w + W)} × 100 ＝ ${eq(pct, a)} ％`],
          explanation: "分母は水の質量ではなく、水溶液全体（溶質 ＋ 水）の質量。",
        };
      });
      pool.push(() => {
        const curve = (wv) => TEMPS.map((T) => [T, clean(Number(Math.max(0, wv - (sol(main, T) * W) / 100).toPrecision(4)))]);
        const up = TEMPS[TEMPS.indexOf(Ts) + 1];
        const dn = TEMPS[TEMPS.indexOf(Ts) - 1];
        const cor = curve(w);
        const ws = [curve((sMain(up) * W) / 100), curve((sMain(dn) * W) / 100), cor.map(([T], i) => [T, cor[cor.length - 1 - i][1]])];
        const ymax = Math.max(...[cor, ...ws].flat().map((p) => p[1]));
        const X = { label: "温度（℃）", min: 0, max: 80, step: 20 };
        const Y = { label: "析出した結晶の質量（g）", ...axis(ymax, 1.1) };
        const g = (pts) => mini(X, Y, [ln(pts)]);
        return {
          prompt:
            "はじめの水溶液を 80℃ から 0℃ までゆっくり冷却したときの、温度と析出した結晶の質量の関係を表すグラフとして最も適当なものを選べ。",
          ...graphChoices(g(cor), ws.map(g)),
          steps: [
            st0,
            `${Ts}℃ より高い温度では溶けきっている（結晶 0 g）→ ${Ts}℃ から析出しはじめる`,
            `温度が低いほど溶解度が小さく、析出量は増える（0℃ で ${f3(cor[0][1])} g）`,
          ],
          explanation:
            "結晶が出はじめる温度は、溶けている量と溶解度が等しくなる温度。そこから低温になるほど結晶は増える。高温側で結晶が多いグラフは逆。",
        };
      });
    } else {
      const T = pick([60, 80]);
      const T2 = pick([0, 20]);
      const W = pick([50, 100]);
      const lo = (sMain(T2) * W) / 100;
      const hi = (sMain(T) * W) / 100;
      const a0 = 5 * rint(Math.floor(lo / 5) + 2, Math.floor(hi / 5) - 1);
      need(a0 > lo + 5 && a0 < hi);
      const b = (pick([2, 3, 4, 5, 6, 8, 10]) * W) / 100;
      need(b <= (sol(SOL.NaCl, T2) * W) / 100);
      title = "再結晶による硝酸カリウムの精製";
      lead = `少量の塩化ナトリウム NaCl が混じった硝酸カリウム KNO_{3} の試料がある。この試料には KNO_{3} が ${s3(a0)} g、NaCl が ${s3(b)} g 含まれている。試料をすべて水 ${s3(W)} g に加え、${T}℃ に加熱して溶かしたのち、${T2}℃ まで冷却したところ、結晶が析出したので、ろ過して結晶とろ液に分けた。析出した結晶は水を含まないものとし、水の蒸発は無視できるものとする。また、それぞれの物質の溶解度は、もう一方の物質が溶けていても変わらないものとする。

${table}`;
      const kDis = (sMain(T2) * W) / 100;
      pool.push(() => {
        const c = a0 - kDis;
        const a = ans(c, { unit: "g" });
        return {
          prompt: "析出した KNO_{3} の結晶は何 g か。",
          ...a,
          steps: [
            `${T2}℃ で水 ${s3(W)} g に溶ける KNO_{3} ＝ ${plain(sMain(T2))} × ${s3(W)}/100 ＝ ${f3(kDis)} g`,
            `析出量 ＝ ${s3(a0)} − ${f3(kDis)} ＝ ${eq(c, a)} g`,
          ],
          explanation: `NaCl は ${T2}℃ でも水 ${s3(W)} g に ${f3((sol(SOL.NaCl, T2) * W) / 100)} g まで溶けるので、${s3(b)} g はすべて溶けたまま。析出するのは KNO_{3} だけ。`,
        };
      });
      pool.push(() => {
        const pct = (b / (W + b + kDis)) * 100;
        const a = ans(pct, { unit: "％" });
        return {
          prompt: "ろ液に含まれる NaCl の質量パーセント濃度は何％か。",
          ...a,
          steps: [
            `ろ液：水 ${s3(W)} g、溶けている KNO_{3} ${f3(kDis)} g、NaCl ${s3(b)} g`,
            `ろ液の質量 ＝ ${s3(W)} ＋ ${f3(kDis)} ＋ ${s3(b)} ＝ ${f3(W + kDis + b)} g`,
            `${s3(b)} ÷ ${f3(W + kDis + b)} × 100 ＝ ${eq(pct, a)} ％`,
          ],
          explanation: "ろ液には NaCl だけでなく、溶けたままの KNO_{3} も含まれる。分母を水と NaCl だけにしないこと。",
        };
      });
      pool.push(() => {
        const q = textChoices(`NaCl の量が少なく、${T2}℃ でも水 ${s3(W)} g にすべて溶けていられるから`, [
          "NaCl は温度が低いほど溶解度が大きくなるから",
          "NaCl は KNO_{3} の結晶の中に取りこまれて、見えなくなるから",
          "NaCl は水に溶けると分子になり、結晶をつくらなくなるから",
          "NaCl は冷却すると水と反応して、別の物質に変わるから",
        ]);
        return {
          prompt: "この操作で、NaCl がほとんど析出しない理由として最も適当なものを選べ。",
          ...q,
          steps: [
            `${T2}℃ で水 ${s3(W)} g に溶ける NaCl ＝ ${plain(sol(SOL.NaCl, T2))} × ${s3(W)}/100 ＝ ${f3((sol(SOL.NaCl, T2) * W) / 100)} g`,
            `試料中の NaCl ${s3(b)} g はこれより少ない → 溶けたまま`,
          ],
          explanation:
            "少量の不純物は、冷却後も溶解度に達しないので溶液中に残る。そのため、溶解度の温度変化が大きい KNO_{3} だけが結晶として取り出せる。これを再結晶という。",
        };
      });
      pool.push(() => {
        const q = textChoices("再結晶", ["蒸留", "昇華法", "抽出", "クロマトグラフィー"]);
        return {
          prompt: "この実験のように、温度による溶解度の違いを利用して固体の物質を精製する操作の名称として最も適当なものを選べ。",
          ...q,
          steps: ["高温で溶かし、冷却して溶解度の小さくなった物質を結晶として取り出す", "不純物は溶液中に残る → 再結晶"],
          explanation: "蒸留は沸点の違い、抽出は溶媒への溶けやすさの違い、昇華法は昇華しやすさを利用する分離法。",
        };
      });
    }
    // 析出量の比較（表の読み取り）
    pool.push(() => {
      const most = Math.random() < 0.5 ? "大きい" : "小さい";
      const diff = (X) => sol(X, 80) - sol(X, 20);
      const ans = list.reduce((a, b) => (most === "大きい" ? (diff(b) > diff(a) ? b : a) : diff(b) < diff(a) ? b : a));
      const q = textChoices(
        `${ans.name}（${ans.f}）`,
        list.filter((X) => X !== ans).map((X) => `${X.name}（${X.f}）`),
      );
      return {
        prompt: `表の4つの物質のそれぞれについて、水 100 g を用いて 80℃ の飽和水溶液をつくり、20℃ まで冷却した。析出する結晶の質量が最も${most}ものを選べ。`,
        ...q,
        steps: [
          "水 100 g の飽和水溶液を冷却したときの析出量 ＝ 80℃ の溶解度 − 20℃ の溶解度",
          list.map((X) => `${X.f}：${plain(sol(X, 80))} − ${plain(sol(X, 20))} ＝ ${plain(diff(X))} g`).join("、"),
        ],
        explanation:
          "析出量は溶解度そのものの大きさではなく、温度による溶解度の差で決まる。NaCl のように溶解度の変化が小さい物質は、冷却による再結晶にはあまり向かない。",
      };
    });
    // 正誤（イオン結晶）
    pool.push(() => {
      const trues = [
        {
          t: `${main.f} の結晶は、固体のままでは電気を通さないが、水に溶かすと電気を通す。`,
          why: "固体ではイオンが動けないが、水溶液中ではイオンが自由に動ける。",
        },
        {
          t: "イオン結晶は硬いが、強い力を加えると特定の面に沿って割れやすい。",
          why: "ずれると同じ符号のイオンどうしが向かい合い、反発して割れる。",
        },
        {
          t: `${main.f} の結晶では、陽イオンと陰イオンが ${main.ratio} の数の比で集まっている。`,
          why: `${main.ions === 3 ? "K^{+} と SO_{4}^{2-} が 2 : 1" : "陽イオンと陰イオンが 1 : 1"} で電荷がつり合っている。`,
        },
      ];
      const falses = [
        {
          t: "NaCl の結晶の中には、NaCl という分子が存在する。",
          why: "Na^{+} と Cl^{-} が交互に並んだ結晶で、分子は存在しない。NaCl は組成式。",
        },
        { t: "イオン結晶は、一般に融点が低く、室温で液体のものが多い。", why: "イオン結合は強いので、イオン結晶は一般に融点が高い。" },
        {
          t: "温度による溶解度の変化が小さい物質ほど、冷却による再結晶で多くの結晶が得られる。",
          why: "析出量は溶解度の差で決まるので、変化が大きい物質ほど多く得られる。",
        },
        { t: "イオンからなる物質は、どれも水によく溶ける。", why: "AgCl や CaCO_{3} のように、水に溶けにくいイオン結晶もある。" },
      ];
      const s = seigo(trues, falses, "イオン結晶とその溶解に関する次の記述ア〜ウの正誤の組合せとして最も適当なものを選べ。");
      return {
        ...s,
        explanation:
          "イオン結晶は、陽イオンと陰イオンが静電気的な力で結びついた結晶。融点が高く、硬いがもろい。固体では電気を通さず、融解液や水溶液では通す。",
      };
    });
    return { title, lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

export default [mohr, ionExchange, distill, spacecraft, nitric, ionicSol];

// 実践問題：酸化還元滴定・金属と金属イオン・過酸化水素の分解・単分子膜・気体の分子量・燃焼による組成の決定。
// 各実験の gen() は、物質・手順・データの形がちがう場面を毎回えらび、小問の候補から3つを出す。数値・文章はすべてオリジナル。
import { pick, shuffle, clean, giv, fits3, need, answer, eq, VM, STD, fmtSig, sciStr, roundSig } from "../calc-gen.js";
import { numChoices, textChoices, graphChoices, axis, pickQuestions } from "./util.js";

// ---------- 小さな道具 ----------
const f2 = (v) => fmtSig(v, 2);
const s3 = (x) => Number(x).toPrecision(3); // 0.02 → "0.0200", 10 → "10.0"
const r2 = (x) => clean(Math.round(x * 100 + 1e-7) / 100);
const r3 = (x) => clean(Math.round(x * 1000) / 1000);
const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const sub = (n) => (n > 1 ? `_{${n}}` : "");
const near2 = (x) => Math.abs(roundSig(x, 2) - x) <= 0.012 * x; // 2桁に丸めても1.2％以内（途中で丸めても答えがずれない）
const plain = (v) => String(clean(v));

// 小さなグラフ（選択肢用）
const mini = (x, y, series) => ({ kind: "line", x, y, series });

// ---------- 新しい形の小問（正誤の組合せ・係数の組合せ）の部品 ----------
const KANA = ["ア", "イ", "ウ"];
// 正誤の組合せを選ぶ小問。topics：{ t: 正しい文, f: 誤った文, why: 根拠 } の候補から3つ選び、それぞれ正か誤の文を出す
function seigoQ(intro, topics, explanation) {
  need(topics.length >= 3);
  const ts = shuffle(topics).slice(0, 3);
  const truth = ts.map(() => Math.random() < 0.5);
  const lines = ts.map((tp, i) => `${KANA[i]}　${truth[i] ? tp.t : tp.f}`);
  const label = (bits) => bits.map((b) => (b ? "正" : "誤")).join("・");
  const all = [];
  for (let k = 0; k < 8; k++) all.push([!(k & 4), !(k & 2), !(k & 1)]);
  const ok = label(truth);
  const others = shuffle(all.map(label).filter((s) => s !== ok)).slice(0, 5);
  const choices = all.map(label).filter((s) => s === ok || others.includes(s)); // 正・正・正 → 誤・誤・誤 の順
  return {
    prompt: `${intro}次の記述ア〜ウの正誤の組合せとして最も適当なものを選べ。\n${lines.join("\n")}`,
    choices,
    correct: choices.indexOf(ok) + 1,
    steps: ts.map((tp, i) => `${KANA[i]}：${truth[i] ? "正" : "誤"}。${tp.why}`),
    explanation,
  };
}
// 係数の組合せを選ぶ小問。letters：係数の記号、ok：正しい係数、wrongs：誤りの係数の組
function coefChoices(letters, ok, wrongs) {
  const fmt = (c) => `(${letters.join(", ")}) ＝ (${c.join(", ")})`;
  const seen = new Set([fmt(ok)]);
  const ws = [];
  for (const w of wrongs) {
    const s = fmt(w);
    if (w.length !== ok.length || w.some((v) => !(v > 0) || !Number.isInteger(v)) || seen.has(s)) continue;
    seen.add(s);
    ws.push(s);
  }
  need(ws.length >= 3);
  return textChoices(fmt(ok), ws);
}

// ---------- 新しい形の小問（各実験） ----------
// 酸化数の変化（原子ごと）
const OXN = {
  Mn: {
    sp: "MnO_{4}^{-} 中の Mn",
    ok: "＋7 → ＋2",
    wr: ["＋7 → ＋4", "＋2 → ＋7", "＋6 → ＋2", "＋8 → ＋2"],
    why: ["MnO_{4}^{-}：x ＋ (−2) × 4 ＝ −1 → x ＝ ＋7", "反応後の Mn^{2+} は ＋2 → 5 減少（電子を 5 個受け取る）"],
  },
  Cr: {
    sp: "Cr_{2}O_{7}^{2-} 中の Cr",
    ok: "＋6 → ＋3",
    wr: ["＋7 → ＋3", "＋6 → ＋2", "＋3 → ＋6", "＋12 → ＋6"],
    why: ["Cr_{2}O_{7}^{2-}：2x ＋ (−2) × 7 ＝ −2 → x ＝ ＋6", "反応後の Cr^{3+} は ＋3 → Cr 1 個あたり 3 減少（2 個で電子 6 個）"],
  },
  O: {
    sp: "H_{2}O_{2} 中の O",
    ok: "−1 → 0",
    wr: ["−2 → 0", "0 → −1", "−1 → −2", "−2 → −1"],
    why: ["H_{2}O_{2}：(＋1) × 2 ＋ 2x ＝ 0 → x ＝ −1", "反応後の O_{2}（単体）の O は 0 → 増加（電子を与える）"],
  },
  C: {
    sp: "(COOH)_{2} 中の C",
    ok: "＋3 → ＋4",
    wr: ["＋4 → ＋3", "＋2 → ＋4", "−3 → ＋4", "＋3 のまま変化しない"],
    why: [
      "(COOH)_{2}（H_{2}C_{2}O_{4}）：(＋1) × 2 ＋ 2x ＋ (−2) × 4 ＝ 0 → x ＝ ＋3",
      "反応後の CO_{2} の C は ＋4 → C 1 個あたり 1 増加",
    ],
  },
  C2: {
    sp: "C_{2}O_{4}^{2-} 中の C",
    ok: "＋3 → ＋4",
    wr: ["＋4 → ＋3", "＋2 → ＋4", "−3 → ＋4", "＋3 のまま変化しない"],
    why: ["C_{2}O_{4}^{2-}：2x ＋ (−2) × 4 ＝ −2 → x ＝ ＋3", "反応後の CO_{2} の C は ＋4 → C 1 個あたり 1 増加"],
  },
};
function oxnQ(key, where) {
  const o = OXN[key];
  return {
    prompt: `${where}${o.sp} 原子の酸化数は、反応の前後でどのように変化するか。最も適当なものを選べ。`,
    ...textChoices(o.ok, o.wr),
    steps: ["化合物中の H は ＋1、O は −2。化合物の酸化数の和は 0、イオンではその電荷に等しい", ...o.why],
    explanation:
      "酸化数が減る原子を含む物質が酸化剤（自身は還元される）、増える原子を含む物質が還元剤（自身は酸化される）。原子1個あたりの酸化数の変化が、やりとりする電子の数に等しい。",
  };
}
// KMnO4 滴定：イオン反応式の係数（物質量の比の小問とは同時に出さない）
const KMN_COEF = {
  h2o2: {
    red: "H_{2}O_{2}",
    prod: "O_{2}",
    e: 2,
    ok: [2, 5, 6, 2, 5, 8],
    wr: [
      [1, 5, 8, 1, 5, 4],
      [2, 5, 6, 2, 5, 4],
      [5, 2, 6, 5, 2, 8],
      [2, 5, 16, 2, 5, 8],
      [2, 5, 3, 2, 5, 4],
    ],
  },
  ox: {
    red: "(COOH)_{2}",
    prod: "CO_{2}",
    e: 2,
    ok: [2, 5, 6, 2, 10, 8],
    wr: [
      [2, 5, 6, 2, 5, 8],
      [5, 2, 6, 5, 4, 8],
      [2, 5, 16, 2, 10, 8],
      [1, 5, 8, 1, 10, 4],
      [2, 5, 6, 2, 10, 4],
    ],
  },
  fe: {
    red: "Fe^{2+}",
    prod: "Fe^{3+}",
    e: 1,
    ok: [1, 5, 8, 1, 5, 4],
    wr: [
      [1, 1, 8, 1, 1, 4],
      [5, 1, 8, 5, 1, 4],
      [1, 5, 4, 1, 5, 2],
      [1, 3, 8, 1, 3, 4],
      [1, 5, 8, 1, 5, 8],
    ],
  },
};
function kmnCoefQ(kind) {
  const k = KMN_COEF[kind];
  const L = ["p", "q", "r", "s", "t", "u"];
  return () => ({
    prompt: `この滴定で起こる反応を、2つのはたらきを表す式から電子 e^{-} を消去して1つのイオン反応式で表すと、次のようになる。係数 p〜u の組合せとして最も適当なものを選べ。ただし、係数は最も簡単な整数の比とし、1 の場合も省略しないものとする。\npMnO_{4}^{-} ＋ q${k.red} ＋ rH^{+} → sMn^{2+} ＋ t${k.prod} ＋ uH_{2}O`,
    ...coefChoices(L, k.ok, k.wr),
    steps: [
      `MnO_{4}^{-} は電子を 5 個受け取り、${k.red} は ${k.e} 個与える → 電子の数をそろえるため、MnO_{4}^{-} の式を ${k.e} 倍、${k.red} の式を 5 倍する`,
      "2つの式を足し合わせ、両辺の電子を消す（H^{+} が両辺にあれば差し引く）",
      `(p, q, r, s, t, u) ＝ (${k.ok.join(", ")})`,
    ],
    explanation:
      "酸化剤が受け取る電子の数と還元剤が与える電子の数を等しくしてから足し合わせる。最後に、両辺の電荷の合計と原子の数がそろっているか確かめる。",
  });
}
// 標定と定量：正誤の組合せ
function stdSeigoQ(cr, S, reasonKind) {
  const topics = [
    {
      t: "KMnO_{4} 水溶液で滴定するときは、KMnO_{4} 自身の色の変化で終点を判断できる。",
      f: "KMnO_{4} 水溶液で滴定するときは、フェノールフタレインを指示薬として加える必要がある。",
      why: "MnO_{4}^{-} は赤紫色、Mn^{2+} はほぼ無色。滴下した赤紫色が消えなくなったところが終点",
    },
    {
      t: "滴定の前に希硫酸を加えるのは、MnO_{4}^{-} が酸化剤としてはたらくのに H^{+} が必要だからである。",
      f: "滴定の前に希硫酸を加えるのは、溶液を中和して中性にするためである。",
      why: "MnO_{4}^{-} ＋ 8H^{+} ＋ 5e^{-} → Mn^{2+} ＋ 4H_{2}O のように、H^{+} が反応に必要",
    },
    {
      t: "実験Ⅱでコニカルビーカーにとる溶液は、ホールピペットで正確な体積をはかり取る。",
      f: "実験Ⅱでコニカルビーカーにとる溶液は、メスシリンダーでおおよその体積をはかり取ればよい。",
      why: "とった溶液の体積は濃度の計算に使うので、正確にはかる",
    },
  ];
  if (!cr && reasonKind !== "warm")
    topics.push({
      t: `${S.name}と KMnO_{4} の反応で発生する気体は、二酸化炭素である。`,
      f: `${S.name}と KMnO_{4} の反応で発生する気体は、酸素である。`,
      why: `${S.half} より、発生するのは CO_{2}`,
    });
  return seigoQ("この実験について、", topics, "終点の見分け方・酸性にする理由・正確にはかる器具を、反応式と結びつけて整理しておく。");
}
// 金属と金属イオン：還元された原子と酸化数
function metalIonOxQ(X) {
  const ch = X.k === 2 ? 1 : 2;
  const an = X.solF === "AgNO_{3}" ? { a: "N", v: "＋5 → ＋4", ion: "NO_{3}^{-}" } : { a: "S", v: "＋6 → ＋4", ion: "SO_{4}^{2-}" };
  return {
    prompt: "この反応で還元された原子と、その酸化数の変化の組合せとして最も適当なものを選べ。",
    ...textChoices(`${X.df}：＋${ch} → 0`, [`${X.mf}：0 → ＋2`, `${X.df}：0 → ＋${ch}`, `${X.mf}：＋2 → 0`, `${an.a}：${an.v}`]),
    steps: [
      `${X.ion} の ${X.df} は ＋${ch}、析出した ${X.df}（単体）は 0 → 減少（還元された）`,
      `${X.mf} は 0 → ＋2（酸化された）。${an.ion} は反応に関係せず、${an.a} の酸化数は変わらない`,
    ],
    explanation:
      "金属のイオンが電子を受け取って単体になる変化が還元。電子を与えた金属（イオン化傾向の大きい方）は酸化されて陽イオンになる。",
  };
}
function metalIonAlQ() {
  return {
    prompt:
      "この実験と同じように、アルミニウム板を硫酸銅(Ⅱ)水溶液に入れると、表面に銅が析出する。この反応のイオン反応式を次のように表すとき、係数 a〜d の組合せとして最も適当なものを選べ。ただし、係数は最も簡単な整数の比とし、1 の場合も省略しないものとする。\naAl ＋ bCu^{2+} → cAl^{3+} ＋ dCu",
    ...coefChoices(
      ["a", "b", "c", "d"],
      [2, 3, 2, 3],
      [
        [1, 1, 1, 1],
        [1, 3, 1, 3],
        [3, 2, 3, 2],
        [2, 3, 3, 2],
        [1, 2, 1, 2],
      ],
    ),
    steps: [
      "Al → Al^{3+} ＋ 3e^{-}、Cu^{2+} ＋ 2e^{-} → Cu",
      "電子の数を 6 にそろえる：Al の式を 2 倍、Cu^{2+} の式を 3 倍",
      "2Al ＋ 3Cu^{2+} → 2Al^{3+} ＋ 3Cu",
    ],
    explanation:
      "イオン反応式では、原子の数だけでなく両辺の電荷の合計もそろえる（左辺 ＋6、右辺 ＋6）。Al は Al^{3+} になるので、Cu^{2+} とは 1 : 1 で反応しない。",
  };
}
// 過酸化水素の分解：O の酸化数
function h2o2OxQ() {
  return {
    prompt: "過酸化水素の分解 2H_{2}O_{2} → 2H_{2}O ＋ O_{2} で、酸素原子の酸化数はどのように変化するか。最も適当なものを選べ。",
    ...textChoices("−1 から、0（O_{2}）と −2（H_{2}O）に変化する", [
      "−2 から、0（O_{2}）に変化する",
      "−1 から、0（O_{2}）にだけ変化する",
      "0 から、−2（H_{2}O）に変化する",
      "−2 のまま変化しない",
    ]),
    steps: ["H_{2}O_{2}：(＋1) × 2 ＋ 2x ＝ 0 → x ＝ −1", "O_{2} の O は 0（増加）、H_{2}O の O は −2（減少）"],
    explanation:
      "H_{2}O_{2} の一部は酸化され（O_{2}）、一部は還元される（H_{2}O）。1種類の物質が酸化剤と還元剤の両方としてはたらいている。",
  };
}
// 単分子膜：正誤の組合せ
function monoSeigoQ() {
  return seigoQ(
    "この実験について、",
    [
      {
        t: "溶液Aの濃度を2倍にして同じ滴数を落とすと、膜の面積は約2倍になる。",
        f: "溶液Aの濃度を2倍にして同じ滴数を落としても、膜の面積は変わらない。",
        why: "膜をつくる分子の数が2倍になり、1分子の面積は同じなので、面積も2倍になる",
      },
      {
        t: "落とす滴数を増やしても、1層に並んでいる限り、1分子が水面で占める面積は変わらない。",
        f: "落とす滴数を増やすと、1分子が水面で占める面積も大きくなる。",
        why: "1分子の面積は分子の形で決まる。滴数を増やすと分子の数が増え、膜全体の面積が大きくなる",
      },
      {
        t: "同じ質量で比べると、分子量の大きい物質ほど、含まれる分子の数は少ない。",
        f: "同じ質量で比べると、分子量の大きい物質ほど、含まれる分子の数は多い。",
        why: "分子の数 ＝ 質量 ÷ モル質量 × アボガドロ定数。モル質量が大きいほど少ない",
      },
    ],
    "膜の面積 ＝ 分子の数 × 1分子の面積。分子の数は、落としたステアリン酸の物質量で決まる。",
  );
}
// 気体の分子量：正誤の組合せ
function gasSeigoQ(method) {
  const topics = [
    {
      t: "同じ温度・圧力では、気体の密度は分子量に比例する。",
      f: "同じ温度・圧力では、気体の密度は分子量に反比例する。",
      why: "同じ温度・圧力で 1 mol の体積はどの気体も同じなので、密度 ＝ モル質量 ÷ 1 mol の体積は分子量に比例する",
    },
    {
      t: "同じ温度・圧力で同じ質量の気体を比べると、分子量の小さい気体ほど体積が大きい。",
      f: "同じ温度・圧力で同じ質量の気体を比べると、分子量の大きい気体ほど体積が大きい。",
      why: "同じ質量なら、分子量が小さいほど物質量が大きく、体積も大きい",
    },
    {
      t: "気体の分子量は、その気体 1 mol の質量（g）の数値に等しい。",
      f: "気体の分子量は、その気体 22.4 mL の質量（g）の数値に等しい。",
      why: `${STD}で 22.4 L が 1 mol。22.4 mL は 1/1000 mol`,
    },
  ];
  if (method !== "flask")
    topics.push({
      t: "同じ温度・圧力・体積の酸素とアルゴンでは、含まれる原子の数は酸素の方が多い。",
      f: "同じ温度・圧力・体積の酸素とアルゴンでは、含まれる原子の数は等しい。",
      why: "分子の数は等しいが、O_{2} は原子2個、Ar は原子1個からなる",
    });
  return seigoQ(
    "気体の分子量と体積について、",
    topics,
    "同じ温度・圧力・体積の気体は同じ数の分子を含む（アボガドロの法則）。そこから密度・体積・分子量の関係を考える。",
  );
}
// 燃焼による組成：係数（化合物Aとは組成式のちがう化合物）と正誤の組合せ
function burnCoef([x, y, z]) {
  for (const k of [1, 2, 4]) {
    const b = (x + y / 4 - z / 2) * k;
    const d = (y / 2) * k;
    if (Number.isInteger(b) && Number.isInteger(d)) return [k, b, x * k, d];
  }
  return null;
}
const coefWrongs = ([a, b, c, d]) => [
  [a, b + 1, c, d],
  [a, b - 1, c, d],
  [a, b, d, c],
  [a, b, c, 2 * d],
  [2 * a, b, c, d],
  [a, b, c, d + 1],
  [a, b, c + 1, d],
];
function burnCoefQ(cpd, pre) {
  const [x, y, z] = cpd.c;
  const ok = burnCoef(cpd.c);
  const [a, b, c, d] = ok;
  return {
    prompt: `${pre}${cpd.name} ${cpd.f} を完全燃焼させたときの化学反応式を次のように表す。係数 a〜d の組合せとして最も適当なものを選べ。ただし、係数は最も簡単な整数の比とし、1 の場合も省略しないものとする。\na${cpd.f} ＋ bO_{2} → cCO_{2} ＋ dH_{2}O`,
    ...coefChoices(["a", "b", "c", "d"], ok, shuffle(coefWrongs(ok))),
    steps: [
      `${cpd.f} の係数を ${a} とすると、C は ${a * x} 個 → c ＝ ${c}、H は ${a * y} 個 → d ＝ ${d}`,
      `O：右辺は 2 × ${c} ＋ ${d} ＝ ${2 * c + d} 個${z ? `。左辺の ${cpd.f} に ${a * z} 個あるので、O_{2} から ${2 * c + d - a * z} 個` : ""} → b ＝ ${b}`,
      `(a, b, c, d) ＝ (${ok.join(", ")})`,
    ],
    explanation:
      "C → H → O の順に原子の数をそろえ、最後に O_{2} の係数を決める。分数になったら全体を整数倍して、最も簡単な整数の比にする。",
  };
}
const OTHER_CPDS = [
  { name: "エタノール", f: "C_{2}H_{5}OH", c: [2, 6, 1] },
  { name: "プロパン", f: "C_{3}H_{8}", c: [3, 8, 0] },
  { name: "エチレン", f: "C_{2}H_{4}", c: [2, 4, 0] },
  { name: "ブタン", f: "C_{4}H_{10}", c: [4, 10, 0] },
  { name: "グルコース", f: "C_{6}H_{12}O_{6}", c: [6, 12, 6] },
  { name: "アセチレン", f: "C_{2}H_{2}", c: [2, 2, 0] },
];
function combSeigoQ() {
  return seigoQ(
    "この実験と結果の考え方について、",
    [
      {
        t: "燃焼が不完全で一酸化炭素が生じると、この実験で求めた炭素の質量は実際より小さくなる。",
        f: "燃焼が不完全で一酸化炭素が生じても、この実験で求めた炭素の質量は変わらない。",
        why: "CO はソーダ石灰に吸収されないので、その分の炭素が測定されない",
      },
      {
        t: "化合物の分子量がわかれば、組成式から分子式を決めることができる。",
        f: "組成式が決まれば、分子量がわからなくても分子式を決めることができる。",
        why: "分子式は組成式の整数倍で、その倍数は分子量 ÷ 組成式の式量で決まる",
      },
      {
        t: "組成式と分子式が同じになる化合物もある。",
        f: "分子式は、必ず組成式の2倍以上になる。",
        why: "例えばメタン CH_{4} やエタノール C_{2}H_{6}O は、組成式と分子式が同じ",
      },
    ],
    "生成した CO_{2} と H_{2}O から C と H の質量がわかる。分子式を決めるには、組成式に加えて分子量が必要。",
  );
}

// ====================================================================
// 1. KMnO4 による酸化還元滴定（オキシドール・シュウ酸・鉄(Ⅱ)）
// ====================================================================
const MNO4_HALF = "MnO_{4}^{-} ＋ 8H^{+} ＋ 5e^{-} → Mn^{2+} ＋ 4H_{2}O";
const RED = {
  h2o2: {
    f: "H_{2}O_{2}",
    name: "過酸化水素",
    e: 2,
    half: "H_{2}O_{2} → O_{2} ＋ 2H^{+} ＋ 2e^{-}",
    gas: { f: "O_{2}", name: "酸素", per: 1 },
  },
  ox: {
    f: "(COOH)_{2}",
    name: "シュウ酸",
    e: 2,
    half: "(COOH)_{2} → 2CO_{2} ＋ 2H^{+} ＋ 2e^{-}",
    gas: { f: "CO_{2}", name: "二酸化炭素", per: 2 },
  },
  fe: { f: "Fe^{2+}", name: "鉄(Ⅱ)イオン", e: 1, half: "Fe^{2+} → Fe^{3+} ＋ e^{-}" },
};

// ビュレットの読みの表（3回分）。V は使う平均の滴下量
function buretData(V, solName) {
  const layout = pick(["pre", "three", "over"]);
  const d = pick([0.01, 0.02, 0.03, 0.04]);
  let vols;
  let used;
  let note;
  if (layout === "three") {
    vols = shuffle([V - d, V, V + d]).map(clean);
    used = [0, 1, 2];
    note = "3回とも正しく操作できた。";
  } else {
    const big = clean(V + pick([0.36, 0.48, 0.62, 0.85, 1.12]));
    vols = Math.random() < 0.5 ? [big, clean(V - d), clean(V + d)] : [big, clean(V + d), clean(V - d)];
    used = [1, 2];
    note =
      layout === "pre"
        ? `1回目は、おおよその滴下量を知るために${solName}を速く滴下した予備の滴定で、終点を過ぎてしまった。`
        : "1回目は、滴下中に色の変化を見落とし、終点を過ぎてから滴下を止めてしまった。";
  }
  const starts = vols.map(() => clean(rint(0, 150) / 100));
  const ends = vols.map((v, i) => clean(starts[i] + v));
  need(ends.every((e) => e < 49));
  const table = `| ビュレットの目盛り（mL） | 1回目 | 2回目 | 3回目 |
| 滴下前 | ${starts.map((x) => x.toFixed(2)).join(" | ")} |
| 終点 | ${ends.map((x) => x.toFixed(2)).join(" | ")} |`;
  const diffs = used.map((i) => `${i + 1}回目：${ends[i].toFixed(2)} − ${starts[i].toFixed(2)} ＝ ${vols[i].toFixed(2)} mL`);
  const steps = [
    used.length === 3 ? "3回とも正しい測定なので、3回の平均をとる" : "1回目は終点を過ぎているので平均に入れない（2回目と3回目を使う）",
    diffs.join("、"),
    `平均 ＝ (${used.map((i) => vols[i].toFixed(2)).join(" ＋ ")}) ÷ ${used.length} ＝ ${V.toFixed(2)} mL`,
  ];
  return { table, note, steps };
}

const kmno4Titration = {
  id: "kmno4-titration",
  name: "過マンガン酸カリウムによる酸化還元滴定",
  gen() {
    const kind = pick(["h2o2", "h2o2", "ox", "fe"]);
    const R = RED[kind];
    const ck = pick([0.01, 0.02]);
    const Vs = pick([10, 20]);
    let D = 1;
    let cTrue;
    let w = 0;
    let intro;
    let op1;
    let consts;
    let warm = "";
    let talk = null; // 会話文の場面（オキシドールのみ）：うすめ方と KMnO4 の濃度は先生と生徒の会話の中にある
    if (kind === "h2o2") {
      const p = rnd(2.6, 3.4);
      const dil = pick([
        { D: 10, take: "10.0", flask: "100" },
        { D: 20, take: "5.00", flask: "100" },
        { D: 25, take: "10.0", flask: "250" },
        { D: 10, take: "25.0", flask: "250" },
      ]);
      D = dil.D;
      cTrue = (p * 10) / 34 / D;
      intro = "消毒に使われるオキシドール（過酸化水素 H_{2}O_{2} の水溶液）の濃度を調べるため、次の実験を行った。";
      op1 = `操作1　オキシドール ${dil.take} mL をホールピペットではかり取って ${dil.flask} mL のメスフラスコに移し、標線まで水を加えて水溶液Aとした。`;
      consts = "オキシドールの密度は 1.0 g/cm^{3}、H_{2}O_{2} の分子量は 34 とする。";
      if (Math.random() < 0.4) talk = dil;
    } else if (kind === "ox") {
      w = pick([1.2, 1.4, 1.5, 1.6, 1.8, 2.0]);
      const p = rnd(0.86, 0.97);
      cTrue = (w * p) / 126 / 0.1;
      intro =
        "不純物を含むシュウ酸二水和物 (COOH)_{2}・2H_{2}O の試料の純度を調べるため、次の実験を行った。不純物は KMnO_{4} と反応しないものとする。";
      op1 = `操作1　試料 ${w.toFixed(2)} g をはかり取って水に溶かし、100 mL のメスフラスコで 100 mL として水溶液Aとした。`;
      consts = "(COOH)_{2}・2H_{2}O の式量は 126 とする。";
      warm = "、60〜70℃に温めて";
    } else {
      w = pick([2.5, 3.0, 3.5, 4.0, 4.5]);
      const p = rnd(0.84, 0.97);
      cTrue = (w * p) / 278 / 0.1;
      intro =
        "空気中に長く置いて一部が酸化された硫酸鉄(Ⅱ)七水和物 FeSO_{4}・7H_{2}O の試料がある。この試料のうち、鉄(Ⅱ)の化合物として残っている割合を調べるため、次の実験を行った。酸化されてできた鉄(Ⅲ)の化合物は KMnO_{4} と反応しないものとする。";
      op1 = `操作1　試料 ${w.toFixed(2)} g をはかり取って希硫酸に溶かし、100 mL のメスフラスコで 100 mL として水溶液Aとした。`;
      consts = "FeSO_{4}・7H_{2}O の式量は 278 とする。";
    }
    const Videal = (cTrue * Vs * (R.e / 5)) / ck;
    const V = r2(Videal * rnd(0.99, 1.01));
    need(V >= 8 && V <= 26);
    const bur = buretData(V, "KMnO_{4} 水溶液");
    // 測定値から求まる値
    const nK = (ck * V) / 1000;
    const nR = (nK * 5) / R.e;
    const cA = nR / (Vs / 1000);
    const c0 = cA * D;
    const ckS = s3(ck);
    const VsS = s3(Vs);
    const Vstr = V.toFixed(2);
    const body = talk
      ? `${intro.replace("次の実験を行った。", "先生と生徒が次のような会話をしながら実験を行った。")}

先生：「オキシドールはそのままでは濃すぎるので、操作1として、${talk.take} mL をホールピペットではかり取って ${talk.flask} mL のメスフラスコに移し、標線まで水を加えて水溶液Aをつくろう。」
生徒：「操作2では、水溶液A ${VsS} mL をホールピペットでコニカルビーカーにとり、希硫酸を加えてから、${ckS} mol/L の過マンガン酸カリウム KMnO_{4} 水溶液をビュレットから滴下するんですね。」
先生：「そうだね。3回行って、ビュレットの目盛りを表にまとめよう。」
${bur.note}`
      : `${intro}

${op1}
操作2　水溶液A ${VsS} mL をホールピペットでコニカルビーカーにとり、希硫酸を加えて${warm || ""}から、${ckS} mol/L の過マンガン酸カリウム KMnO_{4} 水溶液をビュレットから滴下した。これを3回行った。${bur.note}`;
    const lead = `${body}

${bur.table}

この滴定で、KMnO_{4}（MnO_{4}^{-}）と${R.name}のはたらきは次の式で表される。
${MNO4_HALF}
${R.half}
${consts}${R.gas ? `気体の体積は ${STD} での値とする。` : ""}`;

    const pool = [];
    // 滴下量
    pool.push(() => {
      const a = answer(V, { dp: 2, unit: "mL" });
      return {
        prompt: "終点までに要した KMnO_{4} 水溶液の体積として計算に用いる値は何 mL か。正しく測定できたものの平均で答えよ。",
        ...a,
        steps: bur.steps,
        explanation:
          "滴下量は「終点の目盛り − 滴下前の目盛り」。終点を過ぎた測定は大きすぎる値になるので平均に入れない。目盛りの値そのものを平均しないこと。",
      };
    });
    // 物質量の比（係数を選ぶ小問とは同時に出さない：係数から比がわかってしまうので）
    if (Math.random() < 0.5) pool.push(kmnCoefQ(kind));
    else
      pool.push(() => {
        const ratio = 5 / R.e;
        const q = numChoices(ratio, [R.e / 5, 5 * R.e, 2, 1, 0.2, 2.5, 5, 10], plain, "mol");
        return {
          prompt: `この滴定において、KMnO_{4} 1 mol と過不足なく反応する ${R.f} は何 mol か。最も適当なものを選べ。`,
          ...q,
          steps: [
            "やりとりする電子の数をそろえる",
            `MnO_{4}^{-} 1 mol は電子を 5 mol 受け取り、${R.f} 1 mol は電子を ${R.e} mol 与える`,
            `${R.f} ＝ 5 ÷ ${R.e} ＝ ${plain(ratio)} mol`,
          ],
          explanation: `酸化剤が受け取る電子と還元剤が与える電子の物質量が等しいところが終点。KMnO_{4} : ${R.f} ＝ ${R.e} : 5 の比を逆にしないこと。`,
        };
      });
    // 濃度
    pool.push(() => {
      const target = kind === "h2o2" ? c0 : cA;
      const a = answer(target, { unit: "mol/L" });
      const what = kind === "h2o2" ? "もとのオキシドールに含まれる H_{2}O_{2} のモル濃度" : `水溶液A中の ${R.f} のモル濃度`;
      const steps = [
        `KMnO_{4} ＝ ${ckS} mol/L × ${Vstr}/1000 L ＝ ${sciStr(nK, 3)} mol`,
        `${R.f} はその ${plain(5 / R.e)} 倍：${sciStr(nR, 3)} mol（水溶液A ${VsS} mL 中）`,
      ];
      if (kind === "h2o2") {
        steps.push(
          `水溶液A：${sciStr(nR, 3)} ÷ ${giv(Vs / 1000)} L ＝ ${fmtSig(cA, 3)} mol/L`,
          `もとのオキシドールは ${D} 倍：${fmtSig(cA, 3)} × ${D} ＝ ${eq(c0, a)} mol/L`,
        );
      } else {
        steps.push(`${sciStr(nR, 3)} mol ÷ ${giv(Vs / 1000)} L ＝ ${eq(cA, a)} mol/L`);
      }
      return {
        prompt: `${what}は何 mol/L か。`,
        ...a,
        steps,
        explanation:
          kind === "h2o2"
            ? `滴定でわかるのはうすめた水溶液Aの濃度。操作1で ${D} 倍にうすめたので最後に ${D} 倍する。電子の数の比（KMnO_{4} : H_{2}O_{2} ＝ 2 : 5）も忘れずに。`
            : `電子の数から KMnO_{4} と ${R.f} の物質量の比を出し、滴定に使った ${VsS} mL の体積で割る。`,
      };
    });
    // 質量パーセント・純度
    pool.push(() => {
      let val;
      let prompt;
      let steps;
      let expl;
      if (kind === "h2o2") {
        val = (c0 * 34) / 10;
        prompt = "もとのオキシドールに含まれる H_{2}O_{2} の質量パーセント濃度は何％か。";
        steps = [
          `もとのオキシドールの濃度 ＝ ${fmtSig(c0, 3)} mol/L（KMnO_{4} の物質量 × 5/2 ÷ 体積 × ${D}）`,
          `1 L（1000 g）中の H_{2}O_{2} ＝ ${fmtSig(c0, 3)} × 34 ＝ ${fmtSig(c0 * 34, 3)} g`,
        ];
        expl =
          "オキシドール 1 L の質量は密度から 1000 g。モル濃度から 1 L 中の H_{2}O_{2} の質量を出して割合にする。うすめた倍率をかけ忘れると 1/" +
          D +
          " の値になる。";
      } else {
        const Mf = kind === "ox" ? 126 : 278;
        const fName = kind === "ox" ? "(COOH)_{2}・2H_{2}O" : "FeSO_{4}・7H_{2}O";
        val = ((cA * 0.1 * Mf) / w) * 100;
        need(val < 99.5);
        prompt =
          kind === "ox"
            ? "この試料に含まれる (COOH)_{2}・2H_{2}O の割合（純度）は質量で何％か。"
            : "試料のうち、FeSO_{4}・7H_{2}O のまま残っている割合は質量で何％か。";
        steps = [
          `水溶液A中の ${R.f} ＝ ${fmtSig(cA, 3)} mol/L → 100 mL 中に ${sciStr(cA * 0.1, 3)} mol`,
          `${fName} の質量 ＝ ${sciStr(cA * 0.1, 3)} × ${Mf} ＝ ${fmtSig(cA * 0.1 * Mf, 3)} g`,
        ];
        expl = `滴定した ${VsS} mL ではなく、試料を溶かした 100 mL 全体の物質量に直してから試料の質量と比べる。${kind === "fe" ? "Fe^{2+} 1 mol は FeSO_{4}・7H_{2}O 1 mol に相当する。" : "水和水を含む式量 126 を使う。"}`;
      }
      const a = answer(val, { unit: "％" });
      steps.push(
        kind === "h2o2"
          ? `${fmtSig(c0 * 34, 3)} ÷ 1000 × 100 ＝ ${eq(val, a)} ％`
          : `${fmtSig(cA * 0.1 * (kind === "ox" ? 126 : 278), 3)} ÷ ${w.toFixed(2)} × 100 ＝ ${eq(val, a)} ％`,
      );
      return { prompt, ...a, steps, explanation: expl };
    });
    // 発生する気体
    pool.push(() => {
      need(R.gas);
      const n = nR * R.gas.per;
      const vol = n * VM * 1000;
      const a = answer(vol, { unit: "mL" });
      return {
        prompt: `1回分の滴定（水溶液A ${VsS} mL）で終点までにコニカルビーカー内で発生した${R.gas.name}の体積は何 mL か。`,
        ...a,
        steps: [
          `反応した ${R.f} ＝ ${sciStr(nR, 3)} mol（KMnO_{4} ${sciStr(nK, 3)} mol の 5/2 倍）`,
          `半反応式より ${R.f} 1 mol から ${R.gas.f} が ${R.gas.per} mol → ${sciStr(n, 3)} mol`,
          `${sciStr(n, 3)} × 22.4 × 1000 ＝ ${eq(vol, a)} mL`,
        ],
        explanation: `${R.gas.f} は還元剤の ${R.f} から生じる（KMnO_{4} から出るのではない）。半反応式の係数で ${R.f} と ${R.gas.f} の比を読む。`,
      };
    });
    // 終点の判断
    pool.push(() => {
      const q = textChoices("滴下した KMnO_{4} 水溶液の赤紫色が消えなくなり、溶液がうすい赤紫色に色づいたとき", [
        "溶液の赤紫色が消えて、無色になったとき",
        "あらかじめ加えたフェノールフタレインにより、溶液が赤色になったとき",
        "溶液が赤褐色に変わり、褐色の沈殿が生じはじめたとき",
        "溶液の色が黄色から緑色に変わったとき",
      ]);
      return {
        prompt: "この滴定では指示薬を加えていない。終点の判断として最も適当なものを選べ。",
        ...q,
        steps: [
          "MnO_{4}^{-} は赤紫色、還元されてできる Mn^{2+} はほとんど無色",
          `${R.f} が残っている間は、滴下した赤紫色はすぐ消える → ${R.f} がなくなると MnO_{4}^{-} が残り、うすい赤紫色が消えなくなる`,
        ],
        explanation: "KMnO_{4} 自身の色が指示薬の役目をする。「赤紫色が消えたとき」は終点前の一滴ごとの変化で、終点ではない。",
      };
    });
    // 硫酸を使う理由／塩酸を使った場合
    pool.push(() => {
      if (Math.random() < 0.5) {
        const q = textChoices(
          "塩酸の Cl^{-} は KMnO_{4} に酸化され、硝酸はそれ自身が酸化剤としてはたらくので、どちらも KMnO_{4} の滴下量が正しく求まらないから",
          [
            "塩酸や硝酸は弱酸で、MnO_{4}^{-} の反応に必要な H^{+} を十分に出さないから",
            "硫酸は還元剤としてはたらき、MnO_{4}^{-} を Mn^{2+} に変える手助けをするから",
            "塩酸や硝酸を加えると、KMnO_{4} が沈殿して溶液中からなくなるから",
            "硫酸を加えると溶液が赤紫色になり、終点が見やすくなるから",
          ],
        );
        return {
          prompt: "操作2で、溶液を酸性にするのに塩酸や硝酸ではなく希硫酸を用いる理由として最も適当なものを選べ。",
          ...q,
          steps: [
            "酸性にするための酸は、酸化還元反応に関わらないものでなければならない",
            "Cl^{-} は還元剤、HNO_{3} は酸化剤としてはたらく → 硫酸（SO_{4}^{2-}）は反応しにくい",
          ],
          explanation:
            "硫酸は H^{+} を出すだけで、酸化剤とも還元剤とも反応しにくい。塩酸・硝酸は強酸だが、それ自身が酸化還元反応に加わってしまう。",
        };
      }
      const q = textChoices(`Cl^{-} の一部も KMnO_{4} に酸化されるため滴下量が増え、求まる ${R.f} の濃度は大きくなる`, [
        `Cl^{-} が KMnO_{4} の代わりに ${R.f} を酸化するため滴下量が減り、求まる濃度は小さくなる`,
        "塩酸も強酸なので反応には影響せず、求まる濃度は変わらない",
        `HCl が ${R.f} と中和反応するため滴下量が減り、求まる濃度は小さくなる`,
        "Cl^{-} が MnO_{4}^{-} と沈殿をつくって終点が早くなり、求まる濃度は小さくなる",
      ]);
      return {
        prompt: "操作2で、希硫酸の代わりに塩酸で酸性にして同じ実験を行うと、どのような結果になるか。最も適当なものを選べ。",
        ...q,
        steps: [
          "Cl^{-} は還元剤としてはたらく（2Cl^{-} → Cl_{2} ＋ 2e^{-}）",
          `MnO_{4}^{-} が ${R.f} だけでなく Cl^{-} とも反応 → 必要な KMnO_{4} が多くなる → ${R.f} が多いと計算してしまう`,
        ],
        explanation: "酸性にする酸は反応に加わらない硫酸を使う。塩酸を使うと KMnO_{4} が余分に使われ、濃度を大きく見積もる。",
      };
    });
    // 酸化数
    pool.push(() => oxnQ(kind === "fe" ? "Mn" : pick(["Mn", kind === "h2o2" ? "O" : "C"]), "この滴定で、"));
    const titles = { h2o2: "オキシドール中の過酸化水素の定量", ox: "シュウ酸二水和物の純度", fe: "酸化された硫酸鉄(Ⅱ)の定量" };
    return { title: titles[kind], lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 2. 標準溶液で標定してから定量
// ====================================================================
const STDS = {
  ox: {
    f: "(COOH)_{2}・2H_{2}O",
    name: "シュウ酸二水和物",
    sol: "シュウ酸標準液",
    M: 126,
    ion: "(COOH)_{2}",
    e: 2,
    half: "(COOH)_{2} → 2CO_{2} ＋ 2H^{+} ＋ 2e^{-}",
    warm: true,
  },
  na: {
    f: "Na_{2}C_{2}O_{4}",
    name: "シュウ酸ナトリウム",
    sol: "シュウ酸ナトリウム標準液",
    M: 134,
    ion: "C_{2}O_{4}^{2-}",
    e: 2,
    half: "C_{2}O_{4}^{2-} → 2CO_{2} ＋ 2e^{-}",
    warm: true,
  },
};
const CR_HALF = "Cr_{2}O_{7}^{2-} ＋ 14H^{+} ＋ 6e^{-} → 2Cr^{3+} ＋ 7H_{2}O";

const standardize = {
  id: "standardize-redox",
  name: "標準溶液で標定してから定量",
  gen() {
    const scen = pick(["std-h2o2", "std-fe", "cr"]);
    const pool = [];
    let lead;
    let title;
    // 役割・電子の問に使う物質 { f, role: "ox"|"red", e }
    let species;
    let reasonKind; // "kmno4" | "warm" | "fe"
    let pair; // 物質量の比の問 { ox, red, where }
    if (scen !== "cr") {
      const S = pick([STDS.ox, STDS.na]);
      const cs = pick([0.025, 0.04, 0.05]);
      const Vf = pick([100, 250]);
      const w = cs * (Vf / 1000) * S.M;
      need(fits3(w));
      const Vstd = pick([10, 20]);
      const ckTrue = rnd(0.0175, 0.0225);
      const V1 = r2((cs * Vstd * (2 / 5)) / ckTrue);
      need(V1 >= 8 && V1 <= 25);
      const ck = (cs * Vstd * 0.4) / V1;
      need(near2(ck));
      let V2;
      let Va;
      let analyte;
      let D = 1;
      let w2 = 0;
      if (scen === "std-h2o2") {
        D = pick([10, 20]);
        Va = 10;
        const c0 = (rnd(2.6, 3.4) * 10) / 34;
        V2 = r2(((c0 / D) * Va * 0.4) / ck);
        analyte = { f: "H_{2}O_{2}", name: "過酸化水素", e: 2, half: "H_{2}O_{2} → O_{2} ＋ 2H^{+} ＋ 2e^{-}" };
      } else {
        Va = pick([10, 20]);
        w2 = pick([0.5, 0.56, 0.6, 0.7, 0.8]);
        const p = rnd(0.82, 0.97);
        const cFe = (w2 * p) / 56 / 0.1;
        V2 = r2((cFe * Va) / 5 / ck);
        analyte = { f: "Fe^{2+}", name: "鉄(Ⅱ)イオン", e: 1, half: "Fe^{2+} → Fe^{3+} ＋ e^{-}" };
      }
      need(V2 >= 8 && V2 <= 25);
      const nStd = (cs * Vstd) / 1000;
      const nK1 = (nStd * 2) / 5;
      const nK2 = (ck * V2) / 1000;
      const nA = (nK2 * 5) / analyte.e;
      const cA = nA / (Va / 1000);
      title = scen === "std-h2o2" ? "標定した KMnO_{4} によるオキシドールの定量" : "標定した KMnO_{4} による鉄の定量";
      const anaText =
        scen === "std-h2o2"
          ? `オキシドールを水で正確に ${D} 倍にうすめた水溶液 ${s3(Va)} mL`
          : `鉄を含む試料 ${w2.toFixed(2)} g を希硫酸にすべて溶かして Fe^{2+} とし、水を加えて 100 mL とした水溶液 ${s3(Va)} mL`;
      lead = `濃度が約 0.02 mol/L の過マンガン酸カリウム KMnO_{4} 水溶液を用意した。まず標準溶液を用いてこの水溶液の正確な濃度を決め（標定）、次にその水溶液を用いて${analyte.name}の量を求めた。

実験Ⅰ　${S.name} ${S.f} ${giv(w, 3)} g を水に溶かし、${Vf} mL のメスフラスコで ${Vf} mL として${S.sol}をつくった。この ${s3(Vstd)} mL に希硫酸を加え、60〜70℃に温めて KMnO_{4} 水溶液で滴定した。
実験Ⅱ　${anaText}に希硫酸を加え、同じ KMnO_{4} 水溶液で滴定した。

| 実験 | コニカルビーカーの溶液 | 滴下量の平均（mL） |
| Ⅰ | ${S.sol} ${s3(Vstd)} mL | ${V1.toFixed(2)} |
| Ⅱ | ${scen === "std-h2o2" ? "うすめたオキシドール" : "鉄の試料の水溶液"} ${s3(Va)} mL | ${V2.toFixed(2)} |

それぞれのはたらきは次の式で表される。
${MNO4_HALF}
${S.half}
${analyte.half}
${scen === "std-h2o2" ? "オキシドールの密度は 1.0 g/cm^{3}、H_{2}O_{2} の分子量は 34 とする。" : "Fe の原子量は 56 とする。"}${S.f} の式量は ${S.M} とする。`;
      // 標準液の濃度
      pool.push(() => {
        const a = answer(cs, { unit: "mol/L" });
        return {
          prompt: `実験Ⅰでつくった${S.sol}のモル濃度は何 mol/L か。`,
          ...a,
          steps: [
            `溶かした ${S.f} の物質量 ＝ 質量 ÷ 式量`,
            `${giv(w, 3)} g ÷ ${S.M} g/mol ＝ ${sciStr(cs * (Vf / 1000), 3)} mol`,
            `${sciStr(cs * (Vf / 1000), 3)} mol ÷ ${giv(Vf / 1000)} L ＝ ${eq(cs, a)} mol/L`,
          ],
          explanation:
            S.M === 126
              ? "シュウ酸二水和物は水和水を含めた式量 126 を使う。無水物の 90 で割らないこと。"
              : "標準溶液は、純粋で安定な物質を正確にはかり取って、メスフラスコで体積を合わせてつくる。",
        };
      });
      // KMnO4 の濃度
      pool.push(() => {
        const a = answer(ck, { unit: "mol/L" });
        return {
          prompt: "KMnO_{4} 水溶液の正確なモル濃度は何 mol/L か。",
          ...a,
          steps: [
            `${S.ion} は電子を ${S.e} 個、MnO_{4}^{-} は 5 個やりとり → KMnO_{4} : ${S.ion} ＝ 2 : 5`,
            `${S.ion} ＝ ${giv(cs)} × ${s3(Vstd)}/1000 ＝ ${sciStr(nStd, 3)} mol → KMnO_{4} ＝ × 2/5 ＝ ${sciStr(nK1, 3)} mol`,
            `${sciStr(nK1, 3)} mol ÷ (${V1.toFixed(2)}/1000) L ＝ ${eq(ck, a)} mol/L`,
          ],
          explanation:
            "受け取る電子（MnO_{4}^{-}：5個）と与える電子（シュウ酸：2個）の物質量が等しい。2 : 5 の比を逆にすると 6 倍以上ずれる。",
        };
      });
      // 定量
      pool.push(() => {
        const target = scen === "std-h2o2" ? cA * D : cA;
        const a = answer(target, { unit: "mol/L" });
        const steps = [
          `KMnO_{4} ＝ ${fmtSig(ck, 3)} × ${V2.toFixed(2)}/1000 ＝ ${sciStr(nK2, 3)} mol`,
          `${analyte.f} ＝ KMnO_{4} × 5/${analyte.e} ＝ ${sciStr(nA, 3)} mol（${s3(Va)} mL 中）`,
        ];
        if (scen === "std-h2o2") steps.push(`${sciStr(nA, 3)} ÷ ${giv(Va / 1000)} × ${D} ＝ ${eq(target, a)} mol/L`);
        else steps.push(`${sciStr(nA, 3)} ÷ ${giv(Va / 1000)} ＝ ${eq(target, a)} mol/L`);
        return {
          prompt:
            scen === "std-h2o2"
              ? "もとのオキシドールに含まれる H_{2}O_{2} のモル濃度は何 mol/L か。"
              : "実験Ⅱで滴定した水溶液中の Fe^{2+} のモル濃度は何 mol/L か。",
          ...a,
          steps,
          explanation: `実験Ⅰで決めた KMnO_{4} の濃度（約 0.02 という目安の値ではない）を使う。${scen === "std-h2o2" ? `最後にうすめた倍率 ${D} 倍をかける。` : "Fe^{2+} は電子を1個しか与えないので、KMnO_{4} の5倍の物質量と反応する。"}`,
        };
      });
      // 2段目の量
      pool.push(() => {
        let val;
        let prompt;
        let last;
        if (scen === "std-h2o2") {
          val = (cA * D * 34) / 10;
          prompt = "もとのオキシドールの H_{2}O_{2} の質量パーセント濃度は何％か。";
          last = `1 L（1000 g）中の H_{2}O_{2} ＝ ${fmtSig(cA * D, 3)} × 34 ＝ ${fmtSig(cA * D * 34, 3)} g → ÷ 1000 × 100`;
        } else {
          val = ((cA * 0.1 * 56) / w2) * 100;
          need(val < 99.5);
          prompt = "鉄を含む試料中の鉄の割合は質量で何％か。";
          last = `100 mL 中の Fe ＝ ${fmtSig(cA, 3)} × 0.100 × 56 ＝ ${fmtSig(cA * 5.6, 3)} g → ÷ ${w2.toFixed(2)} × 100`;
        }
        const a = answer(val, { unit: "％" });
        return {
          prompt,
          ...a,
          steps: [
            `実験Ⅰより KMnO_{4} ＝ ${fmtSig(ck, 3)} mol/L。実験Ⅱ：KMnO_{4} ${sciStr(nK2, 3)} mol × 5/${analyte.e} ＝ ${analyte.f} ${sciStr(nA, 3)} mol`,
            `${analyte.f} の濃度 ＝ ${sciStr(nA, 3)} ÷ ${giv(Va / 1000)} L${scen === "std-h2o2" ? ` × ${D}（もとのオキシドール）` : ""} ＝ ${fmtSig(scen === "std-h2o2" ? cA * D : cA, 3)} mol/L`,
            last,
            `＝ ${eq(val, a)} ％`,
          ],
          explanation:
            scen === "std-h2o2"
              ? "密度 1.0 g/cm^{3} なので 1 L は 1000 g。"
              : "滴定した一部ではなく、試料を溶かした 100 mL 全体の鉄で考える。",
        };
      });
      species = pick([
        { f: S.ion, role: "red", e: 2, where: "実験Ⅰ" },
        { f: "KMnO_{4}", role: "ox", e: 5, where: "実験Ⅰ・Ⅱ" },
        { f: analyte.f, role: "red", e: analyte.e, where: "実験Ⅱ" },
      ]);
      reasonKind = pick(["kmno4", "warm"]);
      pair = pick([
        { ox: { f: "KMnO_{4}", e: 5 }, red: { f: S.ion, e: 2 }, where: "実験Ⅰ" },
        { ox: { f: "KMnO_{4}", e: 5 }, red: { f: analyte.f, e: analyte.e }, where: "実験Ⅱ" },
      ]);
    } else {
      // 二クロム酸カリウム標準液で Fe2+ 水溶液を標定 → その Fe2+ 水溶液で KMnO4 を標定
      const cd = pick([0.01, 0.015, 0.02]);
      const w = cd * 0.1 * 294;
      const Va = 10;
      const Vb = pick([10, 20]);
      const cFeT = rnd(0.08, 0.12);
      const V1 = r2((cFeT * Va) / 6 / cd);
      need(V1 >= 8 && V1 <= 25);
      const cFe = (6 * cd * V1) / Va;
      need(near2(cFe));
      const ckT = rnd(0.016, 0.024);
      const V2 = r2((cFe * Vb) / 5 / ckT);
      need(V2 >= 8 && V2 <= 25);
      const ck = (cFe * Vb) / 5 / V2;
      title = "二クロム酸カリウムを用いた標定";
      lead = `硫酸鉄(Ⅱ)を希硫酸に溶かして、Fe^{2+} を約 0.1 mol/L 含む水溶液Aをつくった。水溶液Aの正確な濃度を標準溶液で決め、それを用いて KMnO_{4} 水溶液の濃度を求めた。

実験Ⅰ　二クロム酸カリウム K_{2}Cr_{2}O_{7} ${giv(w, 3)} g を水に溶かし、100 mL のメスフラスコで 100 mL として標準溶液をつくった。水溶液A ${s3(Va)} mL に希硫酸と適切な指示薬を加え、この標準溶液で滴定した。
実験Ⅱ　濃度のわからない過マンガン酸カリウム KMnO_{4} 水溶液をビュレットに入れ、希硫酸を加えた水溶液A ${s3(Vb)} mL を滴定した。

| 実験 | ビュレットの溶液 | 滴下量の平均（mL） |
| Ⅰ | K_{2}Cr_{2}O_{7} 標準溶液 | ${V1.toFixed(2)} |
| Ⅱ | KMnO_{4} 水溶液 | ${V2.toFixed(2)} |

それぞれのはたらきは次の式で表される。
${CR_HALF}
${MNO4_HALF}
Fe^{2+} → Fe^{3+} ＋ e^{-}
K_{2}Cr_{2}O_{7} の式量は 294、FeSO_{4}・7H_{2}O の式量は 278 とする。`;
      const nCr = (cd * V1) / 1000;
      pool.push(() => {
        const a = answer(cd, { unit: "mol/L" });
        return {
          prompt: "実験Ⅰの K_{2}Cr_{2}O_{7} 標準溶液のモル濃度は何 mol/L か。",
          ...a,
          steps: [
            "物質量 ＝ 質量 ÷ 式量、濃度 ＝ 物質量 ÷ 体積",
            `${giv(w, 3)} ÷ 294 ＝ ${sciStr(cd * 0.1, 3)} mol`,
            `${sciStr(cd * 0.1, 3)} mol ÷ 0.100 L ＝ ${eq(cd, a)} mol/L`,
          ],
          explanation: "K_{2}Cr_{2}O_{7} は純粋で安定な結晶なので、質量をはかって正確な濃度の標準溶液をつくれる。",
        };
      });
      pool.push(() => {
        const a = answer(cFe, { unit: "mol/L" });
        return {
          prompt: "水溶液A中の Fe^{2+} のモル濃度は何 mol/L か。",
          ...a,
          steps: [
            "Cr_{2}O_{7}^{2-} 1 mol は電子を 6 mol 受け取る → Fe^{2+} 6 mol と反応",
            `Cr_{2}O_{7}^{2-} ＝ ${giv(cd)} × ${V1.toFixed(2)}/1000 ＝ ${sciStr(nCr, 3)} mol → Fe^{2+} ＝ × 6 ＝ ${sciStr(nCr * 6, 3)} mol`,
            `${sciStr(nCr * 6, 3)} ÷ ${giv(Va / 1000)} L ＝ ${eq(cFe, a)} mol/L`,
          ],
          explanation: "Cr_{2}O_{7}^{2-} には Cr が2個あり、1個あたり3個ずつ、合わせて6個の電子を受け取る。3倍としないこと。",
        };
      });
      pool.push(() => {
        const a = answer(ck, { unit: "mol/L" });
        return {
          prompt: "KMnO_{4} 水溶液のモル濃度は何 mol/L か。",
          ...a,
          steps: [
            "実験Ⅰで求めた Fe^{2+} の濃度を使う。MnO_{4}^{-} 1 mol は Fe^{2+} 5 mol と反応",
            `Fe^{2+} ＝ ${fmtSig(cFe, 3)} × ${s3(Vb)}/1000 ＝ ${sciStr((cFe * Vb) / 1000, 3)} mol → KMnO_{4} ＝ ÷ 5 ＝ ${sciStr((cFe * Vb) / 5000, 3)} mol`,
            `${sciStr((cFe * Vb) / 5000, 3)} ÷ (${V2.toFixed(2)}/1000) ＝ ${eq(ck, a)} mol/L`,
          ],
          explanation:
            "約 0.1 mol/L という目安ではなく、実験Ⅰで決めた Fe^{2+} の濃度を使う。電子の数（MnO_{4}^{-}：5、Fe^{2+}：1）から 1 : 5 で反応する。",
        };
      });
      pool.push(() => {
        const mass = (cFe * 0.1 * 278) / 1; // 100 mL あたり
        const a = answer(mass, { unit: "g" });
        return {
          prompt: "水溶液A 100 mL に含まれる Fe^{2+} を、すべて FeSO_{4}・7H_{2}O から生じたものとすると、その質量は何 g か。",
          ...a,
          steps: [
            `水溶液A 100 mL 中の Fe^{2+} ＝ ${fmtSig(cFe, 3)} × 0.100 ＝ ${sciStr(cFe * 0.1, 3)} mol`,
            `FeSO_{4}・7H_{2}O 1 mol から Fe^{2+} 1 mol`,
            `${sciStr(cFe * 0.1, 3)} × 278 ＝ ${eq(mass, a)} g`,
          ],
          explanation: "式量には水和水を含めた 278 を使う。",
        };
      });
      species = pick([
        { f: "K_{2}Cr_{2}O_{7}", role: "ox", e: 6, where: "実験Ⅰ" },
        { f: "Fe^{2+}", role: "red", e: 1, where: "実験Ⅰ・Ⅱ" },
        { f: "KMnO_{4}", role: "ox", e: 5, where: "実験Ⅱ" },
      ]);
      reasonKind = "fe";
      pair = pick([
        { ox: { f: "K_{2}Cr_{2}O_{7}", e: 6 }, red: { f: "Fe^{2+}", e: 1 }, where: "実験Ⅰ" },
        { ox: { f: "KMnO_{4}", e: 5 }, red: { f: "Fe^{2+}", e: 1 }, where: "実験Ⅱ" },
      ]);
    }
    // 役割
    pool.push(() => {
      const OX = "酸化剤としてはたらき、相手から電子を受け取る";
      const RD = "還元剤としてはたらき、相手に電子を与える";
      const q = textChoices(species.role === "ox" ? OX : RD, [
        species.role === "ox" ? RD : OX,
        species.role === "ox" ? "還元剤としてはたらき、相手から電子を受け取る" : "酸化剤としてはたらき、相手に電子を与える",
        "酸としてはたらき、相手に H^{+} を与える",
        "触媒としてはたらき、反応の前後で変化しない",
      ]);
      return {
        prompt: `${species.where}で、${species.f} はどのようにはたらいているか。最も適当なものを選べ。`,
        ...q,
        steps: [
          "半反応式で、電子 e^{-} が左辺（受け取る）か右辺（与える）かを見る",
          species.role === "ox"
            ? `${species.f} の式では e^{-} が左辺 → 電子を受け取る＝酸化剤（自身は還元される）`
            : `${species.f} の式では e^{-} が右辺 → 電子を与える＝還元剤（自身は酸化される）`,
        ],
        explanation: "酸化剤は電子を受け取って相手を酸化し、自身は還元される。還元剤はその逆。「酸化剤＝電子を与える」と取り違えやすい。",
      };
    });
    // 物質量の比（酸化剤 1 mol と反応する還元剤）
    pool.push(() => {
      const r = pair.ox.e / pair.red.e;
      const q = numChoices(
        r,
        [pair.red.e / pair.ox.e, pair.ox.e, pair.red.e, pair.ox.e * pair.red.e, 2.5, 5, 6, 2, 3].filter(
          (v) => v !== r && Number.isInteger(Math.round(v * 1e6) / 1e5),
        ),
        plain,
        "mol",
      );
      return {
        prompt: `${pair.where}で、${pair.ox.f} 1 mol と過不足なく反応する ${pair.red.f} は何 mol か。最も適当なものを選べ。`,
        ...q,
        steps: [
          "酸化剤が受け取る電子の物質量 ＝ 還元剤が与える電子の物質量",
          `${pair.ox.f} 1 mol が受け取る電子 ${pair.ox.e} mol、${pair.red.f} 1 mol が与える電子 ${pair.red.e} mol`,
          `${pair.red.f} ＝ ${pair.ox.e} ÷ ${pair.red.e} ＝ ${plain(r)} mol`,
        ],
        explanation:
          pair.ox.e === 6
            ? "Cr_{2}O_{7}^{2-} は Cr 原子2個がそれぞれ酸化数 +6 → +3 と変わるので、受け取る電子は合計6個。3個とすると半分の値になる。"
            : "MnO_{4}^{-} は Mn の酸化数が +7 → +2 で電子5個。比を逆にして 0.4 mol などとしないこと。",
      };
    });
    // 理由
    pool.push(() => {
      if (reasonKind === "warm") {
        const q = textChoices("シュウ酸と KMnO_{4} の反応はおそいので、温めて反応を速くし、終点を正しく判断するため", [
          "温めるとシュウ酸の溶解度が大きくなり、沈殿が溶けるため",
          "温めると KMnO_{4} の赤紫色が濃くなり、終点が見やすくなるため",
          "発生する酸素を追い出して、逆向きの反応を防ぐため",
          "温めると硫酸の電離が進み、シュウ酸との中和が起こるため",
        ]);
        return {
          prompt: "実験Ⅰで、溶液を 60〜70℃に温めてから滴定する理由として最も適当なものを選べ。",
          ...q,
          steps: [
            "室温では、滴下した赤紫色がなかなか消えない",
            "反応がおそいと、まだ還元剤が残っているのに色が残り、終点を早く判断してしまう",
          ],
          explanation: "温度を上げると反応が速くなる。この反応で発生する気体は CO_{2} で、酸素ではない。",
        };
      }
      if (reasonKind === "kmno4") {
        const q = textChoices(
          "KMnO_{4} は水中のわずかな有機物などと反応して分解しやすく、質量からつくった水溶液の濃度が正確とはいえないから",
          [
            "KMnO_{4} は空気中の二酸化炭素を吸収して中和されるから",
            "KMnO_{4} は水にほとんど溶けず、すべて溶けたか確かめられないから",
            "KMnO_{4} の水溶液は無色で、濃度を色で確かめられないから",
            "KMnO_{4} は還元剤なので、酸化剤の標準溶液でしか濃度を決められないから",
          ],
        );
        return {
          prompt: "KMnO_{4} 水溶液の濃度を、標準溶液を用いて決め直す（標定する）理由として最も適当なものを選べ。",
          ...q,
          steps: [
            "標準溶液に使えるのは、純粋で安定し、質量を正確にはかれる物質",
            "KMnO_{4} は強い酸化剤で、水中の不純物などで少しずつ分解する",
          ],
          explanation: "二酸化炭素を吸収して濃度が変わるのは水酸化ナトリウム（中和滴定）の話。KMnO_{4} は赤紫色の酸化剤。",
        };
      }
      const q = textChoices(
        "Fe^{2+} は空気中の酸素によって少しずつ Fe^{3+} に酸化されるので、溶かした質量から計算した濃度が正確とはいえないから",
        [
          "Fe^{2+} は水溶液中で還元されて鉄が析出し、濃度が増えるから",
          "Fe^{2+} は酸化剤なので、K_{2}Cr_{2}O_{7} とは反応しないから",
          "硫酸鉄(Ⅱ)は水にほとんど溶けないから",
          "Fe^{2+} は空気中の二酸化炭素と中和反応をするから",
        ],
      );
      return {
        prompt: "水溶液Aの濃度を、使う直前に K_{2}Cr_{2}O_{7} 標準溶液で決める理由として最も適当なものを選べ。",
        ...q,
        steps: ["Fe^{2+} は還元剤（電子を与える側）", "空気中の O_{2} が酸化剤となって Fe^{2+} を Fe^{3+} にする → Fe^{2+} が減っていく"],
        explanation: "還元剤の Fe^{2+} は空気で酸化されやすい。K_{2}Cr_{2}O_{7} は安定なので、正確な質量から標準溶液をつくれる。",
      };
    });
    // 酸化数（役割・物質量の比の小問で扱う物質とは別の物質を選ぶ）
    pool.push(() => {
      const cands = [];
      if (scen !== "cr") {
        const isNa = lead.includes("Na_{2}C_{2}O_{4}");
        if (species.f !== (isNa ? "C_{2}O_{4}^{2-}" : "(COOH)_{2}")) cands.push(isNa ? "C2" : "C");
        if (scen === "std-h2o2" && species.f !== "H_{2}O_{2}") cands.push("O");
      } else {
        if (pair.ox.f !== "K_{2}Cr_{2}O_{7}" && species.f !== "K_{2}Cr_{2}O_{7}") cands.push("Cr");
        if (pair.ox.f !== "KMnO_{4}" && species.f !== "KMnO_{4}") cands.push("Mn");
      }
      need(cands.length > 0);
      return oxnQ(pick(cands), "この実験で、");
    });
    pool.push(() => stdSeigoQ(scen === "cr", lead.includes("Na_{2}C_{2}O_{4}") ? STDS.na : STDS.ox, reasonKind));
    return { title, lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 3. 金属と金属イオン（析出による質量変化）
// ====================================================================
const DISP = {
  cuag: {
    metal: "銅",
    mf: "Cu",
    M: 64,
    sol: "硝酸銀水溶液",
    solF: "AgNO_{3}",
    ion: "Ag^{+}",
    dep: "銀",
    df: "Ag",
    Md: 108,
    k: 2,
    prod: "Cu^{2+}",
    eqn: "Cu ＋ 2Ag^{+} → Cu^{2+} ＋ 2Ag",
    plate: "銅線",
    powder: "銅の粉末",
    mode: "total",
    series: [4, 5],
  },
  fecu: {
    metal: "鉄",
    mf: "Fe",
    M: 56,
    sol: "硫酸銅(Ⅱ)水溶液",
    solF: "CuSO_{4}",
    ion: "Cu^{2+}",
    dep: "銅",
    df: "Cu",
    Md: 64,
    k: 1,
    prod: "Fe^{2+}",
    eqn: "Fe ＋ Cu^{2+} → Fe^{2+} ＋ Cu",
    plate: "鉄くぎ",
    powder: "鉄粉",
    mode: "deposit",
    series: [1, 4],
  },
  zncu: {
    metal: "亜鉛",
    mf: "Zn",
    M: 65,
    sol: "硫酸銅(Ⅱ)水溶液",
    solF: "CuSO_{4}",
    ion: "Cu^{2+}",
    dep: "銅",
    df: "Cu",
    Md: 64,
    k: 1,
    prod: "Zn^{2+}",
    eqn: "Zn ＋ Cu^{2+} → Zn^{2+} ＋ Cu",
    plate: "亜鉛板",
    powder: "亜鉛の粉末",
    mode: "deposit",
    series: [0, 4],
  },
  znag: {
    metal: "亜鉛",
    mf: "Zn",
    M: 65,
    sol: "硝酸銀水溶液",
    solF: "AgNO_{3}",
    ion: "Ag^{+}",
    dep: "銀",
    df: "Ag",
    Md: 108,
    k: 2,
    prod: "Zn^{2+}",
    eqn: "Zn ＋ 2Ag^{+} → Zn^{2+} ＋ 2Ag",
    plate: "亜鉛板",
    powder: "亜鉛の粉末",
    mode: "deposit",
    series: [0, 5],
  },
};
const SERIES = [
  { m: "亜鉛", s: "硫酸亜鉛水溶液" },
  { m: "鉄", s: "硫酸鉄(Ⅱ)水溶液" },
  { m: "スズ", s: "塩化スズ(Ⅱ)水溶液" },
  { m: "鉛", s: "酢酸鉛(Ⅱ)水溶液" },
  { m: "銅", s: "硫酸銅(Ⅱ)水溶液" },
  { m: "銀", s: "硝酸銀水溶液" },
];

const metalIon = {
  id: "metal-ion-displacement",
  name: "金属と金属イオン：析出と質量の変化",
  gen() {
    const key = pick(["cuag", "cuag", "fecu", "zncu", "znag"]);
    const X = DISP[key];
    const dPer = X.k * X.Md - X.M; // 金属 1 mol が反応したときの固体の質量の増加
    const layout = key === "zncu" ? "powder" : pick(["time", "powder"]);
    const V = pick([50, 100]);
    const big = X.k === 2;
    const cT = big ? pick([0.1, 0.12, 0.15, 0.2, 0.25, 0.3]) * rnd(0.95, 1.05) : pick([0.2, 0.25, 0.3, 0.4, 0.5]) * rnd(0.95, 1.05);
    const nIonT = (cT * V) / 1000;
    let graphs = [];
    let nMetal; // 測定値から求まる、反応した金属の物質量（最大）
    let mid = null; // 途中の点 { label, nMetal }
    let plateauLine = "";
    let lead;
    if (layout === "time") {
      need(Math.abs(dPer) >= 8);
      const nMax = nIonT / X.k;
      const m0 = r2(rnd(nMax * X.M * 1.8 + 0.5, nMax * X.M * 3 + 1.5));
      need(fits3(m0));
      const dMax = dPer * nMax;
      need(dMax >= 0.25);
      const tau = rnd(3.5, 6.5);
      const times = pick([
        [0, 5, 10, 15, 20, 30, 40],
        [0, 2, 4, 6, 10, 15, 20],
        [0, 10, 20, 30, 40, 60, 80],
      ]);
      const sc = times[times.length - 1] / 40;
      const masses = times.map((t, i) => (i >= times.length - 2 ? r2(m0 + dMax) : r2(m0 + dMax * (1 - Math.exp(-t / (tau * sc))))));
      for (let i = 1; i < masses.length; i++) need(masses[i] > masses[i - 1] || i === masses.length - 1);
      need(masses[masses.length - 3] < masses[masses.length - 1]);
      const dP = r2(masses[masses.length - 1] - m0);
      nMetal = dP / dPer;
      const iMid = [1, 2, 3].find((i) => (masses[i] - m0) / dP > 0.3 && (masses[i] - m0) / dP < 0.8);
      need(iMid);
      const dMid = r2(masses[iMid] - m0);
      mid = { label: `${times[iMid]} 分後`, nMetal: dMid / dPer, d: dMid };
      plateauLine = `${X.ion} がなくなったあとの質量の増加 ＝ ${masses[masses.length - 1].toFixed(2)} − ${m0.toFixed(2)} ＝ ${dP.toFixed(2)} g`;
      lead = `質量 ${m0.toFixed(2)} g の${X.plate}を、濃度のわからない${X.sol} ${V} mL に入れた。一定時間ごとに${X.plate}を取り出し、表面に${X.dep}がついたまま水洗いして乾燥させ、質量をはかってからもとの水溶液にもどした。表面についた${X.dep}ははがれなかったものとする。

| 時間（分） | ${times.join(" | ")} |
| ${X.plate}の質量（g） | ${masses.map((x) => x.toFixed(2)).join(" | ")} |

${times[times.length - 2]} 分以降は質量が変化せず、水溶液中の ${X.ion} はすべて反応していた。${X.plate}は十分に残っていた。`;
    } else {
      const xb = (nIonT / X.k) * X.M; // 過不足なく反応する金属の質量
      const step = pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 1].filter((s) => xb / s > 1.6 && xb / s < 4.4));
      need(step);
      const xs = [1, 2, 3, 4, 5, 6].map((j) => clean(j * step));
      need(xs.every((x) => Math.abs(x - xb) > step * 0.25));
      const nm = nIonT / X.k;
      const ys = xs.map((x) => {
        const reacted = Math.min(x / X.M, nm);
        const dep = reacted * X.k * X.Md;
        return r2(X.mode === "total" ? dep + (x - reacted * X.M) : dep);
      });
      need(ys[0] >= 0.05);
      const yLast = ys[5];
      nMetal = X.mode === "total" ? (yLast - xs[5]) / dPer : yLast / (X.k * X.Md);
      const what = X.mode === "total" ? "残った固体（析出した金属と、反応せずに残った金属）" : `析出した${X.dep}`;
      const proc =
        X.mode === "total"
          ? "固体をろ過して取り出し、水洗いして乾燥させてから質量をはかった"
          : `固体をろ過して取り出し、十分な量の希塩酸を加えて反応せずに残った${X.metal}を溶かしてから、残った${X.dep}を水洗い・乾燥させて質量をはかった`;
      lead = `濃度のわからない${X.sol}を ${V} mL ずつ6つのビーカーにとり、それぞれに質量の異なる${X.powder}を加えた。十分に時間がたってから、${proc}。結果を表と図に示す。

| 加えた${X.metal}の質量（g） | ${xs.map((x) => x.toFixed(2)).join(" | ")} |
| ${X.mode === "total" ? "残った固体" : `${X.dep}`}の質量（g） | ${ys.map((x) => x.toFixed(2)).join(" | ")} |`;
      graphs = [
        {
          id: "g1",
          title: `図　加えた${X.metal}の質量と${X.mode === "total" ? "残った固体" : `析出した${X.dep}`}の質量`,
          kind: "line",
          x: { label: `加えた${X.metal}の質量（g）`, min: 0, max: clean(step * 7), step },
          y: { label: `${X.mode === "total" ? "固体" : X.dep}の質量（g）`, ...axis(yLast) },
          series: [{ name: what, legend: false, marker: "circle", points: [[0, 0], ...xs.map((x, i) => [x, ys[i]])] }],
        },
      ];
      // 金属が足りない点（すべて反応）を「途中」として使う
      const iMid = xs.findIndex((x) => x < xb * 0.85 && x > xb * 0.3);
      if (iMid >= 0) mid = { label: `${X.metal} ${xs[iMid].toFixed(2)} g を加えたビーカー`, nMetal: xs[iMid] / X.M, d: null, x: xs[iMid] };
    }
    lead += `\n\nこの反応は ${X.eqn} で表される。原子量は ${X.mf}＝${X.M}, ${X.df}＝${X.Md} とする。水溶液の体積は変化しないものとする。`;
    const nIon = nMetal * X.k;
    const c = nIon / (V / 1000);
    const pool = [];
    const findN =
      layout === "time"
        ? [
            plateauLine,
            `${X.mf} 1 mol が反応すると、${X.k === 2 ? `${X.df} 2 mol（${X.k * X.Md} g）` : `${X.df} 1 mol（${X.Md} g）`}が析出し ${X.mf} ${X.M} g が溶ける → ${dPer} g 増える`,
            `反応した ${X.mf} ＝ ${r2(nMetal * dPer).toFixed(2)} ÷ ${dPer} ＝ ${sciStr(nMetal, 3)} mol`,
          ]
        : X.mode === "total"
          ? [
              `${X.metal}が余っている点（最後の点）では、${X.ion} はすべて反応している`,
              `固体の質量 − 加えた${X.metal}の質量 ＝ 析出した${X.dep} − 溶けた${X.metal} → ${X.mf} 1 mol あたり ${dPer} g`,
              `最後の点：${graphs[0].series[0].points[6][1].toFixed(2)} − ${graphs[0].series[0].points[6][0].toFixed(2)} ＝ ${r2(graphs[0].series[0].points[6][1] - graphs[0].series[0].points[6][0]).toFixed(2)} g → 反応した ${X.mf} ＝ ${r2(graphs[0].series[0].points[6][1] - graphs[0].series[0].points[6][0]).toFixed(2)} ÷ ${dPer} ＝ ${sciStr(nMetal, 3)} mol`,
            ]
          : [
              `${X.dep}の質量が一定になった値 ＝ ${X.ion} がすべて反応したときの${X.dep}`,
              `${X.df} ＝ ${graphs[0].series[0].points[6][1].toFixed(2)} ÷ ${X.Md} ＝ ${sciStr(nMetal * X.k, 3)} mol`,
              `反応した ${X.mf} ＝ ${X.df} × ${X.k === 2 ? "1/2" : "1"} ＝ ${sciStr(nMetal, 3)} mol`,
            ];
    // 濃度
    pool.push(() => {
      const a = answer(c, { unit: "mol/L" });
      return {
        prompt: `用いた${X.sol}のモル濃度は何 mol/L か。`,
        ...a,
        steps: [...findN, `${X.ion} ＝ ${X.mf} × ${X.k} ＝ ${sciStr(nIon, 3)} mol → ÷ ${giv(V / 1000)} L ＝ ${eq(c, a)} mol/L`],
        explanation:
          layout === "time" || X.mode === "total"
            ? `質量の増加は「析出した${X.dep} − 溶けた${X.metal}」。増加分をそのまま${X.dep}の質量と考えるのはよくある誤り。`
            : `${X.dep}の質量が一定になったら ${X.ion} がなくなった。${X.k === 2 ? "Ag^{+} 2 mol に対して Zn 1 mol が反応する（電子2個）。" : ""}`,
      };
    });
    // 析出した金属の質量
    pool.push(() => {
      need(layout === "time" || X.mode === "total");
      const m = nIon * X.Md;
      const a = answer(m, { unit: "g" });
      return {
        prompt: `${X.ion} がすべて反応するまでに析出した${X.dep}は何 g か。`,
        ...a,
        steps: [...findN.slice(0, 3), `${X.df} ＝ ${X.mf} × ${X.k} ＝ ${sciStr(nIon, 3)} mol → × ${X.Md} ＝ ${eq(m, a)} g`],
        explanation: `増えた質量 ${r2(nMetal * dPer).toFixed(2)} g は${X.dep}の質量ではない。${X.metal}が溶けて減った分を差し引いた値になっている。`,
      };
    });
    // 溶けた金属の質量
    pool.push(() => {
      const m = nMetal * X.M;
      const a = answer(m, { unit: "g" });
      return {
        prompt: `${X.ion} がすべて反応するまでに溶け出した${X.metal}は何 g か。`,
        ...a,
        steps: [...findN, `${X.mf} ＝ ${sciStr(nMetal, 3)} × ${X.M} ＝ ${eq(m, a)} g`],
        explanation: `${X.metal}は ${X.prod} になって溶け出す。${X.k === 2 ? `${X.mf} 1 mol で ${X.ion} 2 mol が反応する（電子2個と1個）ことに注意。` : "Cu^{2+} とは 1 : 1 で反応する。"}`,
      };
    });
    // 1 mol あたりの質量変化
    pool.push(() => {
      const wrongs = [X.k * X.Md, X.M, X.k * X.Md + X.M, Math.abs(X.Md - X.M), Math.abs(dPer) * 2, X.Md].filter(
        (v) => v !== Math.abs(dPer),
      );
      const q = numChoices(Math.abs(dPer), wrongs, plain, "g");
      const inc = dPer > 0;
      return {
        prompt: `${X.sol}に${X.metal}を入れ、析出した${X.dep}が${X.metal}の表面にすべてついたままであるとする。${X.metal} 1 mol が反応したとき、固体全体の質量は何 g ${inc ? "増加" : "減少"}するか。最も適当なものを選べ。`,
        ...q,
        steps: [
          `${X.eqn} より、${X.mf} 1 mol が溶けて ${X.df} ${X.k} mol が析出する`,
          `増える分 ${X.Md} × ${X.k} ＝ ${X.k * X.Md} g、減る分 ${X.M} g`,
          `${X.k * X.Md} − ${X.M} ＝ ${dPer < 0 ? "−" : ""}${Math.abs(dPer)} → ${Math.abs(dPer)} g ${inc ? "増加" : "減少"}`,
        ],
        explanation: inc
          ? "析出した金属の質量だけでなく、溶けて減った金属の質量も考える。"
          : "Zn（65）が溶けて Cu（64）が析出するので、わずか 1 g だが減少する。銅が析出するから増えると決めつけないこと。",
      };
    });
    // 途中の点・生じたイオン
    pool.push(() => {
      if (mid && Math.random() < 0.6) {
        const rem = (nIon - mid.nMetal * X.k) / (V / 1000);
        need(rem > 0);
        const a = answer(rem, { unit: "mol/L" });
        const first =
          mid.d !== null
            ? `${mid.label}の質量の増加 ${mid.d.toFixed(2)} g ÷ ${dPer} ＝ ${sciStr(mid.nMetal, 3)} mol の ${X.mf} が反応`
            : `${X.metal}がすべて反応している：${mid.x.toFixed(2)} ÷ ${X.M} ＝ ${sciStr(mid.nMetal, 3)} mol`;
        return {
          prompt: `${mid.label}の水溶液中に残っている ${X.ion} のモル濃度は何 mol/L か。`,
          ...a,
          steps: [
            first,
            `はじめの ${X.ion} ＝ ${sciStr(nIon, 3)} mol（${X.ion} がすべて反応したときの量から求める）、反応した ${X.ion} ＝ ${sciStr(mid.nMetal * X.k, 3)} mol`,
            `(${sciStr(nIon, 3)} − ${sciStr(mid.nMetal * X.k, 3)}) ÷ ${giv(V / 1000)} ＝ ${eq(rem, a)} mol/L`,
          ],
          explanation: `はじめの ${X.ion} の量は、${X.ion} がすべて反応したときのデータから求める。そこから反応した分（${X.mf} の ${X.k} 倍）を引く。`,
        };
      }
      const cp = nMetal / (V / 1000);
      const a = answer(cp, { unit: "mol/L" });
      return {
        prompt: `${X.ion} がすべて反応したあとの水溶液中の ${X.prod} のモル濃度は何 mol/L か。`,
        ...a,
        steps: [...findN, `${X.prod} ＝ 溶けた ${X.mf} ＝ ${sciStr(nMetal, 3)} mol → ÷ ${giv(V / 1000)} L ＝ ${eq(cp, a)} mol/L`],
        explanation:
          X.k === 2
            ? "Ag^{+} 2 mol が反応して生じる Zn^{2+}・Cu^{2+} は 1 mol。もとの Ag^{+} の濃度の半分になる。"
            : "Cu^{2+} 1 mol が反応すると、金属のイオンが 1 mol 生じる。",
      };
    });
    // イオン化傾向
    pool.push(() => {
      const exp = X.series;
      const pairs = [];
      for (let i = 0; i < SERIES.length; i++) for (let j = 0; j < SERIES.length; j++) if (i !== j) pairs.push([i, j]);
      const ok = pairs.filter(([mI, sI]) => mI < sI && !(mI === exp[0] && sI === exp[1]));
      const bad = pairs.filter(([mI, sI]) => mI > sI);
      const [cm, cs] = pick(ok);
      const txt = ([mI, sI]) => `${SERIES[sI].s}に${SERIES[mI].m}の板を入れる`;
      const q = textChoices(txt([cm, cs]), shuffle(bad).slice(0, 4).map(txt));
      return {
        prompt: `この実験では、${X.metal}の表面に${X.dep}が析出した。同じように、金属の表面に別の金属が析出するものを1つ選べ。`,
        ...q,
        steps: [
          `${X.metal}が電子を失って ${X.prod} になり、${X.ion} が電子を受け取って${X.dep}になった → イオン化傾向は ${X.mf} ＞ ${X.df}`,
          "イオン化傾向：Zn ＞ Fe ＞ Sn ＞ Pb ＞ Cu ＞ Ag。板の金属の方が大きいときだけ析出する",
          `${SERIES[cm].m}（板）＞ ${SERIES[cs].m}（イオン）なので析出する`,
        ],
        explanation:
          "イオン化傾向の大きい金属は陽イオンになりやすい。板の金属が水溶液中の金属イオンの金属よりイオン化傾向が大きいときに、イオンが金属として析出する。",
      };
    });
    // グラフ（条件を変えた実験）
    pool.push(() => {
      const cond = pick([
        { t: `濃度を2倍にした${X.sol} ${V} mL`, r: 2 },
        { t: `濃度を半分にした${X.sol} ${V} mL`, r: 0.5 },
        { t: `同じ${X.sol} ${V * 2} mL`, r: 2 },
        { t: `同じ${X.sol} ${V / 2} mL`, r: 0.5 },
      ]);
      const slope = (X.k * X.Md) / X.M;
      const P = nIon * X.Md;
      const xb = nMetal * X.M;
      const R = cond.r;
      const xMax = axis(xb * Math.max(R, 1) * 1.5, 1);
      const yMax = axis(P * Math.max(R, 1), 1.15);
      const ln = (bx, py, base) =>
        mini({ label: `加えた${X.metal}（g）`, ...xMax }, { label: `${X.dep}（g）`, ...yMax }, [
          ...(base
            ? [
                {
                  name: "もとの実験",
                  ref: true,
                  marker: "none",
                  points: [
                    [0, 0],
                    [xb, P],
                    [xMax.max, P],
                  ],
                },
              ]
            : []),
          {
            name: "変えた実験",
            marker: "none",
            style: "solid",
            points: [
              [0, 0],
              [bx, py],
              [xMax.max, py],
            ],
          },
        ]);
      const correct = ln(xb * R, P * R, true);
      const wrongs = [ln(xb, P, true), ln(xb, P * R, true), ln(xb * R, P, true)];
      return {
        prompt: `${X.powder}を、加える質量を変えて${cond.t}にそれぞれ加え、十分に反応させた。加えた${X.metal}の質量と析出した${X.dep}の質量の関係を表すグラフとして最も適当なものを選べ。灰色の破線は、この実験と同じ量の水溶液の場合を表す。`,
        ...graphChoices(correct, wrongs),
        steps: [
          `${X.metal}が足りない間は、${X.metal}がすべて反応 → 傾き（${X.metal} 1 g あたりの${X.dep}）は水溶液の量によらず同じ`,
          `${X.ion} の物質量が ${R === 2 ? "2倍" : "半分"} → 析出する${X.dep}の最大量も、折れ曲がる点の${X.metal}の質量も ${R === 2 ? "2倍" : "半分"}`,
        ],
        explanation: `はじめの直線の傾きは反応式（${X.mf} ${X.M} g から ${X.df} ${X.k * X.Md} g）で決まり、水溶液の濃度や体積では変わらない。変わるのは ${X.ion} がなくなる点の位置。`,
      };
    });
    const ttl = `${X.metal}と${X.sol}の反応`;
    pool.push(() => metalIonOxQ(X));
    pool.push(metalIonAlQ);
    return { title: ttl, lead, graphs, questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 4. 過酸化水素の分解
// ====================================================================
const h2o2Decomp = {
  id: "h2o2-decomposition",
  name: "過酸化水素の分解と発生する酸素",
  gen() {
    const method = pick(["water", "syringe", "mass"]);
    const unknown = Math.random() < 0.6; // 濃度のわからないオキシドールをうすめて使う
    let c; // 反応させた過酸化水素水の濃度（真の値）
    let V;
    let D = 1;
    if (unknown) {
      const c0 = (rnd(2.7, 3.3) * 10) / 34;
      if (method === "mass") {
        D = pick([1, 1, 2]);
        V = pick([20, 25, 30, 40, 50]);
      } else {
        D = pick([2, 4, 5, 10]);
        V = pick([10, 20, 25]);
      }
      c = c0 / D;
    } else {
      c = method === "mass" ? pick([0.8, 1, 1.2, 1.5]) : pick([0.2, 0.25, 0.3, 0.4, 0.5]);
      V = method === "mass" ? pick([20, 25, 30, 40]) : pick([10, 20, 25]);
    }
    const nO2T = (c * V) / 2000;
    const times = pick([
      [0, 1, 2, 3, 4, 6, 8, 10],
      [0, 0.5, 1, 1.5, 2, 3, 4, 5],
      [0, 2, 4, 6, 8, 12, 16, 20],
    ]);
    const tau = rnd(1.1, 1.8) * (times[times.length - 1] / 10);
    let ys;
    let yMax;
    let unit;
    let yLabel;
    if (method === "mass") {
      yMax = r2(nO2T * 32);
      need(yMax >= 0.2 && yMax <= 1.2);
      ys = times.map((t, i) => (i >= times.length - 2 ? yMax : r2(yMax * (1 - Math.exp(-t / tau)))));
      unit = "g";
      yLabel = "減少した質量（g）";
    } else {
      yMax = Math.round(nO2T * VM * 1000);
      need(method === "syringe" ? yMax >= 35 && yMax <= 95 : yMax >= 40 && yMax <= 240);
      need(fits3(yMax));
      ys = times.map((t, i) => (i >= times.length - 2 ? yMax : Math.round(yMax * (1 - Math.exp(-t / tau)))));
      unit = "mL";
      yLabel = "酸素の体積（mL）";
    }
    for (let i = 1; i < ys.length - 1; i++) need(ys[i] > ys[i - 1]);
    need(ys[ys.length - 3] < yMax);
    // 測定値から
    const nO2 = method === "mass" ? yMax / 32 : yMax / (VM * 1000);
    const cMeas = (nO2 * 2) / (V / 1000);
    const fmtY = (y) => (method === "mass" ? y.toFixed(2) : String(y));
    const tUnit = "分";
    const solText = unknown
      ? D === 1
        ? `市販のオキシドール（過酸化水素水）${s3(V)} mL`
        : `市販のオキシドールを水で正確に ${D} 倍にうすめた水溶液 ${s3(V)} mL`
      : `${s3(c)} mol/L の過酸化水素水 ${s3(V)} mL`;
    const setup = {
      water: `${solText}を三角フラスコに入れ、酸化マンガン(Ⅳ) MnO_{2} の粉末を少量加えた。発生した気体を水上置換でメスシリンダーに集め、その体積を一定時間ごとに測定した。体積は ${STD} での値に換算してある。`,
      syringe: `${solText}を試験管に入れ、ゴム栓でつないだガラス注射器（気体を集める器具）を取りつけてから、酸化マンガン(Ⅳ) MnO_{2} の粉末を少量加えた。注射器にたまった気体の体積を一定時間ごとに測定した。体積は ${STD} での値に換算してある。`,
      mass: `${solText}を入れたビーカーを電子てんびんにのせ、酸化マンガン(Ⅳ) MnO_{2} の粉末を少量加えた。発生した気体は空気中に出ていくようにして、はじめからの質量の減少を一定時間ごとに記録した。水の蒸発は無視できるものとする。`,
    }[method];
    const lead = `${setup}

| 時間（${tUnit}） | ${times.join(" | ")} |
| ${yLabel} | ${ys.map(fmtY).join(" | ")} |

過酸化水素は 2H_{2}O_{2} → 2H_{2}O ＋ O_{2} のように分解する。${unknown ? "オキシドールの密度は 1.0 g/cm^{3}、" : ""}H_{2}O_{2} の分子量は 34、O_{2} の分子量は 32 とする。反応による水溶液の体積の変化は無視できるものとする。`;
    const pts = times.map((t, i) => [t, ys[i]]);
    const graphs = [
      {
        id: "g1",
        title: `図　時間と${method === "mass" ? "質量の減少" : "発生した酸素の体積"}`,
        kind: "line",
        x: { label: `時間（${tUnit}）`, min: 0, max: times[times.length - 1], step: times[times.length - 1] / 5 },
        y: { label: yLabel, ...axis(yMax) },
        series: [{ name: "測定値", legend: false, marker: "circle", points: pts }],
      },
    ];
    const toN =
      method === "mass"
        ? `発生した O_{2} の質量 ＝ 減少した質量の最大値 ${fmtY(yMax)} g → ${fmtY(yMax)} ÷ 32 ＝ ${sciStr(nO2, 3)} mol`
        : `発生した O_{2} ＝ ${yMax} mL ÷ 22400 mL/mol ＝ ${sciStr(nO2, 3)} mol`;
    const pool = [];
    // 濃度・質量パーセント
    pool.push(() => {
      need(unknown);
      const pct = Math.random() < 0.5 && D > 0;
      const c0 = cMeas * D;
      if (pct) {
        const val = (c0 * 34) / 10;
        const a = answer(val, { unit: "％" });
        return {
          prompt: "もとのオキシドールに含まれる H_{2}O_{2} の質量パーセント濃度は何％か。",
          ...a,
          steps: [
            "質量・体積が変化しなくなった値から、すべての H_{2}O_{2} が分解したときの O_{2} を求める",
            `${toN} → H_{2}O_{2} はその2倍 ${sciStr(nO2 * 2, 3)} mol`,
            `${D > 1 ? `もとのオキシドール ${s3(V)} mL 分に直すと ${D} 倍。` : ""}濃度 ${fmtSig(c0, 3)} mol/L → 1 L（1000 g）中 ${fmtSig(c0 * 34, 3)} g`,
            `${fmtSig(c0 * 34, 3)} ÷ 1000 × 100 ＝ ${eq(val, a)} ％`,
          ],
          explanation:
            "H_{2}O_{2} 2 mol から O_{2} 1 mol。係数の比を見落とすと半分の値になる。" + (D > 1 ? `うすめた倍率 ${D} 倍も忘れずに。` : ""),
        };
      }
      const a = answer(c0, { unit: "mol/L" });
      return {
        prompt: "もとのオキシドールに含まれる H_{2}O_{2} のモル濃度は何 mol/L か。",
        ...a,
        steps: [
          "変化しなくなった値＝ H_{2}O_{2} がすべて分解したときの量",
          `${toN} → H_{2}O_{2} ＝ × 2 ＝ ${sciStr(nO2 * 2, 3)} mol`,
          `${sciStr(nO2 * 2, 3)} ÷ ${giv(V / 1000)} L${D > 1 ? ` × ${D}` : ""} ＝ ${eq(c0, a)} mol/L`,
        ],
        explanation:
          "2H_{2}O_{2} → O_{2} なので H_{2}O_{2} は O_{2} の2倍。" +
          (D > 1 ? `うすめた水溶液の濃度に ${D} をかけてもとの濃度にする。` : ""),
      };
    });
    // 途中の時刻
    pool.push(() => {
      const i = pick([1, 2, 3].filter((j) => ys[j] / yMax > 0.3 && ys[j] / yMax < 0.9));
      need(i);
      if (Math.random() < 0.5) {
        const val = (ys[i] / yMax) * 100;
        const a = answer(val, { dp: 0, unit: "％" });
        return {
          prompt: `反応開始から ${times[i]} ${tUnit}後までに分解した H_{2}O_{2} は、はじめにあった H_{2}O_{2} の何％か。`,
          ...a,
          steps: [
            "発生した O_{2} の量は分解した H_{2}O_{2} の量に比例する",
            `${times[i]} ${tUnit}後 ${fmtY(ys[i])} ${unit}、すべて分解したとき ${fmtY(yMax)} ${unit}`,
            `${fmtY(ys[i])} ÷ ${fmtY(yMax)} × 100 ＝ ${a.display} ％`,
          ],
          explanation: "最後に一定になった値が、H_{2}O_{2} がすべて分解したときの量（100％）にあたる。",
        };
      }
      const n0 = nO2 * 2;
      const nt = method === "mass" ? (ys[i] / 32) * 2 : (ys[i] / 22400) * 2;
      const rem = (n0 - nt) / (V / 1000);
      const a = answer(rem, { unit: "mol/L" });
      return {
        prompt: `反応開始から ${times[i]} ${tUnit}後に、水溶液中に残っている H_{2}O_{2} のモル濃度は何 mol/L か。`,
        ...a,
        steps: [
          `はじめの H_{2}O_{2} ＝ すべて分解したときの O_{2} の2倍 ＝ ${sciStr(n0, 3)} mol`,
          `${times[i]} ${tUnit}後までの O_{2} ${fmtY(ys[i])} ${unit} → 分解した H_{2}O_{2} ＝ ${sciStr(nt, 3)} mol`,
          `(${sciStr(n0, 3)} − ${sciStr(nt, 3)}) ÷ ${giv(V / 1000)} L ＝ ${eq(rem, a)} mol/L`,
        ],
        explanation: "残っている量＝はじめの量 − 分解した量。はじめの量は、最後に一定になった値から求める。",
      };
    });
    // O2 の質量・体積
    pool.push(() => {
      if (method === "mass") {
        const vol = nO2 * VM * 1000;
        const a = answer(vol, { unit: "mL" });
        return {
          prompt: `発生した酸素の体積は、${STD} で何 mL か。`,
          ...a,
          steps: ["質量の減少は、空気中に出ていった酸素の質量", toN, `${sciStr(nO2, 3)} × 22400 ＝ ${eq(vol, a)} mL`],
          explanation: "MnO_{2} は触媒で質量が変わらないので、減った質量はすべて O_{2}。",
        };
      }
      const m = nO2 * 32;
      const a = answer(m, { unit: "g" });
      return {
        prompt: "発生した酸素の質量は全部で何 g か。",
        ...a,
        steps: ["体積が一定になった値が、発生した酸素の全量", toN, `${sciStr(nO2, 3)} × 32 ＝ ${eq(m, a)} g`],
        explanation: "O_{2} のモル質量は 32 g/mol（O の 16 ではない）。",
      };
    });
    // MnO2 のはたらき
    pool.push(() => {
      const q = textChoices("触媒としてはたらき、反応の前後で MnO_{2} 自身の質量は変わらない", [
        "酸化剤としてはたらき、MnO_{2} は Mn^{2+} になって溶けるので質量が減る",
        "MnO_{2} 自身が分解して酸素を出すので、反応後は質量が減る",
        "還元剤としてはたらき、生じた酸素と結びつくので質量が増える",
        "発生する水を吸収する乾燥剤としてはたらく",
      ]);
      return {
        prompt: "この実験で加えた MnO_{2} のはたらきとして最も適当なものを選べ。",
        ...q,
        steps: [
          "反応式 2H_{2}O_{2} → 2H_{2}O ＋ O_{2} に MnO_{2} は出てこない",
          "反応を速くするが自身は変化しない → 触媒。ろ過して取り出すと同じ質量が残る",
        ],
        explanation: "酸素は H_{2}O_{2} から生じる。MnO_{2} は何度でも使える触媒で、発生する酸素の総量は MnO_{2} の量に関係しない。",
      };
    });
    // グラフ
    pool.push(() => {
      const conds = [
        { t: "同じ過酸化水素水の体積だけを半分にして", P: 0.5, k: 1 },
        { t: "過酸化水素水の体積は同じで、濃度を2倍にして", P: 2, k: 1 },
        { t: "同じ過酸化水素水に同じ体積の水を加えてから", P: 1, k: 2 },
        { t: "加える MnO_{2} の量を2倍にして", P: 1, k: 0.5 },
        { t: "同じ過酸化水素水の体積を2倍にして", P: 2, k: 1 },
      ];
      const cd = pick(conds);
      const tMax = times[times.length - 1];
      const curve = (P, k) =>
        Array.from({ length: 26 }, (_, j) => {
          const t = clean((tMax * j) / 25);
          return [t, clean(yMax * P * (1 - Math.exp(-t / (tau * k))))];
        });
      const ax = { label: `時間（${tUnit}）`, min: 0, max: tMax, step: tMax / 5 };
      const ay = { label: yLabel, ...axis(yMax * 2, 1.1) };
      const spec = (P, k) =>
        mini(ax, ay, [
          { name: "もとの実験", ref: true, marker: "none", points: curve(1, 1) },
          { name: "変えた実験", marker: "none", style: "solid", points: curve(P, k) },
        ]);
      const combos = [];
      for (const P of [0.5, 1, 2]) for (const k of [0.5, 1, 2]) if (P !== cd.P && !(P === 1 && k === 1)) combos.push([P, k]);
      const wr = shuffle(combos)
        .slice(0, 3)
        .map(([P, k]) => spec(P, k));
      return {
        prompt: `${cd.t}、同じ温度で同じ実験を行った。結果を表すグラフとして最も適当なものを選べ。灰色の破線はもとの実験の結果である。`,
        ...graphChoices(spec(cd.P, cd.k), wr),
        steps: [
          "最後に一定になる値は、はじめにあった H_{2}O_{2} の物質量で決まる",
          cd.P === 1
            ? "H_{2}O_{2} の物質量は変わらない → 最後の値はもとと同じ"
            : `H_{2}O_{2} の物質量が ${cd.P === 2 ? "2倍" : "半分"} → 最後の値も ${cd.P === 2 ? "2倍" : "半分"}`,
          cd.k === 1
            ? "濃度は同じか大きくなるので、分解が終わるまでの時間はもとと同じ程度か短い"
            : cd.k === 2
              ? "水でうすめると濃度が小さくなり、分解はゆっくりになる"
              : "触媒を増やすと分解は速くなるが、発生する酸素の総量は変わらない",
        ],
        explanation:
          "発生する酸素の総量は H_{2}O_{2} の物質量（濃度 × 体積）だけで決まる。触媒の量や水を加えることは、総量ではなく速さに影響する。",
      };
    });
    // 水上置換の理由
    pool.push(() => {
      need(method === "water");
      const q = textChoices("酸素は水に溶けにくいから", [
        "酸素は空気より軽いから",
        "酸素は水と反応して体積が一定になるから",
        "酸素は空気より重く、下にたまりやすいから",
        "酸素は水によく溶けるので、溶けた量からも体積がわかるから",
      ]);
      return {
        prompt: "この実験で、発生した酸素を水上置換で集めることができる理由として最も適当なものを選べ。",
        ...q,
        steps: ["水上置換は、水に溶けにくい気体を集める方法", "O_{2} は水にほとんど溶けない → 集めた体積がそのまま発生した量になる"],
        explanation:
          "空気より重いか軽いかは、上方置換・下方置換を選ぶときの基準。水に溶けやすい気体（アンモニアなど）は水上置換では集められない。",
      };
    });
    pool.push(h2o2OxQ);
    // 実験Ⅱ：同じ水溶液を KMnO4 で滴定する（実験Ⅰで求めた濃度を使う）
    pool.push(() => {
      need(unknown);
      const opts = [];
      for (const F of [1, 10])
        for (const vt of [5, 10, 20])
          for (const ck of [0.01, 0.02]) {
            const v = (cMeas * vt * 0.4) / ck / F;
            if (v >= 6 && v <= 30) opts.push([F, vt, ck, v]);
          }
      need(opts.length > 0);
      const [F, vt, ck, v] = pick(opts);
      const a = answer(v, { unit: "mL" });
      const sol = D > 1 ? "うすめたオキシドール" : "オキシドール";
      const cT = cMeas / F;
      return {
        prompt: `上の実験（実験Ⅰ）に続けて、実験Ⅱとして、実験Ⅰで用いたものと同じ${sol}${F > 1 ? `を水で正確に ${F} 倍にうすめ、その` : ""} ${s3(vt)} mL を希硫酸で酸性にし、${s3(ck)} mol/L の過マンガン酸カリウム水溶液で滴定した。終点までに要する KMnO_{4} 水溶液は何 mL か。MnO_{4}^{-} と H_{2}O_{2} は、それぞれ MnO_{4}^{-} ＋ 8H^{+} ＋ 5e^{-} → Mn^{2+} ＋ 4H_{2}O、H_{2}O_{2} → O_{2} ＋ 2H^{+} ＋ 2e^{-} のようにはたらく。`,
        ...a,
        steps: [
          `実験Ⅰ：${toN} → H_{2}O_{2} ＝ ${sciStr(nO2 * 2, 3)} mol → ${sol}の濃度 ＝ ${sciStr(nO2 * 2, 3)} ÷ ${giv(V / 1000)} L ＝ ${fmtSig(cMeas, 3)} mol/L`,
          `実験Ⅱ：${F > 1 ? `${F} 倍にうすめて ${fmtSig(cT, 3)} mol/L。` : ""}H_{2}O_{2} ＝ ${fmtSig(cT, 3)} × ${s3(vt)}/1000 ＝ ${sciStr((cT * vt) / 1000, 3)} mol。電子の数より KMnO_{4} : H_{2}O_{2} ＝ 2 : 5`,
          `KMnO_{4} ＝ ${sciStr((cT * vt * 0.4) / 1000, 3)} mol → ÷ ${s3(ck)} mol/L ＝ ${eq(v, a)} mL`,
        ],
        explanation:
          "分解の実験（実験Ⅰ）で決めた濃度を、酸化還元滴定（実験Ⅱ）に使う。実験Ⅰは H_{2}O_{2} : O_{2} ＝ 2 : 1、実験Ⅱは KMnO_{4} : H_{2}O_{2} ＝ 2 : 5。どちらの比をどこで使うかを取りちがえないこと。",
      };
    });
    return { title: "過酸化水素の分解", lead, graphs, questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 5. ステアリン酸の単分子膜とアボガドロ定数
// ====================================================================
const monolayer = {
  id: "monolayer-avogadro",
  name: "ステアリン酸の単分子膜でアボガドロ定数",
  gen() {
    const mode = pick(["NA", "NA", "area"]);
    const solvent = pick(["ヘキサン", "シクロヘキサン"]);
    const dil = Math.random() < 0.5;
    let dilF = 1;
    let gPerML;
    let prep;
    let prepTalk; // 会話文の場面での言い方
    if (dil) {
      const w = pick([0.142, 0.213, 0.284, 0.355]);
      const take = pick([5, 10]);
      gPerML = (w / 100) * (take / 100);
      dilF = 100 / take;
      prep = `ステアリン酸 ${giv(w, 3)} g を${solvent}に溶かして 100 mL とした。この溶液 ${s3(take)} mL をとり、${solvent}を加えて 100 mL とした（溶液A）。`;
      prepTalk = `ステアリン酸 ${giv(w, 3)} g を${solvent}に溶かして 100 mL にした溶液を用意してあるよ。この溶液 ${s3(take)} mL をとって、${solvent}を加えて 100 mL にしたものを溶液Aとしよう。`;
    } else {
      const w = pick([0.0142, 0.0213, 0.0284, 0.0355, 0.0426]);
      gPerML = w / 100;
      prep = `ステアリン酸 ${giv(w, 3)} g を${solvent}に溶かして 100 mL とした（溶液A）。`;
      prepTalk = `ステアリン酸 ${giv(w, 3)} g を${solvent}に溶かして 100 mL にしたものを、溶液Aとして使おう。`;
    }
    const N = pick([40, 50, 25]);
    const dv = 1 / N;
    const aT = pick([0.2, 0.21, 0.22]); // nm^2
    const aGiven = 2.2; // ×10^-15 cm^2
    const molPerDrop = (gPerML * dv) / 284;
    need(molPerDrop > 0);
    const useTable = Math.random() < 0.5;
    const ks = useTable ? [1, 2, 3, 4] : [pick([1, 2, 3])];
    const noise = rnd(0.92, 1.08);
    const area1 = molPerDrop * 6.0e23 * aT * 1e-14 * noise; // 1滴あたりの面積 cm^2
    const areas = ks.map((k) => Math.round(area1 * k));
    need(areas[0] >= 12 && areas[areas.length - 1] <= 400 && areas.every(fits3));
    const kU = ks[ks.length - 1];
    const A = areas[areas.length - 1];
    const molFilm = molPerDrop * kU;
    const massDrop = gPerML * dv;
    const data = useTable
      ? `| 落とした滴数 | ${ks.join(" | ")} |
| 膜の面積（cm^{2}） | ${areas.join(" | ")} |

膜の面積は、落とした滴数にほぼ比例していた。`
      : `溶液Aを ${kU} 滴落としたとき、膜の面積は ${A} cm^{2} であった。`;
    // 会話文の場面：溶液Aのつくり方・1滴の体積（・膜の面積）は先生と生徒の会話の中にある
    const talk = Math.random() < 0.3;
    const body = talk
      ? `先生：「${prepTalk}」
生徒：「先の細いピペットで溶液Aを落としてみたら、1.00 mL がちょうど ${N} 滴でした。」
先生：「では、水を入れた広い容器の水面に、溶液Aを1滴ずつ落としていこう。${solvent}はすぐに蒸発して、ステアリン酸だけが水面にすき間なく1層に広がるよ。」
${
  useTable
    ? `生徒：「落とした滴数と膜の面積を表にまとめました。」

${data}`
    : `生徒：「溶液Aを ${kU} 滴落としたら、膜の面積は ${A} cm^{2} になりました。」`
}`
      : `${prep}
溶液Aを先の細いピペットで落とすと、1.00 mL が ${N} 滴であった。水を入れた広い容器の水面に、溶液Aを1滴ずつ落とした。${solvent}はすぐに蒸発し、ステアリン酸だけが水面にすき間なく1層に広がった。

${data}`;
    const lead = `ステアリン酸 C_{17}H_{35}COOH の分子は、水面に1層に並んで膜（単分子膜）をつくる。これを利用して、${talk ? "先生と生徒が次のような会話をしながら実験を行った" : "次の実験を行った"}。

${body}

ステアリン酸の分子量は 284 とする。${mode === "NA" ? `ステアリン酸1分子が水面で占める面積は ${aGiven}×10^{-15} cm^{2} とする。` : "アボガドロ定数は 6.0×10^{23}/mol とする。"}`;
    const useLine = useTable ? `表の ${kU} 滴のときの値を使う：${kU} 滴で ${A} cm^{2}` : `${kU} 滴で ${A} cm^{2}`;
    const molLine = `ステアリン酸の物質量 ＝ ${sciStr(gPerML, 3)} g/mL × ${giv(dv, 3)} mL × ${kU} 滴 ÷ 284 ＝ ${sciStr(molFilm, 3)} mol`;
    const nFilmNA = A / (aGiven * 1e-15);
    const pool = [];
    // 1滴中の質量（選択肢）
    pool.push(() => {
      const fmt = (v) => sciStr(v, 2);
      const q = numChoices(
        massDrop,
        [massDrop * 10, massDrop / 10, gPerML * N, massDrop * N, gPerML, dil ? massDrop * dilF : massDrop * 100],
        fmt,
        "g",
      );
      return {
        prompt: "溶液A 1滴に含まれるステアリン酸の質量は何 g か。最も適当なものを選べ。",
        ...q,
        steps: [
          dil
            ? `溶液A 1 mL 中のステアリン酸：はじめの溶液を うすめた分も考えて ${sciStr(gPerML, 3)} g`
            : `溶液A 1 mL 中のステアリン酸 ＝ ${sciStr(gPerML, 3)} g`,
          `1滴 ＝ 1.00/${N} ＝ ${giv(dv, 3)} mL`,
          `${sciStr(gPerML, 3)} × ${giv(dv, 3)} ＝ ${sciStr(massDrop, 3)} g`,
        ],
        explanation:
          "濃度（g/mL）× 1滴の体積。1.00 mL が N 滴なら1滴は 1/N mL（N mL ではない）。" + (dil ? "途中でうすめた倍率も忘れずに。" : ""),
      };
    });
    // 膜の分子の数
    pool.push(() => {
      const val = mode === "NA" ? nFilmNA : molFilm * 6.0e23;
      const a = answer(val, { unit: "個", sci: true });
      return {
        prompt: `${kU} 滴分の膜をつくっているステアリン酸分子は何個か。`,
        ...a,
        steps:
          mode === "NA"
            ? ["膜は1層なので、分子の数 ＝ 膜の面積 ÷ 1分子が占める面積", useLine, `${A} ÷ (${aGiven}×10^{-15}) ＝ ${eq(val, a)} 個`]
            : ["分子の数 ＝ 物質量 × アボガドロ定数", molLine, `${sciStr(molFilm, 3)} × 6.0×10^{23} ＝ ${eq(val, a)} 個`],
        explanation:
          mode === "NA"
            ? "単分子膜は分子がすき間なく1層に並んだものなので、面積を1分子の面積で割れば個数になる。"
            : "滴数をかけ忘れないこと。",
      };
    });
    // アボガドロ定数
    pool.push(() => {
      need(mode === "NA");
      const NA = nFilmNA / molFilm;
      const a = answer(NA, { unit: "/mol", sci: true });
      return {
        prompt: "この実験の結果から求められるアボガドロ定数は何 /mol か。",
        ...a,
        steps: [
          `分子の数：${useLine} → ${A} ÷ (${aGiven}×10^{-15}) ＝ ${sciStr(nFilmNA, 3)} 個`,
          molLine,
          `アボガドロ定数 ＝ 分子の数 ÷ 物質量 ＝ ${eq(NA, a)} /mol`,
        ],
        explanation: "「個数 ÷ 物質量」で 1 mol あたりの個数になる。実験値なので 6.0×10^{23} からずれることがある。",
      };
    });
    // 1分子の面積
    pool.push(() => {
      need(mode === "area");
      const nn = molFilm * 6.0e23;
      const aMeas = (A / nn) * 1e14;
      const a = answer(aMeas, { unit: "nm^{2}" });
      return {
        prompt: "ステアリン酸1分子が水面で占める面積は何 nm^{2} か。1 nm^{2} ＝ 1×10^{-14} cm^{2} である。",
        ...a,
        steps: [
          molLine + ` → 分子 ${sciStr(nn, 3)} 個`,
          `1分子あたり ＝ ${A} ÷ ${sciStr(nn, 3)} ＝ ${sciStr(A / nn, 3)} cm^{2}`,
          `÷ 10^{-14} ＝ ${eq(aMeas, a)} nm^{2}`,
        ],
        explanation: "膜は1層なので、面積を分子の数で割ると1分子の面積。cm^{2} から nm^{2} への換算（1 nm ＝ 10^{-7} cm）に注意。",
      };
    });
    // 並び方
    pool.push(() => {
      const q = textChoices("−COOH の部分は親水性なので水側に、炭化水素基 C_{17}H_{35}− の部分は疎水性なので空気側に向いて並ぶ", [
        "炭化水素基の部分は親水性なので水側に、−COOH の部分は疎水性なので空気側に向いて並ぶ",
        "分子全体が親水性なので、水に溶けて水面近くに均一に広がる",
        "−COOH の部分も炭化水素基も疎水性なので、分子が水面に横にねて並ぶ",
        "ステアリン酸は水と中和反応して塩になり、その塩が水面に並ぶ",
      ]);
      return {
        prompt: "ステアリン酸の分子が水面で1層に並ぶときの向きと理由として最も適当なものを選べ。",
        ...q,
        steps: ["−COOH は水分子と水素結合をつくりやすい（親水性）", "長い炭化水素基は水となじまない（疎水性） → 水面に立つように並ぶ"],
        explanation: "親水性の部分が水に、疎水性の部分が外に向くので1層の膜になる。向きを逆に覚えないこと。",
      };
    });
    // 溶媒
    pool.push(() => {
      const q = textChoices(`${solvent}は水に溶けず、すぐに蒸発して水面にステアリン酸だけが残るから`, [
        `${solvent}は水によく溶け、ステアリン酸を水中に均一に広げるから`,
        `${solvent}はステアリン酸と反応して、水に溶けやすい物質に変えるから`,
        `${solvent}は水より密度が大きく、ステアリン酸を水底に沈めるから`,
        `${solvent}は蒸発しにくく、膜の面積を長い時間一定に保つから`,
      ]);
      return {
        prompt: `ステアリン酸を水ではなく${solvent}に溶かして用いる理由として最も適当なものを選べ。`,
        ...q,
        steps: [
          "ステアリン酸は水にほとんど溶けないので、少量を正確にはかって落とすには溶液にする必要がある",
          `${solvent}は揮発しやすく水と混じらない → 蒸発すると膜にはステアリン酸だけが残る`,
        ],
        explanation: "溶媒が膜の中に残ると、膜の面積が分子の数を表さなくなる。",
      };
    });
    // 誤差
    pool.push(() => {
      const target = mode === "NA" ? "アボガドロ定数" : "1分子が占める面積";
      const q = textChoices(`膜の面積がすべて1層の場合より小さくなるので、求めた${target}は小さくなる`, [
        `膜の面積がすべて1層の場合より大きくなるので、求めた${target}は大きくなる`,
        `膜の面積は変わらないので、求めた${target}は変わらない`,
        `ステアリン酸の物質量が多く見積もられるので、求めた${target}は大きくなる`,
        `膜の面積がすべて1層の場合より小さくなるので、求めた${target}は大きくなる`,
      ]);
      return {
        prompt: `膜の一部で分子が2層に重なっていたとすると、この実験の結果から求めた${target}は真の値と比べてどうなるか。最も適当なものを選べ。`,
        ...q,
        steps: [
          "重なった分だけ、同じ数の分子が占める面積が小さくなる",
          mode === "NA"
            ? "面積 ÷ 1分子の面積で求める分子の数が少なくなる → 個数 ÷ 物質量も小さくなる"
            : "面積 ÷ 分子の数で求める1分子の面積が小さくなる",
        ],
        explanation: "落としたステアリン酸の物質量は変わらない。変わるのは測った面積だけなので、面積に比例する値が小さくなる。",
      };
    });
    pool.push(monoSeigoQ);
    return { title: "単分子膜でアボガドロ定数を求める", lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 6. 気体の分子量
// ====================================================================
const GASES = [
  { name: "メタン", f: "CH_{4}", M: 16 },
  { name: "窒素", f: "N_{2}", M: 28 },
  { name: "酸素", f: "O_{2}", M: 32 },
  { name: "アルゴン", f: "Ar", M: 40 },
  { name: "プロパン", f: "C_{3}H_{8}", M: 44 },
  { name: "二酸化炭素", f: "CO_{2}", M: 44 },
  { name: "ブタン", f: "C_{4}H_{10}", M: 58 },
  { name: "ネオン", f: "Ne", M: 20 },
  { name: "エタン", f: "C_{2}H_{6}", M: 30 },
];
const gasMolar = {
  id: "gas-molar-mass",
  name: "気体の分子量を求める",
  gen() {
    const method = pick(["water", "water-table", "syringe", "flask"]);
    const cands = method.startsWith("water") ? GASES.filter((g) => g.f !== "CO_{2}") : GASES;
    const G = pick(
      cands.filter(
        (g) =>
          ["CH_{4}", "O_{2}", "Ar", "C_{3}H_{8}", "C_{4}H_{10}", "CO_{2}", "N_{2}"].includes(g.f) &&
          !(method === "flask" && g.f === "O_{2}"),
      ),
    );
    let lead;
    let Mm; // 測定値から求まる分子量
    let nGas; // 測定した気体の物質量
    let mGas;
    let vGas; // mL (STD)
    let mStep;
    const extra = "原子量は H＝1.0, C＝12, N＝14, O＝16, Ne＝20, Ar＝40 とする。";
    if (method === "water" || method === "syringe") {
      const n = rnd(0.006, 0.0145);
      vGas = Math.round(n * VM * 1000);
      need(fits3(vGas));
      mGas = r2(n * G.M);
      need(mGas >= 0.15);
      nGas = vGas / 22400;
      Mm = mGas / nGas;
      const m1 = r2(rnd(method === "water" ? 120 : 60, method === "water" ? 190 : 80));
      const m2 = r2(m1 - mGas);
      lead =
        method === "water"
          ? `ラベルのはがれた、気体Xを詰めたスプレー缶がある。気体Xの分子量を求めるため、次の実験を行った。

操作1　缶の質量をはかると ${m1.toFixed(2)} g であった。
操作2　水を満たしたメスシリンダーを水槽に倒立させ、缶から気体Xを少しずつ出して水上置換で集めた。
操作3　缶の表面の水をよくふき取ってから質量をはかると ${m2.toFixed(2)} g であった。集めた気体Xの体積を ${STD} での値に換算すると ${vGas} mL であった。

気体Xは水に溶けないものとする。${extra}`
          : `気体Xを満たしたガラス注射器がある。注射器の先に細い管をつけて質量をはかると ${m1.toFixed(2)} g であった。ピストンを押して気体Xの一部を外に出し、出した体積を目盛りで読んだあと、再び質量をはかると ${m2.toFixed(2)} g であった。出した気体Xの体積を ${STD} での値に換算すると ${vGas} mL であった。空気の浮力の影響は無視できるものとする。${extra}`;
      mStep = [
        `出した気体の質量 ＝ ${m1.toFixed(2)} − ${m2.toFixed(2)} ＝ ${mGas.toFixed(2)} g`,
        `物質量 ＝ ${vGas} mL ÷ 22400 mL/mol ＝ ${sciStr(nGas, 3)} mol`,
      ];
    } else if (method === "water-table") {
      const ns = [rnd(0.004, 0.006), rnd(0.008, 0.01), rnd(0.012, 0.014)];
      const vs = ns.map((n) => Math.round(n * VM * 1000));
      const ms = ns.map((n) => r2(n * G.M));
      need(vs.every(fits3) && ms[0] >= 0.1);
      vGas = vs[2];
      mGas = ms[2];
      nGas = vGas / 22400;
      Mm = mGas / nGas;
      const Ms = vs.map((v, i) => (ms[i] * 22400) / v);
      need(Ms.every((x) => Math.abs(x - Mm) / Mm < 0.04));
      lead = `気体Xが詰められたボンベから、水上置換で気体を3回に分けて集め、そのたびにボンベの質量の減少と集めた気体の体積（${STD} に換算した値）を測定した。結果を表に示す。

| 測定 | 1回目 | 2回目 | 3回目 |
| ボンベの質量の減少（g） | ${ms.map((x) => x.toFixed(2)).join(" | ")} |
| 集めた気体の体積（mL） | ${vs.join(" | ")} |

気体Xは水に溶けないものとする。${extra}`;
      mStep = [
        `最も量の多い3回目の値を使う（1回目・2回目でもほぼ同じ値になる）：${mGas.toFixed(2)} g、${vGas} mL`,
        `物質量 ＝ ${vGas} ÷ 22400 ＝ ${sciStr(nGas, 3)} mol`,
      ];
    } else {
      // 同じ容器に入れた酸素と比べる
      const Vf = pick([250, 300, 500]);
      nGas = Vf / 22400;
      vGas = Vf;
      const m0 = r2(rnd(110, 180));
      const mO = r2(m0 + nGas * 32);
      const mX = r2(m0 + nGas * G.M);
      mGas = r2(mX - m0);
      const dO = r2(mO - m0);
      Mm = (32 * mGas) / dO;
      need(Math.abs(Mm - G.M) / G.M < 0.03);
      lead = `内部を真空にした丈夫な容器（内容積 ${Vf} mL）の質量は ${m0.toFixed(2)} g であった。この容器に、同じ温度・同じ圧力で酸素を満たしたときの質量は ${mO.toFixed(2)} g、気体Xを満たしたときの質量は ${mX.toFixed(2)} g であった。測定はすべて ${STD} で行った。${extra}`;
      mStep = [
        `容器の中の気体の質量：酸素 ${mO.toFixed(2)} − ${m0.toFixed(2)} ＝ ${dO.toFixed(2)} g、気体X ${mX.toFixed(2)} − ${m0.toFixed(2)} ＝ ${mGas.toFixed(2)} g`,
        "同温・同圧・同体積の気体は同じ数の分子を含む（物質量が等しい） → 質量の比 ＝ 分子量の比",
      ];
    }
    need(Math.abs(Mm - G.M) / G.M < 0.035 && near2(Mm));
    const pool = [];
    // 分子量
    pool.push(() => {
      const a = answer(Mm, { sig: 2 });
      return {
        prompt: "気体Xの分子量はいくらか。",
        ...a,
        steps: [
          ...mStep,
          method === "flask"
            ? `分子量 ＝ 32 × ${mGas.toFixed(2)} ÷ ${r2((mGas * 32) / Mm).toFixed(2)} ＝ ${eq(Mm, a)}`
            : `モル質量 ＝ ${mGas.toFixed(2)} ÷ ${sciStr(nGas, 3)} ＝ ${eq(Mm, a)} g/mol → 分子量 ${a.display}`,
        ],
        explanation:
          method === "flask"
            ? "同じ容器に入った気体は物質量が同じなので、質量の比がそのまま分子量の比になる。容器の質量を引き忘れないこと。"
            : "モル質量（g/mol）＝ 質量 ÷ 物質量。体積を mL のまま 22.4 で割ると 1000 倍ずれる。",
      };
    });
    // 実験Ⅱ：燃焼で生じる CO2 の体積と組み合わせて分子式を決める（同定の小問とは同時に出さない）
    const combQ = () => {
      const c = G.f === "C_{3}H_{8}" ? 3 : 4;
      need(Math.abs(Mm - G.M) < 0.9);
      const vx = pick([20, 40, 50, 100]);
      const q = textChoices(`C_{${c}}H_{${2 * c + 2}}`, [
        `C_{${c}}H_{${2 * c}}`,
        `C_{${c}}H_{${2 * c - 2}}`,
        `C_{${c - 1}}H_{${2 * c}}`,
        `C_{${c + 1}}H_{${2 * c + 4}}`,
      ]);
      return {
        prompt: `上の実験（実験Ⅰ）に続けて、実験Ⅱとして、気体X ${vx} mL をはかり取って十分な量の酸素で完全燃焼させたところ、二酸化炭素が ${vx * c} mL 生じた。気体の体積はどちらも同じ温度・圧力での値である。気体Xが炭素と水素だけからなるとき、気体Xの分子式として最も適当なものを選べ。`,
        ...q,
        steps: [
          `実験Ⅰ：${mStep.join("。")} → 気体Xの分子量は約 ${f2(Mm)}`,
          `実験Ⅱ：同じ温度・圧力で CO_{2} の体積は気体Xの ${c} 倍 → 分子1個あたり C 原子が ${c} 個`,
          `H 原子の数 ≒ ${f2(Mm)} − 12 × ${c} ＝ ${G.M - 12 * c} 前後 → C_{${c}}H_{${2 * c + 2}}（分子量 ${G.M}）`,
        ],
        explanation:
          "実験Ⅱだけでは C の数しかわからず、実験Ⅰだけでは分子量しかわからない。2つを組み合わせると分子式が決まる。同じ C の数でも H の数がちがうと分子量が 2 ずつちがう。",
      };
    };
    const useComb = (G.f === "C_{3}H_{8}" || G.f === "C_{4}H_{10}") && Math.random() < 0.5;
    // 同定
    if (useComb) pool.push(combQ);
    else
      pool.push(() => {
        const others = shuffle(GASES.filter((g) => Math.abs(g.M - G.M) / G.M >= 0.12)).slice(0, 4);
        need(others.length >= 3);
        const t = (g) => `${g.name} ${g.f}`;
        const q = textChoices(t(G), others.map(t));
        return {
          prompt: "気体Xとして最も適当なものを選べ。",
          ...q,
          steps: [...mStep, `分子量は約 ${f2(Mm)} → 選択肢の分子量を計算して比べる`, `${G.f}：${G.M}`],
          explanation:
            "各気体の分子量を原子量から計算して、実験値に最も近いものを選ぶ。実験値には測定の誤差があるので、ぴったり一致しなくてよい。",
        };
      });
    // 分子の数
    pool.push(() => {
      const cnt = nGas * 6.0e23;
      const a = answer(cnt, { unit: "個", sci: true });
      return {
        prompt: `${method === "flask" ? "容器に満たした" : method === "syringe" ? "注射器から出した" : method === "water-table" ? "3回目に集めた" : "集めた"}気体Xの分子は何個か。アボガドロ定数は 6.0×10^{23}/mol とする。`,
        ...a,
        steps: [
          "分子の数 ＝ 物質量 × アボガドロ定数",
          `物質量 ＝ ${vGas} mL ÷ 22400 mL/mol ＝ ${sciStr(nGas, 3)} mol`,
          `${sciStr(nGas, 3)} × 6.0×10^{23} ＝ ${eq(cnt, a)} 個`,
        ],
        explanation: "気体の種類によらず、0℃・1.013×10^{5} Pa で 22.4 L に 6.0×10^{23} 個の分子がある。",
      };
    });
    // 密度
    pool.push(() => {
      const d = Mm / VM;
      const a = answer(d, { unit: "g/L" });
      return {
        prompt: `気体Xの ${STD} における密度は何 g/L か。実験で求めた値を用いて答えよ。`,
        ...a,
        steps: [
          "密度 ＝ 1 mol の質量 ÷ 1 mol の体積",
          `気体X 1 mol は ${fmtSig(Mm, 3)} g、体積 22.4 L`,
          `${fmtSig(Mm, 3)} ÷ 22.4 ＝ ${eq(d, a)} g/L`,
        ],
        explanation: "気体の密度（g/L）＝ モル質量 ÷ 22.4。逆に、密度 × 22.4 で分子量が求められる。",
      };
    });
    // 誤差
    pool.push(() => {
      if (method === "water" || method === "water-table") {
        const can = method === "water-table" ? "ボンベ" : "缶";
        const v = pick(["wet", "dissolve"]);
        if (v === "wet") {
          const q = textChoices(`${can}の質量の減少が小さく測定されるので、分子量は小さく求まる`, [
            `${can}の質量の減少が大きく測定されるので、分子量は大きく求まる`,
            `${can}の質量の減少が小さく測定されるので、分子量は大きく求まる`,
            "気体の体積が大きく測定されるので、分子量は小さく求まる",
            "質量にも体積にも影響しないので、分子量は変わらない",
          ]);
          return {
            prompt: `${method === "water" ? "操作3で、" : ""}気体を出したあとの${can}の表面に水滴がついたまま質量をはかったとすると、求まる分子量はどうなるか。最も適当なものを選べ。`,
            ...q,
            steps: ["あとの質量が水滴の分だけ大きくなる", "質量の減少（＝気体の質量）が小さくなる → 質量 ÷ 物質量も小さくなる"],
            explanation: "分子量 ＝ 気体の質量 ÷ 物質量。どちらの値がずれるのかを考える。",
          };
        }
        const q = textChoices("集めた気体の体積が小さく測定されるので、分子量は大きく求まる", [
          "集めた気体の体積が大きく測定されるので、分子量は小さく求まる",
          `${can}の質量の減少が大きく測定されるので、分子量は小さく求まる`,
          "集めた気体の体積が小さく測定されるので、分子量は小さく求まる",
          "体積にも質量にも影響しないので、分子量は変わらない",
        ]);
        return {
          prompt: "気体Xが実際にはわずかに水に溶けていたとすると、求まる分子量は真の値と比べてどうなるか。最も適当なものを選べ。",
          ...q,
          steps: [
            `${can}から出た気体の質量は正しく測られる`,
            "溶けた分だけメスシリンダーにたまる体積が小さい → 物質量が小さく求まる → 質量 ÷ 物質量は大きくなる",
          ],
          explanation: "水上置換は水に溶けにくい気体に使う。溶けると体積が少なく測られる。",
        };
      }
      if (method === "flask") {
        const q2 = textChoices("同温・同圧・同体積の気体には、気体の種類によらず同じ数の分子が含まれる", [
          "同温・同圧・同体積の気体には、気体の種類によらず同じ質量が含まれる",
          "同温・同圧の気体では、分子量の大きい気体ほど体積が大きい",
          "同温・同圧・同体積の気体では、原子の数がいつも等しい",
          "気体の質量は、容器の体積によらず一定である",
        ]);
        return {
          prompt: "この実験で、気体Xの分子量を酸素の質量との比から求められる根拠として最も適当なものを選べ。",
          ...q2,
          steps: ["アボガドロの法則：同温・同圧・同体積の気体は同数の分子を含む", "物質量が等しい → 質量の比 ＝ モル質量の比"],
          explanation: "等しいのは分子の数（物質量）で、原子の数ではない。例えば O_{2} と Ar では、同じ体積に含まれる原子の数は 2 : 1。",
        };
      }
      const q = textChoices("注射器の目盛りで読んだ体積が大きく、物質量が大きく求まるので、分子量は小さく求まる", [
        "物質量が小さく求まるので、分子量は大きく求まる",
        "質量の減少が大きく測定されるので、分子量は大きく求まる",
        "質量の減少が小さく測定されるので、分子量は小さく求まる",
        "体積にも質量にも影響しないので、分子量は変わらない",
      ]);
      return {
        prompt:
          "ピストンを押す前に、注射器の目盛りを実際より大きく読みすぎていた（出した気体の体積を実際より大きく読んだ）とすると、求まる分子量はどうなるか。最も適当なものを選べ。",
        ...q,
        steps: ["体積が大きい → 物質量（体積 ÷ 22.4 L/mol）が大きい", "分子量 ＝ 質量 ÷ 物質量 → 小さくなる"],
        explanation: "割る数（物質量）が大きくなると、商（分子量）は小さくなる。",
      };
    });
    // 1.00 g の体積
    pool.push(() => {
      const mm = pick([1, 2, 5]);
      const vol = (mm / Mm) * VM;
      const a = answer(vol, { unit: "L" });
      return {
        prompt: `実験で求めた分子量を用いると、気体X ${s3(mm)} g の体積は ${STD} で何 L か。`,
        ...a,
        steps: [
          ...mStep,
          `モル質量 ${fmtSig(Mm, 3)} g/mol → 物質量 ＝ ${s3(mm)} ÷ ${fmtSig(Mm, 3)} ＝ ${fmtSig(mm / Mm, 3)} mol`,
          `体積 ＝ ${fmtSig(mm / Mm, 3)} × 22.4 ＝ ${eq(vol, a)} L`,
        ],
        explanation: "質量 → 物質量 → 体積の順に変換する。分子量を求めずに、測定した「質量と体積の比」を使ってもよい。",
      };
    });
    pool.push(() => gasSeigoQ(method));
    const ttl = {
      water: "気体の分子量（水上置換）",
      "water-table": "気体の分子量（測定値の表）",
      syringe: "気体の分子量（注射器）",
      flask: "気体の分子量（酸素との比較）",
    }[method];
    return { title: ttl, lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 7. 燃焼による組成の決定
// ====================================================================
const COMPOUNDS = [
  [1, 4, 0],
  [2, 6, 0],
  [3, 8, 0],
  [4, 10, 0],
  [2, 4, 0],
  [3, 6, 0],
  [2, 2, 0],
  [6, 6, 0],
  [1, 4, 1],
  [2, 6, 1],
  [3, 8, 1],
  [4, 10, 1],
  [2, 4, 2],
  [3, 6, 1],
  [6, 12, 6],
  [3, 6, 2],
  [4, 8, 2],
];
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const fml = ([x, y, z]) => `C${sub(x)}H${sub(y)}${z ? `O${sub(z)}` : ""}`;
const reduce = ([x, y, z]) => {
  const g = gcd(gcd(x, y), z || 0) || 1;
  return [x / g, y / g, z / g];
};
const molM = ([x, y, z]) => 12 * x + y + 16 * z;
const combustion = {
  id: "combustion-analysis",
  name: "燃焼による組成の決定",
  gen() {
    const setup = pick(["gas", "mass", "tube"]);
    const list = setup === "gas" ? COMPOUNDS.filter(([x, , z]) => z === 0 && x <= 4) : COMPOUNDS;
    const C = pick(list);
    const [x, y, z] = C;
    const M = molM(C);
    const n = pick([0.002, 0.0025, 0.003, 0.004, 0.005, 0.006, 0.008, 0.01]);
    const w = clean(n * M);
    const mCO2 = clean(n * x * 44);
    const mH2O = clean(n * (y / 2) * 18);
    need(fits3(w) && fits3(mCO2) && fits3(mH2O) && mH2O >= 0.05 && w >= 0.05 && w <= 1.2);
    const mC = (mCO2 * 12) / 44;
    const mH = (mH2O * 2) / 18;
    const mO = w - mC - mH;
    const E = reduce(C);
    let lead;
    let mSource;
    const proc =
      "を乾燥した酸素とともに加熱して完全燃焼させ、生じた気体を塩化カルシウム管、ソーダ石灰管の順に通して、水と二酸化炭素をそれぞれ吸収させた";
    if (setup === "gas") {
      const vS = Math.round(n * 22400 * 10) / 10;
      need(fits3(vS));
      lead = `炭素と水素だけからなる気体Aがある。${STD} で ${giv(vS, 3)} mL の気体Aをはかり取り、その質量を測定すると ${giv(w, 3)} g であった。次に、同じ量の気体Aを完全燃焼させ、生じた気体を塩化カルシウム管、ソーダ石灰管の順に通すと、塩化カルシウム管の質量は ${giv(mH2O, 3)} g、ソーダ石灰管の質量は ${giv(mCO2, 3)} g 増加した。`;
      mSource = `気体Aの分子量：${giv(w, 3)} g ÷ (${giv(vS, 3)}/22400) mol ＝ ${M}`;
    } else if (setup === "mass") {
      lead = `炭素・水素${z ? "・酸素" : ""}${z ? "からなる" : "だけからなる"}化合物Aがある。化合物A ${giv(w, 3)} g ${proc}。その結果、塩化カルシウム管の質量は ${giv(mH2O, 3)} g、ソーダ石灰管の質量は ${giv(mCO2, 3)} g 増加した。また、別の実験から化合物Aの分子量は ${M} であることがわかった。`;
      mSource = `分子量 ${M}（問題文より）`;
    } else {
      const b1 = r3(rnd(20, 40));
      const b2 = r3(rnd(40, 70));
      const a1 = r3(b1 + mH2O);
      const a2 = r3(b2 + mCO2);
      lead = `炭素・水素・酸素のうち、炭素と水素を必ず含む化合物Aの組成を調べるため、化合物A ${giv(w, 3)} g ${proc}。吸収管の質量の測定結果を表に示す。また、別の実験から化合物Aの分子量は ${M} であることがわかった。

| 吸収管 | 燃焼前の質量（g） | 燃焼後の質量（g） |
| 塩化カルシウム管 | ${b1.toFixed(3)} | ${a1.toFixed(3)} |
| ソーダ石灰管 | ${b2.toFixed(3)} | ${a2.toFixed(3)} |`;
      mSource = `分子量 ${M}（問題文より）`;
    }
    lead += `\n\n原子量は H＝1.0, C＝12, O＝16 とする。気体の体積は ${STD} での値とする。`;
    const getMass =
      setup === "tube"
        ? `水 ＝ 塩化カルシウム管の増加 ${giv(mH2O, 3)} g、CO_{2} ＝ ソーダ石灰管の増加 ${giv(mCO2, 3)} g`
        : `水 ${giv(mH2O, 3)} g（塩化カルシウム管）、CO_{2} ${giv(mCO2, 3)} g（ソーダ石灰管）`;
    const pool = [];
    pool.push(() => {
      const a = answer(mC, { unit: "g" });
      return {
        prompt: `${setup === "gas" ? "はかり取った気体A" : "化合物A"}に含まれていた炭素の質量は何 g か。`,
        ...a,
        steps: [getMass, "C はすべて CO_{2} になる。CO_{2} 44 g 中に C は 12 g", `${giv(mCO2, 3)} × 12/44 ＝ ${eq(mC, a)} g`],
        explanation: "CO_{2} の質量に、CO_{2} 中の炭素の割合 12/44 をかける。ソーダ石灰管の増加が CO_{2}。",
      };
    });
    pool.push(() => {
      const a = answer(mH, { unit: "g" });
      return {
        prompt: `${setup === "gas" ? "はかり取った気体A" : "化合物A"}に含まれていた水素の質量は何 g か。`,
        ...a,
        steps: [getMass, "H はすべて H_{2}O になる。H_{2}O 18 g 中に H は 2.0 g", `${giv(mH2O, 3)} × 2.0/18 ＝ ${eq(mH, a)} g`],
        explanation: "H_{2}O には H 原子が2個ある。1.0/18 をかけると半分の値になる。",
      };
    });
    pool.push(() => {
      need(z > 0);
      need(mO > 0.01);
      const a = answer(mO, { unit: "g" });
      return {
        prompt: "化合物Aに含まれていた酸素の質量は何 g か。",
        ...a,
        steps: [
          `C ＝ ${giv(mCO2, 3)} × 12/44 ＝ ${fmtSig(mC, 3)} g、H ＝ ${giv(mH2O, 3)} × 2.0/18 ＝ ${fmtSig(mH, 3)} g`,
          "酸素は燃焼に使った O_{2} からも入るので、生成物からは直接求められない → 差し引きで求める",
          `${giv(w, 3)} − ${fmtSig(mC, 3)} − ${fmtSig(mH, 3)} ＝ ${eq(mO, a)} g`,
        ],
        explanation: "CO_{2} や H_{2}O 中の酸素には燃焼に使った O_{2} の酸素が含まれるので、試料の酸素は「試料 − C − H」で求める。",
      };
    });
    // 組成式
    pool.push(() => {
      const wrongSet = new Set();
      const halfH = reduce([x, y / 2 === Math.floor(y / 2) ? y / 2 : y, z]);
      [halfH, z ? reduce([x, y, 0]) : null, reduce([x, y + 2, z]), reduce([x * 2, y, z]), z ? reduce([x, y, z * 2]) : reduce([x, y * 2, 0])]
        .filter(Boolean)
        .forEach((f) => {
          const s = fml(f);
          if (s !== fml(E)) wrongSet.add(s);
        });
      const q = textChoices(fml(E), [...wrongSet]);
      need(q.choices.length >= 4);
      const nC = mC / 12;
      const nH = mH / 1;
      const nO = z ? mO / 16 : 0;
      return {
        prompt: "化合物A" + (setup === "gas" ? "（気体A）" : "") + "の組成式として最も適当なものを選べ。",
        ...q,
        steps: [
          `C ＝ ${fmtSig(mC, 3)} g、H ＝ ${fmtSig(mH, 3)} g${z ? `、O ＝ ${fmtSig(mO, 3)} g` : ""}`,
          `原子の数の比 C : H${z ? " : O" : ""} ＝ ${fmtSig(mC, 3)}/12 : ${fmtSig(mH, 3)}/1.0${z ? ` : ${fmtSig(mO, 3)}/16` : ""} ＝ ${sciStr(nC, 3)} : ${sciStr(nH, 3)}${z ? ` : ${sciStr(nO, 3)}` : ""}`,
          `最も簡単な整数比 ${E.slice(0, z ? 3 : 2).join(" : ")} → ${fml(E)}`,
        ],
        explanation: "質量の比ではなく、原子量で割った物質量の比を整数比にする。水素は H_{2}O 1 mol あたり 2 mol あることに注意。",
      };
    });
    // 分子式
    pool.push(() => {
      const eM = molM(E);
      const k = M / eM;
      const opts = new Set();
      const okF = ([a, b]) => b % 2 === 0 && b <= 2 * a + 2;
      // 分子量が同じで、ありうる分子式（例：C_{4}H_{10} と C_{3}H_{6}O）
      for (let a = 1; a <= 8; a++)
        for (let cO = 0; cO <= Math.min(3, a + 1); cO++) {
          const b = M - 12 * a - 16 * cO;
          if (b >= a && okF([a, b]) && fml([a, b, cO]) !== fml(C)) opts.add(fml([a, b, cO]));
        }
      if (k !== 1) opts.add(fml(E));
      for (const m of [1, 2, 3, 4]) if (m !== k && okF([E[0] * m, E[1] * m])) opts.add(fml([E[0] * m, E[1] * m, E[2] * m]));
      for (const f of [
        [x, y - 2, z],
        [x + 1, y, z],
        [x - 1, y, z],
        [x, y, z + 1],
      ])
        if (opts.size < 4 && f[0] >= 1 && f[1] >= 2 && okF(f) && fml(f) !== fml(C)) opts.add(fml(f));
      const q = textChoices(fml(C), [...opts]);
      return {
        prompt: "化合物A" + (setup === "gas" ? "（気体A）" : "") + "の分子式として最も適当なものを選べ。",
        ...q,
        steps: [
          `組成式 ${fml(E)} の式量 ＝ ${eM}`,
          mSource,
          `${M} ÷ ${eM} ＝ ${k} → 分子式は (${fml(E)})${k > 1 ? `_{${k}}` : ""} ＝ ${fml(C)}`,
        ],
        explanation: "分子式は組成式の整数倍。分子量 ÷ 組成式の式量でその倍数を求める。",
      };
    });
    // 消費した O2
    pool.push(() => {
      const nO2 = n * (x + y / 4 - z / 2);
      const vol = nO2 * VM * 1000;
      const a = answer(vol, { unit: "mL" });
      return {
        prompt: `この燃焼で消費された酸素の体積は何 mL か。`,
        ...a,
        steps: [
          `生成物から：CO_{2} ${giv(mCO2, 3)} ÷ 44 ＝ ${sciStr(n * x, 3)} mol、H_{2}O ${giv(mH2O, 3)} ÷ 18 ＝ ${sciStr((n * y) / 2, 3)} mol`,
          `生成物中の O 原子 ＝ ${sciStr(n * x, 3)} × 2 ＋ ${sciStr((n * y) / 2, 3)} ＝ ${sciStr(n * (2 * x + y / 2), 3)} mol${z ? `。試料中の O ＝ ${fmtSig(mO, 3)} ÷ 16 ＝ ${sciStr(n * z, 3)} mol を引く` : ""}`,
          `O_{2} ＝ ${sciStr(n * (2 * x + y / 2 - z), 3)} ÷ 2 ＝ ${sciStr(nO2, 3)} mol → × 22400 ＝ ${eq(vol, a)} mL`,
        ],
        explanation: `反応式 ${fml(C)} ＋ ${plain(x + y / 4 - z / 2)}O_{2} → ${x}CO_{2} ＋ ${plain(y / 2)}H_{2}O からも求められる。${z ? "試料に含まれていた酸素の分を差し引くのを忘れないこと。" : "O 原子の数を2で割って O_{2} にする。"}`,
      };
    });
    // 吸収管の順番
    pool.push(() => {
      const q = textChoices("ソーダ石灰は水と二酸化炭素の両方を吸収するので、先に塩化カルシウム管で水だけを吸収させる必要があるから", [
        "塩化カルシウムは二酸化炭素を吸収するので、先に二酸化炭素を除いておく必要があるから",
        "ソーダ石灰は水を吸収しないので、どちらの順でも結果は同じだから",
        "塩化カルシウムは水と二酸化炭素の両方を吸収するので、先に通す必要があるから",
        "ソーダ石灰は酸素も吸収するので、酸素を先に除いておく必要があるから",
      ]);
      return {
        prompt: "生じた気体を、塩化カルシウム管、ソーダ石灰管の順に通す理由として最も適当なものを選べ。",
        ...q,
        steps: [
          "塩化カルシウム：水だけを吸収（中性の乾燥剤）",
          "ソーダ石灰（CaO と NaOH）：塩基性で CO_{2} も H_{2}O も吸収 → 逆にすると水と CO_{2} が分けられない",
        ],
        explanation: "順番を逆にすると、ソーダ石灰管の増加に水も含まれてしまい、炭素の量を大きく見積もる。",
      };
    });
    pool.push(() => {
      const cs = OTHER_CPDS.filter((p) => fml(reduce(p.c)) !== fml(E));
      return burnCoefQ(pick(cs), "化合物Aとは別の化合物として、");
    });
    pool.push(combSeigoQ);
    return { title: "燃焼による組成の決定", lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

export default [kmno4Titration, standardize, metalIon, h2o2Decomp, monolayer, gasMolar, combustion];

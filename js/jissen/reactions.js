// 化学基礎の実践問題：化学反応の量的関係を調べる実験（金属と塩酸・炭酸塩と塩酸・熱分解・金属の酸化・酸化銅の還元・水和物・気体の反応）。
// 1つの実験は { id, name, gen() }。gen() は毎回、物質・手順・データの形をえらび直して大問 { title, lead, graphs, questions } をつくる。
// 小問は候補（pool）を5〜7個つくり、pickQuestions で3つえらぶ。つくれない候補は need() で Retry を投げて外す。
// 数値・文章はすべてオリジナル。原子量は calc-gen.js と同じ（H＝1.0, C＝12, O＝16, Na＝23, Mg＝24, Al＝27, S＝32, Cl＝35.5, Ca＝40, Fe＝56, Cu＝64, Zn＝65, Ba＝137）。
import { pick, shuffle, clean, giv, fits3, need, answer, eq, VM, STD, fmtSig } from "../calc-gen.js";
import { numChoices, textChoices, graphChoices, axis, pickQuestions } from "./util.js";

// ---------- 小さな道具 ----------
const f2 = (v) => fmtSig(v, 2);
const f3 = (v) => fmtSig(v, 3);
const d2 = (v) => v.toFixed(2);
const r2 = (x) => clean(Math.round(x * 100 + 1e-7) / 100); // 0.01 の位まで（はかりの読み）
const r3s = (x) => clean(Number(x.toPrecision(3))); // 有効数字3桁
const is2dp = (x) => Math.abs(r2(x) - x) < 1e-9;
const table = (rows) => rows.map((r) => `| ${r.join(" | ")} |`).join("\n");
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));

// 測定点の図（点だけを打つ散布図）
function scatterGraph(id, title, xLabel, yLabel, xMax, yMax, series, yAxis = null) {
  return {
    id,
    title,
    kind: "scatter",
    x: { label: xLabel, ...axis(xMax, 1.1) },
    y: { label: yLabel, ...(yAxis || axis(yMax)) },
    series,
  };
}
// 0 から始まらない縦軸（目盛り3〜8本）
function axisRange(lo, hi) {
  for (const s of [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 50]) {
    const min = clean(Math.floor((lo - s * 0.3) / s) * s);
    const max = clean(Math.ceil((hi + s * 0.3) / s) * s);
    const n = Math.round((max - min) / s);
    if (n <= 8) return { min: Math.max(0, min), max, step: s };
  }
  return { min: 0, max: hi * 1.2, step: hi / 4 };
}
// 折れ線（傾き k で増え、plat で頭打ち）。横軸は 0〜X
function bent(k, plat, X) {
  const b = plat / k;
  return b < X
    ? [
        [0, 0],
        [clean(b), clean(plat)],
        [X, clean(plat)],
      ]
    : [
        [0, 0],
        [X, clean(k * X)],
      ];
}
const solid = (points, name = "") => ({ name, points, legend: false, marker: "none", style: "solid" });
const refLine = (points) => ({ name: "もとの実験", points, ref: true, legend: false, marker: "none" });
// 折れ線を縦軸の上端で切る（上にはみ出す部分は描かない）
function clipTop(pts, ymax) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    if (y1 <= ymax + 1e-9) {
      out.push(pts[i]);
      continue;
    }
    if (y0 < ymax - 1e-9) out.push([clean(x0 + ((ymax - y0) * (x1 - x0)) / (y1 - y0)), ymax]);
    break;
  }
  return out;
}
// グラフをえらぶ小問の選択肢。ref はもとの実験（灰色の破線）
function graphOpts(prefix, x, y, correctPts0, wrongPts0, refPts0 = null) {
  const correctPts = clipTop(correctPts0, y.max);
  const wrongPts = wrongPts0.map((p) => clipTop(p, y.max));
  const refPts = refPts0 && clipTop(refPts0, y.max);
  need(wrongPts.every((p) => p.length >= 2));
  need(correctPts.length >= 2 && correctPts[correctPts.length - 1][0] >= x.max - 1e-9); // 正解の線は最後まで見える
  const all = [correctPts, ...wrongPts].map((p) => JSON.stringify(p));
  need(new Set(all).size === all.length);
  const mk = (pts, i) => ({
    id: `${prefix}${i}`,
    kind: "line",
    x,
    y,
    series: [...(refPts ? [refLine(refPts)] : []), solid(pts)],
  });
  return graphChoices(
    mk(correctPts, 0),
    wrongPts.map((p, i) => mk(p, i + 1)),
  );
}
// 測定点の間隔：折れ曲がる点 brk が lo〜hi 番目の点の間にあり、どの測定点からも離れるような間隔をえらぶ
function stepFor(brk, cands, lo = 2.2, hi = 4.75, n = 6) {
  const ok = cands.filter((s) => {
    if (!(brk > lo * s && brk < hi * s)) return false;
    return range(n, (k) => k * s).every((x) => Math.abs(x - brk) > 0.25 * s);
  });
  need(ok.length > 0);
  return pick(ok);
}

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

// =====================================================================
// 1. 金属と塩酸
// =====================================================================
const METALS = [
  { k: "Mg", name: "マグネシウム", M: 24, r: 1, eqn: "Mg ＋ 2HCl → MgCl_{2} ＋ H_{2}", ratio: "Mg : H_{2} ＝ 1 : 1", per: "1/24" },
  { k: "Zn", name: "亜鉛", M: 65, r: 1, eqn: "Zn ＋ 2HCl → ZnCl_{2} ＋ H_{2}", ratio: "Zn : H_{2} ＝ 1 : 1", per: "1/65" },
  { k: "Fe", name: "鉄", M: 56, r: 1, eqn: "Fe ＋ 2HCl → FeCl_{2} ＋ H_{2}", ratio: "Fe : H_{2} ＝ 1 : 1", per: "1/56" },
  {
    k: "Al",
    name: "アルミニウム",
    M: 27,
    r: 1.5,
    eqn: "2Al ＋ 6HCl → 2AlCl_{3} ＋ 3H_{2}",
    ratio: "Al : H_{2} ＝ 2 : 3",
    per: "3/(2×27) ＝ 1/18",
  },
];
const h2g = (m) => m.r / m.M; // 金属 1 g から出る H2（mol）
const mlg = (m) => h2g(m) * VM * 1000; // 金属 1 g から出る H2（mL）
const metalOf = (nH2, m) => (nH2 / m.r) * m.M; // H2 nH2 mol を出す金属の質量

function copperQ() {
  return {
    prompt: "同じ実験を、金属のかわりに銅の粉末で行うとどうなるか。最も適当なものを選べ。",
    ...textChoices("気体はほとんど発生しない。銅は水素よりイオン化傾向が小さいから。", [
      "水素が発生し、その最大量はもとの実験と同じになる。",
      "水素が発生するが、銅は原子量が大きいので、同じ質量から出る水素は少なくなる。",
      "塩素が発生する。銅が塩化物イオンから電子をうばうから。",
      "酸素が発生する。銅が水を分解するから。",
    ]),
    steps: [
      "塩酸（H^{+}）と反応して水素を出すのは、水素よりイオン化傾向が大きい金属",
      "銅はイオン化傾向が水素より小さいので、塩酸には溶けない",
    ],
    explanation:
      "Mg・Al・Zn・Fe は H_{2} よりイオン化傾向が大きく、H^{+} に電子をわたして水素を発生する。Cu・Ag は塩酸には溶けない（酸化力のある硝酸などには溶ける）。",
  };
}
function h2TestQ() {
  return {
    prompt: "発生した気体が水素であることを確かめる方法として最も適当なものを選べ。",
    ...textChoices("気体を集めた試験管の口に火のついたマッチを近づけると、音を立てて燃える。", [
      "気体を石灰水に通すと、白くにごる。",
      "火のついた線香を気体の中に入れると、炎を上げて激しく燃える。",
      "水でぬらした赤色リトマス紙を近づけると、青色に変わる。",
      "気体は黄緑色で、刺激臭がある。",
    ]),
    steps: [
      "水素は燃える気体で、空気と混ざった状態で火を近づけると音を立てて燃える",
      "石灰水は二酸化炭素、線香は酸素、赤色リトマス紙はアンモニア、黄緑色は塩素の確かめ方",
    ],
    explanation: "気体の確かめ方は、その気体だけがもつ性質を使う。水素は水に溶けにくく、燃えて水になる。",
  };
}

// 金属と塩酸：還元された原子と酸化数（m が null のときは金属の種類をふせる）
function metalOxNumQ(m) {
  return () => {
    const v = m ? (m.k === "Al" ? 3 : 2) : 0;
    const M = m ? m.k : "金属原子";
    const up = m ? `${M}：0 → ＋${v}` : `${M}：0 → 正の値`;
    const down = m ? `${M}：＋${v} → 0` : `${M}：正の値 → 0`;
    return {
      prompt: "この反応で還元された原子と、その酸化数の変化の組合せとして最も適当なものを選べ。",
      ...textChoices("H：＋1 → 0", ["H：0 → ＋1", "Cl：−1 → 0", up, down, "Cl：0 → −1"]),
      steps: [
        "酸化数が減少した原子が、還元された原子",
        "HCl の H は ＋1、H_{2} の H は 0 → 減少（還元された）。Cl は HCl でも生じた塩化物でも −1 のまま",
        `${m ? m.name : "金属"}は単体の 0 から陽イオン（${m ? `＋${v}` : "正の値"}）になる → 増加（酸化された）`,
      ],
      explanation:
        "金属と塩酸の反応は酸化還元反応。金属は電子を失って酸化され、H^{+} が電子を受け取って H_{2} になる（還元される）。Cl^{-} は反応の前後で変化しない。",
    };
  };
}
// アルミニウムと希硫酸の反応式の係数
function alSulfuricCoefQ() {
  return {
    prompt:
      "アルミニウムは希硫酸とも反応して水素を発生する。この反応の化学反応式を次のように表すとき、係数 a〜d の組合せとして最も適当なものを選べ。ただし、係数は最も簡単な整数の比とし、1 の場合も省略しないものとする。\naAl ＋ bH_{2}SO_{4} → cAl_{2}(SO_{4})_{3} ＋ dH_{2}",
    ...coefChoices(
      ["a", "b", "c", "d"],
      [2, 3, 1, 3],
      [
        [1, 3, 1, 3],
        [2, 3, 2, 3],
        [2, 6, 1, 3],
        [2, 3, 1, 6],
        [1, 1, 1, 1],
      ],
    ),
    steps: [
      "原子の数が多い Al_{2}(SO_{4})_{3} の係数を 1 とおく（c ＝ 1）",
      "Al は 2 個 → a ＝ 2、SO_{4} は 3 個 → b ＝ 3",
      "H_{2}SO_{4} 3 個の H は 6 個 → H_{2} は 3 個（d ＝ 3）。(a, b, c, d) ＝ (2, 3, 1, 3)",
    ],
    explanation:
      "Al は Al^{3+}、硫酸イオンは SO_{4}^{2-} なので、硫酸アルミニウムは Al_{2}(SO_{4})_{3}。原子の数が多い化合物の係数を 1 として、各原子の数を左右でそろえる。",
  };
}
// 実験Ⅱ：同じ塩酸を水酸化ナトリウム水溶液で中和滴定する（実験Ⅰで求めた塩酸の濃度を使う）
function hclNaohQ(c, cStep) {
  return () => {
    const opts = [];
    for (const v of [5, 10])
      for (const n of [0.1, 0.15, 0.2, 0.25, 0.4, 0.5]) if (c * v >= 5 * n && c * v <= 25 * n && is2dp((c * v) / n)) opts.push([v, n]);
    need(opts.length > 0);
    const [Vt, cn] = pick(opts);
    const x = (c * Vt) / cn;
    const a = answer(cn, { unit: "mol/L" });
    const VtS = Vt === 5 ? "5.00" : "10.0";
    return {
      prompt: `上の実験（実験Ⅰ）に続けて、実験Ⅱとして、同じ塩酸 ${VtS} mL をホールピペットでコニカルビーカーにとり、濃度のわからない水酸化ナトリウム水溶液で中和滴定したところ、中和までに ${d2(x)} mL を要した。この水酸化ナトリウム水溶液のモル濃度は何 mol/L か。`,
      ...a,
      steps: [cStep, `HCl も NaOH も1価：${giv(c)} mol/L × ${VtS} mL ＝ c × ${d2(x)} mL`, `c ＝ ${eq(cn, a)} mol/L`],
      explanation:
        "実験Ⅰ（金属との反応）で塩酸の濃度を決め、それを実験Ⅱ（中和滴定）に使う。HCl が H_{2} の2倍の物質量であることを忘れると、塩酸の濃度が半分になり、答えも半分になる。",
    };
  };
}

function metalHclGen() {
  const v = pick(["massX", "massX", "hclX", "compare", "talk"]);
  if (v === "massX" || v === "talk") return metalMassX(v === "talk");
  if (v === "hclX") return metalHclX();
  return metalCompare();
}

// 塩酸の量を一定にして、金属の質量を変える
function metalMassX(talk = false) {
  const m = pick(METALS);
  const c = pick([0.5, 0.8, 1, 1.2, 1.5, 2]);
  const V = pick([20, 25, 40, 50]);
  const nHCl = clean((c * V) / 1000);
  const nH2 = clean(nHCl / 2);
  const Vmax = clean(nH2 * VM * 1000);
  need(fits3(Vmax) && Vmax <= 1200);
  const brk = clean(metalOf(nH2, m));
  const s = stepFor(brk, [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5]);
  const xs = range(6, (k) => clean(k * s));
  const yOf = (x) => Math.min(x * h2g(m), nH2) * VM * 1000;
  const ys = xs.map((x) => r3s(yOf(x)));
  const k = mlg(m);
  const Vs = `${V}.0`;

  const qBrk = () => ({
    prompt: `この塩酸 ${Vs} mL と過不足なく反応する${m.name}の質量は何 g か。最も適当なものを選べ。`,
    ...numChoices(brk, [brk * 2, brk / 2, brk * 1.5, brk / 1.5, ...xs.filter((x) => Math.abs(x - brk) < s)], f2, "g"),
    steps: [
      "水素が増えなくなる点（グラフの折れ曲がり）が、過不足なく反応する点。表の測定値の間にあるので、水素の最大量から計算する",
      `水素の最大量 ${f3(Vmax)} mL ÷ 22400 mL/mol ＝ ${giv(nH2)} mol`,
      `${m.ratio} より ${m.k} ＝ ${giv(nH2 / m.r)} mol → × ${m.M} g/mol ＝ ${f2(brk)} g`,
    ],
    explanation: `金属が少ないうちは金属がすべて反応し、水素は金属の質量に比例する。塩酸がなくなると水素は増えない。表の中の値をそのまま選ぶのは誤り。${m.r !== 1 ? "アルミニウムは 2Al から 3H_{2} が出るので、係数の比を使う。" : ""}`,
  });
  const qConc = () => {
    const a = answer(c, { unit: "mol/L" });
    return {
      prompt: "この塩酸のモル濃度は何 mol/L か。",
      ...a,
      steps: [
        "水素が増えなくなったところでは、塩酸の HCl がすべて反応している",
        `H_{2} ＝ ${f3(Vmax)} ÷ 22400 ＝ ${giv(nH2)} mol、HCl : H_{2} ＝ 2 : 1 → HCl ＝ ${giv(nHCl)} mol`,
        `${giv(nHCl)} mol ÷ ${giv(V / 1000)} L ＝ ${eq(c, a)} mol/L`,
      ],
      explanation:
        "水素の最大量は塩酸の量で決まる。H_{2} 1 分子をつくるのに H^{+} が2個いるので、HCl は H_{2} の2倍の物質量。2倍を忘れると半分の値になる。",
    };
  };
  const qLeft = () => {
    const xq = xs[5];
    const left = xq - brk;
    const a = answer(left, { unit: "g" });
    return {
      prompt: `${m.name}を ${d2(xq)} g 加えた容器で、反応せずに残った${m.name}は何 g か。`,
      ...a,
      steps: [
        "水素が最大量のままの容器では、塩酸がなくなり、金属が余っている",
        `反応した${m.name}は、過不足なく反応する量：H_{2} ${giv(nH2)} mol → ${m.k} ${giv(nH2 / m.r)} mol × ${m.M} ＝ ${giv(brk)} g`,
        `${d2(xq)} − ${giv(brk)} ＝ ${eq(left, a)} g`,
      ],
      explanation: "加えた金属のうち、塩酸と反応できるのは過不足なく反応する量まで。残りは未反応のまま残る。",
    };
  };
  const qGraph = () => {
    const ref0 = (X) => bent(k, Vmax, X);
    if (Math.random() < 0.5) {
      const X = axis(Math.max(xs[5], 2 * brk * 1.2), 1).max;
      const ax = { label: "加えた金属の質量（g）", min: 0, max: X, step: axis(X, 1).step };
      const ay = { label: "水素の体積（mL）", ...axis(2 * Vmax) };
      return {
        prompt: `濃度が2倍の塩酸 ${Vs} mL を使って同じ実験を行うと、加えた${m.name}の質量と発生する水素の体積の関係はどうなるか。最も適当なものを選べ。灰色の破線はもとの実験の結果である。`,
        ...graphOpts("mh", ax, ay, bent(k, 2 * Vmax, X), [bent(2 * k, Vmax, X), bent(2 * k, 2 * Vmax, X), bent(k, Vmax / 2, X)], ref0(X)),
        steps: [
          "傾き（金属がすべて反応する範囲）と、頭打ちの高さ（塩酸の量で決まる）を分けて考える",
          "金属が少ない範囲では水素の量は金属の量だけで決まるので、傾きは変わらない",
          `HCl が2倍になるので、水素の最大量は ${f3(2 * Vmax)} mL、折れ曲がる点も2倍の ${f2(2 * brk)} g になる`,
        ],
        explanation:
          "濃度を2倍にしても、金属 1 g から出る水素の量は同じ。変わるのは塩酸がなくなるまでに反応できる金属の量で、折れ曲がる点が右へ、頭打ちが上へ動く。",
      };
    }
    const m2 = pick(METALS.filter((x) => x !== m));
    const k2 = mlg(m2);
    const brk2 = Vmax / k2;
    const X = axis(Math.max(xs[5], brk2 * 1.3, brk * 1.3), 1).max;
    const ax = { label: "加えた金属の質量（g）", min: 0, max: X, step: axis(X, 1).step };
    const ay = { label: "水素の体積（mL）", ...axis(Math.max(Vmax * Math.max(1, k2 / k), Vmax)) };
    return {
      prompt: `${m.name}のかわりに${m2.name}を使い、同じ塩酸 ${Vs} mL で同じ実験を行うと、加えた金属の質量と発生する水素の体積の関係はどうなるか。最も適当なものを選べ。灰色の破線はもとの実験の結果である。反応は ${m2.eqn} で表される。`,
      ...graphOpts(
        "mh",
        ax,
        ay,
        bent(k2, Vmax, X),
        [bent(k, (Vmax * k2) / k, X), bent(k2, (Vmax * k2) / k, X), bent((k * k) / k2, Vmax, X)],
        ref0(X),
      ),
      steps: [
        "傾きは金属 1 g から出る水素の量、頭打ちの高さは塩酸の量で決まる",
        `1 g から出る H_{2}：${m.k} は ${m.per} mol、${m2.k} は ${m2.per} mol → ${m2.name}の方が傾きが${k2 > k ? "大きい" : "小さい"}`,
        `塩酸は同じなので、水素の最大量は ${f3(Vmax)} mL のまま。折れ曲がる点は ${f2(brk2)} g`,
      ],
      explanation:
        "金属の種類を変えると、1 g あたりの物質量（原子量）と係数の比が変わるので傾きが変わる。塩酸の量は同じなので、頭打ちの高さは変わらない。",
    };
  };
  const qMetal2 = () => {
    const m2 = pick(METALS.filter((x) => x !== m));
    const brk2 = metalOf(nH2, m2);
    const w2 = r2(brk2 * pick([0.5, 0.6, 0.75, 1.25, 1.5, 2]));
    need(w2 >= 0.05 && Math.abs(w2 / brk2 - 1) > 0.15);
    const fromMetal = w2 * h2g(m2);
    const n = Math.min(fromMetal, nH2);
    const H = n * VM * 1000;
    const a = answer(H, { unit: "mL" });
    const lim = fromMetal < nH2 ? m2.name : "塩酸";
    return {
      prompt: `この塩酸 ${Vs} mL に${m2.name} ${d2(w2)} g を加えて反応させると、発生する水素は${STD}で何 mL か。反応は ${m2.eqn} で表される。`,
      ...a,
      steps: [
        "塩酸と金属のどちらが不足するかを先に調べる（不足する方で水素の量が決まる）",
        `塩酸の HCl ＝ ${giv(nHCl)} mol → H_{2} は最大 ${giv(nH2)} mol。${m2.k} ＝ ${d2(w2)} ÷ ${m2.M} ＝ ${giv(w2 / m2.M)} mol → ${m2.ratio} より H_{2} は最大 ${giv(fromMetal)} mol`,
        `不足するのは${lim}：${giv(n)} mol × 22400 ＝ ${eq(H, a)} mL`,
      ],
      explanation:
        "まず表から塩酸の濃度（HCl の物質量）を求め、金属から出せる量と塩酸から出せる量を比べる。多い方で計算すると、余るはずの物質まで反応したことになってしまう。",
    };
  };
  const qPurity = () => {
    const w = pick([0.5, 0.6, 0.8, 1, 1.2, 1.5, 2]);
    const p = pick([60, 64, 70, 75, 80, 85, 90, 92, 95]);
    const Vg = r3s(((w * p) / 100) * k);
    need(Vg >= 40 && Vg <= 1500);
    const pct = (Vg / k / w) * 100;
    const a = answer(pct, { unit: "％" });
    return {
      prompt: `${m.name}の粉末に銅の粉末が混ざった試料 ${giv(w)} g を十分な量の塩酸に加えたところ、水素が${STD}で ${f3(Vg)} mL 発生した。試料に含まれる${m.name}の質量の割合は何％か。銅は塩酸と反応しないものとする。`,
      ...a,
      steps: [
        `水素を出したのは${m.name}だけ。水素の物質量から${m.name}の質量を求める`,
        `H_{2} ＝ ${f3(Vg)} ÷ 22400 ＝ ${giv(Vg / 22400)} mol → ${m.ratio} より ${m.k} ＝ ${giv(Vg / 22400 / m.r)} mol → ${giv(Vg / k)} g`,
        `${giv(Vg / k)} ÷ ${giv(w)} × 100 ＝ ${eq(pct, a)} ％`,
      ],
      explanation: "塩酸が十分にあるので、水素の量は試料中の反応する金属だけで決まる。試料全体の質量で割って割合にする。",
    };
  };

  const cStep = `実験Ⅰから塩酸の濃度を求める：水素の最大量 ${f3(Vmax)} mL ＝ ${giv(nH2)} mol → HCl ＝ ${giv(nHCl)} mol → ÷ ${giv(V / 1000)} L ＝ ${giv(c)} mol/L`;
  // 会話文の場面：必要な数値（塩酸の体積・反応式）は先生と生徒の会話の中にある
  const intro = talk
    ? `先生：「濃度のわからない塩酸を ${Vs} mL ずつ6つの容器に入れて、${m.name}の粉末を質量を変えて加えてみよう。」
生徒：「発生した水素の体積は、${STD}の値に直して記録すればいいですか。」
先生：「そうだね。反応は ${m.eqn} で表されるよ。」
生徒：「結果を表と図1にまとめました。${m.name}を多くしていくと、途中から水素が増えなくなりました。」`
    : `濃度のわからない塩酸を ${Vs} mL ずつ6つの容器に入れ、それぞれに質量の異なる${m.name}の粉末を加えた。反応が終わったあと、発生した水素の体積を${STD}に換算して求めた。結果を表と図1に示す。反応は ${m.eqn} で表される。`;
  const lead = `${intro}

${table([
  ["加えた" + m.name + "（g）", ...xs.map(d2)],
  ["水素の体積（mL）", ...ys.map(f3)],
])}`;
  return {
    title: `${m.name}と塩酸の反応`,
    lead,
    graphs: [
      scatterGraph("g1", `図1　加えた${m.name}の質量と発生した水素の体積`, `加えた${m.name}の質量（g）`, "水素の体積（mL）", xs[5], Vmax, [
        { name: "水素", points: xs.map((x, i) => [x, ys[i]]), legend: false, marker: "circle" },
      ]),
    ],
    questions: pickQuestions(
      [qBrk, qConc, qLeft, qGraph, qMetal2, qPurity, hclNaohQ(c, cStep), metalOxNumQ(m), alSulfuricCoefQ, copperQ],
      3,
    ),
  };
}

// 金属の質量を一定にして、塩酸の体積を変える
function metalHclX() {
  const m = pick(METALS);
  const nH2 = pick([0.0025, 0.003, 0.004, 0.005, 0.006, 0.0075, 0.01]);
  const w = clean(metalOf(nH2, m));
  need(fits3(w) && w >= 0.05);
  const c = pick([0.25, 0.4, 0.5, 0.8, 1, 2]);
  const vbrk = clean(((2 * nH2) / c) * 1000);
  const s = stepFor(vbrk, [2, 4, 5, 8, 10, 15, 20]);
  const xs = range(6, (k) => clean(k * s));
  const Vmax = clean(nH2 * VM * 1000);
  const kv = (c / 2000) * VM * 1000; // 塩酸 1 mL あたりの水素（mL）
  const ys = xs.map((x) => r3s(Math.min(x * kv, Vmax)));
  const ws = giv(w, 2);

  const qConc = () => {
    const a = answer(c, { unit: "mol/L" });
    const x0 = xs[0];
    return {
      prompt: "この塩酸のモル濃度は何 mol/L か。",
      ...a,
      steps: [
        "水素が塩酸の体積に比例して増えている範囲では、加えた塩酸がすべて反応している",
        `塩酸 ${x0} mL で水素 ${f3(ys[0])} mL ＝ ${giv(ys[0] / 22400)} mol → HCl はその2倍の ${giv((2 * ys[0]) / 22400)} mol`,
        `${giv((2 * ys[0]) / 22400)} mol ÷ ${giv(x0 / 1000)} L ＝ ${eq(c, a)} mol/L`,
      ],
      explanation: "水素が頭打ちになったあとの点を使うと、塩酸が余っているので濃度を小さく見積もってしまう。比例している範囲の点を使う。",
    };
  };
  const qVbrk = () => ({
    prompt: `${m.name} ${ws} g と過不足なく反応する塩酸の体積は何 mL か。最も適当なものを選べ。`,
    ...numChoices(vbrk, [vbrk / 2, vbrk * 2, vbrk * 1.5, vbrk / 1.5, ...xs.filter((x) => Math.abs(x - vbrk) < s)], f2, "mL"),
    steps: [
      "水素が増えなくなる点が、金属がちょうどなくなる点",
      `${m.k} ${ws} g ＝ ${giv(w / m.M)} mol → H_{2} ${giv(nH2)} mol（最大 ${f3(Vmax)} mL）→ HCl ${giv(2 * nH2)} mol`,
      `塩酸の濃度 ${giv(c)} mol/L より、${giv(2 * nH2)} ÷ ${giv(c)} × 1000 ＝ ${f2(vbrk)} mL`,
    ],
    explanation:
      "表の測定値の間に折れ曲がる点がある。塩酸の濃度と金属の物質量から計算で求める。HCl が H_{2} の2倍であることを忘れると半分の値になる。",
  });
  const qLeft = () => {
    const xq = xs[pick([0, 1])];
    need(xq < vbrk * 0.9);
    const used = metalOf((c * xq) / 2000, m);
    const left = w - used;
    const a = answer(left, { unit: "g" });
    return {
      prompt: `塩酸を ${xq} mL 加えた容器で、反応せずに残っている${m.name}は何 g か。`,
      ...a,
      steps: [
        "水素が比例して増えている範囲では、塩酸がすべて反応し、金属が余っている",
        `発生した水素 ${f3(ys[xs.indexOf(xq)])} mL ＝ ${giv((c * xq) / 2000)} mol → ${m.ratio} より反応した ${m.k} ＝ ${giv((c * xq) / 2000 / m.r)} mol ＝ ${giv(used)} g`,
        `${ws} − ${giv(used)} ＝ ${eq(left, a)} g`,
      ],
      explanation: "反応した金属の量は、発生した水素の量からわかる。はじめの質量から引くと残りになる。",
    };
  };
  const qGraph = () => {
    const ax = { label: "加えた塩酸の体積（mL）", ...axis(xs[5], 1.1) };
    const X = ax.max;
    const ref = bent(kv, Vmax, X);
    if (Math.random() < 0.5) {
      const ay = { label: "水素の体積（mL）", ...axis(2 * Vmax) };
      return {
        prompt: `${m.name}の質量を2倍の ${giv(2 * w, 2)} g にして同じ実験を行うと、加えた塩酸の体積と水素の体積の関係はどうなるか。最も適当なものを選べ。灰色の破線はもとの実験の結果である。`,
        ...graphOpts("mv", ax, ay, bent(kv, 2 * Vmax, X), [bent(2 * kv, Vmax, X), bent(2 * kv, 2 * Vmax, X), bent(kv / 2, Vmax, X)], ref),
        steps: [
          "傾きは塩酸 1 mL から出る水素（塩酸の濃度で決まる）、頭打ちの高さは金属の量で決まる",
          "塩酸は同じなので傾きは変わらない",
          `金属が2倍なので、水素の最大量も2倍の ${f3(2 * Vmax)} mL`,
        ],
        explanation: "金属が多いと、塩酸を多く加えるまで反応が続く。傾きまで2倍になると考えるのはよくある誤り。",
      };
    }
    const ay = { label: "水素の体積（mL）", ...axis(Vmax * 1.6) };
    return {
      prompt: `濃度が2倍の塩酸を使って同じ実験を行うと、加えた塩酸の体積と水素の体積の関係はどうなるか。最も適当なものを選べ。灰色の破線はもとの実験の結果である。`,
      ...graphOpts("mv", ax, ay, bent(2 * kv, Vmax, X), [bent(kv, 2 * Vmax, X), bent(2 * kv, 2 * Vmax, X), bent(kv / 2, Vmax, X)], ref),
      steps: [
        "傾きは塩酸 1 mL から出る水素、頭打ちの高さは金属の量で決まる",
        "濃度が2倍なので、塩酸 1 mL 中の HCl が2倍 → 傾きが2倍",
        `金属は同じなので、水素の最大量は ${f3(Vmax)} mL のまま（折れ曲がる点は ${f2(vbrk / 2)} mL）`,
      ],
      explanation: "濃い塩酸では、少ない体積で金属がなくなる。金属の量は変わらないので、出る水素の最大量は変わらない。",
    };
  };
  const qMetal2 = () => {
    const m2 = pick(METALS.filter((x) => x !== m));
    const H = w * mlg(m2);
    const a = answer(H, { unit: "mL" });
    return {
      prompt: `${m.name}のかわりに同じ質量（${ws} g）の${m2.name}を十分な量の塩酸と反応させると、発生する水素は${STD}で何 mL か。反応は ${m2.eqn} で表される。`,
      ...a,
      steps: [
        "塩酸が十分にあるので、水素の量は金属だけで決まる",
        `${m2.k} ＝ ${ws} ÷ ${m2.M} ＝ ${giv(w / m2.M)} mol → ${m2.ratio} より H_{2} ＝ ${giv(w * h2g(m2))} mol`,
        `${giv(w * h2g(m2))} × 22400 ＝ ${eq(H, a)} mL`,
      ],
      explanation: `同じ質量でも、金属の原子量と係数の比によって出る水素の量は違う。${m2.r !== 1 ? "アルミニウムは 2 mol から H_{2} が 3 mol 出る。" : ""}`,
    };
  };
  const cStep = `実験Ⅰから塩酸の濃度を求める：比例している範囲の点を使う。塩酸 ${xs[0]} mL で水素 ${f3(ys[0])} mL ＝ ${giv(ys[0] / 22400)} mol → HCl ＝ ${giv((2 * ys[0]) / 22400)} mol → ÷ ${giv(xs[0] / 1000)} L ＝ ${giv(c)} mol/L`;
  const lead = `${m.name}の粉末 ${ws} g を入れた容器を6つ用意し、濃度のわからない塩酸をそれぞれ異なる体積だけ加えた。反応が終わったあと、発生した水素の体積を${STD}に換算して求めた。結果を表と図1に示す。反応は ${m.eqn} で表される。

${table([
  ["加えた塩酸（mL）", ...xs.map((x) => String(x))],
  ["水素の体積（mL）", ...ys.map(f3)],
])}`;
  return {
    title: `${m.name}に加える塩酸の量と水素`,
    lead,
    graphs: [
      scatterGraph("g1", "図1　加えた塩酸の体積と発生した水素の体積", "加えた塩酸の体積（mL）", "水素の体積（mL）", xs[5], Vmax, [
        { name: "水素", points: xs.map((x, i) => [x, ys[i]]), legend: false, marker: "circle" },
      ]),
    ],
    questions: pickQuestions([qConc, qVbrk, qLeft, qGraph, qMetal2, hclNaohQ(c, cStep), metalOxNumQ(m), alSulfuricCoefQ, h2TestQ], 3),
  };
}

// 同じ塩酸に、2種類の金属 A・B を加えて比べる
function metalCompare() {
  const pairs = [];
  for (const a of METALS)
    for (const b of METALS) if (a !== b && Math.max(mlg(a), mlg(b)) / Math.min(mlg(a), mlg(b)) <= 3) pairs.push([a, b]);
  const [A, B] = pick(pairs);
  const c = pick([0.5, 1, 1.5, 2]);
  const V = pick([20, 25, 40, 50]);
  const nHCl = clean((c * V) / 1000);
  const nH2 = clean(nHCl / 2);
  const Vmax = clean(nH2 * VM * 1000);
  need(fits3(Vmax) && Vmax <= 1200);
  const bA = metalOf(nH2, A);
  const bB = metalOf(nH2, B);
  const lo = Math.min(bA, bB);
  const hi = Math.max(bA, bB);
  const ok = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5].filter(
    (s) => lo > 1.2 * s && hi < 4.8 * s && range(6, (k) => k * s).every((x) => Math.abs(x - bA) > 0.2 * s && Math.abs(x - bB) > 0.2 * s),
  );
  need(ok.length > 0);
  const s = pick(ok);
  const xs = range(6, (k) => clean(k * s));
  const yA = xs.map((x) => r3s(Math.min(x * mlg(A), Vmax)));
  const yB = xs.map((x) => r3s(Math.min(x * mlg(B), Vmax)));
  const Vs = `${V}.0`;
  const names = (X, Y) => `A：${X.name}　B：${Y.name}`;

  const qIdent = () => {
    const wrong = [];
    for (const a of METALS) for (const b of METALS) if (a !== b && !(a === A && b === B)) wrong.push(names(a, b));
    const sw = names(B, A);
    return {
      prompt: "金属 A・B の組み合わせとして最も適当なものを選べ。",
      ...textChoices(names(A, B), [sw, ...shuffle(wrong.filter((t) => t !== sw)).slice(0, 3)]),
      steps: [
        "金属が少ない範囲の傾き（金属 1 g から出る水素）で金属を見分ける",
        `A：${d2(xs[0])} g で ${f3(yA[0])} mL → 1 g あたり約 ${f3(yA[0] / xs[0])} mL、B：${d2(xs[0])} g で ${f3(yB[0])} mL → 1 g あたり約 ${f3(yB[0] / xs[0])} mL`,
        "1 g あたりの水素：Mg 1/24 mol（933 mL）、Al 1/18 mol（1244 mL）、Fe 1/56 mol（400 mL）、Zn 1/65 mol（345 mL）",
      ],
      explanation:
        "頭打ちの高さは塩酸で決まるので A と B で同じになる。見分ける手がかりは傾き。アルミニウムは Al^{3+} になるので、1 mol から H_{2} が 1.5 mol 出ることに注意。",
    };
  };
  const qConc = () => {
    const a = answer(c, { unit: "mol/L" });
    return {
      prompt: "この塩酸のモル濃度は何 mol/L か。",
      ...a,
      steps: [
        "A・B どちらも、水素は同じ値で頭打ちになる → そこで塩酸がすべて反応している",
        `H_{2} ＝ ${f3(Vmax)} ÷ 22400 ＝ ${giv(nH2)} mol → HCl ＝ ${giv(nHCl)} mol`,
        `${giv(nHCl)} ÷ ${giv(V / 1000)} ＝ ${eq(c, a)} mol/L`,
      ],
      explanation: "金属の種類によらず、H^{+} 2 個から H_{2} が1分子できる。頭打ちの値が同じなのは、塩酸の量が同じだから。",
    };
  };
  const qBrkB = () => ({
    prompt: `この塩酸 ${Vs} mL と過不足なく反応する金属 B の質量は何 g か。最も適当なものを選べ。`,
    ...numChoices(bB, [bA, bB * 2, bB / 2, bB * 1.5, bB / 1.5], f2, "g"),
    steps: [
      "水素の最大量から、塩酸と過不足なく反応する金属の物質量を求める",
      `H_{2} ＝ ${giv(nH2)} mol。B は${B.name}なので ${B.ratio} → ${B.k} ＝ ${giv(nH2 / B.r)} mol`,
      `× ${B.M} ＝ ${f2(bB)} g`,
    ],
    explanation: "折れ曲がる点は金属ごとに違う。B が何の金属かを傾きから見分けてから、物質量を質量に直す。",
  });
  const qMix = () => {
    need(Math.max(mlg(A), mlg(B)) / Math.min(mlg(A), mlg(B)) >= 1.3); // 傾きが近い組（鉄と亜鉛）は誤差が大きくなるので出さない
    const a0 = r2(pick([0.3, 0.4, 0.5, 0.6]) * (lo + hi));
    const b0 = r2(pick([0.3, 0.4, 0.5, 0.6]) * (lo + hi));
    need(a0 > 0.02 && b0 > 0.02);
    const wtot = r2(a0 + b0);
    const Vg = r3s(a0 * mlg(A) + b0 * mlg(B));
    const xa = (Vg - wtot * mlg(B)) / (mlg(A) - mlg(B));
    need(xa > 0 && xa < wtot && Math.abs(xa - a0) < 0.03 * a0);
    const a = answer(xa, { unit: "g" });
    return {
      prompt: `金属 A と金属 B の粉末を混ぜた混合物 ${d2(wtot)} g を十分な量の塩酸に加えたところ、水素が${STD}で ${f3(Vg)} mL 発生した。混合物に含まれていた金属 A は何 g か。`,
      ...a,
      steps: [
        `A（${A.name}）を x g、B（${B.name}）を (${d2(wtot)} − x) g とおき、それぞれから出る水素の和を式にする`,
        `x × ${A.per.split(" ＝ ").pop()} ＋ (${d2(wtot)} − x) × ${B.per.split(" ＝ ").pop()} ＝ ${f3(Vg)} ÷ 22400`,
        `x ＝ ${eq(xa, a)} g`,
      ],
      explanation: "未知数が2つ（A と B の質量）なので、質量の和と水素の量の2つの関係を使う。先に A・B が何の金属かを傾きから決めておく。",
    };
  };
  const qGraph = () => {
    const ax = { label: "加えた金属 A の質量（g）", ...axis(xs[5], 1.1) };
    const X = ax.max;
    const kA = mlg(A);
    const ay = { label: "水素の体積（mL）", ...axis(Vmax) };
    return {
      prompt: `同じ濃度の塩酸を ${giv(V / 2, 2)} mL にして、金属 A で同じ実験を行うと、加えた A の質量と水素の体積の関係はどうなるか。最も適当なものを選べ。灰色の破線は、もとの実験での A の結果である。`,
      ...graphOpts(
        "mc",
        ax,
        ay,
        bent(kA, Vmax / 2, X),
        [bent(kA / 2, Vmax, X), bent(kA / 2, Vmax / 2, X), bent(2 * kA, Vmax / 2, X)],
        bent(kA, Vmax, X),
      ),
      steps: [
        "傾きは金属 1 g から出る水素、頭打ちの高さは塩酸の量で決まる",
        "金属 A は同じなので、傾きは変わらない",
        `塩酸が半分なので、水素の最大量も半分の ${f3(Vmax / 2)} mL、折れ曲がる点も半分`,
      ],
      explanation: "塩酸の体積を半分にすると、HCl の物質量が半分になる。濃度が同じでも、量が減れば出せる水素の最大量は減る。",
    };
  };
  const cStep = `実験Ⅰから塩酸の濃度を求める：水素の頭打ちの値 ${f3(Vmax)} mL ＝ ${giv(nH2)} mol → HCl ＝ ${giv(nHCl)} mol → ÷ ${giv(V / 1000)} L ＝ ${giv(c)} mol/L`;
  const lead = `濃度のわからない塩酸を ${Vs} mL ずつ容器に入れ、金属 A または金属 B の粉末を質量を変えて加えた。反応が終わったあと、発生した水素の体積を${STD}に換算して求めた。結果を表と図1に示す。A・B は、マグネシウム、アルミニウム、鉄、亜鉛のいずれかである。どの金属も塩酸と反応して水素を発生し、マグネシウムは Mg^{2+}、アルミニウムは Al^{3+}、鉄は Fe^{2+}、亜鉛は Zn^{2+} になる。

${table([
  ["加えた金属（g）", ...xs.map(d2)],
  ["A の水素（mL）", ...yA.map(f3)],
  ["B の水素（mL）", ...yB.map(f3)],
])}`;
  return {
    title: "2種類の金属と塩酸の反応",
    lead,
    graphs: [
      scatterGraph("g1", "図1　加えた金属の質量と発生した水素の体積", "加えた金属の質量（g）", "水素の体積（mL）", xs[5], Vmax, [
        { name: "金属A", points: xs.map((x, i) => [x, yA[i]]), marker: "circle" },
        { name: "金属B", points: xs.map((x, i) => [x, yB[i]]), marker: "square" },
      ]),
    ],
    questions: pickQuestions([qIdent, qConc, qBrkB, qMix, qGraph, hclNaohQ(c, cStep), metalOxNumQ(null), alSulfuricCoefQ], 3),
  };
}

const metalHcl = { id: "metal-hcl", name: "金属と塩酸", gen: metalHclGen };

// =====================================================================
// 2. 炭酸塩と塩酸：質量の変化
// =====================================================================
const CARB = {
  CaCO3: {
    f: "CaCO_{3}",
    name: "炭酸カルシウム",
    M: 100,
    h: 2,
    eqn: "CaCO_{3} ＋ 2HCl → CaCl_{2} ＋ H_{2}O ＋ CO_{2}",
    ratio: "HCl : CO_{2} ＝ 2 : 1",
    rc: "CaCO_{3} : CO_{2} ＝ 1 : 1",
  },
  NaHCO3: {
    f: "NaHCO_{3}",
    name: "炭酸水素ナトリウム",
    M: 84,
    h: 1,
    eqn: "NaHCO_{3} ＋ HCl → NaCl ＋ H_{2}O ＋ CO_{2}",
    ratio: "HCl : CO_{2} ＝ 1 : 1",
    rc: "NaHCO_{3} : CO_{2} ＝ 1 : 1",
  },
  MgCO3: {
    f: "MgCO_{3}",
    name: "炭酸マグネシウム",
    M: 84,
    h: 2,
    eqn: "MgCO_{3} ＋ 2HCl → MgCl_{2} ＋ H_{2}O ＋ CO_{2}",
    ratio: "HCl : CO_{2} ＝ 2 : 1",
    rc: "MgCO_{3} : CO_{2} ＝ 1 : 1",
  },
};
// 炭酸ナトリウムは、塩酸が足りないと炭酸水素ナトリウムで止まる（2段階で反応する）ので、塩酸が不足する実験には使わない

// 炭酸塩の小問（ctx：X 炭酸塩, c, V, nHCl, nCO2, CO2max, xbrk, xs, meas(i) 表から読む CO2）
function carbBrkQ(t) {
  const { X, V, xbrk, nCO2, CO2max, xs, s } = t;
  return () => ({
    prompt: `この塩酸 ${V} mL と過不足なく反応する${X.name}は何 g か。最も適当なものを選べ。`,
    ...numChoices(xbrk, [xbrk * 2, xbrk / 2, xbrk * 1.5, xbrk / 1.5, ...xs.filter((x) => Math.abs(x - xbrk) < s)], f2, "g"),
    steps: [
      "発生する CO_{2} が増えなくなる点が、過不足なく反応する点。測定値の間にあるので、CO_{2} の最大量から計算する",
      `CO_{2} の最大量 ${d2(CO2max)} g ÷ 44 g/mol ＝ ${giv(nCO2)} mol`,
      `${X.rc} → ${X.f} ${giv(nCO2)} mol × ${X.M} g/mol ＝ ${f2(xbrk)} g`,
    ],
    explanation:
      "加えた炭酸塩の量を増やしても CO_{2} が増えなくなったところでは、塩酸がすべて反応している。表の値のどれかがちょうど過不足のない点とは限らない。",
  });
}
function carbConcQ(t) {
  const { X, c, V, nHCl, nCO2, CO2max, how } = t;
  return () => {
    const a = answer(c, { unit: "mol/L" });
    return {
      prompt: "この塩酸のモル濃度は何 mol/L か。",
      ...a,
      steps: [
        `CO_{2} が増えなくなったところでは、塩酸がすべて反応している。CO_{2} の最大量は ${d2(CO2max)} g（${how}）`,
        `CO_{2} ＝ ${d2(CO2max)} ÷ 44 ＝ ${giv(nCO2)} mol → ${X.ratio} より HCl ＝ ${giv(nHCl)} mol`,
        `${giv(nHCl)} ÷ ${giv(V / 1000)} L ＝ ${eq(c, a)} mol/L`,
      ],
      explanation: `${X.h === 2 ? "HCl は CO_{2} の2倍の物質量。2倍を忘れると半分の値になる。" : "NaHCO_{3} では HCl と CO_{2} が 1 : 1。"}CO_{2} が増えている途中の値を使うと、濃度を小さく見積もってしまう。`,
    };
  };
}
function carbLeftQ(t) {
  const { X, xbrk, xs } = t;
  return () => {
    const xq = xs[5];
    const left = xq - xbrk;
    const a = answer(left, { unit: "g" });
    return {
      prompt: t.cum
        ? `${X.name}の合計が ${d2(xq)} g になったとき、反応せずに残っている${X.name}は何 g か。`
        : `${X.name}を ${d2(xq)} g 加えたとき、反応せずに残った${X.name}は何 g か。`,
      ...a,
      steps: [
        "CO_{2} が最大量のままなので、塩酸はなくなり、炭酸塩が余っている",
        `反応した${X.name}は過不足なく反応する量：${giv(t.nCO2)} mol × ${X.M} ＝ ${giv(xbrk)} g`,
        `${d2(xq)} − ${giv(xbrk)} ＝ ${eq(left, a)} g`,
      ],
      explanation: "加えた固体のうち、塩酸と反応できるのは過不足なく反応する量まで。それをこえた分は反応しないまま残る。",
    };
  };
}
function carbGraphQ(t) {
  const { X, CO2max, xbrk, xs } = t;
  return () => {
    const k = 44 / X.M;
    const ax = { label: `加えた${X.f.replace(/_\{(\d+)\}/g, "$1")}の質量（g）`, ...axis(xs[5], 1.1) };
    const XM = ax.max;
    if (Math.random() < 0.5) {
      const ay = { label: "発生したCO2の質量（g）", ...axis(CO2max * 1.6) };
      return {
        prompt: `加えた${X.name}の質量と、発生した二酸化炭素の質量の関係を表すグラフとして最も適当なものを選べ。`,
        ...graphOpts("cg", ax, ay, bent(k, CO2max, XM), [
          [
            [0, 0],
            [XM, clean(k * XM)],
          ],
          bent(2 * k, CO2max, XM),
          bent(k, CO2max / 2, XM),
        ]),
        steps: [
          "炭酸塩が少ないうちは、加えた炭酸塩がすべて反応し、CO_{2} は質量に比例する",
          `傾き：${X.f} 1 g から CO_{2} は 44/${X.M} g。塩酸がなくなると ${d2(CO2max)} g で頭打ち`,
          `折れ曲がる点は ${f2(xbrk)} g`,
        ],
        explanation:
          "原点を通る直線と、頭打ちの水平な線の組み合わせになる。塩酸の量に限りがあることを忘れると、ずっと増え続けるグラフを選んでしまう。",
      };
    }
    const inc = xbrk * (1 - k);
    const ay = { label: "全体の質量の増加（g）", ...axis(XM) };
    const correct = [
      [0, 0],
      [clean(xbrk), clean(inc)],
      [XM, clean(inc + XM - xbrk)],
    ];
    return {
      prompt: `加えた${X.name}の質量を横軸に、「反応後の全体の質量 − 反応前の全体の質量（固体を加える前）」を縦軸にとったグラフとして最も適当なものを選べ。`,
      ...graphOpts("cg", ax, ay, correct, [
        [
          [0, 0],
          [XM, XM],
        ],
        [
          [0, 0],
          [XM, clean(XM * (1 - k))],
        ],
        [
          [0, 0],
          [clean(xbrk), clean(inc)],
          [XM, clean(inc)],
        ],
      ]),
      steps: [
        "増加 ＝ 加えた固体の質量 − 出ていった CO_{2} の質量",
        `塩酸が残っている間は、1 g 加えるごとに CO_{2} が 44/${X.M} g 出ていくので、増加は 1 g あたり ${giv(1 - k)} g`,
        `${f2(xbrk)} g をこえると CO_{2} は出ないので、加えた分がそのまま増える（傾き 1）`,
      ],
      explanation:
        "反応が終わったあとに加えた固体は反応せず、その質量がそのまま全体の質量に加わる。だから折れ曲がったあとの傾きが大きくなる。",
    };
  };
}
function carbPurityQ(X) {
  return () => {
    const w = pick([1, 1.5, 2, 2.5, 3, 4, 5]);
    const p = pick([50, 60, 64, 70, 75, 80, 85, 90]);
    const d = r3s(((w * p) / 100) * (44 / X.M));
    const pct = ((d / 44) * X.M * 100) / w;
    const a = answer(pct, { unit: "％" });
    return {
      prompt: `${X.name}と塩化ナトリウムの混合物 ${giv(w)} g を十分な量の塩酸に加えたところ、反応の前後で全体の質量が ${giv(d, 3)} g 減少した。混合物に含まれていた${X.name}の質量の割合は何％か。塩化ナトリウムは塩酸と反応しないものとする。`,
      ...a,
      steps: [
        "減少した質量は、空気中に出ていった CO_{2} の質量",
        `CO_{2} ＝ ${giv(d, 3)} ÷ 44 ＝ ${giv(d / 44)} mol → ${X.rc} より ${X.f} ＝ ${giv(d / 44)} mol × ${X.M} ＝ ${giv((d / 44) * X.M)} g`,
        `${giv((d / 44) * X.M)} ÷ ${giv(w)} × 100 ＝ ${eq(pct, a)} ％`,
      ],
      explanation:
        "減った質量を炭酸塩の質量だと考えてしまうのがよくある誤り。減ったのは CO_{2} の分なので、物質量を通して炭酸塩の質量に直す。",
    };
  };
}
function massLossWhyQ() {
  return {
    prompt: "反応の前後で全体の質量が減少した理由として最も適当なものを選べ。",
    ...textChoices("発生した二酸化炭素が、容器の外へ出ていったから。", [
      "化学反応では質量保存の法則が成り立たないから。",
      "加えた固体が水に溶けて、質量がなくなったから。",
      "反応で生じた塩が、気体になって出ていったから。",
      "塩化水素が反応で消えて、質量がなくなったから。",
    ]),
    steps: [
      "反応の前後で、原子の種類と数は変わらない（質量保存の法則）",
      "ふたをしない容器では、発生した気体が外へ出ていき、その分だけはかった質量が減る",
    ],
    explanation: "密閉した容器で反応させれば、全体の質量は変わらない。ふたを開けると CO_{2} が出ていき、その分だけ軽くなる。",
  };
}

// 炭酸塩と塩酸：正誤の組合せ（salt は生じる塩の名前）
function carbSeigoQ(salt) {
  return () =>
    seigoQ(
      "この実験について、",
      [
        {
          t: "発生した気体を石灰水に通すと、白くにごる。",
          f: "発生した気体に火のついたマッチを近づけると、音を立てて燃える。",
          why: "発生した気体は二酸化炭素で、石灰水を白くにごらせる。音を立てて燃えるのは水素",
        },
        {
          t: "塩酸がすべて反応したあとに加えた炭酸塩は、反応せずに残る。",
          f: "塩酸がすべて反応したあとに加えた炭酸塩も、水と反応して二酸化炭素を発生し続ける。",
          why: "炭酸塩と反応するのは塩酸（H^{+}）。塩酸がなくなると、加えた炭酸塩は反応しない",
        },
        {
          t: "発生した気体は空気より重いので、下方置換で集めることができる。",
          f: "発生した気体は空気より軽いので、上方置換で集める。",
          why: "CO_{2} の分子量は 44 で、空気（平均の分子量 約 29）より重い",
        },
        {
          t: `反応で生じた${salt}は、水溶液中に溶けている。`,
          f: `反応で生じた${salt}は、水に溶けにくいので沈殿する。`,
          why: `${salt}は水によく溶ける`,
        },
        {
          t: "発生した気体が水に溶けると、その水溶液は弱い酸性を示す。",
          f: "発生した気体が水に溶けると、その水溶液は強い塩基性を示す。",
          why: "CO_{2} は水に溶けると炭酸（弱酸）を生じる",
        },
      ],
      "発生する気体の性質と、どちらの物質がなくなると反応が止まるかを、反応式と結びつけて確かめる。",
    );
}
const CARB_SALT = { CaCO3: "塩化カルシウム", NaHCO3: "塩化ナトリウム", MgCO3: "塩化マグネシウム" };
const carbSalt = (X) => CARB_SALT[Object.keys(CARB).find((k) => CARB[k] === X)];
// 実験Ⅱ：同じ塩酸に金属を加えて水素を出す（実験Ⅰで求めた塩酸の濃度を使う）
function carbMetalQ(t) {
  const { X, c, V, nHCl, nCO2, CO2max } = t;
  return () => {
    const mt = pick([
      { name: "亜鉛", eqn: "Zn ＋ 2HCl → ZnCl_{2} ＋ H_{2}" },
      { name: "マグネシウム", eqn: "Mg ＋ 2HCl → MgCl_{2} ＋ H_{2}" },
    ]);
    const V2 = pick([10, 20, 25, 50].filter((v) => v !== V));
    const nH = (c * V2) / 2000;
    const H = nH * VM * 1000;
    const a = answer(H, { unit: "mL" });
    return {
      prompt: `上の実験（実験Ⅰ）に続けて、実験Ⅱとして、同じ塩酸 ${V2} mL に${mt.name}の粉末を十分な量加えて反応させた。発生する水素は${STD}で何 mL か。反応は ${mt.eqn} で表される。`,
      ...a,
      steps: [
        `実験Ⅰから塩酸の濃度を求める：CO_{2} の最大量 ${d2(CO2max)} g ＝ ${giv(nCO2)} mol → ${X.ratio} より HCl ＝ ${giv(nHCl)} mol → ÷ ${giv(V / 1000)} L ＝ ${giv(c)} mol/L`,
        `実験Ⅱの HCl ＝ ${giv(c)} × ${giv(V2 / 1000)} ＝ ${giv((c * V2) / 1000)} mol（${mt.name}は十分にあるので、HCl がすべて反応する）`,
        `H_{2} ＝ HCl ÷ 2 ＝ ${giv(nH)} mol → × 22400 ＝ ${eq(H, a)} mL`,
      ],
      explanation:
        "2つの実験を塩酸の濃度でつなぐ。実験Ⅰでは CO_{2}、実験Ⅱでは H_{2} が出るので、それぞれの反応式で HCl と気体の係数の比を確かめる。",
    };
  };
}

function carbSetup(X) {
  const c = pick([0.5, 1, 1.5, 2, 3]);
  const V = pick([20, 25, 30, 40, 50, 60, 80, 100]);
  const nHCl = clean((c * V) / 1000);
  const nCO2 = clean(nHCl / X.h);
  const CO2max = clean(nCO2 * 44);
  need(is2dp(CO2max) && CO2max >= 0.3 && CO2max <= 5);
  const xbrk = clean(nCO2 * X.M);
  return { X, c, V, nHCl, nCO2, CO2max, xbrk };
}

function carbonateGen() {
  const v = pick(["separate", "cumulative", "compare"]);
  if (v === "compare") return carbCompare();
  const X = pick([CARB.CaCO3, CARB.CaCO3, CARB.NaHCO3, CARB.MgCO3]);
  const t = carbSetup(X);
  const s = stepFor(t.xbrk, [0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1, 1.2, 1.5, 2]);
  const xs = range(6, (k) => clean(k * s));
  const W = r2(60 + Math.random() * 50);
  const co2 = (x) => Math.min(x / X.M, t.nCO2) * 44;
  const after = xs.map((x) => r2(W + x - co2(x)));
  const meas = xs.map((x, i) => r2(W + x - after[i]));
  Object.assign(t, { xs, s });
  const cum = v === "cumulative";
  t.how = `例：(${d2(W)} ＋ ${d2(xs[5])}) − ${d2(after[5])}`;
  t.cum = cum;

  const qPoint = () => {
    const i = 1;
    const a = answer(meas[i], { unit: "g" });
    return {
      prompt: cum
        ? `2回目に加えたあとまでに発生した CO_{2} は、合わせて何 g か。`
        : `${X.name}を ${d2(xs[i])} g 加えたとき、発生した CO_{2} は何 g か。`,
      ...a,
      steps: [
        "出ていった CO_{2} の質量 ＝（反応前の全体 ＋ 加えた固体）− 反応後の全体",
        `＝ (${d2(W)} ＋ ${d2(xs[i])}) − ${d2(after[i])}`,
        `＝ ${eq(meas[i], a)} g`,
      ],
      explanation: "質量保存の法則より、減った分が空気中に出ていった CO_{2}。加えた固体の質量を足し忘れると、値が合わない。",
    };
  };
  const qWhen = () => {
    const j = xs.findIndex((x) => x > t.xbrk) + 1;
    const inc = meas.map((m, i) => r2(m - (i ? meas[i - 1] : 0)));
    return {
      prompt: "加えた塩酸がすべて反応し終わったのは、何回目に固体を加えたときか。最も適当なものを選べ。",
      ...textChoices(
        `${j}回目`,
        range(6, (k) => `${k}回目`).filter((x) => x !== `${j}回目`),
      ),
      steps: [
        "1回ごとに発生した CO_{2} を求めると、塩酸が残っている間は毎回同じ量になる",
        `各回の CO_{2}：${inc.map((x, i) => `${i + 1}回目 ${d2(x)} g`).join("、")}`,
        `${j}回目で CO_{2} がそれまでより少なくなり、${j + 1 <= 6 ? `${j + 1}回目以降は 0` : "それ以降は出ない"} → ${j}回目の途中で塩酸がなくなった`,
      ],
      explanation: "合計の値だけを見ると変化がわかりにくい。1回ごとの増え方（差）を見ると、反応が止まった回がはっきりする。",
    };
  };
  const lead = cum
    ? `ビーカーに濃度のわからない塩酸 ${t.V} mL を入れ、ビーカーを含めた全体の質量をはかると ${d2(W)} g だった。ここに${X.name} ${X.f} を ${d2(s)} g ずつ加え、そのたびに気体が出なくなってから全体の質量をはかった。結果を表に示す。

${table([
  ["加えた回数", ...range(6, (k) => `${k}回目`)],
  ["加えた合計（g）", ...xs.map(d2)],
  ["全体の質量（g）", ...after.map(d2)],
])}

反応は ${X.eqn} で表され、発生した CO_{2} はすべて空気中に出ていったものとする。`
    : `ビーカーに濃度のわからない塩酸 ${t.V} mL を入れ、ビーカーを含めた全体の質量をはかると ${d2(W)} g だった。同じものを6つ用意し、それぞれに質量の異なる${X.name} ${X.f} を加え、気体が出なくなってから全体の質量をはかった。結果を表に示す。

${table([
  [`加えた ${X.f}（g）`, ...xs.map(d2)],
  ["反応後の全体の質量（g）", ...after.map(d2)],
])}

反応は ${X.eqn} で表され、発生した CO_{2} はすべて空気中に出ていったものとする。`;
  const pool = cum
    ? [qPoint, qWhen, carbConcQ(t), carbBrkQ(t), carbGraphQ(t), carbLeftQ(t), carbPurityQ(X), carbMetalQ(t), carbSeigoQ(carbSalt(X))]
    : [
        qPoint,
        carbConcQ(t),
        carbBrkQ(t),
        carbGraphQ(t),
        carbLeftQ(t),
        carbPurityQ(X),
        massLossWhyQ,
        carbMetalQ(t),
        carbSeigoQ(carbSalt(X)),
      ];
  return { title: `${X.name}と塩酸の反応による質量の変化`, lead, graphs: [], questions: pickQuestions(pool, 3) };
}

// 同じ塩酸に、2種類の炭酸塩を加えて比べる
function carbCompare() {
  const X = pick([CARB.CaCO3, CARB.MgCO3]);
  const N = CARB.NaHCO3;
  const c = pick([0.5, 1, 1.5, 2]);
  const V = pick([20, 25, 30, 40, 50]);
  const nHCl = clean((c * V) / 1000);
  const tX = { X, c, V, nHCl, nCO2: clean(nHCl / 2), CO2max: clean(nHCl * 22), xbrk: clean((nHCl / 2) * X.M) };
  const tN = { X: N, c, V, nHCl, nCO2: nHCl, CO2max: clean(nHCl * 44), xbrk: clean(nHCl * 84) };
  need(is2dp(tX.CO2max) && tX.CO2max >= 0.2 && tN.CO2max <= 5);
  const ok = [0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 1, 1.2, 1.5, 2].filter(
    (s) =>
      tX.xbrk > 1.2 * s &&
      tN.xbrk < 4.8 * s &&
      range(6, (k) => k * s).every((x) => Math.abs(x - tX.xbrk) > 0.2 * s && Math.abs(x - tN.xbrk) > 0.2 * s),
  );
  need(ok.length > 0);
  const s = pick(ok);
  const xs = range(6, (k) => clean(k * s));
  const yX = xs.map((x) => r2(Math.min(x / X.M, tX.nCO2) * 44));
  const yN = xs.map((x) => r2(Math.min(x / 84, tN.nCO2) * 44));
  for (const t of [tX, tN]) Object.assign(t, { xs, s, how: "表で増えなくなった値" });
  const Z = X === CARB.CaCO3 ? CARB.MgCO3 : CARB.CaCO3;

  const qWhy = () => ({
    prompt: `${N.name}のときの CO_{2} の最大量が、${X.name}のときの2倍になった理由として最も適当なものを選べ。`,
    ...textChoices(`同じ物質量の HCl から発生する CO_{2} の物質量が、${N.f} では ${X.f} の2倍だから。`, [
      `${N.f} の式量が ${X.f} より小さく、同じ質量でも物質量が大きいから。`,
      `${N.f} は加熱しなくても分解して、CO_{2} を2倍出すから。`,
      `${X.f} は塩酸と半分しか反応しないから。`,
      `${N.f} の方が水に溶けやすいから。`,
    ]),
    steps: [
      "頭打ちの高さは、塩酸（HCl）がすべて反応したときの CO_{2} の量で決まる",
      `${X.ratio}（${X.f}）、${N.ratio}（${N.f}）→ 同じ HCl から出る CO_{2} は ${N.f} が2倍`,
    ],
    explanation: "式量の違いはグラフの傾き（1 g あたりの CO_{2}）に表れる。頭打ちの高さを決めるのは塩酸の量と係数の比。",
  });
  const qGraph = () => {
    const ax = { label: "加えた固体の質量（g）", ...axis(xs[5], 1.1) };
    const XM = ax.max;
    const kZ = 44 / Z.M;
    const ay = { label: "発生したCO2の質量（g）", ...axis(tN.CO2max) };
    return {
      prompt: `同じ塩酸 ${V} mL に${Z.name} ${Z.f} を加えて同じ実験を行ったときの、加えた固体の質量と CO_{2} の質量の関係として最も適当なものを選べ。灰色の破線は${X.name}の結果である。反応は ${Z.eqn} で表される。`,
      ...graphOpts(
        "cc",
        ax,
        ay,
        bent(kZ, tX.CO2max, XM),
        [bent(kZ, tN.CO2max, XM), bent(kZ * 2, tX.CO2max, XM), bent(kZ, tX.CO2max / 2, XM)],
        bent(44 / X.M, tX.CO2max, XM),
      ),
      steps: [
        `頭打ち：${Z.ratio} は ${X.f} と同じなので、CO_{2} の最大量も ${d2(tX.CO2max)} g で同じ`,
        `傾き：${Z.f} 1 g から CO_{2} は 44/${Z.M} g で、${X.f}（44/${X.M} g）より${Z.M > X.M ? "小さい" : "大きい"}${Z.M === 84 ? `（式量が ${N.f} と同じ 84 なので、傾きは ${N.f} と同じ）` : ""}`,
        `折れ曲がる点は ${f2((nHCl / 2) * Z.M)} g`,
      ],
      explanation: "頭打ちの高さは係数の比（HCl : CO_{2}）で、傾きは式量で決まる。2つを分けて考えると、選択肢を見分けられる。",
    };
  };
  const lead = `濃度のわからない塩酸 ${V} mL ずつに、${X.name} ${X.f} または${N.name} ${N.f} を質量を変えて加え、反応の前後の全体の質量の差から発生した CO_{2} の質量を求めた。結果を表と図1に示す。

${table([
  ["加えた固体（g）", ...xs.map(d2)],
  [`${X.f} のときの CO_{2}（g）`, ...yX.map(d2)],
  [`${N.f} のときの CO_{2}（g）`, ...yN.map(d2)],
])}

反応は ${X.eqn}、${N.eqn} で表される。`;
  const sx = X.f.replace(/_\{(\d+)\}/g, "$1");
  return {
    title: "2種類の炭酸塩と塩酸の反応",
    lead,
    graphs: [
      scatterGraph("g1", "図1　加えた固体の質量と発生したCO2の質量", "加えた固体の質量（g）", "CO2の質量（g）", xs[5], tN.CO2max, [
        { name: sx, points: xs.map((x, i) => [x, yX[i]]), marker: "circle" },
        { name: "NaHCO3", points: xs.map((x, i) => [x, yN[i]]), marker: "square" },
      ]),
    ],
    questions: pickQuestions(
      [
        carbConcQ(pick([tX, tN])),
        qWhy,
        carbBrkQ(pick([tX, tN])),
        qGraph,
        carbLeftQ(tN),
        carbPurityQ(N),
        carbMetalQ(pick([tX, tN])),
        carbSeigoQ("塩化物"),
      ],
      3,
    ),
  };
}

const carbonate = { id: "carbonate-hcl", name: "炭酸塩と塩酸の質量変化", gen: carbonateGen };

// =====================================================================
// 3. 炭酸水素ナトリウムの熱分解
// =====================================================================
// 2NaHCO3 → Na2CO3 ＋ H2O ＋ CO2：NaHCO3 168 g から Na2CO3 106 g が残り、62 g（CO2 44 g ＋ H2O 18 g）が出ていく
const NAHCO3_EQ = "2NaHCO_{3} → Na_{2}CO_{3} ＋ H_{2}O ＋ CO_{2}";
const RES = 53 / 84; // 残る固体 / もとの NaHCO3
const LOSS = 31 / 84; // 減る質量 / もとの NaHCO3

function lossCompQ() {
  return {
    prompt: "加熱によって減少した質量は、何の質量か。最も適当なものを選べ。",
    ...textChoices("二酸化炭素と水（水蒸気）の質量の和", [
      "二酸化炭素の質量だけ",
      "水の質量だけ",
      "炭酸ナトリウムと二酸化炭素の質量の和",
      "酸素と水の質量の和",
    ]),
    steps: [
      `化学反応式 ${NAHCO3_EQ} で、試験管から出ていくものを考える`,
      "CO_{2} は気体、H_{2}O は加熱中は水蒸気として出ていく。Na_{2}CO_{3} は固体として残る",
    ],
    explanation:
      "減った質量を CO_{2} だけとして計算するのはよくある誤り。NaHCO_{3} 168 g（2 mol）からは CO_{2} 44 g と H_{2}O 18 g、合わせて 62 g が出ていく。",
  };
}
function tubeQ() {
  return pick([
    {
      prompt: "試験管で炭酸水素ナトリウムを加熱するとき、試験管の口を底よりわずかに下げておく。その理由として最も適当なものを選べ。",
      ...textChoices("生じた水が加熱部分に流れて、試験管が割れるのを防ぐため。", [
        "発生した二酸化炭素を、試験管の中にためておくため。",
        "炭酸水素ナトリウムが、試験管の外にこぼれないようにするため。",
        "炎の熱が、試験管全体に均一に伝わるようにするため。",
        "空気中の酸素が、試験管に入りやすくするため。",
      ]),
      steps: [
        "この反応では水が生じ、試験管の口付近で冷えて液体になる",
        "口が上がっていると、その水が熱い底のほうへ流れ、急に冷えたガラスが割れることがある",
      ],
      explanation: "固体を加熱して水が出る実験（NaHCO_{3} の熱分解など）では、口を少し下げるのが決まり。",
    },
    {
      prompt: "試験管の口付近についた液体が水であることを確かめる方法として最も適当なものを選べ。",
      ...textChoices("青色の塩化コバルト紙をつけると、赤色（桃色）に変わる。", [
        "石灰水に入れると、白くにごる。",
        "赤色リトマス紙をつけると、青色に変わる。",
        "フェノールフタレイン溶液を加えると、赤色に変わる。",
        "火のついたマッチを近づけると、音を立てて燃える。",
      ]),
      steps: [
        "水を確かめるには、水にだけ反応する試薬を使う",
        "塩化コバルト紙（青）は水にふれると赤色（桃色）になる。白色の硫酸銅(Ⅱ)無水塩が青くなることでも確かめられる",
      ],
      explanation: "石灰水は CO_{2}、リトマス紙やフェノールフタレインは酸性・塩基性を調べるもので、水そのものの確認にはならない。",
    },
    {
      prompt:
        "加熱前の炭酸水素ナトリウムと、加熱後に残った固体を、それぞれ同じ質量ずつ水に溶かし、フェノールフタレイン溶液を加えた。結果として最も適当なものを選べ。",
      ...textChoices("加熱後の固体の水溶液のほうが、濃い赤色になる。", [
        "加熱前の固体の水溶液のほうが、濃い赤色になる。",
        "どちらも無色のままである。",
        "どちらも同じ濃さの赤色になる。",
        "加熱後の固体は水に溶けないので、色は変わらない。",
      ]),
      steps: [
        "加熱後に残った固体は炭酸ナトリウム Na_{2}CO_{3}",
        "Na_{2}CO_{3} の水溶液は NaHCO_{3} の水溶液より塩基性が強い（NaHCO_{3} はうすい赤色）",
      ],
      explanation: "どちらの水溶液も塩基性を示すが、強さが違う。Na_{2}CO_{3} は水によく溶け、強めの塩基性を示す。",
    },
  ]);
}
function co2VolQ(w, prompt, pre = []) {
  return () => {
    const n = w / 84 / 2;
    const H = n * VM * 1000;
    const a = answer(H, { unit: "mL" });
    return {
      prompt: `${prompt}発生した二酸化炭素の体積は、${STD}で何 mL か。`,
      ...a,
      steps: [
        ...pre,
        `分解した NaHCO_{3} ＝ ${giv(w)} ÷ 84 ＝ ${giv(w / 84)} mol`,
        `2NaHCO_{3} → CO_{2} より、CO_{2} はその半分の ${giv(n)} mol`,
        `${giv(n)} × 22400 ＝ ${eq(H, a)} mL`,
      ],
      explanation: "係数の比 NaHCO_{3} : CO_{2} ＝ 2 : 1。半分にするのを忘れると2倍の値になる。",
    };
  };
}
function residueGraphQ(xMax) {
  return () => {
    const ax = { label: "加熱前のNaHCO3の質量（g）", ...axis(xMax, 1.1) };
    const X = ax.max;
    const ay = { label: "加熱後に残った固体（g）", ...axis(X, 1) };
    return {
      prompt: "加熱前の炭酸水素ナトリウムの質量と、十分に加熱したあとに残った固体の質量の関係を表すグラフとして最も適当なものを選べ。",
      ...graphOpts(
        "nh",
        ax,
        ay,
        [
          [0, 0],
          [X, clean(X * RES)],
        ],
        [
          [
            [0, 0],
            [X, clean(X * LOSS)],
          ],
          [
            [0, 0],
            [X, X],
          ],
          [
            [0, 0],
            [clean(X / 2), clean((X / 2) * RES)],
            [X, clean((X / 2) * RES)],
          ],
        ],
      ),
      steps: [
        "NaHCO_{3} はすべて分解し、残る Na_{2}CO_{3} の質量はもとの質量に比例する",
        `NaHCO_{3} 168 g（2 mol）→ Na_{2}CO_{3} 106 g（1 mol）なので、残る固体はもとの 106/168（約 ${Math.round(RES * 100)}％）`,
      ],
      explanation: `原点を通る直線で、傾きは 106/168 ＝ ${giv(RES)}。減る質量の割合（62/168）と取りちがえないこと。加熱が十分なら、量が多くても途中で頭打ちにはならない。`,
    };
  };
}

// 熱分解と酸化数（どの原子も変化しない）
function nahco3OxQ() {
  return {
    prompt: "この熱分解の前後で、酸化数が変化する原子として最も適当なものを選べ。",
    ...textChoices("酸化数が変化する原子はない", ["C（＋4 → ＋2）", "Na（＋1 → 0）", "O（−2 → 0）", "H（＋1 → 0）", "C（＋2 → ＋4）"]),
    steps: [
      "NaHCO_{3}：Na ＋1、H ＋1、O −2 → C ＝ 0 − (1 ＋ 1 − 6) ＝ ＋4",
      "Na_{2}CO_{3} と CO_{2} の C も ＋4、H_{2}O の H は ＋1、O はどれも −2",
      "どの原子も酸化数が変わらない → 酸化還元反応ではない",
    ],
    explanation: "分解反応だからといって酸化還元反応とは限らない。この熱分解では電子のやりとりがなく、酸化数の変わる原子がない。",
  };
}
function nahco3SeigoQ() {
  return seigoQ(
    "この熱分解について、",
    [
      {
        t: "発生した気体を石灰水に通すと、白くにごる。",
        f: "発生した気体の中に火のついた線香を入れると、炎を上げて激しく燃える。",
        why: "発生する気体は二酸化炭素。線香を激しく燃やすのは酸素",
      },
      {
        t: "質量が変化しなくなったあとも加熱を続けたが、残った固体の質量はほとんど変わらなかった。",
        f: "質量が変化しなくなったあとも加熱を続けると、炭酸ナトリウムが分解して、質量はさらに大きく減少する。",
        why: "残った Na_{2}CO_{3} は、ガスバーナーで加熱する程度では分解しない",
      },
      {
        t: "この反応は、1種類の物質から2種類以上の物質ができる分解反応である。",
        f: "この反応では、反応の前後で原子の種類が変わる。",
        why: "化学反応では原子の組み合わせが変わるだけで、原子の種類と数は変わらない。NaHCO_{3} から3種類の物質ができる分解反応",
      },
      {
        t: "反応の前後で、試験管の中のナトリウム原子の数は変わらない。",
        f: "加熱によって、ナトリウムの一部が気体となって試験管から出ていく。",
        why: "出ていくのは CO_{2} と H_{2}O だけ。Na はすべて Na_{2}CO_{3} として残る",
      },
    ],
    "出ていく物質（CO_{2} と H_{2}O）と残る物質（Na_{2}CO_{3}）を、反応式から区別しておく。",
  );
}
// 実験Ⅱ：加熱後の固体を塩酸と反応させる（残った固体中の炭素がすべて CO2 になる）
function nahco3AcidQ(which, nNa, nH, pre) {
  return () => {
    const n = nNa + nH;
    const H = n * VM * 1000;
    const a = answer(H, { unit: "mL" });
    return {
      prompt: `上の実験に続けて、実験Ⅱとして、${which}をすべて十分な量の塩酸と反応させた。発生する二酸化炭素は${STD}で何 mL か。反応は Na_{2}CO_{3} ＋ 2HCl → 2NaCl ＋ H_{2}O ＋ CO_{2}${nH > 0 ? "、NaHCO_{3} ＋ HCl → NaCl ＋ H_{2}O ＋ CO_{2}" : ""} で表される。`,
      ...a,
      steps: [...pre, `CO_{2} の合計 ＝ ${giv(n)} mol → × 22400 ＝ ${eq(H, a)} mL`],
      explanation:
        "Na_{2}CO_{3} 1 mol から CO_{2} は 1 mol（HCl は 2 mol 使う）。HCl の物質量と取りちがえると2倍の値になる。加熱後の固体に含まれる炭素が、すべて CO_{2} になると考えてもよい。",
    };
  };
}

function nahco3Gen() {
  const v = pick(["multi", "time", "mixNa2CO3", "mixNaCl", "partial"]);
  if (v === "multi") {
    const ks = pick([
      [1, 2, 3, 4, 5],
      [2, 3, 4, 5, 6],
      [1, 2, 4, 6, 8],
      [1, 3, 5, 7, 9],
    ]);
    const xs = ks.map((k) => r2(k * 0.84));
    const ys = xs.map((x) => r2(x * RES));
    const wq = r2(pick([7, 9, 11, 12, 15]) * 0.42);
    const qRes = () => ({
      prompt: `この炭酸水素ナトリウム ${d2(wq)} g を十分に加熱すると、残る固体は何 g か。最も適当なものを選べ。`,
      ...numChoices(wq * RES, [wq * LOSS, wq * (106 / 84), wq * 0.5, wq * (84 / 106)], f2, "g"),
      steps: [
        "表から、残る固体の割合はいつも一定（質量に比例）",
        `例：${d2(xs[1])} g → ${d2(ys[1])} g。式量でも 106/168 ＝ ${giv(RES)}`,
        `${d2(wq)} × 106/168 ＝ ${f2(wq * RES)} g`,
      ],
      explanation: "2NaHCO_{3}（168 g）から Na_{2}CO_{3}（106 g）が残る。係数の2を忘れて 106/84 をかけると、もとより重くなってしまう。",
    });
    const qNeed = () => {
      const Y = pick([1.06, 1.59, 2.12, 2.65, 3.18, 5.3]);
      const need0 = (Y / 106) * 168;
      const a = answer(need0, { unit: "g" });
      return {
        prompt: `炭酸ナトリウムを ${d2(Y)} g つくるには、炭酸水素ナトリウムを何 g 加熱すればよいか。`,
        ...a,
        steps: [
          `Na_{2}CO_{3} ＝ ${d2(Y)} ÷ 106 ＝ ${giv(Y / 106)} mol`,
          `係数の比 NaHCO_{3} : Na_{2}CO_{3} ＝ 2 : 1 → NaHCO_{3} ＝ ${giv((Y / 106) * 2)} mol`,
          `× 84 ＝ ${eq(need0, a)} g`,
        ],
        explanation: "NaHCO_{3} は Na_{2}CO_{3} の2倍の物質量がいる。表の比（106 : 168）を使っても同じ答えになる。",
      };
    };
    const lead = `炭酸水素ナトリウム NaHCO_{3} を乾いた試験管に入れて質量をはかり、質量が変化しなくなるまで十分に加熱した。加熱後、試験管に残った固体の質量をはかった。はじめの質量を変えて行った結果を表に示す。

${table([
  ["加熱前の NaHCO_{3}（g）", ...xs.map(d2)],
  ["加熱後に残った固体（g）", ...ys.map(d2)],
])}

反応は ${NAHCO3_EQ} で表される。`;
    return {
      title: "炭酸水素ナトリウムの熱分解と質量",
      lead,
      graphs: [],
      questions: pickQuestions(
        [
          qRes,
          co2VolQ(xs[2], `炭酸水素ナトリウム ${d2(xs[2])} g を十分に加熱したとき、`),
          residueGraphQ(xs[4]),
          qNeed,
          pick([lossCompQ, tubeQ]),
          nahco3OxQ,
          nahco3SeigoQ,
          nahco3AcidQ(`加熱前の質量が ${d2(xs[4])} g の試料を十分に加熱したあとに残った固体`, ys[4] / 106, 0, [
            `表より、残った固体 ${d2(ys[4])} g はすべて Na_{2}CO_{3}`,
            `Na_{2}CO_{3} ＝ ${d2(ys[4])} ÷ 106 ＝ ${giv(ys[4] / 106)} mol → Na_{2}CO_{3} : CO_{2} ＝ 1 : 1`,
          ]),
        ],
        3,
      ),
    };
  }
  if (v === "time") {
    const w = r2(pick([3, 4, 5, 6, 8, 10]) * 0.84);
    const fs = pick([
      [0, 0.35, 0.6, 0.8, 0.95, 1, 1],
      [0, 0.4, 0.7, 0.9, 1, 1, 1],
      [0, 0.3, 0.55, 0.75, 0.9, 1, 1],
      [0, 0.45, 0.75, 0.9, 1, 1, 1],
    ]);
    const ts = fs.map((_, i) => i);
    const ms = fs.map((f) => r2(w - f * w * LOSS));
    const tq = pick([1, 2]);
    const qRemain = () => {
      const loss = clean(w - ms[tq]);
      const dec = loss / LOSS;
      const remain = w - dec;
      need(remain > 0.05);
      const a = answer(remain, { unit: "g" });
      return {
        prompt: `加熱を始めて ${tq} 分後に、試験管の中に残っている炭酸水素ナトリウムは何 g か。`,
        ...a,
        steps: [
          `${tq} 分後までに減った質量 ＝ ${d2(w)} − ${d2(ms[tq])} ＝ ${d2(loss)} g`,
          `NaHCO_{3} 168 g が分解すると 62 g 減る → 分解した NaHCO_{3} ＝ ${d2(loss)} × 168/62 ＝ ${giv(dec)} g`,
          `残っている NaHCO_{3} ＝ ${d2(w)} − ${giv(dec)} ＝ ${eq(remain, a)} g`,
        ],
        explanation:
          "途中の時刻では、分解していない NaHCO_{3} と生じた Na_{2}CO_{3} がまざっている。減った質量から、分解した NaHCO_{3} を逆算する。減った質量をそのまま分解した量と考えるのは誤り。",
      };
    };
    const qPct = () => {
      const loss = clean(w - ms[tq]);
      const total = clean(w - ms[6]);
      const pct = (loss / total) * 100;
      const a = answer(pct, { unit: "％" });
      return {
        prompt: `加熱を始めて ${tq} 分後までに、はじめの炭酸水素ナトリウムの何％が分解したか。`,
        ...a,
        steps: [
          `すべて分解したときに減る質量 ＝ ${d2(w)} − ${d2(ms[6])} ＝ ${d2(total)} g`,
          `${tq} 分後までに減った質量 ＝ ${d2(w)} − ${d2(ms[tq])} ＝ ${d2(loss)} g`,
          `減った質量は分解した量に比例する：${d2(loss)} ÷ ${d2(total)} × 100 ＝ ${eq(pct, a)} ％`,
        ],
        explanation: "質量が変化しなくなった値が、すべて分解したときの値。減った質量の割合が、分解した割合になる。",
      };
    };
    const qGraph = () => {
      const ax = { label: "加熱時間（分）", min: 0, max: 6, step: 1 };
      const top = w * RES;
      const ay = { label: "Na2CO3の質量（g）", ...axis(w * 0.8, 1) };
      const pts = (g) => ts.map((t, i) => [t, clean(g(fs[i]))]);
      return {
        prompt: "試験管の中の炭酸ナトリウムの質量の時間変化を表すグラフとして最も適当なものを選べ。",
        ...graphOpts(
          "nt",
          ax,
          ay,
          pts((f) => f * top),
          [pts((f) => (1 - f) * top), pts(() => top), pts((f) => f * w * LOSS)],
        ),
        steps: [
          "Na_{2}CO_{3} は加熱前は 0 g で、NaHCO_{3} が分解するにつれて増える",
          `質量の減り方が止まったとき（すべて分解）に最大で、${d2(w)} × 106/168 ＝ ${f2(top)} g`,
        ],
        explanation: "生じる物質は 0 から増えて、反応が終わると一定になる。最大値を減った質量（62/168）と取りちがえないこと。",
      };
    };
    const lead = `炭酸水素ナトリウム ${d2(w)} g を試験管に入れて加熱し、1分ごとに試験管の中の固体の質量をはかった。結果を表と図1に示す。反応は ${NAHCO3_EQ} で表される。

${table([
  ["加熱時間（分）", ...ts.map(String)],
  ["固体の質量（g）", ...ms.map(d2)],
])}`;
    return {
      title: "炭酸水素ナトリウムの加熱と質量の時間変化",
      lead,
      graphs: [
        scatterGraph(
          "g1",
          "図1　加熱時間と試験管の中の固体の質量",
          "加熱時間（分）",
          "固体の質量（g）",
          6,
          w,
          [{ name: "固体", points: ts.map((t, i) => [t, ms[i]]), legend: false, marker: "circle" }],
          axisRange(ms[6], w),
        ),
      ],
      questions: pickQuestions(
        [
          qRemain,
          qPct,
          // 加熱で出た CO2 と、残った固体から出る CO2 は同じ値になるので、どちらか一方だけを出す
          Math.random() < 0.5
            ? co2VolQ(w, `加熱を終えるまでに、`)
            : nahco3AcidQ("加熱を終えたあとに試験管に残った固体", ms[6] / 106, 0, [
                `質量が一定になった ${d2(ms[6])} g の固体は、すべて Na_{2}CO_{3}`,
                `Na_{2}CO_{3} ＝ ${d2(ms[6])} ÷ 106 ＝ ${giv(ms[6] / 106)} mol → Na_{2}CO_{3} : CO_{2} ＝ 1 : 1`,
              ]),
          qGraph,
          pick([lossCompQ, tubeQ]),
          nahco3OxQ,
          nahco3SeigoQ,
        ],
        3,
      ),
    };
  }
  if (v === "partial") {
    const w = r2(pick([2, 3, 4, 5, 6]) * 0.84);
    const f = pick([0.4, 0.5, 0.6, 0.7, 0.75, 0.8]);
    const r = r2(w - f * w * LOSS);
    const loss = clean(w - r);
    const dec = loss / LOSS;
    const qPct = () => {
      const pct = (dec / w) * 100;
      const a = answer(pct, { unit: "％" });
      return {
        prompt: "はじめの炭酸水素ナトリウムの何％が分解したか。",
        ...a,
        steps: [
          `減った質量 ＝ ${d2(w)} − ${d2(r)} ＝ ${d2(loss)} g（CO_{2} と H_{2}O）`,
          `168 g 分解すると 62 g 減る → 分解した NaHCO_{3} ＝ ${d2(loss)} × 168/62 ＝ ${giv(dec)} g`,
          `${giv(dec)} ÷ ${d2(w)} × 100 ＝ ${eq(pct, a)} ％`,
        ],
        explanation: "減った質量そのものは分解した量ではない。NaHCO_{3} 168 g あたり 62 g 減ることを使って逆算する。",
      };
    };
    const qFull = () => ({
      prompt: "加熱後の固体をさらに十分に加熱して、質量が変化しなくなったときの質量は何 g か。最も適当なものを選べ。",
      ...numChoices(w * RES, [r, r - loss, w * LOSS, w * 0.5], f2, "g"),
      steps: ["最後は、はじめの NaHCO_{3} がすべて Na_{2}CO_{3} になる", `${d2(w)} × 106/168 ＝ ${f2(w * RES)} g`],
      explanation: "途中まで加熱したかどうかに関係なく、最後に残る Na_{2}CO_{3} の量ははじめの NaHCO_{3} の量だけで決まる。",
    });
    const qNa2 = () => {
      const na = (dec / 168) * 106;
      const a = answer(na, { unit: "g" });
      return {
        prompt: `加熱後の固体 ${d2(r)} g に含まれている炭酸ナトリウムは何 g か。`,
        ...a,
        steps: [
          `減った質量 ${d2(loss)} g から、分解した NaHCO_{3} ＝ ${d2(loss)} × 168/62 ＝ ${giv(dec)} g`,
          `NaHCO_{3} 168 g から Na_{2}CO_{3} 106 g → ${giv(dec)} × 106/168`,
          `＝ ${eq(na, a)} g（残りの ${giv(r - na)} g は未分解の NaHCO_{3}）`,
        ],
        explanation: "加熱後の固体は Na_{2}CO_{3} と未分解の NaHCO_{3} の混合物。全部を Na_{2}CO_{3} と考えるのは誤り。",
      };
    };
    const lead = `炭酸水素ナトリウム ${d2(w)} g を試験管に入れて加熱したが、途中で加熱をやめたため、加熱後の固体の質量は ${d2(r)} g だった。反応は ${NAHCO3_EQ} で表される。`;
    return {
      title: "炭酸水素ナトリウムの加熱が不十分なとき",
      lead,
      graphs: [],
      questions: pickQuestions(
        [
          qPct,
          qFull,
          qNa2,
          co2VolQ(dec, "この加熱で", [`減った質量 ${d2(loss)} g から、分解した NaHCO_{3} ＝ ${d2(loss)} × 168/62 ＝ ${giv(dec)} g`]),
          pick([lossCompQ, tubeQ]),
          nahco3OxQ,
          nahco3SeigoQ,
          nahco3AcidQ(`加熱後の固体 ${d2(r)} g`, dec / 168, (w - dec) / 84, [
            `減った質量 ${d2(loss)} g から、分解した NaHCO_{3} ＝ ${d2(loss)} × 168/62 ＝ ${giv(dec)} g`,
            `固体中の Na_{2}CO_{3} ＝ ${giv(dec)} ÷ 168 ＝ ${giv(dec / 168)} mol、未分解の NaHCO_{3} ＝ (${d2(w)} − ${giv(dec)}) ÷ 84 ＝ ${giv((w - dec) / 84)} mol`,
            `CO_{2}：Na_{2}CO_{3} から ${giv(dec / 168)} mol、NaHCO_{3} から ${giv((w - dec) / 84)} mol（どちらも 1 : 1）`,
          ]),
        ],
        3,
      ),
    };
  }
  // 混合物（NaHCO3 ＋ Na2CO3 または NaCl）
  const other = v === "mixNa2CO3" ? { f: "Na_{2}CO_{3}", name: "炭酸ナトリウム" } : { f: "NaCl", name: "塩化ナトリウム" };
  const a0 = r2(pick([1, 2, 3, 4, 5]) * 0.84);
  const b0 = r2(pick([0.5, 0.8, 1, 1.2, 1.5, 2, 2.5, 3]) + pick([0, 0.06, 0.13, 0.27]));
  const w = r2(a0 + b0);
  const r = r2(w - a0 * LOSS);
  const loss = clean(w - r);
  const aCalc = loss / LOSS;
  const pure = r2(pick([2, 3, 4]) * 0.84);
  const qMass = () => {
    const a = answer(aCalc, { unit: "g" });
    return {
      prompt: "混合物に含まれていた炭酸水素ナトリウムは何 g か。",
      ...a,
      steps: [
        `${other.f} は加熱しても変化しないので、減った質量はすべて NaHCO_{3} の分解による：${d2(w)} − ${d2(r)} ＝ ${d2(loss)} g`,
        `NaHCO_{3} 168 g が分解すると 62 g 減る（純粋な NaHCO_{3} の実験でも ${d2(pure)} g → ${d2(pure * RES)} g で、${d2(pure - pure * RES)} g 減っている）`,
        `NaHCO_{3} ＝ ${d2(loss)} × 168/62 ＝ ${eq(aCalc, a)} g`,
      ],
      explanation:
        "減った質量（CO_{2} ＋ H_{2}O）から NaHCO_{3} を逆算する。減った質量を CO_{2} だけとして 44 で割ると、値が大きくずれる。",
    };
  };
  const qPct = () => {
    const pct = (aCalc / w) * 100;
    const a = answer(pct, { unit: "％" });
    return {
      prompt: "混合物に含まれていた炭酸水素ナトリウムの質量の割合は何％か。",
      ...a,
      steps: [
        `減った質量 ＝ ${d2(w)} − ${d2(r)} ＝ ${d2(loss)} g`,
        `NaHCO_{3} ＝ ${d2(loss)} × 168/62 ＝ ${giv(aCalc)} g`,
        `${giv(aCalc)} ÷ ${d2(w)} × 100 ＝ ${eq(pct, a)} ％`,
      ],
      explanation: `${other.f} は加熱で変化しない。変化するのは NaHCO_{3} だけなので、質量の減少から NaHCO_{3} の量がわかる。`,
    };
  };
  const qAfter = () => {
    if (v === "mixNa2CO3") {
      const Vs = pick([100, 200, 250]);
      const cc = r / 106 / (Vs / 1000);
      const a = answer(cc, { unit: "mol/L" });
      return {
        prompt: `加熱後に残った固体をすべて水に溶かして ${Vs} mL の水溶液にした。この水溶液の炭酸ナトリウムのモル濃度は何 mol/L か。`,
        ...a,
        steps: [
          "加熱後の固体は、もとからあった Na_{2}CO_{3} と、NaHCO_{3} から生じた Na_{2}CO_{3} だけ",
          `Na_{2}CO_{3} ＝ ${d2(r)} ÷ 106 ＝ ${giv(r / 106)} mol`,
          `${giv(r / 106)} ÷ ${giv(Vs / 1000)} L ＝ ${eq(cc, a)} mol/L`,
        ],
        explanation:
          "加熱後の固体がすべて Na_{2}CO_{3} であることに気づけば、残った質量から直接求められる。もとから入っていた分だけを数えるのは誤り。",
      };
    }
    const na = aCalc * RES;
    const a = answer(na, { unit: "g" });
    return {
      prompt: `加熱後に残った固体 ${d2(r)} g に含まれる炭酸ナトリウムは何 g か。`,
      ...a,
      steps: [
        `減った質量から、NaHCO_{3} ＝ ${d2(loss)} × 168/62 ＝ ${giv(aCalc)} g`,
        `NaHCO_{3} 168 g から Na_{2}CO_{3} 106 g → ${giv(aCalc)} × 106/168`,
        `＝ ${eq(na, a)} g（残りは NaCl）`,
      ],
      explanation: "加熱後の固体は NaCl と、NaHCO_{3} から生じた Na_{2}CO_{3} の混合物。",
    };
  };
  const lead = `純粋な炭酸水素ナトリウム NaHCO_{3} ${d2(pure)} g を十分に加熱すると、${d2(pure * RES)} g の炭酸ナトリウムが残った。
次に、炭酸水素ナトリウムと${other.name} ${other.f} の混合物 ${d2(w)} g を、質量が変化しなくなるまで十分に加熱したところ、残った固体は ${d2(r)} g だった。${other.name}は加熱しても変化しない。反応は ${NAHCO3_EQ} で表される。`;
  return {
    title: `炭酸水素ナトリウムと${other.name}の混合物の加熱`,
    lead,
    graphs: [],
    questions: pickQuestions(
      [
        qMass,
        qPct,
        qAfter,
        // NaCl との混合物では、加熱で出た CO2 と残った固体から出る CO2 が同じ値になるので、どちらか一方だけを出す
        v === "mixNaCl" && Math.random() < 0.5
          ? nahco3AcidQ("加熱後に残った固体", aCalc / 168, 0, [
              `減った質量から NaHCO_{3} ＝ ${d2(loss)} × 168/62 ＝ ${giv(aCalc)} g → 生じた Na_{2}CO_{3} ＝ ${giv(aCalc)} ÷ 168 ＝ ${giv(aCalc / 168)} mol`,
              `NaCl は塩酸と反応しない → CO_{2} は Na_{2}CO_{3} と同じ ${giv(aCalc / 168)} mol`,
            ])
          : co2VolQ(aCalc, "この混合物の加熱で", [`減った質量 ${d2(loss)} g から、NaHCO_{3} ＝ ${d2(loss)} × 168/62 ＝ ${giv(aCalc)} g`]),
        pick([lossCompQ, tubeQ]),
        nahco3OxQ,
        nahco3SeigoQ,
        ...(v === "mixNa2CO3"
          ? [
              nahco3AcidQ("加熱後に残った固体", r / 106, 0, [
                "加熱後の固体はすべて Na_{2}CO_{3}（もとからあった分と、NaHCO_{3} から生じた分）",
                `Na_{2}CO_{3} ＝ ${d2(r)} ÷ 106 ＝ ${giv(r / 106)} mol → Na_{2}CO_{3} : CO_{2} ＝ 1 : 1`,
              ]),
            ]
          : []),
      ],
      3,
    ),
  };
}

const nahco3 = { id: "nahco3-heat", name: "炭酸水素ナトリウムの熱分解", gen: nahco3Gen };

// =====================================================================
// 4. 金属の酸化（銅・マグネシウム）
// =====================================================================
const OXM = {
  Cu: {
    k: "Cu",
    name: "銅",
    M: 64,
    ox: "CuO",
    oxName: "酸化銅(Ⅱ)",
    eqn: "2Cu ＋ O_{2} → 2CuO",
    ratio: "4 : 1",
    r: 0.25,
    units: [0.4, 0.6, 0.8],
    starts: [1.6, 2, 2.4, 3.2, 4],
    color: "赤色（赤褐色）だった粉末が、黒色に変わる。",
  },
  Mg: {
    k: "Mg",
    name: "マグネシウム",
    M: 24,
    ox: "MgO",
    oxName: "酸化マグネシウム",
    eqn: "2Mg ＋ O_{2} → 2MgO",
    ratio: "3 : 2",
    r: 2 / 3,
    units: [0.3, 0.45, 0.6],
    starts: [1.2, 1.5, 1.8, 2.4, 3],
    color: "強い光を出して燃え、白色の粉末ができる。",
  },
};
const ratioWrong = { Cu: ["1 : 4", "4 : 5", "5 : 4", "2 : 1"], Mg: ["2 : 3", "3 : 5", "5 : 3", "1 : 1"] };

function oxRatioQ(m) {
  return () => ({
    prompt: `${m.name}と、それに結びつく酸素の質量の比（${m.name} : 酸素）として最も適当なものを選べ。`,
    ...textChoices(m.ratio, ratioWrong[m.k]),
    steps: [
      "加熱後に増えた質量が、結びついた酸素の質量",
      `原子量で確かめると ${m.k} : O ＝ ${m.M} : 16 ＝ ${m.ratio}（${m.ox} は ${m.k} と O が 1 : 1）`,
    ],
    explanation: `酸化物の質量（${m.ox}）と金属の比（${m.k} : ${m.ox}）を答えてしまうのがよくある誤り。聞かれているのは結びつく酸素との比。`,
  });
}
function oxColorQ(m) {
  return () => ({
    prompt: `${m.name}の粉末を空気中で加熱したときの変化として最も適当なものを選べ。`,
    ...textChoices(
      m.color,
      [
        OXM.Cu.color,
        OXM.Mg.color,
        "黒色だった粉末が、赤色に変わる。",
        "白色だった粉末が、青色に変わる。",
        "黄色の粉末になり、刺激臭のある気体が出る。",
      ].filter((x) => x !== m.color),
    ),
    steps: [`${m.name}は空気中の酸素と結びついて ${m.oxName}（${m.ox}）になる`, `${m.ox} は${m.k === "Cu" ? "黒色" : "白色"}の固体`],
    explanation:
      "銅は赤色→黒色（CuO）、マグネシウムは強い光を出して燃え、白色の MgO になる。黒色の CuO を炭素や水素で還元すると赤色の銅にもどる。",
  });
}
function oxGraphQ(m) {
  return () => {
    const o = m.k === "Cu" ? OXM.Mg : OXM.Cu;
    const ax = { label: `${m.name}の質量（g）`, min: 0, max: 2, step: 0.5 };
    const ay = { label: "結びついた酸素の質量（g）", min: 0, max: 2.5, step: 0.5 };
    const ln = (k) =>
      2 * k <= 2.5
        ? [
            [0, 0],
            [2, clean(2 * k)],
          ]
        : [
            [0, 0],
            [clean(2.5 / k), 2.5],
          ];
    return {
      prompt: `${m.name}の質量と、それに結びつく酸素の質量の関係を表すグラフとして最も適当なものを選べ。`,
      ...graphOpts("og", ax, ay, ln(m.r), [
        ln(1 + m.r),
        ln(o.r),
        [
          [0, 0],
          [1, clean(m.r)],
          [2, clean(m.r)],
        ],
      ]),
      steps: [
        `${m.name} : 酸素 ＝ ${m.ratio} → ${m.name} 1 g に酸素 ${giv(m.r)} g`,
        "金属がすべて酸化物になるまで加熱すれば、結びつく酸素は金属の質量に比例する（原点を通る直線）",
      ],
      explanation: `縦軸は酸化物ではなく「結びついた酸素」の質量。酸化物の質量（${m.name} 1 g から ${giv(1 + m.r)} g）のグラフと取りちがえないこと。`,
    };
  };
}
function oxO2Q(m, metalMass, label) {
  return () => {
    const oMass = metalMass * m.r;
    const H = (oMass / 32) * VM * 1000;
    const a = answer(H, { unit: "mL" });
    return {
      prompt: `${label}${m.name}と結びついた酸素の体積は、${STD}で何 mL か。`,
      ...a,
      steps: [
        `結びついた酸素の質量 ＝ ${giv(metalMass)} g × ${m.k === "Cu" ? "1/4" : "2/3"} ＝ ${giv(oMass)} g`,
        `O_{2} の分子量 32 → ${giv(oMass)} ÷ 32 ＝ ${giv(oMass / 32)} mol`,
        `× 22400 ＝ ${eq(H, a)} mL`,
      ],
      explanation: "酸素は O_{2} 分子なので、モル質量は 32 g/mol。16 で割ると2倍の値になる。",
    };
  };
}

// 金属の酸化：酸化された原子・還元された原子
function oxNumQ(m) {
  return () => {
    const k = m.k;
    const t = (a, b, c, d) => `酸化された原子：${a}（${b}）、還元された原子：${c}（${d}）`;
    return {
      prompt: `${m.name}の酸化（${m.eqn}）で、酸化された原子と還元された原子の酸化数の変化の組合せとして最も適当なものを選べ。`,
      ...textChoices(t(k, "0 → ＋2", "O", "0 → −2"), [
        t("O", "0 → −2", k, "0 → ＋2"),
        t(k, "＋2 → 0", "O", "−2 → 0"),
        t(k, "0 → ＋1", "O", "0 → −1"),
        t("O", "−2 → 0", k, "＋2 → 0"),
      ]),
      steps: [
        `単体の ${k} と O_{2} の酸化数は 0。${m.ox} では O が −2 なので ${k} は ＋2`,
        `${k}：0 → ＋2（増加＝酸化された）、O：0 → −2（減少＝還元された）`,
      ],
      explanation:
        "酸化数が増えた原子が酸化され、減った原子が還元された。金属が酸素と結びつく反応では、金属原子が電子を失い、酸素原子が電子を受け取る。",
    };
  };
}
function oxSeigoQ() {
  return seigoQ(
    "金属を空気中で加熱する実験について、",
    [
      {
        t: "加熱後に増えた質量は、金属と結びついた酸素の質量である。",
        f: "加熱後に増えた質量は、金属が吸収した空気中の二酸化炭素の質量である。",
        why: "金属は空気中の酸素と結びついて酸化物になる。増えた分は酸素",
      },
      {
        t: "金属を密閉した容器の中で加熱すると、容器全体の質量は加熱の前後で変わらない。",
        f: "金属を密閉した容器の中で加熱すると、容器全体の質量は結びついた酸素の分だけ増える。",
        why: "結びつく酸素ははじめから容器の中にある。密閉していれば全体の質量は変わらない（質量保存の法則）",
      },
      {
        t: "加熱後の物質を冷ましても、結びついた酸素ははなれず、質量はもとにもどらない。",
        f: "加熱後の物質を冷ますと、結びついた酸素がはなれて、質量はもとの金属の質量にもどる。",
        why: "できた酸化物は、冷ましても金属と酸素に分かれない",
      },
      {
        t: "加熱が不十分だと、加熱後の質量は、十分に加熱した場合より小さくなる。",
        f: "加熱が不十分でも、加熱後の質量は、十分に加熱した場合と同じになる。",
        why: "酸素と結びついていない金属が残るので、結びついた酸素の質量が少ない",
      },
    ],
    "質量の増加は結びついた酸素の分。質量保存の法則は、出入りのない（密閉した）ところで成り立つ。",
  );
}

function oxidationGen() {
  const v = pick(["incomplete", "incomplete", "repeat", "mixture", "compare"]);
  if (v === "mixture" || v === "compare") return oxMixture(v);
  const m = pick([OXM.Cu, OXM.Mg]);
  const u = pick(m.units);
  const xs = range(5, (k) => r2(k * u));
  const ys = xs.map((x) => r2(x * (1 + m.r)));
  need(xs.every((x, i) => is2dp(x * (1 + m.r))));
  const a0 = pick(m.starts);
  if (v === "repeat") {
    const fs = pick([
      [0.6, 0.85, 0.95, 1, 1],
      [0.5, 0.8, 0.95, 1, 1],
      [0.7, 0.9, 1, 1, 1],
      [0.55, 0.75, 0.9, 1, 1],
    ]);
    const ms = fs.map((f) => r2(a0 + f * a0 * m.r));
    const fin = ms[4];
    const qRatio = () => ({
      prompt: `この結果から求められる、${m.name}と結びついた酸素の質量の比（${m.name} : 酸素）として最も適当なものを選べ。`,
      ...textChoices(m.ratio, ratioWrong[m.k]),
      steps: [
        "質量が変化しなくなったとき、金属はすべて酸化物になっている",
        `結びついた酸素 ＝ ${d2(fin)} − ${d2(a0)} ＝ ${d2(fin - a0)} g`,
        `${m.name} : 酸素 ＝ ${d2(a0)} : ${d2(fin - a0)} ＝ ${m.ratio}`,
      ],
      explanation: "途中の回の値を使うと、まだ酸化されていない金属が残っているので、正しい比にならない。質量が一定になった値を使う。",
    });
    const kq = pick([1, 2]);
    const qReacted = () => {
      const reacted = (ms[kq - 1] - a0) / m.r;
      need(reacted < a0 * 0.99);
      const a = answer(reacted, { unit: "g" });
      return {
        prompt: `${kq}回目の加熱後の時点で、酸素と結びついた${m.name}は何 g か。`,
        ...a,
        steps: [
          `${kq}回目の加熱後までに増えた質量 ＝ ${d2(ms[kq - 1])} − ${d2(a0)} ＝ ${d2(ms[kq - 1] - a0)} g（結びついた酸素）`,
          `${m.name} : 酸素 ＝ ${m.ratio} → ${m.name} ＝ ${d2(ms[kq - 1] - a0)} × ${m.k === "Cu" ? "4" : "3/2"}`,
          `＝ ${eq(reacted, a)} g`,
        ],
        explanation: "増えた質量は酸素の分だけ。それを比で金属の質量に直す。増えた質量をそのまま金属の量と考えないこと。",
      };
    };
    const qPct = () => {
      const reacted = (ms[kq - 1] - a0) / m.r;
      const pct = ((a0 - reacted) / a0) * 100;
      const a = answer(pct, { unit: "％" });
      return {
        prompt: `${kq}回目の加熱後の時点で、酸化されずに残っている${m.name}は、はじめの${m.name}の質量の何％か。`,
        ...a,
        steps: [
          `結びついた酸素 ＝ ${d2(ms[kq - 1])} − ${d2(a0)} ＝ ${d2(ms[kq - 1] - a0)} g → 反応した${m.name} ＝ ${giv(reacted)} g`,
          `残っている${m.name} ＝ ${d2(a0)} − ${giv(reacted)} ＝ ${giv(a0 - reacted)} g`,
          `${giv(a0 - reacted)} ÷ ${d2(a0)} × 100 ＝ ${eq(pct, a)} ％`,
        ],
        explanation: "加熱が足りないと、内側の金属が酸素にふれずに残る。増えた質量（酸素）から反応した金属を求め、はじめの質量から引く。",
      };
    };
    const qStir = () => ({
      prompt: "この実験で、加熱するたびに粉末をよくかき混ぜた理由として最も適当なものを選べ。",
      ...textChoices("粉末の内側の金属まで、空気中の酸素にふれさせるため。", [
        "粉末の温度を下げて、反応を止めるため。",
        "生じた酸化物を、金属からはがして取り除くため。",
        "粉末から水分を蒸発させるため。",
        "金属が皿に付着して、質量が増えるのを防ぐため。",
      ]),
      steps: [
        "金属は表面から酸化されるので、表面が酸化物でおおわれると内側が酸素にふれにくい",
        "かき混ぜると内側の金属が表面に出て、酸素と反応できる",
      ],
      explanation: "質量が一定になるまで加熱とかき混ぜをくり返すことで、金属をすべて酸化物にできる。",
    });
    const lead = `${m.name}の粉末 ${d2(a0)} g をステンレス皿に広げ、よくかき混ぜてから加熱し、冷ましてから質量をはかる操作をくり返した。結果を表に示す。反応は ${m.eqn} で表される。

${table([
  ["加熱の回数", ...range(5, (k) => `${k}回目`)],
  ["加熱後の質量（g）", ...ms.map(d2)],
])}`;
    return {
      title: `${m.name}の加熱のくり返しと質量の変化`,
      lead,
      graphs: [],
      questions: pickQuestions(
        [
          qRatio,
          qReacted,
          qPct,
          oxO2Q(m, a0, `はじめの${m.name} ${d2(a0)} g がすべて酸化物になったとき、`),
          qStir,
          oxColorQ(m),
          oxNumQ(m),
          oxSeigoQ,
        ],
        3,
      ),
    };
  }
  // 表 ＋ 加熱が不十分な実験
  const f = pick([0.5, 0.6, 0.7, 0.75, 0.8, 0.9]);
  const b = r2(a0 + f * a0 * m.r);
  const oM = clean(b - a0);
  const reacted = oM / m.r;
  const qReacted = () => {
    const a = answer(reacted, { unit: "g" });
    return {
      prompt: `加熱が不十分だった実験で、酸素と結びついた${m.name}は何 g か。`,
      ...a,
      steps: [
        `結びついた酸素 ＝ ${d2(b)} − ${d2(a0)} ＝ ${d2(oM)} g`,
        `表より ${m.name} : 酸素 ＝ ${d2(xs[0])} : ${d2(ys[0] - xs[0])} ＝ ${m.ratio}`,
        `反応した${m.name} ＝ ${d2(oM)} × ${m.k === "Cu" ? "4" : "3/2"} ＝ ${eq(reacted, a)} g`,
      ],
      explanation: "加熱が不十分でも、増えた質量は結びついた酸素の分だけ。表の比を使って、反応した金属の質量を求める。",
    };
  };
  const qPct = () => {
    const pct = ((a0 - reacted) / a0) * 100;
    const a = answer(pct, { unit: "％" });
    return {
      prompt: `加熱が不十分だった実験で、酸化されずに残った${m.name}は、はじめの質量の何％か。`,
      ...a,
      steps: [
        `結びついた酸素 ＝ ${d2(b)} − ${d2(a0)} ＝ ${d2(oM)} g → 反応した${m.name} ＝ ${giv(reacted)} g`,
        `残った${m.name} ＝ ${d2(a0)} − ${giv(reacted)} ＝ ${giv(a0 - reacted)} g`,
        `${giv(a0 - reacted)} ÷ ${d2(a0)} × 100 ＝ ${eq(pct, a)} ％`,
      ],
      explanation: "はじめの金属から、酸素と結びついた分を引いた残りが反応しなかった金属。",
    };
  };
  const qFull = () => {
    const full = a0 * (1 + m.r);
    return {
      prompt: `加熱が不十分だった実験の物質を、さらに十分に加熱すると、質量は何 g になるか。最も適当なものを選べ。`,
      ...numChoices(full, [b + oM, b * (1 + m.r), a0 * 2, b], f2, "g"),
      steps: ["最後は、はじめの金属がすべて酸化物になる", `${d2(a0)} × ${m.k === "Cu" ? "5/4" : "5/3"} ＝ ${f2(full)} g`],
      explanation:
        "途中まで反応した物質を加熱しても、最後に残る酸化物の量ははじめの金属の量だけで決まる。加熱後の質量にさらに比をかけてしまう誤りに注意。",
    };
  };
  const qNeed = () => {
    const Y = r2(pick([2, 3, 4, 5, 6]) * 0.5);
    const x = Y / (1 + m.r);
    const a = answer(x, { unit: "g" });
    return {
      prompt: `${m.oxName}を ${d2(Y)} g つくるには、${m.name}が何 g 必要か。`,
      ...a,
      steps: [
        `表より、${m.name} ${d2(xs[0])} g から ${m.ox} ${d2(ys[0])} g ができる（${m.name} : ${m.ox} ＝ ${m.k === "Cu" ? "4 : 5" : "3 : 5"}）`,
        `${d2(Y)} × ${m.k === "Cu" ? "4/5" : "3/5"}`,
        `＝ ${eq(x, a)} g`,
      ],
      explanation: `酸化物の質量に、酸素との比（${m.ratio}）をそのまま使うのは誤り。金属と酸化物の比を使う。`,
    };
  };
  const lead = `${m.name}の粉末をステンレス皿にのせ、質量が変化しなくなるまで十分に加熱して、すべて ${m.ox} にした。${m.name}の質量を変えて行った結果を表に示す。反応は ${m.eqn} で表される。

${table([
  [`${m.name}の質量（g）`, ...xs.map(d2)],
  ["加熱後の質量（g）", ...ys.map(d2)],
])}

次に、${m.name}の粉末 ${d2(a0)} g を同じように加熱したが、加熱が不十分だったため、加熱後の質量は ${d2(b)} g だった。`;
  return {
    title: `${m.name}の酸化と質量の変化`,
    lead,
    graphs: [],
    questions: pickQuestions([oxRatioQ(m), qReacted, qPct, qFull, oxGraphQ(m), qNeed, oxColorQ(m), oxNumQ(m), oxSeigoQ], 3),
  };
}

// 銅とマグネシウムの比較・混合物
function oxMixture(v) {
  const Cu = OXM.Cu;
  const Mg = OXM.Mg;
  const x = r2(pick([0.4, 0.6, 0.8, 1, 1.2, 1.6, 2]) + pick([0, 0.08, 0.16, 0.24, 0.32]));
  const y = r2(pick([0.3, 0.6, 0.9, 1.2, 1.5]) + pick([0, 0.06, 0.12, 0.18]));
  const w = r2(x + y);
  const W2 = r2(x * 1.25 + (y * 5) / 3);
  need(is2dp(x * 1.25 + (y * 5) / 3));
  const xCalc = ((5 / 3) * w - W2) / (5 / 3 - 1.25);
  need(Math.abs(xCalc - x) < 1e-6);
  const qCu = () => {
    const a = answer(xCalc, { unit: "g" });
    return {
      prompt: `混合物 ${d2(w)} g に含まれていた銅は何 g か。`,
      ...a,
      steps: [
        `銅を x g、マグネシウムを (${d2(w)} − x) g とおく。銅は 5/4 倍、マグネシウムは 5/3 倍の質量の酸化物になる`,
        `(5/4)x ＋ (5/3)(${d2(w)} − x) ＝ ${d2(W2)}`,
        `(5/3 − 5/4)x ＝ (5/3) × ${d2(w)} − ${d2(W2)} → x ＝ ${eq(xCalc, a)} g`,
      ],
      explanation:
        "未知数が2つ（銅とマグネシウムの質量）なので、混合物の質量と酸化物の質量の2つの式を立てる。それぞれの金属と酸化物の質量比を正しく使うことが大切。",
    };
  };
  const qMgPct = () => {
    const pct = ((w - xCalc) / w) * 100;
    const a = answer(pct, { unit: "％" });
    return {
      prompt: `混合物に含まれていたマグネシウムの質量の割合は何％か。`,
      ...a,
      steps: [
        `銅を x g とすると (5/4)x ＋ (5/3)(${d2(w)} − x) ＝ ${d2(W2)} → x ＝ ${giv(xCalc)} g`,
        `マグネシウム ＝ ${d2(w)} − ${giv(xCalc)} ＝ ${giv(w - xCalc)} g`,
        `${giv(w - xCalc)} ÷ ${d2(w)} × 100 ＝ ${eq(pct, a)} ％`,
      ],
      explanation: "まず連立方程式で一方の金属の質量を求め、混合物全体の質量で割る。",
    };
  };
  const qO2 = () => {
    const oM = clean(W2 - w);
    const H = (oM / 32) * VM * 1000;
    const a = answer(H, { unit: "mL" });
    return {
      prompt: `この混合物の加熱で結びついた酸素の体積は、${STD}で何 mL か。`,
      ...a,
      steps: [
        `結びついた酸素の質量 ＝ ${d2(W2)} − ${d2(w)} ＝ ${d2(oM)} g（どちらの金属の分も合わせて）`,
        `${d2(oM)} ÷ 32 ＝ ${giv(oM / 32)} mol`,
        `× 22400 ＝ ${eq(H, a)} mL`,
      ],
      explanation: "酸素の量は、内訳がわからなくても全体の質量の増加から求められる。O_{2} のモル質量は 32 g/mol。",
    };
  };
  const qSameO = () => ({
    prompt: "同じ質量の酸素と結びつく、銅とマグネシウムの質量の比（銅 : マグネシウム）として最も適当なものを選べ。",
    ...textChoices("8 : 3", ["3 : 8", "4 : 3", "8 : 5", "5 : 4", "3 : 2"]),
    steps: ["酸素 1 g と結びつく質量：銅は 4 g（4 : 1）、マグネシウムは 1.5 g（3 : 2）", "銅 : マグネシウム ＝ 4 : 1.5 ＝ 8 : 3"],
    explanation: "どちらも原子1個に酸素原子1個が結びつくので、比は原子量の比 64 : 24 ＝ 8 : 3 と同じになる。",
  });
  const qMgFromCu = () => {
    const cuo = pick([1, 1.5, 2, 2.5, 3, 4]);
    const oM = cuo * 0.2;
    const mg = oM * 1.5;
    const a = answer(mg, { unit: "g" });
    return {
      prompt: `酸化銅(Ⅱ) ${giv(cuo)} g に含まれる酸素と同じ質量の酸素と結びつくマグネシウムは何 g か。`,
      ...a,
      steps: [
        `CuO の中の酸素は、質量で 1/5（Cu : O ＝ 4 : 1）→ ${giv(cuo)} × 1/5 ＝ ${giv(oM)} g`,
        `マグネシウム : 酸素 ＝ 3 : 2 → ${giv(oM)} × 3/2`,
        `＝ ${eq(mg, a)} g`,
      ],
      explanation: "酸化物の中の酸素の割合を出してから、もう一方の金属との比を使う。酸化物の質量に直接比をかけないこと。",
    };
  };
  if (v === "compare") {
    const ax = { label: "金属の質量（g）", min: 0, max: 3, step: 0.5 };
    const ay = { label: "加熱後の質量（g）", min: 0, max: 5, step: 0.5, minor: 0.25 };
    const lead = `銅とマグネシウムの粉末を、それぞれ質量を変えてステンレス皿にのせ、質量が変化しなくなるまで十分に加熱した。加熱後の質量を図1に示す。

次に、銅とマグネシウムの粉末を混ぜた混合物 ${d2(w)} g を同じように十分に加熱すると、${d2(W2)} g になった。反応は 2Cu ＋ O_{2} → 2CuO、2Mg ＋ O_{2} → 2MgO で表される。`;
    return {
      title: "銅とマグネシウムの酸化の比較",
      lead,
      graphs: [
        {
          id: "g1",
          title: "図1　金属の質量と加熱後の質量",
          kind: "line",
          x: ax,
          y: ay,
          series: [
            {
              name: "銅",
              points: [
                [0, 0],
                [0.6, 0.75],
                [1.2, 1.5],
                [1.8, 2.25],
                [2.4, 3],
              ],
              marker: "circle",
            },
            {
              name: "マグネシウム",
              points: [
                [0, 0],
                [0.6, 1],
                [1.2, 2],
                [1.8, 3],
                [2.4, 4],
              ],
              marker: "square",
            },
          ],
        },
      ],
      questions: pickQuestions([qSameO, qCu, qMgPct, qO2, qMgFromCu, oxGraphQ(pick([Cu, Mg])), oxNumQ(pick([Cu, Mg])), oxSeigoQ], 3),
    };
  }
  const lead = `銅とマグネシウムの粉末を、それぞれ質量を変えて十分に加熱し、加熱後の質量をはかった。

${table([
  ["銅の質量（g）", "0.40", "0.80", "1.20"],
  ["加熱後の質量（g）", "0.50", "1.00", "1.50"],
])}

${table([
  ["マグネシウムの質量（g）", "0.30", "0.60", "0.90"],
  ["加熱後の質量（g）", "0.50", "1.00", "1.50"],
])}

次に、銅とマグネシウムの粉末を混ぜた混合物 ${d2(w)} g を、質量が変化しなくなるまで十分に加熱すると ${d2(W2)} g になった。反応は 2Cu ＋ O_{2} → 2CuO、2Mg ＋ O_{2} → 2MgO で表される。`;
  return {
    title: "銅とマグネシウムの混合物の酸化",
    lead,
    graphs: [],
    questions: pickQuestions([oxRatioQ(pick([Cu, Mg])), qCu, qMgPct, qO2, qSameO, qMgFromCu, oxNumQ(pick([Cu, Mg])), oxSeigoQ], 3),
  };
}

const oxidation = { id: "metal-oxidation", name: "金属の酸化", gen: oxidationGen };

// =====================================================================
// 5. 酸化銅(Ⅱ)の炭素による還元
// =====================================================================
const CUO_EQ = "2CuO ＋ C → 2Cu ＋ CO_{2}";
function redoxQ() {
  return {
    prompt: "この反応で、酸化された物質と還元された物質の組み合わせとして最も適当なものを選べ。",
    ...textChoices("酸化された物質：C　還元された物質：CuO", [
      "酸化された物質：CuO　還元された物質：C",
      "酸化された物質：Cu　還元された物質：CO_{2}",
      "酸化された物質：C　還元された物質：CO_{2}",
      "酸化された物質：CuO　還元された物質：Cu",
    ]),
    steps: [
      "酸素を受け取った物質が酸化され、酸素を失った物質が還元された",
      "C は酸素を受け取って CO_{2} に（酸化数 0 → ＋4）、CuO は酸素を失って Cu に（Cu の酸化数 ＋2 → 0）",
    ],
    explanation: "酸化と還元は同時に起こる。炭素は CuO を還元する還元剤としてはたらき、自分は酸化される。",
  };
}
function limeQ() {
  return pick([
    {
      prompt: "加熱をやめる前に、石灰水からガラス管を抜いておく。その理由として最も適当なものを選べ。",
      ...textChoices("石灰水が試験管に逆流して、熱い試験管が割れるのを防ぐため。", [
        "石灰水に二酸化炭素が溶けすぎないようにするため。",
        "試験管の中に空気を送りこんで、反応を進めるため。",
        "発生した気体を、石灰水の外に逃がして集めるため。",
        "石灰水の白いにごりを消さないようにするため。",
      ]),
      steps: [
        "加熱をやめると試験管の中の気体が冷えて縮み、圧力が下がる",
        "ガラス管が石灰水に入ったままだと、石灰水が吸いこまれて熱い試験管に入る",
      ],
      explanation: "気体を発生させて液体に通す実験では、火を消す前に管を液体から出すのが決まり。",
    },
    {
      prompt: "加熱をやめたあと、ゴム管をピンチコックで閉じて試験管を冷ます。その理由として最も適当なものを選べ。",
      ...textChoices("空気が入って、できた銅が再び酸化されるのを防ぐため。", [
        "残った炭素が燃えて、質量が増えるのを防ぐため。",
        "二酸化炭素を試験管の中に閉じこめて、質量を正しくはかるため。",
        "石灰水が蒸発するのを防ぐため。",
        "試験管の中の水蒸気を外に出すため。",
      ]),
      steps: ["熱い銅は空気中の酸素と結びつきやすい", "冷えるまで空気にふれさせなければ、できた銅は銅のまま残る"],
      explanation: "還元してできた銅が冷める前に空気にふれると、ふたたび酸化銅(Ⅱ)になってしまう。",
    },
  ]);
}

function cuoOxNumQ() {
  const t = (a, b) => `CuO 中の Cu：${a}、CO_{2} 中の C：${b}`;
  return {
    prompt: "酸化銅(Ⅱ) CuO 中の銅原子と、二酸化炭素 CO_{2} 中の炭素原子の酸化数の組合せとして最も適当なものを選べ。",
    ...textChoices(t("＋2", "＋4"), [t("＋1", "＋4"), t("＋2", "＋2"), t("−2", "−4"), t("＋2", "−4"), t("0", "＋4")]),
    steps: ["化合物中の O は −2、化合物全体では酸化数の和が 0", "CuO：x ＋ (−2) ＝ 0 → Cu は ＋2。CO_{2}：y ＋ (−2) × 2 ＝ 0 → C は ＋4"],
    explanation: "反応の前後で、Cu は ＋2 → 0、C は 0 → ＋4 と変化する。酸化数が減った Cu を含む CuO が還元され、増えた C が酸化された。",
  };
}
function cuoSeigoQ() {
  return seigoQ(
    "この実験について、",
    [
      {
        t: "加熱前の酸化銅(Ⅱ)は黒色の粉末で、反応後には赤色の銅が生じる。",
        f: "加熱前の酸化銅(Ⅱ)は赤色の粉末で、反応後には黒色の銅が生じる。",
        why: "CuO は黒色、銅は赤色（赤褐色）",
      },
      {
        t: "炭素のかわりに水素を用いて加熱しても、酸化銅(Ⅱ)を銅に変えることができる。",
        f: "炭素のかわりに水素を用いて加熱しても、酸化銅(Ⅱ)は変化しない。",
        why: "水素も CuO から酸素をうばう（CuO ＋ H_{2} → Cu ＋ H_{2}O）",
      },
      {
        t: "反応後に試験管に残った固体の質量は、はじめの酸化銅(Ⅱ)と炭素の質量の和より小さい。",
        f: "反応後に試験管に残った固体の質量は、はじめの酸化銅(Ⅱ)と炭素の質量の和に等しい。",
        why: "発生した CO_{2} が試験管から出ていくので、固体の質量はその分だけ小さくなる",
      },
      {
        t: "生じた銅を薬さじでこすると、金属光沢が見られる。",
        f: "生じた銅は、水によく溶けて青色の水溶液になる。",
        why: "銅は金属で、こすると光沢が出る。水には溶けない",
      },
    ],
    "色の変化・質量の変化・ほかの還元剤（水素）を、反応式と結びつけて整理しておく。",
  );
}
// 酸化還元の小問が重ならないように、もとの小問（redoxQ・limeQ）と新しい小問を組み合わせる
function cuoExtra() {
  const r = pick([redoxQ, limeQ]);
  return [r, r === redoxQ ? cuoSeigoQ : pick([cuoOxNumQ, cuoSeigoQ])];
}

function cuoGen() {
  const v = pick(["cVaried", "cVaried", "cuoVaried", "single"]);
  if (v === "cVaried") {
    const a = pick([2, 3.2, 4, 4.8, 6, 8]);
    const nCuO = clean(a / 80);
    const xst = clean((nCuO / 2) * 12);
    const Cu = clean(nCuO * 64);
    const s = stepFor(xst, [0.03, 0.04, 0.05, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2]);
    const xs = range(6, (k) => clean(k * s));
    const res = xs.map((x) => r2(x < xst ? a - (8 * x) / 3 : Cu + x - xst));
    const co2 = xs.map((x, i) => r2(a + x - res[i]));
    const qCO2 = () => {
      const aa = answer(co2[1], { unit: "g" });
      return {
        prompt: `炭素を ${d2(xs[1])} g 混ぜたとき、発生した二酸化炭素は何 g か。`,
        ...aa,
        steps: [
          "発生した CO_{2} の質量 ＝（酸化銅(Ⅱ) ＋ 炭素）− 加熱後の固体",
          `＝ (${d2(a)} ＋ ${d2(xs[1])}) − ${d2(res[1])}`,
          `＝ ${eq(co2[1], aa)} g`,
        ],
        explanation: "質量保存の法則より、試験管から出ていった CO_{2} の分だけ固体の質量が減る。混ぜた炭素の質量を足し忘れないこと。",
      };
    };
    const qNeed = () => ({
      prompt: `酸化銅(Ⅱ) ${d2(a)} g と過不足なく反応する炭素は何 g か。最も適当なものを選べ。`,
      ...numChoices(xst, [xst * 2, xst / 2, xst * 1.5, xst / 1.5, ...xs.filter((x) => Math.abs(x - xst) < s)], f2, "g"),
      steps: [
        "加熱後の質量が最も小さくなる点が、過不足なく反応する点（そこまでは減り、そのあとは余った炭素の分だけ増える）",
        `CuO ＝ ${d2(a)} ÷ 80 ＝ ${giv(nCuO)} mol`,
        `2CuO ＋ C より C ＝ ${giv(nCuO)} ÷ 2 ＝ ${giv(nCuO / 2)} mol → × 12 ＝ ${f2(xst)} g`,
      ],
      explanation: "最小になる点は表の測定値の間にある。CuO 2 mol に C 1 mol なので、係数の比を忘れると2倍の値になる。",
    });
    const qCu = () => {
      const n = co2[1] / 44;
      const cu = n * 2 * 64;
      const aa = answer(cu, { unit: "g" });
      return {
        prompt: `炭素を ${d2(xs[1])} g 混ぜたとき、生じた銅は何 g か。`,
        ...aa,
        steps: [
          `このとき炭素はすべて反応している（CuO が余る）。発生した CO_{2} ＝ (${d2(a)} ＋ ${d2(xs[1])}) − ${d2(res[1])} ＝ ${d2(co2[1])} g ＝ ${giv(n)} mol`,
          `2CuO ＋ C → 2Cu ＋ CO_{2} より Cu ＝ ${giv(n)} × 2 ＝ ${giv(2 * n)} mol`,
          `× 64 ＝ ${eq(cu, aa)} g`,
        ],
        explanation: "炭素が足りない範囲では、加熱後の固体は銅と未反応の CuO の混合物。加熱後の固体の質量をそのまま銅の質量としないこと。",
      };
    };
    const qLeftC = () => {
      const left = xs[5] - xst;
      const aa = answer(left, { unit: "g" });
      return {
        prompt: `炭素を ${d2(xs[5])} g 混ぜたとき、反応せずに残った炭素は何 g か。`,
        ...aa,
        steps: [
          "加熱後の質量が増えている範囲では、CuO がすべて反応し、炭素が余っている",
          `CuO ${giv(nCuO)} mol と反応する C ＝ ${giv(nCuO / 2)} mol ＝ ${giv(xst)} g`,
          `${d2(xs[5])} − ${giv(xst)} ＝ ${eq(left, aa)} g（加熱後の固体 ${d2(res[5])} g ＝ 銅 ${giv(Cu)} g ＋ 炭素）`,
        ],
        explanation: "炭素が多すぎると、反応しなかった炭素が加熱後の固体に残る。だから加熱後の質量は最小値をこえると増えていく。",
      };
    };
    const qGraph = () => {
      const ax = { label: "混ぜた炭素の質量（g）", ...axis(xs[5], 1.1) };
      const X = ax.max;
      need(2 * xst < X);
      const ay = { label: "加熱後の固体の質量（g）", ...axisRange(a * 0.55, a + X) };
      return {
        prompt: "混ぜた炭素の質量と、加熱後の固体の質量の関係を表すグラフとして最も適当なものを選べ。",
        ...graphOpts(
          "cu",
          ax,
          ay,
          [
            [0, a],
            [xst, Cu],
            [X, clean(Cu + X - xst)],
          ],
          [
            [
              [0, a],
              [xst, Cu],
              [X, Cu],
            ],
            [
              [0, a],
              [clean(2 * xst), clean(0.6 * a)],
              [X, clean(0.6 * a + X - 2 * xst)],
            ],
            [
              [0, a],
              [X, clean(a + X)],
            ],
          ],
        ),
        steps: [
          `炭素が足りない間は、炭素 1 g あたり CO_{2} が 44/12 g 出ていくので、固体は 1 g あたり 44/12 − 1 ＝ 8/3 g 減る`,
          `CuO がなくなる ${f2(xst)} g で最小（銅 ${giv(Cu)} g だけ）`,
          "それより多い炭素は反応せずに残るので、加えた分だけ固体が増える（傾き 1）",
        ],
        explanation:
          "減ってから増える「V字」のグラフになる。最小点が過不足なく反応する点。余った炭素も固体として残ることを忘れると、水平なグラフを選んでしまう。",
      };
    };
    const lead = `酸化銅(Ⅱ) CuO ${d2(a)} g に炭素の粉末を混ぜて試験管に入れ、気体が出なくなるまで加熱した。発生した気体は石灰水に通した。混ぜる炭素の質量を変えて同じ実験を行い、加熱後に試験管に残った固体の質量をはかった。結果を表と図1に示す。反応は ${CUO_EQ} で表され、炭素は酸化銅(Ⅱ)とだけ反応するものとする。

${table([
  ["炭素の質量（g）", ...xs.map(d2)],
  ["加熱後の固体の質量（g）", ...res.map(d2)],
])}`;
    return {
      title: "酸化銅(Ⅱ)の炭素による還元",
      lead,
      graphs: [
        scatterGraph(
          "g1",
          "図1　混ぜた炭素の質量と加熱後の固体の質量",
          "炭素の質量（g）",
          "加熱後の固体の質量（g）",
          xs[5],
          a,
          [{ name: "固体", points: xs.map((x, i) => [x, res[i]]), legend: false, marker: "circle" }],
          axisRange(Math.min(...res), Math.max(...res, a)),
        ),
      ],
      questions: pickQuestions([qCO2, qNeed, qCu, qLeftC, qGraph, ...cuoExtra()], 3),
    };
  }
  if (v === "cuoVaried") {
    const c = pick([0.12, 0.15, 0.18, 0.24, 0.3, 0.36]);
    const yst = clean((c / 12) * 2 * 80);
    const s = stepFor(yst, [0.4, 0.5, 0.6, 0.8, 1, 1.2, 1.5]);
    const ys = range(6, (k) => clean(k * s));
    const CO2max = clean((c / 12) * 44);
    const res = ys.map((y) => r2(y < yst ? c + 0.725 * y : y - (8 * c) / 3));
    const co2 = ys.map((y, i) => r2(y + c - res[i]));
    const qCO2 = () => {
      const aa = answer(co2[1], { unit: "g" });
      return {
        prompt: `酸化銅(Ⅱ)を ${d2(ys[1])} g 用いたとき、発生した二酸化炭素は何 g か。`,
        ...aa,
        steps: [
          "発生した CO_{2} ＝（酸化銅(Ⅱ) ＋ 炭素）− 加熱後の固体",
          `＝ (${d2(ys[1])} ＋ ${d2(c)}) − ${d2(res[1])}`,
          `＝ ${eq(co2[1], aa)} g`,
        ],
        explanation: "減った質量が、試験管から出ていった CO_{2} の質量。",
      };
    };
    const qYst = () => ({
      prompt: `炭素 ${d2(c)} g と過不足なく反応する酸化銅(Ⅱ)は何 g か。最も適当なものを選べ。`,
      ...numChoices(yst, [yst * 2, yst / 2, yst * 1.5, yst / 1.5, ...ys.filter((y) => Math.abs(y - yst) < s)], f2, "g"),
      steps: [
        "C ＝ " + `${d2(c)} ÷ 12 ＝ ${giv(c / 12)} mol`,
        `2CuO ＋ C より CuO ＝ ${giv(c / 12)} × 2 ＝ ${giv((c / 12) * 2)} mol`,
        `× 80 ＝ ${f2(yst)} g`,
      ],
      explanation: "C 1 mol と CuO 2 mol が反応する。表の CO_{2} の増え方が変わる点（増えなくなる点）とも一致する。",
    });
    const qGraph = () => {
      const ax = { label: "酸化銅(Ⅱ)の質量（g）", ...axis(ys[5], 1.1) };
      const X = ax.max;
      const k = 44 / 160;
      const ay = { label: "発生したCO2の質量（g）", ...axis(CO2max * 1.6) };
      return {
        prompt: "用いた酸化銅(Ⅱ)の質量と、発生した二酸化炭素の質量の関係を表すグラフとして最も適当なものを選べ。",
        ...graphOpts("cv", ax, ay, bent(k, CO2max, X), [
          [
            [0, 0],
            [X, clean(k * X)],
          ],
          bent(2 * k, CO2max, X),
          bent(k, CO2max * 1.5, X),
        ]),
        steps: [
          `CuO が少ない間は CuO がすべて反応：CuO 160 g（2 mol）から CO_{2} 44 g`,
          `炭素がなくなると CO_{2} は ${d2(CO2max)} g で頭打ち（${f2(yst)} g で折れ曲がる）`,
        ],
        explanation:
          "表の値から CO_{2} を計算して並べると、比例して増えたあと一定になる。どちらの物質が不足しているかで、CO_{2} の量が決まる。",
      };
    };
    const qCuO = () => {
      const yq = ys[5];
      const left = yq - yst;
      const aa = answer(left, { unit: "g" });
      return {
        prompt: `酸化銅(Ⅱ)を ${d2(yq)} g 用いたとき、加熱後の固体に残っている酸化銅(Ⅱ)は何 g か。`,
        ...aa,
        steps: [
          "CO_{2} が頭打ちの範囲では、炭素がすべて反応し、CuO が余っている",
          `反応した CuO ＝ C ${giv(c / 12)} mol × 2 × 80 ＝ ${giv(yst)} g`,
          `${d2(yq)} − ${giv(yst)} ＝ ${eq(left, aa)} g`,
        ],
        explanation: "加熱後の固体は、生じた銅と余った CuO の混合物。",
      };
    };
    const qCu = () => {
      const cu = (c / 12) * 2 * 64;
      const aa = answer(cu, { unit: "g" });
      return {
        prompt: `酸化銅(Ⅱ)を ${d2(ys[5])} g 用いたとき、生じた銅は何 g か。`,
        ...aa,
        steps: [
          "CuO が余っているので、銅の量は炭素の量で決まる",
          `C ＝ ${giv(c / 12)} mol → Cu ＝ ${giv((c / 12) * 2)} mol`,
          `× 64 ＝ ${eq(cu, aa)} g`,
        ],
        explanation: "不足している物質（ここでは炭素）の量で、生じる銅の量が決まる。CuO の質量から計算すると多すぎる値になる。",
      };
    };
    const lead = `炭素の粉末 ${d2(c)} g に酸化銅(Ⅱ) CuO を混ぜて試験管に入れ、気体が出なくなるまで加熱した。発生した気体は石灰水に通した。混ぜる酸化銅(Ⅱ)の質量を変えて同じ実験を行い、加熱後に残った固体の質量をはかった。結果を表に示す。反応は ${CUO_EQ} で表され、炭素は酸化銅(Ⅱ)とだけ反応するものとする。

${table([
  ["酸化銅(Ⅱ)の質量（g）", ...ys.map(d2)],
  ["加熱後の固体の質量（g）", ...res.map(d2)],
])}`;
    return {
      title: "酸化銅(Ⅱ)の量を変えた還元の実験",
      lead,
      graphs: [],
      questions: pickQuestions([qCO2, qYst, qGraph, qCuO, qCu, ...cuoExtra()], 3),
    };
  }
  // 1回の実験 ＋ 石灰水
  const a = pick([2, 3.2, 4, 4.8, 6, 8]);
  const nCuO = a / 80;
  const xst = (nCuO / 2) * 12;
  const b = r2(xst * pick([0.5, 0.6, 0.75, 0.8, 1.25, 1.5]));
  need(Math.abs(b / xst - 1) > 0.15 && is2dp(xst * (b / xst)));
  const cLim = b < xst;
  const nCO2 = cLim ? b / 12 : nCuO / 2;
  const cu = nCO2 * 2 * 64;
  const r = r2(a + b - nCO2 * 44);
  const loss = clean(a + b - r);
  const leftName = cLim ? "酸化銅(Ⅱ)" : "炭素";
  const leftMass = cLim ? a - nCO2 * 2 * 80 : b - xst;
  const qCO2 = () => {
    const aa = answer(loss, { unit: "g" });
    return {
      prompt: "発生した二酸化炭素は何 g か。",
      ...aa,
      steps: ["発生した CO_{2} ＝（はじめの固体の合計）− 加熱後の固体", `＝ (${d2(a)} ＋ ${d2(b)}) − ${d2(r)}`, `＝ ${eq(loss, aa)} g`],
      explanation: "質量保存の法則より、減った質量が出ていった CO_{2} の質量。",
    };
  };
  const qPpt = () => {
    const p = (loss / 44) * 100;
    const aa = answer(p, { unit: "g" });
    return {
      prompt:
        "発生した気体をすべて十分な量の石灰水に吸収させると、炭酸カルシウム CaCO_{3} の白い沈殿は何 g 生じるか。反応は Ca(OH)_{2} ＋ CO_{2} → CaCO_{3} ＋ H_{2}O で表される。",
      ...aa,
      steps: [
        `CO_{2} ＝ (${d2(a)} ＋ ${d2(b)}) − ${d2(r)} ＝ ${d2(loss)} g ＝ ${giv(loss / 44)} mol`,
        "CO_{2} : CaCO_{3} ＝ 1 : 1",
        `${giv(loss / 44)} × 100 ＝ ${eq(p, aa)} g`,
      ],
      explanation: "2つの反応を CO_{2} の物質量でつなぐ。CaCO_{3} の式量は 100。",
    };
  };
  const qCu = () => {
    const aa = answer(cu, { unit: "g" });
    return {
      prompt: "生じた銅は何 g か。",
      ...aa,
      steps: [
        `発生した CO_{2} ＝ ${d2(loss)} g ＝ ${giv(nCO2)} mol`,
        `2CuO ＋ C → 2Cu ＋ CO_{2} より Cu ＝ ${giv(nCO2)} × 2 ＝ ${giv(2 * nCO2)} mol`,
        `× 64 ＝ ${eq(cu, aa)} g`,
      ],
      explanation:
        "生じた CO_{2} の物質量から、係数の比で銅の量を求める。加熱後の固体には反応しなかった物質も含まれるので、その質量を銅の質量としないこと。",
    };
  };
  const qComp = () => ({
    prompt: "加熱後に試験管に残った固体に含まれる物質として最も適当なものを選べ。",
    ...textChoices(cLim ? "銅と酸化銅(Ⅱ)" : "銅と炭素", ["銅だけ", cLim ? "銅と炭素" : "銅と酸化銅(Ⅱ)", "酸化銅(Ⅱ)と炭素", "炭素だけ"]),
    steps: [
      `CuO ＝ ${d2(a)} ÷ 80 ＝ ${giv(nCuO)} mol、C ＝ ${d2(b)} ÷ 12 ＝ ${giv(b / 12)} mol`,
      `CuO 2 mol に C 1 mol が反応 → CuO ${giv(nCuO)} mol には C ${giv(nCuO / 2)} mol が必要`,
      `C は${cLim ? "足りない → CuO が余る" : "多い → C が余る"}`,
    ],
    explanation: "どちらが余るかは、係数の比で必要な量と比べて決める。物質量そのものの大小や質量の大小で比べるのは誤り。",
  });
  const qLeft = () => {
    const aa = answer(leftMass, { unit: "g" });
    return {
      prompt: `加熱後の固体に含まれる、反応しなかった${leftName}は何 g か。`,
      ...aa,
      steps: [
        `CuO ${giv(nCuO)} mol と C ${giv(b / 12)} mol → ${cLim ? "C が不足" : "CuO が不足"}`,
        cLim
          ? `反応した CuO ＝ C の2倍 ＝ ${giv(2 * nCO2)} mol ＝ ${giv(nCO2 * 2 * 80)} g`
          : `反応した C ＝ CuO の半分 ＝ ${giv(nCO2)} mol ＝ ${giv(xst)} g`,
        cLim ? `${d2(a)} − ${giv(nCO2 * 2 * 80)} ＝ ${eq(leftMass, aa)} g` : `${d2(b)} − ${giv(xst)} ＝ ${eq(leftMass, aa)} g`,
      ],
      explanation: "不足する物質がすべて反応し、余る物質はその分だけ残る。加熱後の質量とも合うか確かめるとよい。",
    };
  };
  const lead = `酸化銅(Ⅱ) CuO ${d2(a)} g と炭素の粉末 ${d2(b)} g をよく混ぜて試験管に入れ、気体が出なくなるまで加熱した。発生した気体は石灰水に通すと白くにごった。加熱後、試験管に残った固体の質量は ${d2(r)} g だった。反応は ${CUO_EQ} で表され、炭素は酸化銅(Ⅱ)とだけ反応するものとする。`;
  return {
    title: "酸化銅(Ⅱ)と炭素の反応",
    lead,
    graphs: [],
    questions: pickQuestions([qCO2, qPpt, qCu, qComp, qLeft, ...cuoExtra()], 3),
  };
}

const cuoReduction = { id: "cuo-reduction", name: "酸化銅(Ⅱ)の炭素による還元", gen: cuoGen };

// =====================================================================
// 6. 水和物の加熱
// =====================================================================
const HYD = [
  { name: "硫酸銅(Ⅱ)", anh: "CuSO_{4}", aM: 160, n: 5 },
  { name: "硫酸マグネシウム", anh: "MgSO_{4}", aM: 120, n: 7 },
  { name: "炭酸ナトリウム", anh: "Na_{2}CO_{3}", aM: 106, n: 10 },
  { name: "塩化バリウム", anh: "BaCl_{2}", aM: 208, n: 2 },
  { name: "硫酸カルシウム", anh: "CaSO_{4}", aM: 136, n: 2, insol: true }, // 水に溶けにくいので水溶液の問は出さない
  { name: "硫酸亜鉛", anh: "ZnSO_{4}", aM: 161, n: 7 },
  { name: "硫酸ナトリウム", anh: "Na_{2}SO_{4}", aM: 142, n: 10 },
];
const hydF = (h, n = "n") => `${h.anh}・${n === 1 ? "" : n}H_{2}O`;

// 水和物の呼び名。n を求める大問（hide）では式を出さず「この水和物」とよぶ（n の答えが問題文から分からないように）
const hydName = (h) => (h.hide ? "この水和物" : `${hydF(h, h.n)} `);
function hydWaterPctQ(h, pre = []) {
  return () => {
    const M = h.aM + 18 * h.n;
    const pct = ((18 * h.n) / M) * 100;
    const a = answer(pct, { unit: "％" });
    return {
      prompt: `${hydName(h)}の結晶に含まれる水和水の質量の割合は何％か。`,
      ...a,
      steps: [
        ...pre,
        `${hydF(h, h.n)} の式量 ＝ ${h.aM} ＋ 18 × ${h.n} ＝ ${M}`,
        `その中の水 ＝ 18 × ${h.n} ＝ ${18 * h.n}`,
        `${18 * h.n} ÷ ${M} × 100 ＝ ${eq(pct, a)} ％`,
      ],
      explanation: "実験で減った質量 ÷ はじめの質量 × 100 でも同じ値になる。無水物の式量で割ってしまうのはよくある誤り。",
    };
  };
}
function hydMolarityQ(h, m0, pre = []) {
  return () => {
    need(!h.insol);
    const M = h.aM + 18 * h.n;
    const V = pick([100, 200, 250, 500]);
    const c = m0 / M / (V / 1000);
    const a = answer(c, { unit: "mol/L" });
    return {
      prompt: `${hydName(h)}の結晶 ${giv(m0, 3)} g を水に溶かして ${V} mL の水溶液にした。この水溶液の ${h.anh} のモル濃度は何 mol/L か。`,
      ...a,
      steps: [
        ...pre,
        `水和物の式量 ＝ ${h.aM} ＋ 18 × ${h.n} ＝ ${M}`,
        `${giv(m0, 3)} ÷ ${M} ＝ ${giv(m0 / M)} mol（水和物 1 mol に ${h.anh} 1 mol）`,
        `${giv(m0 / M)} ÷ ${giv(V / 1000)} L ＝ ${eq(c, a)} mol/L`,
      ],
      explanation: `水和物を溶かすときは、水和水を含めた式量（${M}）で割る。無水物の式量（${h.aM}）で割ると濃度を大きく見積もってしまう。水和水は溶媒の水の一部になる。`,
    };
  };
}
function hydMassPctQ(h) {
  return () => {
    need(!h.insol);
    const M = h.aM + 18 * h.n;
    const s = pick([0.05, 0.1, 0.15, 0.2]);
    const m0 = clean(s * M);
    need(fits3(m0));
    const W = pick([50, 75, 100, 150, 200]);
    need((s * h.aM) / (W + 18 * h.n * s) <= 0.15); // 溶解度をこえない量
    const pct = ((s * h.aM) / (m0 + W)) * 100;
    const a = answer(pct, { unit: "％" });
    return {
      prompt: `${hydName(h)}の結晶 ${giv(m0, 3)} g を水 ${W} g に溶かした。この水溶液の ${h.anh} の質量パーセント濃度は何％か。`,
      ...a,
      steps: [
        `溶質は ${h.anh}：結晶 ${giv(m0, 3)} g ＝ ${giv(s)} mol → ${h.anh} ＝ ${giv(s)} × ${h.aM} ＝ ${giv(s * h.aM)} g`,
        `水溶液の質量 ＝ ${giv(m0, 3)} ＋ ${W} ＝ ${giv(m0 + W)} g（水和水は溶媒になる）`,
        `${giv(s * h.aM)} ÷ ${giv(m0 + W)} × 100 ＝ ${eq(pct, a)} ％`,
      ],
      explanation: "結晶の質量をそのまま溶質の質量とするのは誤り。溶質は無水物の部分だけで、水和水は溶媒に加わる。",
    };
  };
}
function hydPrepQ(h) {
  return () => {
    need(!h.insol);
    const M = h.aM + 18 * h.n;
    const c = pick([0.05, 0.1, 0.2, 0.5]);
    const V = pick([100, 200, 250, 500]);
    const m = c * (V / 1000) * M;
    const a = answer(m, { unit: "g" });
    return {
      prompt: `${giv(c)} mol/L の ${h.anh} 水溶液を ${V} mL つくるには、${hydName(h)}の結晶が何 g 必要か。`,
      ...a,
      steps: [
        `必要な ${h.anh} ＝ ${giv(c)} × ${giv(V / 1000)} ＝ ${giv(c * (V / 1000))} mol`,
        `水和物も同じ物質量でよい。式量 ${M}`,
        `${giv(c * (V / 1000))} × ${M} ＝ ${eq(m, a)} g`,
      ],
      explanation: `結晶 1 mol に ${h.anh} 1 mol が含まれる。無水物の式量（${h.aM}）を使うと、結晶が足りなくなる。`,
    };
  };
}
function hydProcQ() {
  return pick([
    {
      prompt: "この実験で、加熱と質量の測定を、質量が変化しなくなるまでくり返した理由として最も適当なものを選べ。",
      ...textChoices("水和水がすべて取り除かれたことを確かめるため。", [
        "結晶を溶かして液体にするため。",
        "無水物を空気中の酸素と反応させるため。",
        "るつぼについた水滴を蒸発させて、るつぼを軽くするため。",
        "加熱するたびに質量が増えることを確かめるため。",
      ]),
      steps: ["水和水が残っていると、加熱するたびに質量が減る", "質量が一定になれば、水和水がすべて出ていったと判断できる"],
      explanation: "1回の加熱で終えると、水和水が残っていて n を小さく見積もるおそれがある。",
    },
    {
      prompt: "加熱したるつぼを、デシケーター（乾燥剤を入れた容器）の中で冷ましてから質量をはかった。その理由として最も適当なものを選べ。",
      ...textChoices("冷める間に、無水物が空気中の水蒸気を吸収するのを防ぐため。", [
        "無水物を空気中の二酸化炭素と反応させるため。",
        "るつぼを早く冷やして、結晶を大きく成長させるため。",
        "無水物が昇華して、なくなるのを防ぐため。",
        "質量を軽くして、はかりやすくするため。",
      ]),
      steps: ["無水物は空気中の水分を吸収しやすい（再び水和物にもどる）", "乾燥した容器で冷ませば、吸湿による質量の増加を防げる"],
      explanation: "冷める間に水を吸うと、残った無水物の質量が大きく測定され、n が小さく求まってしまう。",
    },
  ]);
}
function cuso4ColorQ() {
  return {
    prompt: "硫酸銅(Ⅱ)五水和物を加熱して得られた無水物について、正しいものを選べ。",
    ...textChoices("白色の粉末で、水を加えると青色にもどるので、水の検出に使われる。", [
      "青色の粉末で、水を加えると白色になる。",
      "黒色の粉末で、酸化銅(Ⅱ)と同じ物質である。",
      "赤色の粉末で、銅の単体である。",
      "無色の液体で、加熱をやめると固体の結晶にもどる。",
    ]),
    steps: ["CuSO_{4}・5H_{2}O は青色の結晶。水和水を失った CuSO_{4} は白色", "白色の CuSO_{4} に水を加えると、再び青色の水和物になる"],
    explanation: "無水硫酸銅(Ⅱ)は水にふれると青くなるので、水の検出に使われる（塩化コバルト紙と同じ役割）。",
  };
}

function hydSeigoQ() {
  return seigoQ(
    "水和物を加熱して水和水を取り除く実験について、",
    [
      {
        t: "加熱前の結晶の質量を2倍にすると、加熱後に残る無水物の質量も2倍になる。",
        f: "加熱前の結晶の質量を2倍にしても、加熱後に残る無水物の質量は変わらない。",
        why: "結晶の中の無水物の割合は一定なので、無水物の質量は結晶の質量に比例する",
      },
      {
        t: "加熱で質量が減るのは、結晶中の水和水が水蒸気となって出ていくからである。",
        f: "加熱で質量が減るのは、無水物が空気中の酸素と反応して気体になるからである。",
        why: "減った質量は水和水の質量。無水物はるつぼに残る",
      },
      {
        t: "加熱が不十分なまま質量をはかると、この実験から求めた水和水の数は実際より小さくなる。",
        f: "加熱が不十分なまま質量をはかると、この実験から求めた水和水の数は実際より大きくなる。",
        why: "水和水が残っていると、失った水の質量が小さく測られるので、水和水の数も小さく求まる",
      },
    ],
    "減った質量が水和水、残った質量が無水物。どちらの値がずれるかを考えると、求める値のずれる向きがわかる。",
  );
}

function hydrateGen() {
  const v = pick(["nDet", "nDet", "cuso4TG", "identify", "dissolve"]);
  if (v === "cuso4TG") return cuso4TG();
  if (v === "identify") return hydIdentify();
  const h = pick(HYD);
  const M = h.aM + 18 * h.n;
  if (v === "dissolve") {
    need(!h.insol);
    const s = pick([0.01, 0.02, 0.025, 0.03, 0.04, 0.05]);
    const m0 = clean(s * M);
    need(fits3(m0));
    const mf = clean(s * h.aM);
    const qHeat = () => ({
      prompt: `${hydF(h, h.n)} の結晶 ${giv(m0, 3)} g を、水和水がすべてなくなるまで加熱すると、残る固体は何 g か。最も適当なものを選べ。`,
      ...numChoices(mf, [m0 - mf, m0 - 18 * s, m0 * (h.aM / (h.aM + 18)), (m0 * h.aM) / M + 18 * s * (h.n - 1)], f2, "g"),
      steps: [
        `結晶 ${giv(m0, 3)} g ＝ ${giv(m0, 3)} ÷ ${M} ＝ ${giv(s)} mol`,
        `残るのは ${h.anh} ${giv(s)} mol → × ${h.aM} ＝ ${f2(mf)} g`,
      ],
      explanation: `水和水は ${h.n} 個分。H_{2}O 1 個分だけ引いてしまう誤りに注意する。`,
    });
    const lead = `${h.name}の水和物 ${hydF(h, h.n)} の結晶を用いて、水溶液をつくったり、加熱して水和水を取り除いたりする実験を行う。${h.anh} の式量は ${h.aM}、H_{2}O の分子量は 18 とする。`;
    return {
      title: `${h.name}の水和物と水溶液`,
      lead,
      graphs: [],
      questions: pickQuestions(
        [hydMolarityQ(h, m0), hydMassPctQ(h), hydPrepQ(h), qHeat, hydWaterPctQ(h), ...(h.n === 5 ? [cuso4ColorQ] : [hydProcQ]), hydSeigoQ],
        3,
      ),
    };
  }
  // n を求める
  const ss = shuffle([0.005, 0.01, 0.015, 0.02, 0.025, 0.03])
    .slice(0, 3)
    .sort((a, b) => a - b);
  const m0s = ss.map((s) => r2(s * M));
  const mfs = ss.map((s) => r2(s * h.aM));
  const nOf = (i) => (m0s[i] - mfs[i]) / 18 / (mfs[i] / h.aM);
  need(ss.every((_, i) => Math.abs(nOf(i) - h.n) < 0.15));
  const qN = () => {
    const i = 2;
    const n = nOf(i);
    const a = answer(n, { dp: 0 });
    return {
      prompt: "n の値はいくらか。",
      ...a,
      unit: "",
      steps: [
        `試料${i + 1}：失った水 ＝ ${d2(m0s[i])} − ${d2(mfs[i])} ＝ ${d2(m0s[i] - mfs[i])} g → ÷ 18 ＝ ${giv((m0s[i] - mfs[i]) / 18)} mol`,
        `${h.anh} ＝ ${d2(mfs[i])} ÷ ${h.aM} ＝ ${giv(mfs[i] / h.aM)} mol`,
        `n ＝ ${giv((m0s[i] - mfs[i]) / 18)} ÷ ${giv(mfs[i] / h.aM)} ≒ ${h.n}（どの試料でも同じ）`,
      ],
      explanation: "加熱で減った質量が水和水。水和水と無水物の物質量の比が n。質量の比で n を出すのは誤り。",
    };
  };
  const qGraph = () => {
    const X = axis(m0s[2], 1.1).max;
    const ax = { label: "加熱前の結晶の質量（g）", min: 0, max: X, step: axis(m0s[2], 1.1).step };
    const ay = { label: "失った水の質量（g）", ...axis(X, 1) };
    const fw = (18 * h.n) / M;
    return {
      prompt: "加熱前の結晶の質量と、加熱で失った水の質量の関係を表すグラフとして最も適当なものを選べ。",
      ...graphOpts(
        "hy",
        ax,
        ay,
        [
          [0, 0],
          [X, clean(X * fw)],
        ],
        [
          [
            [0, 0],
            [X, clean(X * (1 - fw))],
          ],
          [
            [0, 0],
            [X, clean(X * ((18 * h.n) / h.aM))],
          ],
          [
            [0, 0],
            [clean(X / 2), clean((X / 2) * fw)],
            [X, clean((X / 2) * fw)],
          ],
        ],
      ),
      steps: [
        "失った水の質量は、結晶の質量に比例する（原点を通る直線）",
        `傾き ＝ 水 ÷ 結晶 ＝ ${18 * h.n}/${M} ＝ ${giv(fw)}（表の値でも確かめられる）`,
      ],
      explanation:
        "結晶の中の水の割合は一定なので、比例のグラフになる。残った無水物の割合（1 − 傾き）や、水 ÷ 無水物の値と取りちがえないこと。",
    };
  };
  // 実験Ⅱ：加熱後の無水物に水蒸気を吸収させる（実験Ⅰの無水物の物質量を基準にする）
  const qRehyd = () => {
    const ks = { "CuSO_{4}": [1, 3], "MgSO_{4}": [1, 6], "Na_{2}CO_{3}": [1, 7], "BaCl_{2}": [1], "ZnSO_{4}": [1, 6] }[h.anh] || [];
    need(ks.length > 0);
    const k = pick(ks);
    const mf = mfs[2];
    const Y = r2(mf + ss[2] * 18 * k);
    const nA = mf / h.aM;
    const kc = (Y - mf) / 18 / nA;
    need(Math.abs(kc - k) < 0.05);
    const a = answer(kc, { dp: 0 });
    return {
      prompt: `上の実験（実験Ⅰ）に続けて、実験Ⅱとして、試料3を加熱したあとに残った ${h.anh} を湿った空気中にしばらく置いたところ、水蒸気を吸収して質量が ${d2(Y)} g になった。このとき、${h.anh} 1 mol あたり何 mol の水を吸収したか。`,
      ...a,
      unit: "mol",
      steps: [
        `実験Ⅰの試料3：${h.anh} ＝ ${d2(mf)} ÷ ${h.aM} ＝ ${giv(nA)} mol`,
        `吸収した水 ＝ ${d2(Y)} − ${d2(mf)} ＝ ${d2(Y - mf)} g ＝ ${giv((Y - mf) / 18)} mol`,
        `${giv((Y - mf) / 18)} ÷ ${giv(nA)} ＝ ${a.display}`,
      ],
      explanation:
        "無水物の物質量は、水を失っても吸収しても変わらない。それを基準にして、増えた水の物質量を割る。はじめの結晶の質量と比べないこと。",
    };
  };
  const lead = `${h.name}の水和物 ${hydF(h)} の結晶をるつぼに入れて質量をはかり、質量が変化しなくなるまで加熱して水和水をすべて失わせたあと、再び質量をはかった。結晶の質量を変えて3回行った結果を表に示す。${h.anh} の式量は ${h.aM}、H_{2}O の分子量は 18 とする。

${table([
  ["", "試料1", "試料2", "試料3"],
  ["加熱前の結晶（g）", ...m0s.map(d2)],
  [`加熱後の ${h.anh}（g）`, ...mfs.map(d2)],
])}`;
  const hn = { ...h, hide: true };
  return {
    title: `${h.name}の水和物に含まれる水`,
    lead,
    graphs: [],
    questions: pickQuestions([qN, hydWaterPctQ(hn), qGraph, hydMolarityQ(hn, m0s[1]), hydMassPctQ(hn), hydProcQ(), qRehyd, hydSeigoQ], 3),
  };
}

// 硫酸銅(Ⅱ)五水和物を、温度を上げながら加熱したときの質量の変化（段階的に水を失う）
function cuso4TG() {
  const s = pick([0.004, 0.005, 0.01, 0.015, 0.02]);
  need([250, 214, 178, 160].every((M) => fits3(s * M)));
  const ms = [250, 214, 178, 160].map((M) => clean(s * M));
  const [mA, mB, mC, mD] = ms;
  const pts = [
    [25, mA],
    [90, mA],
    [110, mB],
    [130, mB],
    [150, mC],
    [230, mC],
    [260, mD],
    [300, mD],
  ];
  const hc = HYD[0];
  const region = pick([
    ["B", mB, 3],
    ["C", mC, 1],
  ]);
  const qX = () => {
    const [nm, m, x] = region;
    const xw = (m - mD) / 18 / (mD / 160);
    const a = answer(xw, { dp: 0 });
    return {
      prompt: `区間 ${nm} の固体を CuSO_{4}・xH_{2}O と表すとき、x の値はいくらか。`,
      ...a,
      unit: "",
      steps: [
        `区間 D の固体は無水物 CuSO_{4}：${f3(mD)} ÷ 160 ＝ ${giv(mD / 160)} mol`,
        `区間 ${nm} の固体に残っている水 ＝ ${f3(m)} − ${f3(mD)} ＝ ${giv(m - mD)} g ＝ ${giv((m - mD) / 18)} mol`,
        `x ＝ ${giv((m - mD) / 18)} ÷ ${giv(mD / 160)} ＝ ${x}`,
      ],
      explanation:
        "基準にするのは、最後に残る無水物 CuSO_{4} の物質量（加熱しても変わらない）。はじめの結晶の質量と比べて、失った水の数を答えてしまう誤りに注意。",
    };
  };
  const qFormula = () => {
    const [nm, , x] = region;
    const right = hydF(hc, x);
    return {
      prompt: `区間 ${nm} の固体の化学式として最も適当なものを選べ。`,
      ...textChoices(
        right,
        [hydF(hc, 5), hydF(hc, 4), hydF(hc, 3), hydF(hc, 2), hydF(hc, 1), "CuSO_{4}"].filter((t) => t !== right),
      ),
      steps: [
        `無水物 CuSO_{4} ＝ ${f3(mD)} ÷ 160 ＝ ${giv(mD / 160)} mol`,
        `区間 ${nm} の質量 ${f3(region[1])} g ÷ ${giv(mD / 160)} mol ＝ ${giv(region[1] / (mD / 160))} g/mol → 160 ＋ 18x ＝ ${160 + 18 * x}`,
        `x ＝ ${x}`,
      ],
      explanation: "それぞれの区間の固体の式量を求めると、水和水の数がわかる。硫酸銅(Ⅱ)五水和物は、5 → 3 → 1 → 0 と段階的に水を失う。",
    };
  };
  const qMassAt = () => {
    const Y = pick([2.5, 5, 7.5, 10, 12.5]);
    const r = (Y / 250) * 178;
    const a = answer(r, { unit: "g" });
    return {
      prompt: `同じ結晶 ${giv(Y)} g を、区間 C の温度まで加熱して質量が一定になったときの質量は何 g か。`,
      ...a,
      steps: [
        `区間 C の固体の質量は、はじめの結晶の ${f3(mC)}/${f3(mA)} 倍（化学式では CuSO_{4}・H_{2}O、式量 178）`,
        `結晶 ${giv(Y)} g ＝ ${giv(Y)} ÷ 250 ＝ ${giv(Y / 250)} mol → CuSO_{4}・H_{2}O も ${giv(Y / 250)} mol`,
        `${giv(Y / 250)} × 178 ＝ ${eq(r, a)} g`,
      ],
      explanation: "どの区間でも、CuSO_{4} の物質量ははじめの結晶と同じ。質量は式量に比例する。",
    };
  };
  const qLost = () => {
    const lost = mA - mC;
    const nW = lost / 18;
    const a = answer(nW / (mA / 250), { dp: 0 });
    return {
      prompt: "区間 A から区間 C に変わるまでに、結晶 1 mol あたり何 mol の水が失われたか。",
      ...a,
      unit: "mol",
      steps: [
        `結晶 ＝ ${f3(mA)} ÷ 250 ＝ ${giv(mA / 250)} mol`,
        `失われた水 ＝ ${f3(mA)} − ${f3(mC)} ＝ ${giv(lost)} g ＝ ${giv(nW)} mol`,
        `${giv(nW)} ÷ ${giv(mA / 250)} ＝ ${a.display}`,
      ],
      explanation: "質量の減少を水の物質量に直し、結晶の物質量で割る。区間 C にはまだ水和水が残っている。",
    };
  };
  const lead = `硫酸銅(Ⅱ)五水和物 CuSO_{4}・5H_{2}O の結晶 ${f3(mA)} g を、温度を少しずつ上げながら加熱し、質量の変化を調べた。結果を図1に示す。図の区間 A〜D で質量は一定で、それぞれの質量は表のとおりである。区間 D の固体は無水物 CuSO_{4} である。CuSO_{4} の式量は 160、H_{2}O の分子量は 18 とする。

${table([
  ["区間", "A", "B", "C", "D"],
  ["質量（g）", ...ms.map(f3)],
])}`;
  return {
    title: "硫酸銅(Ⅱ)五水和物の段階的な脱水",
    lead,
    graphs: [
      {
        id: "g1",
        title: "図1　加熱の温度と固体の質量",
        kind: "line",
        x: { label: "温度（℃）", min: 0, max: 300, step: 50 },
        y: { label: "固体の質量（g）", ...axisRange(mD, mA) },
        series: [{ name: "固体", points: pts, legend: false, marker: "none" }],
      },
    ],
    questions: pickQuestions([qX, qFormula, qMassAt, qLost, hydWaterPctQ(hc), cuso4ColorQ, hydSeigoQ], 3),
  };
}

// 水和物から金属を決める
function hydIdentify() {
  const X = pick([
    { k: "Mg", name: "マグネシウム", A: 24, n: 7 },
    { k: "Zn", name: "亜鉛", A: 65, n: 7 },
    { k: "Cu", name: "銅", A: 64, n: 5 },
  ]);
  const aM = X.A + 96;
  const M = aM + 18 * X.n;
  const s = pick([0.005, 0.01, 0.02]);
  const m0 = clean(s * M);
  const mf = clean(s * aM);
  need(fits3(m0) && fits3(mf));
  const water = clean(m0 - mf);
  const nAnh = water / 18 / X.n;
  const qA = () => {
    const opts = [
      { k: "Mg", A: 24 },
      { k: "Ca", A: 40 },
      { k: "Fe", A: 56 },
      { k: "Cu", A: 64 },
      { k: "Zn", A: 65 },
    ].filter((o) => o.k === X.k || Math.abs(o.A - X.A) > 3);
    const text = (o) => `${o.k}（原子量 ${o.A}）`;
    const right = text(opts.find((o) => o.k === X.k));
    return {
      prompt: "金属 X として最も適当なものを選べ。",
      ...textChoices(right, opts.filter((o) => o.k !== X.k).map(text)),
      steps: [
        `失った水 ＝ ${f3(m0)} − ${f3(mf)} ＝ ${giv(water)} g ＝ ${giv(water / 18)} mol → XSO_{4} ＝ ${giv(water / 18)} ÷ ${X.n} ＝ ${giv(nAnh)} mol`,
        `XSO_{4} の式量 ＝ ${f3(mf)} ÷ ${giv(nAnh)} ＝ ${giv(mf / nAnh)}`,
        `X の原子量 ＝ ${giv(mf / nAnh)} − 96（SO_{4}）＝ ${giv(mf / nAnh - 96)}`,
      ],
      explanation: "水和水の物質量を n で割ると、無水物の物質量がわかる。無水物の質量をその物質量で割れば式量になる。",
    };
  };
  const qAnhM = () => {
    const a = answer(mf / nAnh, { dp: 0 });
    return {
      prompt: "XSO_{4} の式量はいくらか。",
      ...a,
      unit: "",
      steps: [
        `失った水 ＝ ${f3(m0)} − ${f3(mf)} ＝ ${giv(water)} g ＝ ${giv(water / 18)} mol`,
        `XSO_{4} ＝ ${giv(water / 18)} ÷ ${X.n} ＝ ${giv(nAnh)} mol`,
        `${f3(mf)} ÷ ${giv(nAnh)} ＝ ${a.display}`,
      ],
      explanation: "式量 ＝ 質量 ÷ 物質量。物質量は、水和水の物質量と n の関係から求める。",
    };
  };
  const h = { name: "", anh: "XSO_{4}", aM, n: X.n };
  const preX = [
    `実験から XSO_{4} の式量を求める：水 ${giv(water)} g ＝ ${giv(water / 18)} mol → XSO_{4} ＝ ${giv(nAnh)} mol → ${f3(mf)} ÷ ${giv(nAnh)} ＝ ${aM}`,
  ];
  const lead = `ある金属 X の硫酸塩の水和物 XSO_{4}・${X.n}H_{2}O の結晶 ${f3(m0)} g をるつぼに入れ、質量が変化しなくなるまで加熱すると、無水物 XSO_{4} が ${f3(mf)} g 残った。X は2価の陽イオンになる金属である。S＝32、O＝16、H_{2}O の分子量は 18 とする。`;
  return {
    title: "水和物の加熱による金属の決定",
    lead,
    graphs: [],
    questions: pickQuestions([qA, qAnhM, hydWaterPctQ(h, preX), hydMolarityQ(h, m0, preX), hydProcQ(), hydSeigoQ], 3),
  };
}

const hydrate = { id: "hydrate-heat", name: "水和物の加熱", gen: hydrateGen };

// =====================================================================
// 7. 気体の反応と体積
// =====================================================================
const FUELS = [
  { k: "H2", f: "H_{2}", plain: "H2", name: "水素", eqn: "2H_{2} ＋ O_{2} → 2H_{2}O", o: 0.5, c: 0, oT: "1/2" },
  { k: "CO", f: "CO", plain: "CO", name: "一酸化炭素", eqn: "2CO ＋ O_{2} → 2CO_{2}", o: 0.5, c: 1, oT: "1/2" },
  { k: "CH4", f: "CH_{4}", plain: "CH4", name: "メタン", eqn: "CH_{4} ＋ 2O_{2} → CO_{2} ＋ 2H_{2}O", o: 2, c: 1, oT: "2" },
  { k: "C3H8", f: "C_{3}H_{8}", plain: "C3H8", name: "プロパン", eqn: "C_{3}H_{8} ＋ 5O_{2} → 3CO_{2} ＋ 4H_{2}O", o: 5, c: 3, oT: "5" },
];
// 燃料 x mL と酸素 O mL を反応させたあとの気体（水は液体）
function burnAY(F, x, O) {
  if (x * F.o <= O + 1e-9) {
    const co2 = F.c * x;
    const o2 = clean(O - F.o * x);
    return { fuel: 0, o2, co2, total: clean(co2 + o2) };
  }
  const used = O / F.o;
  return { fuel: clean(x - used), o2: 0, co2: clean(F.c * used), total: clean(x - used + F.c * used) };
}
// 燃料 x mL と酸素 (V − x) mL
const burn = (F, V, x) => burnAY(F, x, V - x);
const vol = (x) => (Number.isInteger(clean(x)) ? String(clean(x)) : clean(x).toFixed(1));
const volF = (x) => (Number.isInteger(clean(x)) ? String(clean(x)) : f3(x)); // 割り切れない体積は有効数字3桁
function ansV(v, unit = "mL") {
  if (Number.isInteger(clean(v)) && v >= 10) return answer(v, { dp: 0, unit });
  if (Math.abs(v * 10 - Math.round(v * 10)) < 1e-9 && v >= 10) return answer(v, { dp: 1, unit });
  return answer(v, { sig: 2, unit });
}
function gasDesc(F, r) {
  const parts = [];
  if (r.fuel > 0) parts.push(F.name);
  if (r.co2 > 0) parts.push("二酸化炭素");
  if (r.o2 > 0) parts.push("酸素");
  return parts.length === 1 ? `${parts[0]}だけ` : parts.join("と");
}

// 炭化水素などの完全燃焼の係数（CxHyOz ＋ bO2 → cCO2 ＋ dH2O を最も簡単な整数にする）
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
const OTHER_FUELS = [
  { name: "エタン", f: "C_{2}H_{6}", c: [2, 6, 0] },
  { name: "エチレン", f: "C_{2}H_{4}", c: [2, 4, 0] },
  { name: "ブタン", f: "C_{4}H_{10}", c: [4, 10, 0] },
  { name: "アセチレン", f: "C_{2}H_{2}", c: [2, 2, 0] },
  { name: "エタノール", f: "C_{2}H_{5}OH", c: [2, 6, 1] },
];
const gasCoefQ = () => burnCoefQ(pick(OTHER_FUELS), "燃料のかわりに、");
// 燃料に含まれる原子の酸化数の変化
const GAS_OXN = {
  H2: { atom: "H", ok: "0 → ＋1", wr: ["＋1 → 0", "0 → −1", "0 → ＋2", "−1 → ＋1"], why: "H_{2}（単体）の H は 0、H_{2}O の H は ＋1" },
  CO: {
    atom: "C",
    ok: "＋2 → ＋4",
    wr: ["＋4 → ＋2", "−2 → ＋4", "0 → ＋4", "＋2 のまま変化しない"],
    why: "CO：x ＋ (−2) ＝ 0 → ＋2。CO_{2}：x ＋ (−2) × 2 ＝ 0 → ＋4",
  },
  CH4: {
    atom: "C",
    ok: "−4 → ＋4",
    wr: ["＋4 → −4", "＋4 のまま変化しない", "−4 → 0", "0 → ＋4"],
    why: "CH_{4}：x ＋ (＋1) × 4 ＝ 0 → −4。CO_{2}：x ＋ (−2) × 2 ＝ 0 → ＋4",
  },
};
function gasOxNumQ(F) {
  return () => {
    const g = GAS_OXN[F.k];
    need(g);
    return {
      prompt: `この燃焼で、${F.name} ${F.f} に含まれる ${g.atom} 原子の酸化数はどのように変化するか。最も適当なものを選べ。`,
      ...textChoices(g.ok, g.wr),
      steps: ["化合物中の H は ＋1、O は −2、単体は 0。化合物全体では酸化数の和が 0", g.why],
      explanation: `燃焼は酸素との酸化還元反応。燃料中の ${g.atom} の酸化数が増え（酸化され）、O_{2} の O は 0 → −2 と減る（還元される）。`,
    };
  };
}

function gasGen() {
  if (Math.random() < 0.4) return gasFixed(Math.random() < 0.4);
  const F = pick(FUELS);
  const V = pick([50, 100, 100, 150, 200]);
  const d = V / 10;
  const xs = range(9, (k) => clean(k * d));
  const xst = V / (1 + F.o);
  need(xs.every((x) => Math.abs(x - xst) > 0.2 * d));
  const oAxis = Math.random() < 0.35; // 横軸を酸素の体積にする
  const res = xs.map((x) => burn(F, V, x).total);
  need(res.every((r) => Math.abs(r * 10 - Math.round(r * 10)) < 1e-6));
  const colX = oAxis ? xs.map((x) => clean(V - x)).reverse() : xs;
  const colR = oAxis ? [...res].reverse() : res;
  const xName = oAxis ? "酸素" : F.name;
  const minR = burn(F, V, xst).total;
  const carbon = F.c > 0;

  const qRes = () => {
    const xq = clean(pick(xs.slice(0, 8)) + d / 2);
    const r = burn(F, V, xq);
    need(r.total > 0);
    const a = ansV(r.total);
    const shown = oAxis ? `酸素 ${vol(V - xq)} mL（${F.name} ${vol(xq)} mL）` : `${F.name} ${vol(xq)} mL（酸素 ${vol(V - xq)} mL）`;
    return {
      prompt: `${shown}を混ぜて反応させたとき、反応後の気体の体積は何 mL か。`,
      ...a,
      steps: [
        `${F.eqn} より、${F.f} 1 体積に O_{2} ${F.oT} 体積が反応する`,
        r.fuel > 0
          ? `O_{2} ${vol(V - xq)} mL がすべて反応 → 反応する ${F.f} ＝ ${vol((V - xq) / F.o)} mL、${F.f} が ${vol(r.fuel)} mL 余る${carbon ? `、CO_{2} が ${vol(r.co2)} mL できる` : ""}`
          : `${F.f} ${vol(xq)} mL がすべて反応 → 使う O_{2} ＝ ${vol(xq * F.o)} mL、O_{2} が ${vol(r.o2)} mL 余る${carbon ? `、CO_{2} が ${vol(r.co2)} mL できる` : ""}`,
        `反応後の気体 ＝ ${[r.fuel > 0 ? `${vol(r.fuel)}（${F.f}）` : "", r.o2 > 0 ? `${vol(r.o2)}（O_{2}）` : "", r.co2 > 0 ? `${vol(r.co2)}（CO_{2}）` : ""].filter(Boolean).join(" ＋ ")} ＝ ${a.display} mL（水は液体）`,
      ],
      explanation: `同じ温度・圧力では、気体の体積の比は物質量の比（係数の比）に等しい。どちらが余るかを先に決める。${F.k === "H2" || F.k === "CH4" || F.k === "C3H8" ? "生じた水は液体なので気体の体積に入れない。" : ""}`,
    };
  };
  const qMin = () => {
    const target = oAxis ? V - xst : xst;
    const alt = [V / 2, V / (1 + 2 * F.o), V / (1 + F.o / 2), V / (2 + F.o)];
    const wrong = oAxis ? [xst, ...alt.map((x) => V - x)] : [V - xst, ...alt];
    return {
      prompt: `反応後の気体の体積が最も小さくなるのは、${xName}の体積が何 mL のときか。最も適当なものを選べ。`,
      ...numChoices(target, wrong, volF, "mL"),
      steps: [
        "反応後の体積が最も小さくなるのは、燃料と酸素が過不足なく反応するとき",
        `${F.f} : O_{2} ＝ 1 : ${F.o} の体積比 → ${F.f} ＝ ${V} × 1/${1 + F.o}、O_{2} ＝ ${V} × ${F.o}/${1 + F.o}`,
        `${xName}は ${volF(target)} mL（このとき反応後の気体は ${vol(minR)} mL${carbon ? "：CO_{2} だけ" : ""}）`,
      ],
      explanation:
        "それより燃料が少なくても多くても、余った気体が残るので体積が大きくなる。係数の比を逆にして酸素と燃料を取りちがえないこと。",
    };
  };
  // 図1と同じグラフを選ばせると答えが見えてしまうので、燃料を別の気体にかえた場合のグラフを選ばせる
  const qGraph = () => {
    const F2 = pick(FUELS.filter((f) => f.k !== F.k && f.o !== F.o));
    const x2 = V / (1 + F2.o);
    const min2 = burn(F2, V, x2).total;
    const xName2 = oAxis ? "酸素" : F2.name;
    const ax = { label: `${xName2}の体積（mL）`, min: 0, max: V, step: V / 5 };
    const ay = { label: "反応後の気体の体積（mL）", min: 0, max: V, step: V / 5 };
    // 折れ線は (0, V)・最小の点・(V, V) を結ぶ。横軸が酸素なら左右を入れかえる
    const vee = (xm, ym) => {
      const pts = [
        [0, V],
        [clean(xm), clean(ym)],
        [V, V],
      ];
      return oAxis ? pts.map(([x, y]) => [clean(V - x), y]).reverse() : pts;
    };
    const correct = vee(x2, min2);
    const wrongs = [vee(V - x2, min2), F2.k === "H2" ? vee(x2, x2) : vee(x2, 0), vee(xst, minR)];
    return {
      prompt: `${F.name}のかわりに${F2.name}を用い、合計の体積が ${V} mL になるように酸素と割合を変えて混ぜて、同じ実験を行った。${xName2}の体積を横軸に、反応後の気体の体積を縦軸にとったグラフとして最も適当なものを選べ。反応は ${F2.eqn} で表される。`,
      ...graphOpts("gv", ax, ay, correct, wrongs),
      steps: [
        `両はし：${oAxis ? "酸素" : F2.name}が 0 mL のときは反応が起こらず、気体は ${V} mL のまま`,
        `${F2.f} : O_{2} ＝ 1 : ${F2.oT} で過不足なく反応する点（${xName2} ${volF(oAxis ? V - x2 : x2)} mL）で最小の ${vol(min2)} mL${F2.k === "H2" ? "（水は液体なので 0）" : "（CO_{2} が残る）"}`,
        "その両側では余った気体が残り、直線的に増える",
      ],
      explanation: `係数の比がかわるので、最小になる位置と最小値は図1とちがう。${F2.k === "H2" ? "生じた水を気体として数えると、最小値が 0 にならないグラフを選んでしまう。" : "生じた CO_{2} は気体として残るので、最小値は 0 にならない。"}係数の比を逆にすると、最小になる位置がずれる。`,
    };
  };
  const qComp = () => {
    const side = pick(["fuelEx", "o2Ex"]);
    const cand = xs.filter((x) => (side === "fuelEx" ? x > xst : x < xst));
    need(cand.length);
    const xq = pick(cand);
    const r = burn(F, V, xq);
    const right = gasDesc(F, r);
    const all = carbon
      ? [`${F.name}だけ`, "酸素だけ", "二酸化炭素だけ", `${F.name}と二酸化炭素`, "二酸化炭素と酸素", `${F.name}と酸素`]
      : ["水素だけ", "酸素だけ", "水素と酸素", "水蒸気だけ", "水素と水蒸気"];
    const shown = oAxis ? `酸素が ${vol(V - xq)} mL ` : `${F.name}が ${vol(xq)} mL `;
    return {
      prompt: `${shown}のとき、反応後に残っている気体として最も適当なものを選べ。`,
      ...textChoices(
        right,
        all.filter((t) => t !== right),
      ),
      steps: [
        `${F.name} ${vol(xq)} mL、酸素 ${vol(V - xq)} mL。${F.f} ${vol(xq)} mL がすべて燃えるには O_{2} が ${vol(xq * F.o)} mL いる`,
        `O_{2} は${r.fuel > 0 ? "足りない → " + F.name + "が余る" : "多い → 酸素が余る"}${carbon ? "。CO_{2} は生じて残る" : "。水は液体"}`,
      ],
      explanation: "反応しきれなかった方の気体と、生じた気体（CO_{2}）が残る。生じた水は常温では液体なので、気体として数えない。",
    };
  };
  const qCO2 = () => {
    need(carbon);
    const xq = pick(xs);
    const r = burn(F, V, xq);
    const a = ansV(r.co2);
    return {
      prompt: `${F.name} ${vol(xq)} mL と酸素 ${vol(V - xq)} mL を反応させたとき、生じた二酸化炭素は何 mL か。`,
      ...a,
      steps: [
        `${F.f} ${vol(xq)} mL に必要な O_{2} ＝ ${vol(xq * F.o)} mL → ${r.fuel > 0 ? `O_{2} が不足。反応する ${F.f} ＝ ${vol((V - xq) / F.o)} mL` : `O_{2} は足りる。${F.f} はすべて反応`}`,
        `${F.eqn} より CO_{2} は反応した ${F.f} の ${F.c} 倍`,
        `CO_{2} ＝ ${eq(r.co2, a)} mL`,
      ],
      explanation: "CO_{2} の量は、実際に反応した燃料の量で決まる。燃料が余っているときに、はじめの燃料の量から計算するのは誤り。",
    };
  };
  const qNaOH = () => {
    need(carbon);
    const xq = pick(xs);
    const r = burn(F, V, xq);
    const left = clean(r.total - r.co2);
    need(left > 0);
    const a = ansV(left);
    return {
      prompt: `${F.name} ${vol(xq)} mL と酸素 ${vol(V - xq)} mL を反応させたあとの気体を、水酸化ナトリウム水溶液に通して二酸化炭素をすべて吸収させた。残った気体は同じ温度・圧力で何 mL か。`,
      ...a,
      steps: [
        `反応後の気体：${gasDesc(F, r)}（${[r.fuel > 0 ? `${F.f} ${vol(r.fuel)} mL` : "", r.o2 > 0 ? `O_{2} ${vol(r.o2)} mL` : "", `CO_{2} ${vol(r.co2)} mL`].filter(Boolean).join("、")}）`,
        "水酸化ナトリウム水溶液は酸性の気体 CO_{2} を吸収する",
        `残る気体 ＝ ${eq(left, a)} mL`,
      ],
      explanation:
        "CO_{2} は酸性酸化物で、塩基の水溶液に吸収される（2NaOH ＋ CO_{2} → Na_{2}CO_{3} ＋ H_{2}O）。余った燃料や酸素は吸収されない。",
    };
  };
  const qInv = () => {
    const xq = clean(pick(xs.filter((x) => x < xst)) + (Math.random() < 0.5 ? d / 2 : 0));
    need(xq < xst);
    const R = burn(F, V, xq).total;
    need(Math.abs(R * 10 - Math.round(R * 10)) < 1e-9);
    const k = 1 + F.o - F.c;
    const a = ansV(xq);
    return {
      prompt: `${F.name}と酸素の混合気体 ${V} mL を反応させると、反応後の気体は ${vol(R)} mL で、その中に酸素が残っていた。はじめの${F.name}は何 mL か。`,
      ...a,
      steps: [
        `酸素が残っているので、${F.name}はすべて反応した。${F.name}を x mL とおく`,
        `${F.f} x mL と O_{2} ${F.o}x mL が反応し、${carbon ? `CO_{2} が ${F.c === 1 ? "" : F.c}x mL できる` : "水（液体）になる"} → 気体は ${giv(k)}x mL 減る`,
        `${V} − ${giv(k)}x ＝ ${vol(R)} → x ＝ ${eq(xq, a)} mL`,
      ],
      explanation: "反応による体積の減少量から逆算する。どちらの気体が余ったかが問題文に書かれていることを使う。",
    };
  };
  const lead = `${F.name} ${F.f} と酸素を、合計の体積が ${V} mL になるように割合を変えて混ぜ、完全に反応させた。反応後にもとの温度・圧力にもどして、残った気体の体積をはかった。結果を表と図1に示す。反応は ${F.eqn} で表される。${F.k === "CO" ? "" : "生じた水はすべて液体となり、その体積と水蒸気は無視できるものとする。"}

${table([
  [`${xName}の体積（mL）`, ...colX.map(vol)],
  ["反応後の気体（mL）", ...colR.map(vol)],
])}`;
  return {
    title: `${F.name}と酸素の反応と気体の体積`,
    lead,
    graphs: [
      {
        id: "g1",
        title: `図1　${xName}の体積と反応後の気体の体積`,
        kind: "scatter",
        x: { label: `${oAxis ? "酸素" : F.name}の体積（mL）`, min: 0, max: V, step: V / 5, minor: V / 10 },
        y: { label: "反応後の気体の体積（mL）", min: 0, max: V, step: V / 5, minor: V / 10 },
        series: [{ name: "反応後の気体", points: colX.map((x, i) => [x, colR[i]]), legend: false, marker: "circle" }],
      },
    ],
    questions: pickQuestions([qRes, qMin, qGraph, qComp, qCO2, qNaOH, qInv, gasCoefQ, gasOxNumQ(F)], 3),
  };
}

// 燃料の体積を一定にして、混ぜる酸素の体積を変える
const WATER_H = { H2: 1, CO: 0, CH4: 2, C3H8: 4 }; // 燃料 1 分子からできる H2O の数
function gasFixed(talk = false) {
  const F = pick(FUELS);
  const a = pick([20, 30, 40, 50]);
  const yst = F.o * a;
  const d = stepFor(yst, [2, 4, 5, 6, 8, 10, 12, 15, 16, 20, 25, 30, 40, 50]);
  const ys = range(6, (k) => clean(k * d));
  const res = ys.map((y) => burnAY(F, a, y).total);
  need(res.every((r) => Math.abs(r * 10 - Math.round(r * 10)) < 1e-6));
  const carbon = F.c > 0;
  const qRes = () => {
    const yq = clean(pick(ys.slice(0, 5)) + d / 2);
    need(Math.abs(yq - yst) > 1e-9);
    const r = burnAY(F, a, yq);
    need(r.total > 0);
    const A = ansV(r.total);
    return {
      prompt: `${F.name} ${a} mL に酸素 ${vol(yq)} mL を混ぜて完全に反応させたとき、反応後の気体の体積は何 mL か。`,
      ...A,
      steps: [
        `${F.f} ${a} mL をすべて燃やすのに必要な O_{2} ＝ ${a} × ${F.oT} ＝ ${vol(yst)} mL`,
        r.fuel > 0
          ? `O_{2} ${vol(yq)} mL は足りない → 反応する ${F.f} ＝ ${vol(yq / F.o)} mL、${F.f} が ${vol(r.fuel)} mL 余る${carbon ? `、CO_{2} が ${vol(r.co2)} mL できる` : ""}`
          : `O_{2} は足りる → O_{2} が ${vol(r.o2)} mL 余る${carbon ? `、CO_{2} が ${vol(r.co2)} mL できる` : ""}`,
        `反応後の気体 ＝ ${[r.fuel > 0 ? `${vol(r.fuel)}（${F.f}）` : "", r.o2 > 0 ? `${vol(r.o2)}（O_{2}）` : "", r.co2 > 0 ? `${vol(r.co2)}（CO_{2}）` : ""].filter(Boolean).join(" ＋ ")} ＝ ${A.display} mL`,
      ],
      explanation: `同じ温度・圧力では、気体の体積の比は係数の比に等しい。不足する方がすべて反応し、余った気体${carbon ? "と生じた CO_{2}" : ""}が残る。${F.k === "CO" ? "" : "生じた水は液体なので数えない。"}`,
    };
  };
  const qNeed = () => ({
    prompt: `${F.name} ${a} mL を完全に燃焼させるのに必要な酸素は、最低何 mL か。最も適当なものを選べ。`,
    ...numChoices(yst, [a / F.o, yst * 2, yst / 2, ...ys.filter((y) => Math.abs(y - yst) < d)], (v) => vol(v), "mL"),
    steps: [
      `${F.eqn} より、${F.f} : O_{2} ＝ 1 : ${F.o}（体積比）`,
      `${a} × ${F.oT} ＝ ${vol(yst)} mL（表で、反応後の体積の増え方・減り方が変わる点）`,
    ],
    explanation: "必要な酸素の量は、係数の比から決まる。比を逆にすると、まちがった値になる。",
  });
  // 図1と同じグラフを選ばせると答えが見えてしまうので、燃料を別の気体にかえた場合のグラフを選ばせる
  const qGraph = () => {
    const F2 = pick(FUELS.filter((f) => f.k !== F.k));
    const yst2 = F2.o * a;
    const ax = { label: "混ぜた酸素の体積（mL）", ...axis(Math.max(ys[5], yst2 * 1.4), 1.1) };
    const X = ax.max;
    const shape = (o, c) => {
      const G = { o, c };
      const ps = [0, o * a, X].filter((y) => y <= X);
      return ps.map((y) => [clean(y), clean(burnAY(G, a, y).total)]);
    };
    const correct = shape(F2.o, F2.c);
    const orig = shape(F.o, F.c);
    const flat = [
      [0, a],
      [X, a],
    ];
    const same = (p, q) => JSON.stringify(p) === JSON.stringify(q);
    const wrongs = [
      shape(1 / F2.o, F2.c),
      F2.k === "CO" ? shape(F2.o, 0) : shape(F2.o, F2.c + WATER_H[F2.k]),
      same(orig, correct) ? flat : orig,
    ];
    need(
      wrongs.every((w) => !same(w, correct)) && !same(wrongs[0], wrongs[1]) && !same(wrongs[0], wrongs[2]) && !same(wrongs[1], wrongs[2]),
    );
    const top = Math.max(...[correct, ...wrongs].flatMap((p) => p.map((q) => q[1])));
    const ay = { label: "反応後の気体の体積（mL）", ...axis(top, 1.05) };
    return {
      prompt: `${F.name}のかわりに${F2.name} ${a} mL を用い、混ぜる酸素の体積を変えて同じ実験を行った。混ぜた酸素の体積を横軸に、反応後の気体の体積を縦軸にとったグラフとして最も適当なものを選べ。反応は ${F2.eqn} で表される。`,
      ...graphOpts("gf", ax, ay, correct, wrongs),
      steps: [
        `酸素が ${vol(yst2)} mL より少ない間は酸素がすべて反応し、${F2.name}が余る${F2.k === "H2" ? "：酸素 1 mL で水素が 2 mL 減るので、気体は減っていく" : F2.c === 1 && F2.o === 0.5 ? "：酸素 1 mL ごとに CO が 2 mL 減り CO_{2} が 2 mL できるので、全体は変わらない" : F2.k === "CH4" ? "：酸素 2 mL ごとに CH_{4} 1 mL が CO_{2} 1 mL に変わるだけなので、全体は変わらない" : "：酸素 5 mL ごとに C_{3}H_{8} 1 mL が CO_{2} 3 mL になるので、全体は増えていく"}`,
        `酸素が ${vol(yst2)} mL をこえると、加えた酸素がそのまま残るので傾き 1 で増える`,
      ],
      explanation:
        "図1とは係数の比がちがう。折れ曲がる位置は係数の比、それまでの傾きは「反応で気体が何体積増えるか減るか」で決まる。生じた水を気体として数えないこと。",
    };
  };
  const qComp = () => {
    const yq = pick(ys);
    const r = burnAY(F, a, yq);
    const right = gasDesc(F, r);
    const all = carbon
      ? [`${F.name}だけ`, "酸素だけ", "二酸化炭素だけ", `${F.name}と二酸化炭素`, "二酸化炭素と酸素", `${F.name}と酸素`]
      : ["水素だけ", "酸素だけ", "水素と酸素", "水蒸気だけ", "水素と水蒸気"];
    return {
      prompt: `酸素を ${vol(yq)} mL 混ぜたとき、反応後に残っている気体として最も適当なものを選べ。`,
      ...textChoices(
        right,
        all.filter((t) => t !== right),
      ),
      steps: [
        `${F.f} ${a} mL をすべて燃やすには O_{2} が ${vol(yst)} mL いる`,
        `O_{2} ${vol(yq)} mL は${r.fuel > 0 ? "足りない → " + F.name + "が余る" : "多い → 酸素が余る"}${carbon ? "。CO_{2} は生じて残る" : "。水は液体"}`,
      ],
      explanation: "反応しきれなかった方の気体と、生じた気体が残る。",
    };
  };
  const qCO2 = () => {
    need(carbon);
    const yq = pick(ys);
    const r = burnAY(F, a, yq);
    const left = clean(r.total - r.co2);
    need(left > 0);
    const A = ansV(left);
    return {
      prompt: `酸素を ${vol(yq)} mL 混ぜて反応させたあとの気体を、水酸化ナトリウム水溶液に通して二酸化炭素をすべて吸収させた。残った気体は同じ温度・圧力で何 mL か。`,
      ...A,
      steps: [
        `反応後の気体：${[r.fuel > 0 ? `${F.f} ${vol(r.fuel)} mL` : "", r.o2 > 0 ? `O_{2} ${vol(r.o2)} mL` : "", `CO_{2} ${vol(r.co2)} mL`].filter(Boolean).join("、")}`,
        "水酸化ナトリウム水溶液は CO_{2} だけを吸収する",
        `残る気体 ＝ ${eq(left, A)} mL`,
      ],
      explanation: "CO_{2} は酸性の気体なので塩基の水溶液に吸収される。余った燃料や酸素は吸収されない。",
    };
  };
  const water = F.k === "CO" ? "" : "生じた水はすべて液体となり、その体積と水蒸気は無視できるものとする。";
  // 会話文の場面：燃料の体積・条件・反応式は先生と生徒の会話の中にある
  const intro = talk
    ? `先生：「${F.name} ${F.f} を ${a} mL ずつはかり取って、それぞれに体積を変えて酸素を混ぜ、点火して完全に反応させよう。」
生徒：「反応後の気体の体積は、すぐにはかればいいですか。」
先生：「いや、もとの温度・圧力にもどしてからはかるんだ。${F.k === "CO" ? "" : "生じた水はすべて液体になるので、その体積と水蒸気は無視していいよ。"}反応は ${F.eqn} で表されるね。」
生徒：「結果を表と図1にまとめました。」`
    : `${F.name} ${F.f} を ${a} mL ずつはかり取り、それぞれに体積を変えて酸素を混ぜ、完全に反応させた。反応後にもとの温度・圧力にもどして、残った気体の体積をはかった。結果を表と図1に示す。反応は ${F.eqn} で表される。${water}`;
  const lead = `${intro}

${table([
  ["混ぜた酸素（mL）", ...ys.map(vol)],
  ["反応後の気体（mL）", ...res.map(vol)],
])}`;
  return {
    title: `${F.name}の燃焼に使う酸素の量と気体の体積`,
    lead,
    graphs: [
      scatterGraph(
        "g1",
        "図1　混ぜた酸素の体積と反応後の気体の体積",
        "混ぜた酸素の体積（mL）",
        "反応後の気体の体積（mL）",
        ys[5],
        Math.max(...res),
        [{ name: "反応後の気体", points: ys.map((y, i) => [y, res[i]]), legend: false, marker: "circle" }],
      ),
    ],
    questions: pickQuestions([qRes, qNeed, qGraph, qComp, qCO2, gasCoefQ, gasOxNumQ(F)], 3),
  };
}

const gas = { id: "gas-volume", name: "気体の反応と体積", gen: gasGen };

export default [metalHcl, carbonate, nahco3, oxidation, cuoReduction, hydrate, gas];

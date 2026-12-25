// 実践問題：酸と塩基（中和滴定・滴定曲線・二段階滴定・逆滴定・電気伝導度滴定・中和とイオンの物質量）。
// 各実験の gen() は、場面（物質・手順・データの見せ方）を選び、数値を決めて計算し、小問の候補から3つを選ぶ。
// pH の曲線は、電荷のつり合いの式を二分法で解いて求める（Ka＝Kb＝1.8×10^-5、炭酸 Ka1＝4.5×10^-7, Ka2＝4.7×10^-11、Kw＝1.0×10^-14）。
import { pick, shuffle, clean, giv, fits3, need, answer, eq, VM, STD, fmtSig } from "../calc-gen.js";
import { numChoices, textChoices, graphChoices, axis, pickQuestions } from "./util.js";

const f2 = (v) => fmtSig(v, 2);
const s3 = (v) => fmtSig(v, 3);
const d2 = (v) => clean(v).toFixed(2);
const r2 = (v) => clean(Math.round(v * 100 + 1e-7) / 100);
const rnd = (a, b) => a + Math.random() * (b - a);
const row = (cells) => `| ${cells.join(" | ")} |`;
const IND_NOTE = "指示薬の変色域は、メチルオレンジが pH 3.1〜4.4、フェノールフタレインが pH 8.0〜9.8 である。";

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
// 中和滴定の操作：正誤の組合せ
function titrSeigoQ() {
  return seigoQ(
    "この実験の操作について、",
    [
      {
        t: "ビュレットの目盛りは、液面の底の位置を真横から見て、最小目盛りの 1/10 まで読む。",
        f: "ビュレットの目盛りは、液面の最も高い位置（ガラスの壁にふれているところ）を上から見て読む。",
        why: "液面は中央がへこんでいるので、その底を目の高さで真横から読む。最小目盛りの 1/10 まで目分量で読む",
      },
      {
        t: "ビュレットの目盛りは、上から下へ向かって値が大きくなるように刻まれている。",
        f: "ビュレットの目盛りは、上から下へ向かって値が小さくなるように刻まれている。",
        why: "ビュレットは上が 0 で、滴下するほど液面が下がり、読みが大きくなる",
      },
      {
        t: "滴定は数回行い、信頼できる測定値の平均を用いる。",
        f: "滴定は1回だけ行い、その値をそのまま用いる。",
        why: "1回だけでは操作の誤りに気づけない。数回行い、明らかにずれた値を除いて平均する",
      },
      {
        t: "メスフラスコで溶液をうすめるときは、標線まで純水を加えたあと、栓をしてよく振り混ぜる。",
        f: "メスフラスコで溶液をうすめるときは、よく混ざるように加熱してから標線まで純水を加える。",
        why: "体積をはかるガラス器具は加熱しない（体積が変わるおそれがある）。標線に合わせたあと、栓をして振り混ぜる",
      },
      {
        t: "終点の近くでは、1滴ずつ加えて、そのたびにコニカルビーカーをよく振り混ぜる。",
        f: "終点の近くでも、ビュレットのコックを大きく開いたまま一気に滴下する。",
        why: "一気に加えると終点を過ぎてしまう。終点の近くでは1滴ずつ加える",
      },
    ],
    "目盛りの読み方と、正確な値を得るための操作（数回の平均・終点近くでは1滴ずつ）を確かめておく。",
  );
}
// 滴定曲線：正誤の組合せ
function curveSeigoQ(T) {
  const ab = T.ab;
  const ion = ab === "酸" ? "OH^{-}" : "H^{+}";
  return seigoQ(
    "この滴定について、",
    [
      {
        t: `滴下量が中和点の半分のとき、コニカルビーカーの中には、まだ中和されていない${ab}が残っている。`,
        f: `滴下量が中和点の半分のとき、コニカルビーカーの中の${ab}はすでにすべて中和されている。`,
        why: `中和点までは${ab}が残っている。中和点の半分のところでは、はじめの${ab}の半分が残っている`,
      },
      {
        t: `中和点を過ぎてから加えた${T.tit}の ${ion} は、反応する相手がなく水溶液中に残る。`,
        f: `中和点を過ぎてから加えた${T.tit}の ${ion} も、すべて中和されて水溶液中には残らない。`,
        why: `中和点で${ab}はなくなっているので、それ以後に加えた ${ion} は残り、pH は${ab === "酸" ? "大きく" : "小さく"}なっていく`,
      },
      {
        t: "pH メーターで pH を測定すれば、指示薬を加えなくても中和点を知ることができる。",
        f: "pH メーターで pH を測定しても、指示薬を加えなければ中和点を知ることはできない。",
        why: "滴定曲線で pH が急に変化するところが中和点なので、指示薬がなくてもわかる",
      },
      {
        t: `滴定前の水溶液の pH は、${ab}の濃度だけでなく、${ab}の強さ（電離度）によっても変わる。`,
        f: `滴定前の水溶液の pH は、${ab}の強さによらず、濃度だけで決まる。`,
        why: `同じ濃度でも、弱${ab}は一部しか電離しないので、強${ab}より pH が${ab === "酸" ? "大きい" : "小さい"}`,
      },
    ],
    "中和点の前は「もとの酸・塩基が残っている」、中和点の後は「加えた酸・塩基が余っている」と分けて考える。",
  );
}
// 二段階滴定：まとめた反応式の係数
function na2co3CoefQ() {
  return {
    prompt:
      "第1段階と第2段階の反応をまとめて1つの化学反応式で表すと、次のようになる。係数 a〜d の組合せとして最も適当なものを選べ。ただし、1 の場合も省略しないものとする。\nNa_{2}CO_{3} ＋ aHCl → bNaCl ＋ cH_{2}O ＋ dCO_{2}",
    ...coefChoices(
      ["a", "b", "c", "d"],
      [2, 2, 1, 1],
      [
        [1, 1, 1, 1],
        [2, 1, 1, 1],
        [1, 2, 1, 1],
        [2, 2, 2, 1],
        [2, 2, 1, 2],
      ],
    ),
    steps: [
      "第1段階 Na_{2}CO_{3} ＋ HCl → NaHCO_{3} ＋ NaCl と、第2段階 NaHCO_{3} ＋ HCl → NaCl ＋ H_{2}O ＋ CO_{2} を足し合わせる",
      "両辺の NaHCO_{3} を消すと Na_{2}CO_{3} ＋ 2HCl → 2NaCl ＋ H_{2}O ＋ CO_{2} → (a, b, c, d) ＝ (2, 2, 1, 1)",
    ],
    explanation:
      "Na_{2}CO_{3} 1 mol と反応する HCl は、2段階合わせて 2 mol（各段階で 1 mol ずつ）。Na の数（2個）から NaCl が 2 になることでも確かめられる。",
  };
}
function na2co3OxQ() {
  return {
    prompt:
      "この滴定で、炭酸イオン CO_{3}^{2-} が最後に二酸化炭素 CO_{2} になるとき、炭素原子の酸化数はどのように変化するか。最も適当なものを選べ。",
    ...textChoices("＋4 のまま変化しない", ["＋2 → ＋4", "＋4 → ＋2", "＋6 → ＋4", "−2 → ＋4"]),
    steps: ["CO_{3}^{2-}：x ＋ (−2) × 3 ＝ −2 → x ＝ ＋4", "CO_{2}：x ＋ (−2) × 2 ＝ 0 → x ＝ ＋4（途中の HCO_{3}^{-} も ＋4）"],
    explanation: "中和反応は H^{+} の受け渡しで、電子の受け渡しではない。どの原子の酸化数も変わらないので、酸化還元反応ではない。",
  };
}
// 逆滴定：反応式の係数
function backCoefQ(setup, salt) {
  return () => {
    let q;
    if (setup === "egg") {
      q = {
        intro: "操作1の反応は、次の化学反応式で表される。",
        eqn: "CaCO_{3} ＋ aHCl → bCaCl_{2} ＋ cH_{2}O ＋ dCO_{2}",
        letters: ["a", "b", "c", "d"],
        ok: [2, 1, 1, 1],
        wr: [
          [1, 1, 1, 1],
          [2, 2, 1, 1],
          [2, 1, 2, 1],
          [2, 1, 1, 2],
          [1, 1, 2, 1],
        ],
        steps: [
          "Ca は 1 個 → CaCl_{2} は 1（b ＝ 1）。Cl は 2 個 → HCl は 2（a ＝ 2）",
          "H：2 個 → H_{2}O は 1、C：1 個 → CO_{2} は 1。O も 3 ＝ 1 ＋ 2 でそろう",
        ],
      };
    } else if (setup === "gas") {
      q = {
        intro: "塩化アンモニウムと水酸化カルシウムからアンモニアが発生する反応は、次の化学反応式で表される。",
        eqn: "aNH_{4}Cl ＋ bCa(OH)_{2} → cCaCl_{2} ＋ dH_{2}O ＋ eNH_{3}",
        letters: ["a", "b", "c", "d", "e"],
        ok: [2, 1, 1, 2, 2],
        wr: [
          [1, 1, 1, 1, 1],
          [2, 1, 1, 1, 2],
          [1, 2, 1, 2, 1],
          [2, 1, 2, 2, 2],
          [2, 2, 1, 2, 2],
        ],
        steps: [
          "Ca(OH)_{2} を 1 とおくと CaCl_{2} は 1 → Cl は 2 個なので NH_{4}Cl は 2、N も 2 個なので NH_{3} は 2",
          "H：左 8 ＋ 2 ＝ 10、右 NH_{3} で 6 → H_{2}O は 2。O も 2 ＝ 2 でそろう",
        ],
      };
    } else {
      need(salt.k === 2);
      q = {
        intro: "操作1で、硫酸アンモニウムからアンモニアが発生する反応は、次の化学反応式で表される。",
        eqn: "(NH_{4})_{2}SO_{4} ＋ aNaOH → bNa_{2}SO_{4} ＋ cNH_{3} ＋ dH_{2}O",
        letters: ["a", "b", "c", "d"],
        ok: [2, 1, 2, 2],
        wr: [
          [1, 1, 2, 2],
          [2, 1, 1, 1],
          [2, 2, 2, 2],
          [2, 1, 2, 1],
          [1, 1, 1, 1],
        ],
        steps: [
          "N は 2 個 → NH_{3} は 2（c ＝ 2）。SO_{4} は 1 個 → Na_{2}SO_{4} は 1 → Na は 2 個なので NaOH は 2",
          "H：左 8 ＋ 2 ＝ 10、右 NH_{3} で 6 → H_{2}O は 2。O も左 4 ＋ 2 ＝ 6、右 4 ＋ 2 ＝ 6 でそろう",
        ],
      };
    }
    return {
      prompt: `${q.intro}係数 ${q.letters[0]}〜${q.letters[q.letters.length - 1]} の組合せとして最も適当なものを選べ。ただし、係数は最も簡単な整数の比とし、1 の場合も省略しないものとする。\n${q.eqn}`,
      ...coefChoices(q.letters, q.ok, q.wr),
      steps: [...q.steps, `(${q.letters.join(", ")}) ＝ (${q.ok.join(", ")})`],
      explanation:
        "陽イオンと陰イオンの組み合わせ（電荷）から生成物の化学式を決め、原子の数の多いものから順に係数を決める。最後に H と O の数がそろっているか確かめる。",
    };
  };
}
function backSeigoQ(setup) {
  const egg = setup === "egg";
  const acid = egg ? "加える塩酸" : "アンモニアを吸収させる酸";
  const target = egg ? "試料中の CaCO_{3}" : "発生するアンモニア";
  return seigoQ(
    "この実験について、",
    [
      {
        t: `${acid}は、${target}と過不足なく反応する量より多くしておく必要がある。`,
        f: `${acid}は、${target}とちょうど過不足なく反応する量にしておく必要がある。`,
        why: "逆滴定では、酸を過剰に加えて試料を完全に反応させ、残った酸を NaOH で測る",
      },
      {
        t: `${acid}の濃度と体積は、正確にわかっていなければならない。`,
        f: `${acid}は過剰に加えるので、その濃度や体積は正確にわかっていなくてよい。`,
        why: "反応した量は「加えた酸 − 残った酸」で求めるので、加えた酸の物質量が正確にわかっていなければならない",
      },
      egg
        ? {
            t: "試料を細かくくだくのは、塩酸と速く、完全に反応させるためである。",
            f: "試料を細かくくだくのは、CaCO_{3} 以外の成分を取り除くためである。",
            why: "細かくすると表面積が大きくなり、反応が速く進む。くだいても成分は取り除かれない",
          }
        : {
            t: "発生したアンモニアは、塩基としてはたらいて酸から H^{+} を受け取る。",
            f: "発生したアンモニアは、酸としてはたらいて酸に H^{+} を与える。",
            why: "NH_{3} ＋ H^{+} → NH_{4}^{+}。H^{+} を受け取るのは塩基",
          },
    ],
    "逆滴定は「加えた酸 − 残った酸 ＝ 反応した酸」。加えた酸の量が正確にわかっていて、しかも過剰であることが前提になる。",
  );
}
// 電気伝導度滴定：正誤の組合せ
function condSeigoQ(anaBa, titName) {
  const ion = anaBa ? "OH^{-}" : "H^{+}";
  return seigoQ(
    "この実験について、",
    [
      {
        t: `中和点までは、水溶液中の ${ion} の物質量は減少していく。`,
        f: `中和点までは、水溶液中の ${ion} の物質量は増加していく。`,
        why: `はじめにある ${ion} は、加えた ${anaBa ? "H^{+}" : "OH^{-}"} と反応して水になり、減っていく`,
      },
      {
        t: "指示薬を加えなくても、電流の変化から中和点を知ることができる。",
        f: "電流の変化から中和点を知るには、指示薬を加えておく必要がある。",
        why: "電流が最小になるところが中和点なので、指示薬は必要ない",
      },
      {
        t: `${titName}の濃度を2倍にすると、電流が最小になるまでの滴下量は半分になる。`,
        f: `${titName}の濃度を2倍にしても、電流が最小になるまでの滴下量は変わらない。`,
        why: "中和に必要な物質量は同じなので、濃度が2倍なら体積は半分でよい",
      },
    ],
    "電流は水溶液中のイオンの量と種類で決まる。電流が最小になる点（中和点）の位置は、中和に必要な物質量で決まる。",
  );
}
// 中和とイオン：正誤の組合せ
function ionSeigoQ(key, T) {
  const salt = { hcl: "NaCl", h2so4: "Na_{2}SO_{4}", ac: "CH_{3}COONa", naoh: "NaCl" }[key];
  const spect = { hcl: "Na^{+} と Cl^{-}", h2so4: "Na^{+} と SO_{4}^{2-}", ac: "Na^{+} と CH_{3}COO^{-}", naoh: "Na^{+} と Cl^{-}" }[key];
  const real = key === "ac" ? "酢酸分子と OH^{-}" : "H^{+} と OH^{-}";
  return seigoQ(
    "この実験について、",
    [
      {
        t: `中和で実際に反応しているのは、${real} である。`,
        f: `中和で実際に反応しているのは、${spect} である。`,
        why:
          key === "ac"
            ? "CH_{3}COOH ＋ OH^{-} → CH_{3}COO^{-} ＋ H_{2}O。Na^{+} は反応せずに残り、CH_{3}COO^{-} は中和で生じる"
            : `H^{+} ＋ OH^{-} → H_{2}O。${spect} は反応せずに水溶液中に残る`,
      },
      {
        t: `${T.ana}の体積だけを2倍にして同じ実験を行うと、中和点までに加える${T.tit}の体積も2倍になる。`,
        f: `${T.ana}の体積だけを2倍にしても、濃度が同じなので、中和点までに加える${T.tit}の体積は変わらない。`,
        why: `中和に必要な ${T.tf} の物質量は、はじめの ${T.af} の物質量に比例する`,
      },
      {
        t: `中和点の水溶液から水を蒸発させると、${salt} の固体が残る。`,
        f: "中和点の水溶液から水を蒸発させても、あとには何も残らない。",
        why: `中和点では ${T.af} と ${T.tf} が過不足なく反応して、塩の ${salt} と水になっている。水を蒸発させると ${salt} が残る`,
      },
    ],
    "中和で反応するのは酸の H^{+}（酢酸では酢酸分子）と塩基の OH^{-} で、それ以外のイオンは反応せずに残る。",
  );
}

// ---------- pH の計算 ----------
const KW = 1.0e-14;
const KA = 1.8e-5; // 酢酸
const KB = 1.8e-5; // アンモニア
const KA1 = 4.5e-7; // 炭酸（1段目）
const KA2 = 4.7e-11; // 炭酸（2段目）
// c: 各成分の濃度（mol/L）。na: Na+、cl: Cl-、so4: SO4^2-（強酸の陰イオン）、ac: 酢酸の合計、nh3: アンモニアの合計、co3: 炭酸の合計
function pHof(c) {
  let lo = -1;
  let hi = 15;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    const h = 10 ** -m;
    const pos = h + (c.na || 0) + ((c.nh3 || 0) * h) / (h + KW / KB);
    const neg =
      KW / h +
      (c.cl || 0) +
      2 * (c.so4 || 0) +
      ((c.ac || 0) * KA) / (KA + h) +
      ((c.co3 || 0) * (KA1 * h + 2 * KA1 * KA2)) / (h * h + KA1 * h + KA1 * KA2);
    if (pos > neg) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
// 滴定曲線：ana＝コニカルビーカー内の各成分の物質量（mol）、V0＝はじめの体積（mL）、tit＝滴下する液の各成分の濃度（mol/L）
function pHat(ana, V0, tit, v) {
  const L = (V0 + v) / 1000;
  const c = {};
  for (const k of new Set([...Object.keys(ana), ...Object.keys(tit)])) c[k] = ((ana[k] || 0) + ((tit[k] || 0) * v) / 1000) / L;
  return pHof(c);
}
function curve(ana, V0, tit, vmax, eqs = [], n = 100) {
  const vs = new Set();
  for (let i = 0; i <= n; i++) vs.add(r2((vmax * i) / n));
  for (const e of eqs)
    for (const d of [-1, -0.5, -0.3, -0.2, -0.1, -0.05, -0.02, 0, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 1]) {
      const v = r2(e + d);
      if (v >= 0 && v <= vmax) vs.add(v);
    }
  return [...vs].sort((a, b) => a - b).map((v) => [v, Math.round(pHat(ana, V0, tit, v) * 100) / 100]);
}
const pHaxis = { label: "pH", min: 0, max: 14, step: 2 };
const mini = (x, y, points, extra = {}) => ({
  kind: "line",
  x,
  y,
  series: [{ name: "", legend: false, marker: "none", style: "solid", points, ...extra }],
});

// ---------- ビュレットの測定値（3回、1回は理由があって使えない） ----------
const BAD = [
  { big: true, reason: "色が変わったことに気づくのが遅れ、終点を過ぎて滴下してしまった", effect: "終点を過ぎたぶんだけ滴下量が大きすぎる" },
  {
    big: true,
    reason: "ビュレットの先端に気泡が残ったまま滴定を始め、滴定の途中で気泡が抜けてしまった",
    effect: "抜けた気泡のぶんも目盛りが進み、滴下量が実際より大きく読まれる",
  },
  {
    big: false,
    reason: "コニカルビーカーを十分に振り混ぜず、一瞬だけ色が変わったところで滴下をやめてしまった",
    effect: "本当の終点より手前でやめたので滴下量が小さすぎる",
  },
];
function buret(Vavg) {
  const b = pick(BAD);
  const bad = pick([0, 0, 1, 2]);
  const d = pick([0, 0.01, 0.02, 0.03, 0.04, 0.05]);
  const goods = shuffle([clean(Vavg - d), clean(Vavg + d)]);
  const off = clean(pick([0.36, 0.42, 0.48, 0.55, 0.63, 0.71, 0.8]) * (b.big ? 1 : -1));
  const vols = [];
  let gi = 0;
  for (let i = 0; i < 3; i++) vols.push(i === bad ? clean(Vavg + off) : goods[gi++]);
  const starts = vols.map(() => clean(Math.round(Math.random() * 150) / 100));
  const ends = vols.map((v, i) => r2(starts[i] + v));
  need(ends.every((e) => e < 49.5));
  const good = [0, 1, 2].filter((i) => i !== bad);
  const table = [
    row(["ビュレットの目盛り（mL）", "1回目", "2回目", "3回目"]),
    row(["滴下前", ...starts.map(d2)]),
    row(["終点", ...ends.map(d2)]),
  ].join("\n");
  return { table, bad, good, starts, ends, vols, note: `${bad + 1}回目は、${b.reason}。`, effect: b.effect };
}
function titreQuestion(bt, Vavg, titName) {
  const a = answer(Vavg, { dp: 2, unit: "mL" });
  const g = bt.good;
  return {
    prompt: `中和に要した${titName}の体積として、計算に用いる値は何 mL か。信頼できる測定値の平均で答えよ。`,
    ...a,
    steps: [
      `${bt.bad + 1}回目：${bt.effect} → 平均に入れない`,
      `${g[0] + 1}回目：${d2(bt.ends[g[0]])} − ${d2(bt.starts[g[0]])} ＝ ${d2(bt.vols[g[0]])} mL、${g[1] + 1}回目：${d2(bt.ends[g[1]])} − ${d2(bt.starts[g[1]])} ＝ ${d2(bt.vols[g[1]])} mL`,
      `平均 ＝ (${d2(bt.vols[g[0]])} ＋ ${d2(bt.vols[g[1]])}) ÷ 2 ＝ ${a.display} mL`,
    ],
    explanation:
      "滴下量は「終点の目盛り − 滴下前の目盛り」で求める。目盛りの値そのものを平均してしまう間違いが多い。操作に問題があった回は、値がずれる理由がはっきりしているので平均から除く。",
  };
}

// 指示薬（理由つき）。kind: SA/SB（強酸と強塩基）、WA（弱酸を強塩基で）、WB（弱塩基を強酸で）
const IND_TEXT = {
  S: "どちらを用いてもよい：中和点の前後で pH が酸性側から塩基性側まで大きく変化し、どちらの変色域もその変化の中に入るから",
  WA: "フェノールフタレイン：中和点が弱い塩基性側にあり、その付近で pH が大きく変化するから",
  WB: "メチルオレンジ：中和点が弱い酸性側にあり、その付近で pH が大きく変化するから",
};
const IND_WRONG = [
  "フェノールフタレイン：中和点では水溶液がいつも中性になるから",
  "メチルオレンジ：中和点が塩基性側にあり、その付近で pH が大きく変化するから",
  "フェノールフタレイン：中和点が酸性側にあり、その付近で pH が大きく変化するから",
];
function indicatorReason(kind) {
  const k = kind === "SA" || kind === "SB" ? "S" : kind;
  const wrongs = [
    ...Object.entries(IND_TEXT)
      .filter(([x]) => x !== k)
      .map(([, t]) => t),
    ...IND_WRONG,
  ];
  return textChoices(IND_TEXT[k], wrongs);
}

// ---------- 1. 中和滴定（測定値の表） ----------
const T1 = {
  vinegar: {
    sample: "食酢",
    solute: "酢酸",
    f: "CH_{3}COOH",
    M: 60,
    val: 1,
    kind: "WA",
    tit: "水酸化ナトリウム水溶液",
    tf: "NaOH",
    lo: 0.65,
    hi: 0.85,
    dens: 1.0,
    densS: "1.0",
    ab: "酸",
  },
  sulfuric: {
    sample: "希硫酸",
    solute: "硫酸",
    f: "H_{2}SO_{4}",
    M: 98,
    val: 2,
    kind: "SA",
    tit: "水酸化ナトリウム水溶液",
    tf: "NaOH",
    lo: 0.3,
    hi: 0.9,
    dens: 1.03,
    densS: "1.03",
    ab: "酸",
  },
  ammonia: {
    sample: "アンモニア水",
    solute: "アンモニア",
    f: "NH_{3}",
    M: 17,
    val: 1,
    kind: "WB",
    tit: "塩酸",
    tf: "HCl",
    lo: 0.5,
    hi: 1.5,
    dens: 0.99,
    densS: "0.99",
    ab: "塩基",
  },
};

function glassQuestion(tit) {
  const corrects = [
    `ビュレットは、内部に残った水で${tit}がうすまらないよう、${tit}で共洗いしてから用いる。`,
    "コニカルビーカーは、純水でぬれたまま用いてよい。はかり取った酸や塩基の物質量は、水があっても変わらないからである。",
    "メスフラスコは、純水でぬれたまま用いてよい。最後に標線まで純水を加えるからである。",
    "ホールピペットは、内部に残った水ではかり取る溶液がうすまらないよう、その溶液で共洗いしてから用いる。",
  ];
  const wrongs = [
    "コニカルビーカーは、内部の水で溶液がうすまるのを防ぐため、はかり取る溶液で共洗いしてから用いる。",
    "メスフラスコは、純水でぬれていると濃度が変わるので、加熱して乾かしてから用いる。",
    "ホールピペットは、純水でぬれたまま用いてよい。はかり取ったあとは、どうせ水でうすめるからである。",
    "ビュレットは、純水でぬれたまま用いてよい。滴下量は目盛りの差から求めるからである。",
    "ビュレットは、目盛りを正しく読めるよう、加熱して乾かしてから用いる。",
  ];
  const c = pick(corrects);
  return {
    prompt: "この実験で用いたガラス器具の扱いについて述べた文として最も適当なものを選べ。",
    ...textChoices(c, wrongs),
    steps: [
      "器具の中の水が「濃度」を変えるか、「物質量」を変えるかで考える",
      "ビュレット・ホールピペット：中の溶液の濃度がそのまま計算に使われる → 使う溶液で共洗い。コニカルビーカー・メスフラスコ：物質量が大事、または最後に標線まで水を入れる → ぬれたままでよい",
    ],
    explanation:
      "コニカルビーカーを共洗いすると、壁に残った溶液のぶんだけ酸や塩基の物質量が増えてしまう。また、体積をはかるガラス器具は加熱すると体積が変わるおそれがあるので、加熱乾燥はしない。",
  };
}

// 器具の扱いを誤ったときの影響（未知の溶液はコニカルビーカー側、標準溶液はビュレット側）
function effectQuestion(t) {
  const L = {
    B1: { dir: "big", text: "大きくなる：滴下する溶液がうすまり、滴下量が多くなるから" },
    B2: { dir: "big", text: "大きくなる：コニカルビーカー内の溶質の物質量が増え、滴下量が多くなるから" },
    S1: { dir: "small", text: "小さくなる：はかり取った溶液がうすまり、その中の溶質の物質量が少なくなるから" },
    N1: { dir: "none", text: "変わらない：コニカルビーカー内の溶質の物質量は変わらないから" },
    N2: { dir: "none", text: "変わらない：最後に標線まで純水を加えるので、うすめた水溶液の濃度は変わらないから" },
    X1: { dir: "small", text: "小さくなる：滴下する溶液がうすまり、滴下量が少なくなるから" },
    X2: { dir: "big", text: "大きくなる：はかり取った溶液がうすまり、滴下量が多くなるから" },
    X3: { dir: "small", text: "小さくなる：コニカルビーカー内の溶液がうすまり、濃度が小さくなるから" },
  };
  const cases = [
    {
      what: `ビュレットを純水で洗ったあと、${t.tit}で共洗いせずにそのまま用いた`,
      ok: "B1",
      why: `ビュレット内の水で${t.tit}がうすまる → 同じ物質量を加えるのに、より多くの体積が要る → 滴下量が大きくなる`,
    },
    {
      what: "うすめた水溶液をはかり取るホールピペットを、純水でぬれたまま用いた",
      ok: "S1",
      why: "ピペット内の水でうすまった溶液をはかり取る → コニカルビーカー内の溶質が少ない → 滴下量が小さくなる",
    },
    {
      what: "コニカルビーカーを、純水でぬれたまま用いた",
      ok: "N1",
      why: "コニカルビーカーには、ホールピペットで決まった物質量の溶質が入る。水が増えても物質量は同じ → 滴下量は変わらない",
    },
    {
      what: "コニカルビーカーを、うすめた水溶液で共洗いしてから用いた",
      ok: "B2",
      why: "壁に残った溶液のぶんだけ溶質が多く入る → 滴下量が大きくなる",
    },
    {
      what: "メスフラスコを、純水でぬれたまま用いた",
      ok: "N2",
      why: "メスフラスコは最後に標線まで水を加えるので、はじめの水は濃度に影響しない",
    },
  ];
  const cs = pick(cases);
  const dir = L[cs.ok].dir;
  const wrongs = Object.entries(L)
    .filter(([k, o]) => k !== cs.ok && o.dir !== dir)
    .map(([, o]) => o.text);
  return {
    prompt: `この実験で、${cs.what}とする。求めた${t.sample}中の${t.solute}の濃度は、正しく操作した場合と比べてどうなるか。最も適当なものを選べ。`,
    ...textChoices(L[cs.ok].text, wrongs),
    steps: [
      "その器具の水が「濃度」と「物質量」のどちらに影響するかを考える",
      cs.why,
      `求める濃度は滴下量に比例 → ${L[cs.ok].text.split("：")[0]}`,
    ],
    explanation:
      "求める濃度は「滴下量」に比例する。滴下量を増やす誤り（標準溶液がうすまる・コニカルビーカーの溶質が増える）は濃度を大きく、減らす誤り（はかり取った溶液がうすまる）は小さく見積もる。",
  };
}

function genStandard() {
  const cox = pick([0.05, 0.04, 0.06, 0.045, 0.055]);
  const w = clean(cox * 0.1 * 126);
  need(fits3(w));
  const Va = 10.0;
  const Vavg = r2((2 * cox * Va) / rnd(0.09, 0.115));
  need(Vavg >= 7 && Vavg <= 14);
  const cn = (2 * cox * Va) / Vavg;
  const Vv = r2(((rnd(0.65, 0.85) / 10) * 20.0) / cn);
  need(Vv >= 9 && Vv <= 20);
  const cvd = (cn * Vv) / 20.0;
  const cvin = cvd * 10;
  const pct = cvin * 6;
  const bt = buret(Vavg);
  const lead = `水酸化ナトリウム水溶液の正確な濃度を求め、それを用いて食酢中の酢酸の濃度を調べるため、次の実験を行った。

操作1　シュウ酸二水和物 (COOH)_{2}・2H_{2}O ${s3(w)} g を電子天秤ではかり取り、少量の純水に溶かしてから 100 mL のメスフラスコに移し、標線まで純水を加えた。
操作2　操作1の水溶液 10.0 mL をホールピペットでコニカルビーカーにとり、指示薬を数滴加え、濃度が正確にはわからない水酸化ナトリウム水溶液をビュレットから滴下した。この操作を3回行った結果を表に示す。

${bt.table}

${bt.note}
操作3　食酢を純水で正確に 10 倍にうすめ、その 20.0 mL を操作2の水酸化ナトリウム水溶液で滴定したところ、中和までに平均 ${d2(Vv)} mL を要した。

(COOH)_{2}・2H_{2}O の式量は 126、CH_{3}COOH の分子量は 60 とする。食酢中の酸は酢酸だけとし、食酢の密度は 1.0 g/cm^{3} とする。`;
  const pool = [
    () => {
      const a = answer(cox, { unit: "mol/L" });
      return {
        prompt: "操作1でつくったシュウ酸水溶液のモル濃度は何 mol/L か。",
        ...a,
        steps: [
          `(COOH)_{2}・2H_{2}O の物質量 ＝ ${s3(w)} g ÷ 126 g/mol ＝ ${s3(clean(cox * 0.1))} mol（水和水を含めた式量で割る）`,
          `溶かした (COOH)_{2} も同じ物質量。${s3(clean(cox * 0.1))} mol ÷ 0.100 L ＝ ${eq(cox, a)} mol/L`,
        ],
        explanation:
          "水和物を溶かすと、水和水は溶媒の水になる。物質量は水和水を含めた式量 126 で割って求める。無水物の式量 90 で割る間違いが多い。",
      };
    },
    () => titreQuestion(bt, Vavg, "水酸化ナトリウム水溶液"),
    () => {
      const a = answer(cn, { unit: "mol/L" });
      return {
        prompt: "水酸化ナトリウム水溶液のモル濃度は何 mol/L か。",
        ...a,
        steps: [
          `平均の滴下量：${d2(Vavg)} mL（${bt.bad + 1}回目を除く）。シュウ酸は2価の酸、NaOH は1価の塩基`,
          `2 × ${s3(cox)} mol/L × 10.0 mL ＝ 1 × c × ${d2(Vavg)} mL`,
          `c ＝ ${eq(cn, a)} mol/L`,
        ],
        explanation: "中和の条件「酸の価数 × 酸の物質量 ＝ 塩基の価数 × 塩基の物質量」。シュウ酸の価数 2 を忘れると、半分の値になる。",
      };
    },
    {
      prompt: "この実験で、水酸化ナトリウム水溶液の濃度をシュウ酸水溶液で求めておく理由として最も適当なものを選べ。",
      ...textChoices(
        "水酸化ナトリウムの固体は空気中の水分を吸収したり二酸化炭素と反応したりするので、質量をはかっても正確な濃度の水溶液をつくれないから",
        [
          "水酸化ナトリウムは弱塩基で、水溶液中で一部しか電離しないから",
          "シュウ酸は空気中で変化しやすいので、先に濃度を決めておかなければならないから",
          "水酸化ナトリウムは水に溶けるときに熱を出し、メスフラスコの目盛りが使えなくなるから",
          "水酸化ナトリウム水溶液は、時間がたつと水が蒸発して必ず濃くなるから",
        ],
      ),
      steps: [
        "シュウ酸二水和物：空気中で安定な結晶 → 質量をはかれば正確な濃度の水溶液ができる（標準溶液）",
        "NaOH の固体：潮解性があり CO_{2} も吸収する → はかった質量が正確でない",
      ],
      explanation:
        "濃度を正確に決められる物質（シュウ酸二水和物）で標準溶液をつくり、それとの滴定で NaOH 水溶液の濃度を決める。NaOH は強塩基で完全に電離する。",
    },
    {
      prompt: "操作2で用いる指示薬と、その理由の組合せとして最も適当なものを選べ。",
      ...indicatorReason("WA"),
      steps: ["シュウ酸は弱酸、NaOH は強塩基 → 中和点の水溶液は弱い塩基性", "変色域が塩基性側（8.0〜9.8）のフェノールフタレインを使う"],
      explanation:
        "弱酸を強塩基で滴定すると、中和点付近の急な pH 変化は塩基性側で起こる。メチルオレンジは中和点よりずっと手前で色が変わってしまう。",
    },
    () => {
      const q = numChoices(pct, [pct / 10, pct * 10, pct / 2, pct * 2], f2, "％");
      return {
        prompt: "もとの食酢に含まれる酢酸の質量パーセント濃度は何％か。最も適当なものを選べ。",
        ...q,
        steps: [
          `操作3：CH_{3}COOH も NaOH も1価。c × 20.0 mL ＝ ${s3(cn)} mol/L × ${d2(Vv)} mL → c ＝ ${s3(cvd)} mol/L（うすめた食酢）`,
          `もとの食酢は10倍：${s3(cvin)} mol/L。食酢 1 L（1000 g）に CH_{3}COOH ${s3(cvin)} × 60 ＝ ${s3(cvin * 60)} g`,
          `${s3(cvin * 60)} ÷ 1000 × 100 ＝ ${f2(pct)} ％`,
        ],
        explanation:
          "操作2で決めた NaOH の濃度を使って、操作3から食酢の濃度を出す。10倍にうすめたことを忘れると 1/10 の値に、シュウ酸の価数 2 を NaOH の計算で忘れると 2 倍・1/2 の値になる。",
      };
    },
    () => glassQuestion("水酸化ナトリウム水溶液"),
    () => titrSeigoQ(),
  ];
  return { title: "標準溶液を用いた中和滴定", lead, graphs: [], questions: pickQuestions(pool, 3) };
}

const titrationTable = {
  id: "titration-table",
  name: "中和滴定：測定値の表と器具",
  gen() {
    const setup = pick(["vinegar", "vinegar", "standard", "sulfuric", "ammonia"]);
    if (setup === "standard") return genStandard();
    const t = T1[setup];
    const dil = pick([
      { take: 10.0, flask: 100 },
      { take: 20.0, flask: 200 },
      { take: 10.0, flask: 200 },
      { take: 20.0, flask: 100 },
      { take: 10.0, flask: 250 },
      { take: 25.0, flask: 250 },
    ]);
    const F = dil.flask / dil.take;
    const Va = pick([10.0, 20.0]);
    const cb = pick([0.1, 0.05, 0.08, 0.12, 0.105, 0.2]);
    const Vavg = r2((t.val * (rnd(t.lo, t.hi) / F) * Va) / cb);
    need(Vavg >= 6 && Vavg <= 24);
    const cdil = (cb * Vavg) / (t.val * Va);
    const cOrig = cdil * F;
    const pct = ((cOrig * t.M) / (1000 * t.dens)) * 100;
    const bt = buret(Vavg);
    const other = t.ab === "酸" ? "塩基" : "酸";
    // 会話文の場面：うすめ方・滴下する液の濃度は先生と生徒の会話の中にある
    const talk = Math.random() < 0.3;
    const ops = talk
      ? `先生：「滴定に使う${t.tit}の量がちょうどよくなるように、まず${t.sample}をうすめよう。操作1として、${t.sample} ${s3(dil.take)} mL をホールピペットではかり取り、${dil.flask} mL のメスフラスコに入れて標線まで純水を加えよう。」
生徒：「操作2では、操作1の水溶液 ${s3(Va)} mL をホールピペットでコニカルビーカーにとって、指示薬を数滴加えてから、${s3(cb)} mol/L の${t.tit}をビュレットから滴下するんですね。」
先生：「そうだね。3回行って、ビュレットの目盛りを表にまとめよう。」`
      : `操作1　${t.sample} ${s3(dil.take)} mL をホールピペットではかり取って ${dil.flask} mL のメスフラスコに入れ、標線まで純水を加えてよく混ぜた。
操作2　操作1の水溶液 ${s3(Va)} mL をホールピペットでコニカルビーカーにとり、指示薬を数滴加えたのち、${s3(cb)} mol/L の${t.tit}をビュレットから滴下した。この操作を3回行った結果を表に示す。`;
    const lead = `${t.sample}に含まれる${t.solute}の濃度を調べるため、${talk ? "先生と生徒が次のような会話をしながら実験を行った" : "次の実験を行った"}。

${ops}

${bt.table}

${bt.note}
${t.sample}中の${t.ab}は${t.solute}だけとし、${t.sample}の密度は ${t.densS} g/cm^{3}、${t.f} の分子量は ${t.M} とする。`;
    const pool = [
      () => titreQuestion(bt, Vavg, t.tit),
      () => {
        const a = answer(cOrig, { unit: "mol/L" });
        return {
          prompt: `うすめる前の${t.sample}に含まれる${t.solute}のモル濃度は何 mol/L か。`,
          ...a,
          steps: [
            `${t.f} は${t.val}価の${t.ab}、${t.tf} は1価の${other}。（${t.ab}の価数）×（物質量）＝（${other}の価数）×（物質量）`,
            `${t.val === 1 ? "" : `${t.val} × `}c × ${s3(Va)} mL ＝ 1 × ${s3(cb)} mol/L × ${d2(Vavg)} mL → c ＝ ${s3(cdil)} mol/L（うすめた後）`,
            `もとの${t.sample}は ${F} 倍の濃さ：${s3(cdil)} × ${F} ＝ ${eq(cOrig, a)} mol/L`,
          ],
          explanation: `滴定でわかるのは、操作1でうすめた後の濃度。${F}倍にうすめたので、最後に${F}倍する。${t.val === 2 ? "硫酸は2価の酸なので、価数をかけ忘れると2倍の値になる。" : "平均の滴下量には、問題のあった回を入れない。"}`,
        };
      },
      () => {
        const q = numChoices(pct, [pct / F, pct * 10, pct / 10, pct * 2, pct / 2], f2, "％");
        return {
          prompt: `うすめる前の${t.sample}に含まれる${t.solute}の質量パーセント濃度は何％か。最も適当なものを選べ。`,
          ...q,
          steps: [
            `滴定から：${t.val === 1 ? "" : `${t.val} × `}c × ${s3(Va)} ＝ ${s3(cb)} × ${d2(Vavg)} → c ＝ ${s3(cdil)} mol/L、もとの${t.sample}は ${F} 倍で ${s3(cOrig)} mol/L`,
            `${t.sample} 1 L（1000 cm^{3}）の質量 ＝ 1000 × ${t.densS} ＝ ${clean(1000 * t.dens)} g`,
            `含まれる ${t.f}：${s3(cOrig)} mol × ${t.M} g/mol ＝ ${s3(cOrig * t.M)} g`,
            `${s3(cOrig * t.M)} ÷ ${clean(1000 * t.dens)} × 100 ＝ ${f2(pct)} ％`,
          ],
          explanation: `溶液 1 L で考えると、モル濃度から溶質の質量が出る。うすめた倍率（${F}倍）をかけ忘れると 1/${F} に、溶液 1 L を 100 g と考えると 10 倍になる。${t.val === 2 ? "価数の扱いを誤ると 2 倍や 1/2 になる。" : ""}`,
        };
      },
      {
        prompt: "操作2で用いる指示薬と、その理由の組合せとして最も適当なものを選べ。",
        ...indicatorReason(t.kind),
        steps: [
          t.kind === "WA"
            ? "酢酸は弱酸、NaOH は強塩基 → 中和点の水溶液（CH_{3}COONa）は弱い塩基性"
            : t.kind === "WB"
              ? "アンモニアは弱塩基、HCl は強酸 → 中和点の水溶液（NH_{4}Cl）は弱い酸性"
              : "硫酸も NaOH も強い → 中和点はほぼ中性で、その前後で pH が約 3〜11 まで一気に変わる",
          t.kind === "WA"
            ? "変色域が塩基性側のフェノールフタレインを使う"
            : t.kind === "WB"
              ? "変色域が酸性側のメチルオレンジを使う"
              : "メチルオレンジもフェノールフタレインも、急な変化の範囲で色が変わる",
        ],
        explanation:
          "指示薬は、中和点付近の急な pH 変化の範囲に変色域があるものを選ぶ。弱酸・弱塩基がからむときは、中和点が中性からずれる向きに注意する。",
      },
      () => glassQuestion(t.tit),
      () => effectQuestion(t),
      () => titrSeigoQ(),
    ];
    const title = { vinegar: "食酢中の酢酸の定量", sulfuric: "希硫酸の濃度の決定", ammonia: "アンモニア水の濃度の決定" }[setup];
    return { title, lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

// ---------- 2. 滴定曲線の読み取り ----------
const T2 = {
  hcl: {
    name: "塩酸",
    f: "HCl",
    M: 36.5,
    val: 1,
    kind: "SA",
    ana: (n) => ({ cl: n }),
    tit: "水酸化ナトリウム水溶液",
    titc: (c) => ({ na: c }),
    contrast: "ac",
    swap: "ac",
    salt: "NaCl",
    ab: "酸",
  },
  ac: {
    name: "酢酸水溶液",
    f: "CH_{3}COOH",
    M: 60,
    val: 1,
    kind: "WA",
    ana: (n) => ({ ac: n }),
    tit: "水酸化ナトリウム水溶液",
    titc: (c) => ({ na: c }),
    contrast: "hcl",
    swap: "hcl",
    salt: "CH_{3}COONa",
    ab: "酸",
  },
  h2so4: {
    name: "希硫酸",
    f: "H_{2}SO_{4}",
    M: 98,
    val: 2,
    kind: "SA",
    ana: (n) => ({ so4: n }),
    tit: "水酸化ナトリウム水溶液",
    titc: (c) => ({ na: c }),
    contrast: "ac",
    swap: "hcl",
    salt: "Na_{2}SO_{4}",
    ab: "酸",
  },
  nh3: {
    name: "アンモニア水",
    f: "NH_{3}",
    M: 17,
    val: 1,
    kind: "WB",
    ana: (n) => ({ nh3: n }),
    tit: "塩酸",
    titc: (c) => ({ cl: c }),
    contrast: "naoh",
    swap: "naoh",
    salt: "NH_{4}Cl",
    ab: "塩基",
  },
  naoh: {
    name: "水酸化ナトリウム水溶液",
    f: "NaOH",
    M: 40,
    val: 1,
    kind: "SB",
    ana: (n) => ({ na: n }),
    tit: "塩酸",
    titc: (c) => ({ cl: c }),
    contrast: "nh3",
    swap: "nh3",
    salt: "NaCl",
    ab: "塩基",
  },
};
// key の物質を、中和点が Veq（mL）になる濃度にして描いた曲線
function curveFor(key, Veq, V0, ct, xmax, n = 60) {
  const T = T2[key];
  const ca = (ct * Veq) / (T.val * V0);
  return curve(T.ana((ca * V0) / 1000), V0, T.titc(ct), xmax, [Veq], n);
}

const titrationCurve = {
  id: "titration-curve",
  name: "滴定曲線の読み取り",
  gen() {
    const key = pick(["hcl", "ac", "ac", "h2so4", "nh3", "naoh"]);
    const T = T2[key];
    const hidden = key !== "h2so4" && Math.random() < 0.4;
    const ct = pick([0.1, 0.2, 0.05, 0.1, 0.15]);
    const V0 = pick([10.0, 20.0, 25.0]);
    const Veq = pick([10, 12, 15, 16, 20, 25]);
    const ca = clean((ct * Veq) / (T.val * V0));
    need(ca >= 0.025 && ca <= 0.3 && fits3(ca));
    const xmax = 2 * Veq;
    const xstep = Veq % 5 === 0 ? 5 : 4;
    const anaName = hidden ? (T.ab === "酸" ? "ある1価の酸 HA の水溶液" : "ある1価の塩基 B の水溶液") : T.name;
    const pts = curve(T.ana((ca * V0) / 1000), V0, T.titc(ct), xmax, [Veq], 120);
    const pAt = (v) => pHat(T.ana((ca * V0) / 1000), V0, T.titc(ct), v);
    const lead = `濃度のわからない${anaName} ${s3(V0)} mL をコニカルビーカーにとり、${s3(ct)} mol/L の${T.tit}をビュレットから少しずつ加えながら、pH メーターで pH を測定した。図は、加えた${T.tit}の体積（滴下量）と pH の関係を示したものである。
${IND_NOTE}${hidden ? "" : `${T.f} の${T.f === "NaOH" ? "式量" : "分子量"}は ${T.M} とする。`}`;
    const graph = {
      id: "g1",
      title: `図　${T.tit}の滴下量と pH`,
      kind: "line",
      x: { label: `${T.tit}の滴下量（mL）`, min: 0, max: xmax, step: xstep },
      y: pHaxis,
      series: [{ name: "pH", legend: false, marker: "none", style: "solid", points: pts }],
    };
    const jumpLo = pAt(Veq - 0.2).toFixed(1);
    const jumpHi = pAt(Veq + 0.2).toFixed(1);
    const [jA, jB] = [jumpLo, jumpHi];
    const titF = T.ab === "酸" ? "NaOH" : "HCl";
    const pool = [
      () => {
        const a = answer(ca, { unit: "mol/L" });
        return {
          prompt: `${hidden ? "この水溶液" : T.name}のモル濃度は何 mol/L か。`,
          ...a,
          steps: [
            `pH が急に変化するところが中和点 → 図から滴下量 ${Veq} mL`,
            `${T.val === 2 ? "硫酸は2価：2 × " : ""}c × ${s3(V0)} mL ＝ ${s3(ct)} mol/L × ${Veq} mL`,
            `c ＝ ${eq(ca, a)} mol/L`,
          ],
          explanation: `中和点は pH が垂直に近く変化する部分の中央。${T.val === 2 ? "硫酸は2価の酸なので、価数をかけ忘れると2倍の値になる。" : "中和点の pH が 7 でなくても、中和の量の関係（価数 × 物質量が等しい）は同じように成り立つ。"}`,
        };
      },
      () => {
        const ok = T.kind === "WA" ? "フェノールフタレインだけが適する" : T.kind === "WB" ? "メチルオレンジだけが適する" : "どちらも適する";
        const all = ["フェノールフタレインだけが適する", "メチルオレンジだけが適する", "どちらも適する", "どちらも適さない"];
        return {
          prompt: "この滴定の終点を知るための指示薬として、メチルオレンジとフェノールフタレインのどちらが適するか。最も適当なものを選べ。",
          ...textChoices(
            ok,
            all.filter((x) => x !== ok),
          ),
          steps: [
            `図から、中和点付近で pH は約 ${jA} から ${jB} まで急に変化している`,
            T.kind === "WA"
              ? "この範囲に入るのはフェノールフタレインの変色域（8.0〜9.8）だけ。メチルオレンジ（3.1〜4.4）は中和点よりずっと前に色が変わる"
              : T.kind === "WB"
                ? "この範囲に入るのはメチルオレンジの変色域（3.1〜4.4）だけ。フェノールフタレイン（8.0〜9.8）は中和点よりずっと前に色が変わる"
                : "メチルオレンジ（3.1〜4.4）もフェノールフタレイン（8.0〜9.8）も、この範囲の中に変色域がある",
          ],
          explanation:
            "変色域が、中和点付近で pH が急に変わる範囲に入っている指示薬なら、1滴の差で色が変わり、終点を正しく知ることができる。",
        };
      },
      () => {
        need(hidden);
        const isA = T.ab === "酸";
        const c = isA
          ? {
              SA: "強酸：中和点の pH がほぼ 7 で、中和点付近の急な変化が酸性側から塩基性側まで広くわたっているから",
              WA: "弱酸：中和点の pH が 7 より大きく、中和点付近の急な変化が塩基性側だけで起きているから",
            }
          : {
              SB: "強塩基：中和点の pH がほぼ 7 で、中和点付近の急な変化が塩基性側から酸性側まで広くわたっているから",
              WB: "弱塩基：中和点の pH が 7 より小さく、中和点付近の急な変化が酸性側だけで起きているから",
            };
        const extra = isA
          ? [
              "強酸：中和点の pH が 7 より大きいから",
              "弱酸：中和点の pH がほぼ 7 だから",
              "弱酸：中和点までに加えた水溶液の体積が大きいから",
              "強酸：滴定前の pH が 7 より小さいから",
            ]
          : [
              "強塩基：中和点の pH が 7 より小さいから",
              "弱塩基：中和点の pH がほぼ 7 だから",
              "弱塩基：中和点までに加えた水溶液の体積が大きいから",
              "強塩基：滴定前の pH が 7 より大きいから",
            ];
        const ok = c[T.kind];
        const wrongs = [...Object.values(c).filter((x) => x !== ok), ...extra];
        return {
          prompt: `この${isA ? "酸 HA は強酸か弱酸か" : "塩基 B は強塩基か弱塩基か"}。判断とその根拠の組合せとして最も適当なものを選べ。`,
          ...textChoices(ok, wrongs),
          steps: [
            `図の中和点（${Veq} mL）の pH は約 ${pAt(Veq).toFixed(1)}`,
            T.kind === "SA" || T.kind === "SB"
              ? `中和点がほぼ中性 → 生じる塩が中性 → 強${isA ? "酸" : "塩基"}と強${isA ? "塩基" : "酸"}の組合せ`
              : `中和点が${isA ? "塩基性" : "酸性"}側にずれる → 弱${isA ? "酸" : "塩基"}を強${isA ? "塩基" : "酸"}で滴定した`,
          ],
          explanation: `中和点までの体積は${isA ? "酸" : "塩基"}の物質量で決まり、強弱では決まらない。「滴定前の pH が${isA ? "7 より小さい" : "7 より大きい"}」はどちらの場合も成り立つので根拠にならない。`,
        };
      },
      () => {
        need(!hidden);
        const neutral = T.kind === "SA" || T.kind === "SB";
        const nature = neutral ? "ほぼ中性" : T.kind === "WA" ? "弱い塩基性" : "弱い酸性";
        const ok = `中和点では ${T.salt} の水溶液となり、${nature}を示す。`;
        const wrongs = [
          ...["ほぼ中性", "弱い塩基性", "弱い酸性"]
            .filter((x) => x !== nature)
            .map((x) => `中和点では ${T.salt} の水溶液となり、${x}を示す。`),
          `中和点では${T.ab}と${T.ab === "酸" ? "塩基" : "酸"}の物質量の関係がちょうどつり合うので、どんな組合せでも水溶液は中性を示す。`,
          `中和点では未反応の ${T.f} が多く残るので、${T.ab === "酸" ? "酸性" : "塩基性"}を示す。`,
        ];
        return {
          prompt: "図の中和点における水溶液について述べた文として最も適当なものを選べ。",
          ...textChoices(ok, wrongs),
          steps: [
            `図の中和点（${Veq} mL）の pH は約 ${pAt(Veq).toFixed(1)}`,
            `${T.f} と ${titF} の中和で生じる塩は ${T.salt}。${neutral ? "強酸と強塩基からできた塩の水溶液はほぼ中性" : T.kind === "WA" ? "弱酸と強塩基からできた塩の水溶液は弱い塩基性" : "弱塩基と強酸からできた塩の水溶液は弱い酸性"}`,
          ],
          explanation:
            "「中和点」は酸と塩基が過不足なく反応した点で、中性になる点ではない。中和点の pH は、生じた塩の水溶液の性質で決まる。",
        };
      },
      () => {
        const ch = pick(hidden ? ["dbl", "dil", "vol"] : ["dbl", "dil", "vol", "swap", "swap"]);
        let cKey = key;
        let VeqC = Veq;
        let text;
        if (ch === "dbl") {
          text = `滴下する${T.tit}の濃度を 2 倍の ${s3(ct * 2)} mol/L にした`;
          VeqC = Veq / 2;
        } else if (ch === "dil") {
          text = `${anaName}を純水で正確に 2 倍にうすめ、その ${s3(V0)} mL を滴定した`;
          VeqC = Veq / 2;
        } else if (ch === "vol") {
          text = `${anaName}を 2 倍の ${s3(V0 * 2)} mL とって滴定した`;
          VeqC = Veq * 2;
        } else {
          cKey = T.swap;
          text = `${T.name}のかわりに、同じモル濃度の${T2[cKey].name} ${s3(V0)} mL を滴定した`;
          VeqC = (T2[cKey].val * ca * V0) / ct;
        }
        const ctC = ch === "dbl" ? ct * 2 : ct;
        const V0C = ch === "vol" ? V0 * 2 : V0;
        const mults = VeqC >= 2 * Veq - 1e-9 ? [0.5, 0.25] : [2, 0.5];
        const cands = shuffle([
          [cKey, VeqC * mults[0]],
          [cKey, VeqC * mults[1]],
          [T2[cKey].contrast, VeqC],
          [key, Veq],
          [T2[cKey].contrast, VeqC * mults[0]],
        ]);
        const sig = (k, v) => `${T2[k].kind}-${clean(v)}`;
        const seen = new Set([sig(cKey, VeqC)]);
        const wrong = [];
        for (const [k, v] of cands) {
          if (seen.has(sig(k, v)) || v < 2.5) continue;
          seen.add(sig(k, v));
          wrong.push([k, v]);
          if (wrong.length === 3) break;
        }
        need(wrong.length === 3);
        const maxV = Math.max(VeqC, ...wrong.map((w) => w[1]));
        const step = Math.max(2, Math.ceil((maxV * 1.3) / 5));
        const mx = step * 5;
        const xs = { label: "滴下量（mL）", min: 0, max: mx, step };
        const ys = { label: "pH", min: 0, max: 14, step: 2 };
        const okSpec = mini(
          xs,
          ys,
          curve(T2[cKey].ana((ca * (ch === "dil" ? 0.5 : 1) * V0C) / 1000), V0C, T2[cKey].titc(ctC), mx, [VeqC], 60),
        );
        const wrongSpecs = wrong.map(([k, v]) => mini(xs, ys, curveFor(k, v, V0, ct, mx)));
        return {
          prompt: `この実験で、${text}とする。得られる滴定曲線として最も適当なものを選べ。ただし、横軸の目盛りは図と異なる。`,
          ...graphChoices(okSpec, wrongSpecs),
          steps: [
            `中和点の滴下量：${ch === "dbl" ? `滴下する液が2倍の濃さ → 半分の ${clean(VeqC)} mL` : ch === "dil" ? `酸・塩基の物質量が半分 → ${clean(VeqC)} mL` : ch === "vol" ? `物質量が2倍 → ${clean(VeqC)} mL` : `${T2[cKey].f} は${T2[cKey].val}価なので ${clean(VeqC)} mL`}`,
            `曲線の形：${T2[cKey].kind === "WA" ? "弱酸なので、はじめの pH が高めで、中和点が塩基性側" : T2[cKey].kind === "WB" ? "弱塩基なので、はじめの pH が低めで、中和点が酸性側" : T2[cKey].kind === "SA" ? "強酸なので、はじめの pH が低く、中和点の前後で酸性から塩基性まで大きく変化" : "強塩基なので、はじめの pH が高く、中和点の前後で塩基性から酸性まで大きく変化"}`,
          ],
          explanation:
            "グラフを選ぶときは、①中和点の滴下量（物質量と価数で決まる）と、②曲線の形（酸・塩基の強さで決まる）を分けて考える。うすめても物質量が同じなら中和点は動かない、という点にも注意する。",
        };
      },
      () => {
        const ctN = pick([0.05, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25].filter((x) => x !== ct));
        const V2 = pick([5.0, 15.0, 25.0, 30.0].filter((x) => x !== V0));
        const v = (T.val * ca * V2) / ctN;
        need(v >= 4 && v <= 45);
        const a = answer(v, { dp: 1, unit: "mL" });
        return {
          prompt: `同じ${hidden ? "水溶液" : T.name} ${s3(V2)} mL を、${s3(ctN)} mol/L の${T.tit}で滴定すると、中和点までに何 mL を要するか。`,
          ...a,
          steps: [
            `図の中和点 ${Veq} mL から、${hidden ? "この水溶液" : T.name}の濃度 ＝ ${s3(ct)} × ${Veq} ÷ ${T.val === 2 ? "(2 × " : ""}${s3(V0)}${T.val === 2 ? ")" : ""} ＝ ${s3(ca)} mol/L`,
            `${T.val === 2 ? "2 × " : ""}${s3(ca)} mol/L × ${s3(V2)} mL ＝ ${s3(ctN)} mol/L × x mL`,
            `x ＝ ${eq(v, a)} mL`,
          ],
          explanation:
            "まず図から濃度を求め、新しい条件で中和の式を立て直す。体積と濃度の両方が変わっているので、比例だけで済ませようとすると間違えやすい。",
        };
      },
      () => {
        need(!hidden);
        const m = ca * 0.1 * T.M;
        const a = answer(m, { unit: "g" });
        return {
          prompt: `この${T.name} 100 mL に溶けている ${T.f} の質量は何 g か。`,
          ...a,
          steps: [
            `図の中和点 ${Veq} mL から濃度 ＝ ${s3(ca)} mol/L`,
            `100 mL 中の ${T.f}：${s3(ca)} × 0.100 ＝ ${s3(ca * 0.1)} mol`,
            `${s3(ca * 0.1)} mol × ${T.M} g/mol ＝ ${eq(m, a)} g`,
          ],
          explanation: "滴定曲線から濃度を読み取れば、質量など別の量も求められる。体積 mL を L に直すのを忘れないこと。",
        };
      },
      () => curveSeigoQ(T),
    ];
    return { title: "中和滴定の滴定曲線", lead, graphs: [graph], questions: pickQuestions(pool, 3) };
  },
};

// ---------- 3. 炭酸ナトリウムの二段階滴定 ----------
const carbonate = {
  id: "carbonate-two-step",
  name: "炭酸ナトリウムの二段階滴定",
  gen() {
    const setup = pick(["pure", "pure", "hydrate", "mixOH", "mixHCO3"]);
    const mode = pick(["graph", "text"]);
    const ct = pick([0.1, 0.2, 0.05]);
    const V0 = pick([10.0, 20.0]);
    let a = 0;
    let b;
    let d = 0;
    let x = 0;
    let w = 0;
    let u = 2;
    if (mode === "graph") {
      u = pick([2, 5]);
      const gb = u === 2 ? [4, 6, 8, 10] : [5, 10, 15];
      const gs = u === 2 ? [2, 4, 6] : [5, 10];
      b = pick(gb);
      if (setup === "mixOH") a = pick(gs);
      if (setup === "mixHCO3") d = pick(gs);
      need(a + 2 * b + d <= (u === 2 ? 22 : 40));
    } else {
      b = r2(rnd(5, 14));
      if (setup === "mixOH") a = r2(rnd(3, 10));
      if (setup === "mixHCO3") d = r2(rnd(3, 10));
    }
    if (setup === "mixOH" || setup === "mixHCO3") need(Math.abs(a + d - b) > 0.6);
    if (setup === "hydrate") {
      x = pick([10, 10, 7, 1]);
      const Mh = 106 + 18 * x;
      if (mode === "graph") {
        w = clean(((ct * b) / 1000) * (100 / V0) * Mh);
        need(fits3(w) && w < 10);
      } else {
        w = clean(Number(rnd(0.8, 4).toPrecision(3)));
        b = r2((w / Mh) * (V0 / 100) * (1000 / ct));
        need(b >= 5 && b <= 16);
      }
    }
    const V1 = r2(a + b);
    const Vp = r2(b + d);
    const V2 = r2(V1 + Vp);
    const nC = (ct * b) / 1000;
    const cC = nC / (V0 / 1000);
    need(cC >= 0.02 && cC <= 0.3);
    const nCO2 = (ct * Vp) / 1000;
    let xCalc = x;
    if (setup === "hydrate") {
      const nT = nC * (100 / V0);
      xCalc = (w / nT - 106) / 18;
      need(Math.abs(xCalc - x) < 0.3);
    }
    const what = {
      pure: `濃度のわからない炭酸ナトリウム Na_{2}CO_{3} 水溶液 ${s3(V0)} mL`,
      hydrate: `炭酸ナトリウムの結晶 Na_{2}CO_{3}・xH_{2}O ${s3(w)} g を純水に溶かして 100 mL とした水溶液のうち ${s3(V0)} mL`,
      mixOH: `水酸化ナトリウム水溶液を空気中に放置したところ、二酸化炭素を吸収して一部が炭酸ナトリウムに変化した。この水酸化ナトリウムと炭酸ナトリウムを含む水溶液 ${s3(V0)} mL`,
      mixHCO3: `炭酸ナトリウム Na_{2}CO_{3} と炭酸水素ナトリウム NaHCO_{3} を溶かした混合水溶液 ${s3(V0)} mL`,
    }[setup];
    const consts = setup === "hydrate" ? "Na_{2}CO_{3} の式量は 106、H_{2}O の分子量は 18 とする。" : "";
    let lead;
    let graphs = [];
    if (mode === "graph") {
      const xmax = Math.ceil((V2 * 1.25) / u) * u;
      const pts = curve({ na: 2 * nC + (ct * a) / 1000 + (ct * d) / 1000, co3: nC + (ct * d) / 1000 }, V0, { cl: ct }, xmax, [V1, V2], 120);
      lead = `${what} をコニカルビーカーにとり、${s3(ct)} mol/L の塩酸を少しずつ加えながら pH を測定したところ、図の滴定曲線が得られた。pH が急に変化するところが2か所あり、滴下量の少ない方から第1中和点、第2中和点とよぶ。
${IND_NOTE}発生した二酸化炭素はすべて水溶液から出ていくものとする。${consts}`;
      graphs = [
        {
          id: "g1",
          title: "図　塩酸の滴下量と pH",
          kind: "line",
          x: { label: "塩酸の滴下量（mL）", min: 0, max: xmax, step: u },
          y: pHaxis,
          series: [{ name: "pH", legend: false, marker: "none", style: "solid", points: pts }],
        },
      ];
    } else {
      lead = `${what} をコニカルビーカーにとり、指示薬 A を加えて ${s3(ct)} mol/L の塩酸をビュレットから滴下したところ、${d2(V1)} mL 加えたところで A の色が変化した（第1中和点）。続いて指示薬 B を加えて滴定を続けたところ、さらに ${d2(Vp)} mL 加えたところで B の色が変化した（第2中和点）。
指示薬 A、B は、メチルオレンジとフェノールフタレインのどちらかである。${IND_NOTE}発生した二酸化炭素はすべて水溶液から出ていくものとする。${consts}`;
    }
    const rd =
      mode === "graph"
        ? `図から、第1中和点 ${clean(V1)} mL、第2中和点 ${clean(V2)} mL（第1→第2 は ${clean(Vp)} mL）`
        : `第1中和点まで ${d2(V1)} mL、第1→第2中和点 ${d2(Vp)} mL`;
    const R1 = "第1段階：Na_{2}CO_{3} ＋ HCl → NaHCO_{3} ＋ NaCl";
    const R2 = "第2段階：NaHCO_{3} ＋ HCl → NaCl ＋ H_{2}O ＋ CO_{2}";
    const bNote = {
      pure: `Na_{2}CO_{3} の物質量 ＝ 第1段階の HCl ＝ ${s3(ct)} × ${clean(b)}/1000 ＝ ${s3(nC)} mol`,
      hydrate: `Na_{2}CO_{3} の物質量 ＝ 第1段階の HCl ＝ ${s3(ct)} × ${clean(b)}/1000 ＝ ${s3(nC)} mol`,
      mixOH: `第1段階は NaOH の中和と Na_{2}CO_{3}→NaHCO_{3}。第2段階は NaHCO_{3} だけ → Na_{2}CO_{3} ＝ 第2段階の HCl ＝ ${s3(ct)} × ${clean(Vp)}/1000 ＝ ${s3(nC)} mol`,
      mixHCO3: `第1段階は Na_{2}CO_{3}→NaHCO_{3} だけ → Na_{2}CO_{3} ＝ 第1段階の HCl ＝ ${s3(ct)} × ${clean(V1)}/1000 ＝ ${s3(nC)} mol`,
    }[setup];
    const pool = [
      {
        prompt:
          mode === "graph"
            ? "第1中和点と第2中和点を知るために用いる指示薬の組合せとして最も適当なものを選べ。"
            : "指示薬 A、B の組合せとして最も適当なものを選べ。",
        ...textChoices(
          mode === "graph" ? "第1中和点：フェノールフタレイン、第2中和点：メチルオレンジ" : "A：フェノールフタレイン、B：メチルオレンジ",
          mode === "graph"
            ? [
                "第1中和点：メチルオレンジ、第2中和点：フェノールフタレイン",
                "第1中和点：フェノールフタレイン、第2中和点：フェノールフタレイン",
                "第1中和点：メチルオレンジ、第2中和点：メチルオレンジ",
              ]
            : [
                "A：メチルオレンジ、B：フェノールフタレイン",
                "A：フェノールフタレイン、B：フェノールフタレイン",
                "A：メチルオレンジ、B：メチルオレンジ",
              ],
        ),
        steps: [
          "第1中和点の水溶液は NaHCO_{3}（と NaCl）で、pH は約 8〜9 の弱い塩基性 → フェノールフタレイン",
          "第2中和点の水溶液は CO_{2}（H_{2}CO_{3}）が溶けて pH 約 4 の弱い酸性 → メチルオレンジ",
        ],
        explanation:
          "2つの中和点の pH が大きく違うので、変色域の違う2つの指示薬を順に使い分ける。メチルオレンジを最初から入れると、第1中和点では色が変わらない。",
      },
      {
        prompt: "第1中和点で、水溶液中に溶けているおもな溶質の組合せとして最も適当なものを選べ。",
        ...textChoices("NaHCO_{3} と NaCl", [
          "Na_{2}CO_{3} と NaCl",
          "NaCl だけ",
          "NaCl と CO_{2}",
          "NaOH と NaCl",
          "Na_{2}CO_{3} と NaHCO_{3}",
        ]),
        steps: [
          R1 + (setup === "mixOH" ? "（NaOH ＋ HCl → NaCl ＋ H_{2}O も第1段階で終わる）" : ""),
          "第1中和点では、炭酸イオンはすべて HCO_{3}^{-} になっていて、CO_{2} はまだ出ていない",
        ],
        explanation:
          "CO_{3}^{2-} は H^{+} を2段階で受け取る。1段目で HCO_{3}^{-}、2段目で H_{2}CO_{3}（CO_{2} ＋ H_{2}O）になる。CO_{2} の発生は第2段階で起こる。",
      },
      () => {
        const ans = answer(cC, { unit: "mol/L" });
        return {
          prompt:
            setup === "hydrate"
              ? "この水溶液の Na_{2}CO_{3} のモル濃度は何 mol/L か。"
              : "はじめの水溶液に含まれる Na_{2}CO_{3} のモル濃度は何 mol/L か。",
          ...ans,
          steps: [rd, bNote, `${s3(nC)} mol ÷ ${s3(V0 / 1000)} L ＝ ${eq(cC, ans)} mol/L`],
          explanation:
            setup === "mixOH"
              ? "NaOH の中和は第1段階に含まれるので、第1段階の体積からは Na_{2}CO_{3} を出せない。第2段階は NaHCO_{3}（もとは Na_{2}CO_{3}）だけの反応である。"
              : setup === "mixHCO3"
                ? "はじめからある NaHCO_{3} は第2段階でだけ反応する。第1段階は Na_{2}CO_{3} だけなので、第1段階の体積から求める。"
                : "Na_{2}CO_{3} 1 mol は第1段階・第2段階でそれぞれ HCl 1 mol と反応する。第2中和点までの体積（2段階の合計）を使うと2倍の値になる。",
        };
      },
      () => {
        need(setup === "mixOH" || setup === "mixHCO3");
        const isOH = setup === "mixOH";
        const vol = isOH ? a : d;
        const c2 = (ct * vol) / 1000 / (V0 / 1000);
        const ans = answer(c2, { unit: "mol/L" });
        return {
          prompt: `はじめの水溶液に含まれる ${isOH ? "NaOH" : "NaHCO_{3}"} のモル濃度は何 mol/L か。`,
          ...ans,
          steps: isOH
            ? [
                rd,
                `第1段階 ＝ NaOH ＋ Na_{2}CO_{3}、第2段階 ＝ Na_{2}CO_{3} の分 → NaOH の分 ＝ ${clean(V1)} − ${clean(Vp)} ＝ ${clean(vol)} mL`,
                `NaOH ＝ ${s3(ct)} × ${clean(vol)}/1000 ＝ ${s3((ct * vol) / 1000)} mol → ÷ ${s3(V0 / 1000)} L ＝ ${eq(c2, ans)} mol/L`,
              ]
            : [
                rd,
                `第2段階 ＝ (Na_{2}CO_{3} からできた NaHCO_{3}) ＋ (はじめの NaHCO_{3}) → はじめの NaHCO_{3} の分 ＝ ${clean(Vp)} − ${clean(V1)} ＝ ${clean(vol)} mL`,
                `NaHCO_{3} ＝ ${s3(ct)} × ${clean(vol)}/1000 ＝ ${s3((ct * vol) / 1000)} mol → ÷ ${s3(V0 / 1000)} L ＝ ${eq(c2, ans)} mol/L`,
              ],
          explanation: isOH
            ? "NaOH は第1段階だけで反応し、Na_{2}CO_{3} は両方の段階で同じ量の HCl と反応する。その差が NaOH の分になる。"
            : "Na_{2}CO_{3} は両方の段階で同じ量の HCl と反応し、はじめの NaHCO_{3} は第2段階だけで反応する。第2段階の体積から第1段階の体積を引いた分が、はじめの NaHCO_{3}。",
        };
      },
      () => {
        need(setup === "hydrate");
        const ans = answer(xCalc, { dp: 0 });
        const nT = nC * (100 / V0);
        const Mcalc = w / nT;
        return {
          prompt: "結晶の式 Na_{2}CO_{3}・xH_{2}O の x はいくらか。",
          ...ans,
          steps: [
            rd,
            `${s3(V0)} mL 中の Na_{2}CO_{3} ＝ ${s3(nC)} mol → 100 mL 中 ＝ ${s3(nT)} mol（結晶 ${s3(w)} g の物質量）`,
            `式量 ＝ ${s3(w)} ÷ ${s3(nT)} ＝ ${s3(Mcalc)} → 106 ＋ 18x ＝ ${s3(Mcalc)} → x ＝ ${ans.display}`,
          ],
          explanation:
            "とり出したのは 100 mL のうち一部なので、結晶全体の物質量に直してから式量を求める。100/" +
            `${s3(V0)} 倍するのを忘れると、x が大きくずれる。`,
        };
      },
      () => {
        const V3 = pick([5.0, 15.0, 25.0, 30.0].filter((v) => v !== V0));
        const v = (V2 * V3) / V0;
        need(v <= 48 && v >= 4);
        const ans = answer(v, { dp: 1, unit: "mL" });
        return {
          prompt: `同じ水溶液 ${s3(V3)} mL を、メチルオレンジだけを指示薬として同じ塩酸で滴定すると、終点までに何 mL を要するか。`,
          ...ans,
          steps: [
            rd,
            "メチルオレンジだけなら、第1中和点では色が変わらず、第2中和点で色が変わる",
            `${s3(V0)} mL で ${clean(V2)} mL → ${s3(V3)} mL では ${clean(V2)} × ${s3(V3)}/${s3(V0)} ＝ ${eq(v, ans)} mL`,
          ],
          explanation:
            "メチルオレンジの変色域（3.1〜4.4）は第2中和点の pH に合っているので、2段階分の HCl をまとめて加えたところが終点になる。",
        };
      },
      () => {
        const vol = nCO2 * VM * 1000;
        const ans = answer(vol, { unit: "mL" });
        return {
          prompt: `第1中和点から第2中和点までの間に発生した二酸化炭素の体積は、${STD} で何 mL か。`,
          ...ans,
          steps: [
            rd,
            `${R2} → CO_{2} ＝ 第2段階の HCl ＝ ${s3(ct)} × ${clean(Vp)}/1000 ＝ ${s3(nCO2)} mol`,
            `${s3(nCO2)} mol × 22.4 × 10^{3} mL/mol ＝ ${eq(vol, ans)} mL`,
          ],
          explanation: "CO_{2} は第2段階だけで発生する。第2中和点までの合計の体積を使うと、CO_{2} を多く見積もってしまう。",
        };
      },
      () => {
        need(setup === "pure" || setup === "hydrate");
        const mx = Math.ceil((2 * b * 1.3) / 5) * 5;
        const xs = { label: "滴下量（mL）", min: 0, max: mx, step: mx / 5 };
        const ys = { label: "pH", min: 0, max: 14, step: 2 };
        const mk = (ana) => mini(xs, ys, curve(ana, V0, { cl: ct }, mx, [b, 2 * b], 60));
        return {
          prompt: `Na_{2}CO_{3} 水溶液のかわりに、同じモル濃度の炭酸水素ナトリウム NaHCO_{3} 水溶液 ${s3(V0)} mL を同じ塩酸で滴定すると、どのような滴定曲線になるか。最も適当なものを選べ。ただし、横軸の目盛りは図と異なる。`,
          ...graphChoices(mk({ na: nC, co3: nC }), [mk({ na: 2 * nC, co3: nC }), mk({ na: 2 * nC, co3: 2 * nC }), mk({ na: nC })]),
          steps: [
            "NaHCO_{3} は第2段階の反応（NaHCO_{3} ＋ HCl → NaCl ＋ H_{2}O ＋ CO_{2}）だけをする → pH の急な変化は1か所",
            `NaHCO_{3} の物質量は Na_{2}CO_{3} と同じ → その中和点は Na_{2}CO_{3} の第1中和点と同じ滴下量。はじめの pH は約 8 の弱い塩基性から始まる`,
          ],
          explanation:
            "Na_{2}CO_{3} の曲線の、第1中和点より後ろの部分と同じ形になる。中和に必要な HCl は、同じ物質量の Na_{2}CO_{3} の半分。",
        };
      },
      na2co3CoefQ,
      na2co3OxQ,
    ];
    return {
      title: setup === "mixOH" ? "二酸化炭素を吸収した水酸化ナトリウム水溶液の滴定" : "炭酸ナトリウムの二段階の中和",
      lead,
      graphs,
      questions: pickQuestions(pool, 3),
    };
  },
};

// ---------- 4. 逆滴定 ----------
const backTitration = {
  id: "back-titration",
  name: "逆滴定：アンモニア・炭酸カルシウムの定量",
  gen() {
    const setup = pick(["fert", "fert", "gas", "egg"]);
    const cb = pick([0.1, 0.2]);
    if (setup === "egg") return genEgg(cb);
    const salt = pick([
      { name: "硫酸アンモニウム", f: "(NH_{4})_{2}SO_{4}", M: 132, k: 2 },
      { name: "塩化アンモニウム", f: "NH_{4}Cl", M: 53.5, k: 1 },
    ]);
    const abs = pick([
      { name: "希硫酸", f: "H_{2}SO_{4}", val: 2, cs: [0.05, 0.1, 0.125] },
      { name: "塩酸", f: "HCl", val: 1, cs: [0.1, 0.2, 0.25] },
    ]);
    const ca = pick(abs.cs);
    const Va = pick([20.0, 25.0, 50.0]);
    const nH = (abs.val * ca * Va) / 1000;
    let w = 0;
    let nTrue;
    if (setup === "fert") {
      w = clean(Number(rnd(0.2, 0.7).toPrecision(3)));
      nTrue = ((w * rnd(0.86, 0.98)) / salt.M) * salt.k;
    } else {
      nTrue = rnd(0.002, 0.012);
    }
    need(nH > nTrue * 1.2);
    const Vb = r2(((nH - nTrue) / cb) * 1000);
    need(Vb >= 5 && Vb <= 30);
    const nNH3 = nH - (cb * Vb) / 1000;
    need(nNH3 >= 1e-3);
    const pur = setup === "fert" ? ((nNH3 / salt.k) * salt.M * 100) / w : 0;
    if (setup === "fert") need(pur > 80 && pur < 99.5);
    const Npct = setup === "fert" ? ((nNH3 * 14) / w) * 100 : 0;
    const lead =
      setup === "fert"
        ? `肥料に含まれる${salt.name} ${salt.f} の割合を調べるため、次の実験を行った。

操作1　肥料 ${s3(w)} g をフラスコに入れ、十分な量の濃い水酸化ナトリウム水溶液を加えて加熱し、発生したアンモニアをすべて ${s3(ca)} mol/L の${abs.name} ${s3(Va)} mL に吸収させた。
操作2　アンモニアを吸収させたあとの水溶液に指示薬を加え、${s3(cb)} mol/L の水酸化ナトリウム水溶液で滴定したところ、中和までに ${d2(Vb)} mL を要した。

肥料中の窒素はすべて ${salt.f} として含まれ、肥料中のほかの成分は酸や塩基と反応しないものとする。${salt.f} の式量は ${salt.M} とする。`
        : `塩化アンモニウムと水酸化カルシウムの混合物を加熱し、発生したアンモニアをすべて ${s3(ca)} mol/L の${abs.name} ${s3(Va)} mL に吸収させた。この水溶液に指示薬を加え、${s3(cb)} mol/L の水酸化ナトリウム水溶液で滴定したところ、中和までに ${d2(Vb)} mL を要した。水酸化カルシウムは十分な量があり、塩化アンモニウムはすべて反応したものとする。NH_{4}Cl の式量は 53.5 とする。`;
    const stepNH = [
      `酸の H^{+}：${abs.val === 2 ? "2 × " : ""}${s3(ca)} × ${s3(Va)}/1000 ＝ ${s3(nH)} mol（${abs.f} は${abs.val}価）`,
      `NaOH が中和した分：${s3(cb)} × ${d2(Vb)}/1000 ＝ ${s3((cb * Vb) / 1000)} mol`,
      `NH_{3} が中和した分 ＝ ${s3(nH)} − ${s3((cb * Vb) / 1000)} ＝ ${s3(nNH3)} mol`,
    ];
    const pool = [
      backCoefQ(setup, salt),
      () => {
        const ans = answer(nNH3, { unit: "mol" });
        return {
          prompt: "吸収されたアンモニアの物質量は何 mol か。",
          ...ans,
          steps: [...stepNH.slice(0, 2), `NH_{3}（1価の塩基）＝ ${s3(nH)} − ${s3((cb * Vb) / 1000)} ＝ ${eq(nNH3, ans)} mol`],
          explanation: `酸の H^{+} の物質量 ＝ NH_{3} の物質量 ＋ NaOH の物質量。${abs.val === 2 ? "硫酸は2価なので、H^{+} は硫酸の物質量の2倍。これを忘れると答えが負になったり小さくなったりする。" : "吸収に使った酸のうち、NH_{3} と反応しなかった残りを NaOH で測っている。"}`,
        };
      },
      () => {
        need(setup === "fert");
        const ans = answer(pur, { unit: "％" });
        return {
          prompt: `肥料に含まれる ${salt.f} の質量の割合は何％か。`,
          ...ans,
          steps: [
            ...stepNH,
            `${salt.f} 1 mol から NH_{3} ${salt.k} mol → ${salt.f} ＝ ${s3(nNH3 / salt.k)} mol ＝ ${s3((nNH3 / salt.k) * salt.M)} g`,
            `${s3((nNH3 / salt.k) * salt.M)} ÷ ${s3(w)} × 100 ＝ ${eq(pur, ans)} ％`,
          ],
          explanation:
            salt.k === 2
              ? "(NH_{4})_{2}SO_{4} 1 mol からは NH_{3} が 2 mol 発生する。2 で割るのを忘れると割合が2倍になり、100％をこえてしまう。"
              : "NH_{4}Cl 1 mol から NH_{3} 1 mol が発生する。",
        };
      },
      () => {
        need(setup === "fert");
        const nWrongVal = abs.val === 2 ? (ca * Va) / 1000 - (cb * Vb) / 1000 : (2 * ca * Va) / 1000 - (cb * Vb) / 1000;
        const wr = [((nWrongVal * 14) / w) * 100, ((nNH3 * 17) / w) * 100, Npct * 2, Npct / 2, ((cb * Vb * 14) / 1000 / w) * 100].filter(
          (v) => v > 0 && v < 100,
        );
        const q = numChoices(Npct, wr, f2, "％");
        return {
          prompt: "肥料に含まれる窒素の質量の割合は何％か。最も適当なものを選べ。",
          ...q,
          steps: [
            ...stepNH,
            `窒素原子 N の物質量 ＝ NH_{3} と同じ ${s3(nNH3)} mol → ${s3(nNH3)} × 14 ＝ ${s3(nNH3 * 14)} g`,
            `${s3(nNH3 * 14)} ÷ ${s3(w)} × 100 ＝ ${f2(Npct)} ％`,
          ],
          explanation:
            "NH_{3} 1 分子に N 原子は1個。窒素の質量はモル質量 14 g/mol で計算する（17 を使うのはアンモニアの質量）。滴定に使った NaOH の量をそのまま NH_{3} としてしまう間違いにも注意。",
        };
      },
      () => {
        need(setup === "gas");
        const vol = nNH3 * VM * 1000;
        const ans = answer(vol, { unit: "mL" });
        return {
          prompt: `発生したアンモニアの体積は、${STD} で何 mL か。`,
          ...ans,
          steps: [...stepNH, `${s3(nNH3)} mol × 22.4 × 10^{3} mL/mol ＝ ${eq(vol, ans)} mL`],
          explanation: "逆滴定で NH_{3} の物質量を求めてから、気体の体積に直す。",
        };
      },
      () => {
        need(setup === "gas");
        const m = nNH3 * 53.5;
        const ans = answer(m, { unit: "g" });
        return {
          prompt: "反応した塩化アンモニウムの質量は何 g か。",
          ...ans,
          steps: [
            ...stepNH,
            "2NH_{4}Cl ＋ Ca(OH)_{2} → CaCl_{2} ＋ 2H_{2}O ＋ 2NH_{3} → NH_{4}Cl と NH_{3} は同じ物質量",
            `${s3(nNH3)} mol × 53.5 g/mol ＝ ${eq(m, ans)} g`,
          ],
          explanation: "反応式の係数から、NH_{4}Cl と NH_{3} は 1 : 1。Ca(OH)_{2} の係数 1 につられて半分にしないこと。",
        };
      },
      {
        prompt: "この実験で、アンモニアを直接滴定せずに逆滴定を行う理由として最も適当なものを選べ。",
        ...textChoices(
          "アンモニアは気体として発生するので、逃がさずに集めて直接滴定するのが難しい。そこで過剰の酸に完全に吸収させ、残った酸の量から求めるため",
          [
            "アンモニアは強塩基なので、直接滴定すると中和点の pH の変化が急すぎて終点がわからないため",
            "アンモニアは水に溶けにくいので、酸に吸収させないと水溶液にできないため",
            "残った酸を滴定すれば、指示薬を使わなくても終点がわかるため",
            "アンモニアと酸の反応は遅いので、過剰の酸で反応を速める必要があるため",
          ],
        ),
        steps: [
          "NH_{3} は気体 → そのまま水に集めると一部が逃げるおそれがある",
          "量がはっきりわかっている過剰の酸に全部吸収させる → 残った酸を NaOH で測れば、差から NH_{3} がわかる",
        ],
        explanation:
          "アンモニアは弱塩基で、水にきわめてよく溶ける。逆滴定は「直接はかりにくい物質を、わかっている量の試薬と反応させ、余りを測る」方法。",
      },
      {
        prompt:
          "アンモニアを吸収させたあとの水溶液を水酸化ナトリウム水溶液で滴定するときに用いる指示薬と、その理由の組合せとして最も適当なものを選べ。",
        ...textChoices("メチルオレンジ：中和点の水溶液には NH_{4}^{+} を含む塩が溶けていて、弱い酸性を示すから", [
          "フェノールフタレイン：滴下する水酸化ナトリウムは強塩基なので、変色域が塩基性側の指示薬を使うから",
          "どちらでもよい：残った酸（強酸）を強塩基で滴定するので、中和点の前後で pH が大きく変化するから",
          "フェノールフタレイン：中和点では水酸化ナトリウムが過剰になり、塩基性を示すから",
          "メチルオレンジ：アンモニアは気体なので、気体が溶けた水溶液には変色域が酸性側の指示薬を使うから",
        ]),
        steps: [
          "吸収液の中には、残った酸のほかに NH_{4}^{+}（NH_{3} と酸から生じた塩）が溶けている",
          "塩基性になるまで NaOH を加えると、NH_{4}^{+} も NaOH と反応してしまう → 弱い酸性のうちに色が変わるメチルオレンジを使う",
        ],
        explanation:
          "残った酸だけを測りたいので、NH_{4}^{+} が反応し始める前（弱酸性）に終点を決める。フェノールフタレインを使うと滴下量が多くなり、NH_{3} を少なく見積もってしまう。",
      },
      () => {
        const L = {
          B1: { dir: "big", text: "大きくなる：逆滴定に要する水酸化ナトリウム水溶液が少なくなるから" },
          B2: { dir: "big", text: "大きくなる：逆滴定に要する水酸化ナトリウム水溶液が多くなるから" },
          S1: { dir: "small", text: "小さくなる：逆滴定に要する水酸化ナトリウム水溶液が多くなるから" },
          S2: { dir: "small", text: "小さくなる：逆滴定に要する水酸化ナトリウム水溶液が少なくなるから" },
          N1: { dir: "none", text: "変わらない：逆滴定に要する水酸化ナトリウム水溶液の量は変わらないから" },
        };
        const cs = pick([
          {
            what: "発生したアンモニアの一部が、酸に吸収されずに逃げた",
            ok: "S1",
            why: "NH_{3} に中和される酸が減り、残る酸が多くなる → NaOH の滴下量が多くなる",
          },
          {
            what: "逆滴定で、水酸化ナトリウム水溶液を終点を過ぎて加えてしまった",
            ok: "S1",
            why: "NaOH の滴下量が実際に必要な量より多くなる → 残っていた酸を多く見積もる",
          },
          {
            what: `吸収に用いる${abs.name}をはかり取るホールピペットが、純水でぬれていた`,
            ok: "B1",
            why: "実際に入った酸は計算に使う量より少ない → 残る酸が少なく、NaOH の滴下量が少なくなる",
          },
          {
            what: `${abs.name}を入れる容器が、純水でぬれていた`,
            ok: "N1",
            why: "容器の水は酸の物質量を変えない → NaOH の滴下量は変わらない",
          },
        ]);
        const target = setup === "fert" ? `${salt.f} の割合` : "アンモニアの物質量";
        return {
          prompt: `この実験で、${cs.what}とする。求めた${target}は、正しく操作した場合と比べてどうなるか。最も適当なものを選べ。`,
          ...textChoices(
            L[cs.ok].text,
            Object.entries(L)
              .filter(([k]) => k !== cs.ok)
              .map(([, o]) => o.text),
          ),
          steps: [
            "求める NH_{3} ＝ （酸の H^{+}）−（NaOH）。NaOH の滴下量が増えるほど、NH_{3} は少なく求まる",
            cs.why,
            `→ ${L[cs.ok].text.split("：")[0]}`,
          ],
          explanation: "逆滴定では、滴下量が多いほど「NH_{3} が少なかった」と判断する。直接滴定とは向きが逆になるので注意する。",
        };
      },
      () => backSeigoQ(setup),
    ];
    return {
      title: setup === "fert" ? "肥料中の窒素の定量（逆滴定）" : "発生したアンモニアの定量（逆滴定）",
      lead,
      graphs: [],
      questions: pickQuestions(pool, 3),
    };
  },
};

function genEgg(cb0) {
  const src = pick([
    { name: "卵の殻", prep: "卵の殻を洗って乾かし、細かくくだいた。" },
    { name: "貝殻", prep: "貝殻を洗って乾かし、細かくくだいた。" },
    { name: "石灰石", prep: "石灰石を細かくくだいた。" },
  ]);
  const w = clean(Number(rnd(0.25, 0.6).toPrecision(3)));
  const p = rnd(0.88, 0.97);
  const nC0 = (w * p) / 100;
  const ca = pick([0.5, 1.0]);
  const Va = pick([20.0, 25.0, 30.0]);
  const nH = (ca * Va) / 1000;
  need(nH > 2 * nC0 * 1.15);
  const cb = pick([cb0, 0.5, 0.25]);
  const Vb = r2(((nH - 2 * nC0) / cb) * 1000);
  need(Vb >= 5 && Vb <= 30);
  const nNa = (cb * Vb) / 1000;
  const nC = (nH - nNa) / 2;
  const pur = ((nC * 100) / w) * 100;
  need(pur > 80 && pur < 99.5);
  const lead = `${src.name}に含まれる炭酸カルシウム CaCO_{3} の割合を調べるため、次の実験を行った。

操作1　${src.prep}その ${s3(w)} g に ${s3(ca)} mol/L の塩酸 ${s3(Va)} mL を加え、気体が発生しなくなるまで完全に反応させた。
操作2　水溶液を加熱して溶けている二酸化炭素を追い出し、冷えてからフェノールフタレインを加え、${s3(cb)} mol/L の水酸化ナトリウム水溶液で滴定したところ、中和までに ${d2(Vb)} mL を要した。

${src.name}に含まれる CaCO_{3} 以外の成分は、酸や塩基と反応しないものとする。CaCO_{3} の式量は 100 とする。`;
  const st = [
    `塩酸の HCl：${s3(ca)} × ${s3(Va)}/1000 ＝ ${s3(nH)} mol、残った HCl ＝ NaOH ＝ ${s3(cb)} × ${d2(Vb)}/1000 ＝ ${s3(nNa)} mol`,
    `CaCO_{3} ＋ 2HCl → CaCl_{2} ＋ H_{2}O ＋ CO_{2} → CaCO_{3} ＝ (${s3(nH)} − ${s3(nNa)}) ÷ 2 ＝ ${s3(nC)} mol`,
  ];
  const pool = [
    backCoefQ("egg"),
    () => {
      const ans = answer(nH - nNa, { unit: "mol" });
      return {
        prompt: "CaCO_{3} と反応した HCl の物質量は何 mol か。",
        ...ans,
        steps: [
          `塩酸の HCl：${s3(ca)} × ${s3(Va)}/1000 ＝ ${s3(nH)} mol`,
          `残った HCl ＝ NaOH ＝ ${s3(cb)} × ${d2(Vb)}/1000 ＝ ${s3(nNa)} mol`,
          `反応した HCl ＝ ${s3(nH)} − ${s3(nNa)} ＝ ${eq(nH - nNa, ans)} mol`,
        ],
        explanation: "加えた HCl のうち、CaCO_{3} と反応しなかった残りを NaOH で滴定している。差が CaCO_{3} と反応した分。",
      };
    },
    () => {
      const ans = answer(pur, { unit: "％" });
      return {
        prompt: `${src.name}に含まれる CaCO_{3} の質量の割合は何％か。`,
        ...ans,
        steps: [...st, `${s3(nC)} × 100 ＝ ${s3(nC * 100)} g → ${s3(nC * 100)} ÷ ${s3(w)} × 100 ＝ ${eq(pur, ans)} ％`],
        explanation: "CaCO_{3} 1 mol は HCl 2 mol と反応する。2 で割るのを忘れると、割合が2倍になって 100％をこえてしまう。",
      };
    },
    () => {
      const vol = nC * VM * 1000;
      const ans = answer(vol, { unit: "mL" });
      return {
        prompt: `操作1で発生した二酸化炭素の体積は、${STD} で何 mL か。`,
        ...ans,
        steps: [...st, `CO_{2} は CaCO_{3} と同じ物質量：${s3(nC)} mol × 22.4 × 10^{3} mL/mol ＝ ${eq(vol, ans)} mL`],
        explanation: "反応式の係数から CaCO_{3} : CO_{2} ＝ 1 : 1。HCl の物質量のまま体積にすると2倍になる。",
      };
    },
    {
      prompt: `この実験で、${src.name}を直接塩酸で滴定せず、過剰の塩酸を加えてから逆滴定する理由として最も適当なものを選べ。`,
      ...textChoices("CaCO_{3} は水に溶けにくい固体で、塩酸との反応にも時間がかかるので、直接滴定しても終点を決めにくいため", [
        "CaCO_{3} は強塩基なので、直接滴定すると pH の変化が急すぎるため",
        "CaCO_{3} は塩酸とは反応しないので、残った塩酸を調べる必要があるため",
        "発生する二酸化炭素が、指示薬の色を変えないようにするため",
        "過剰の塩酸を加えると、CaCO_{3} 以外の成分もすべて溶けて質量がはかれるため",
      ]),
      steps: [
        "固体の CaCO_{3} に塩酸を少しずつ加えても、反応がすぐには終わらない → どこが終点か判断しにくい",
        "過剰の塩酸で完全に溶かし、残りの塩酸を NaOH で測る",
      ],
      explanation:
        "逆滴定は、直接滴定しにくい物質（気体・溶けにくい固体）の定量に使う。CaCO_{3} 以外の成分は反応しないという条件があるので、反応した HCl はすべて CaCO_{3} の分になる。",
    },
    () => {
      const L = {
        B1: { dir: "big", text: "大きくなる：逆滴定に要する水酸化ナトリウム水溶液が少なくなるから" },
        B2: { dir: "big", text: "大きくなる：逆滴定に要する水酸化ナトリウム水溶液が多くなるから" },
        S1: { dir: "small", text: "小さくなる：逆滴定に要する水酸化ナトリウム水溶液が多くなるから" },
        S2: { dir: "small", text: "小さくなる：逆滴定に要する水酸化ナトリウム水溶液が少なくなるから" },
        N1: { dir: "none", text: "変わらない：逆滴定に要する水酸化ナトリウム水溶液の量は変わらないから" },
      };
      const cs = pick([
        {
          what: "操作2で加熱を行わず、二酸化炭素が溶けたまま滴定した",
          ok: "S1",
          why: "溶けた CO_{2} は弱酸としてはたらき、フェノールフタレインが変色するまでに NaOH を余分に消費する → 滴下量が多くなる",
        },
        {
          what: "操作2で、水酸化ナトリウム水溶液を終点を過ぎて加えてしまった",
          ok: "S1",
          why: "NaOH の滴下量が実際に必要な量より多くなる → 残っていた HCl を多く見積もる",
        },
        {
          what: "操作1で、塩酸をはかり取るホールピペットが純水でぬれていた",
          ok: "B1",
          why: "実際に入った HCl は計算に使う量より少ない → 残る HCl が少なく、NaOH の滴下量が少なくなる",
        },
        {
          what: "操作1で、塩酸を入れるビーカーが純水でぬれていた",
          ok: "N1",
          why: "ビーカーの水は HCl の物質量を変えない → NaOH の滴下量は変わらない",
        },
      ]);
      return {
        prompt: `この実験で、${cs.what}とする。求めた CaCO_{3} の割合は、正しく操作した場合と比べてどうなるか。最も適当なものを選べ。`,
        ...textChoices(
          L[cs.ok].text,
          Object.entries(L)
            .filter(([k]) => k !== cs.ok)
            .map(([, o]) => o.text),
        ),
        steps: [
          "CaCO_{3} ＝ （加えた HCl − NaOH）÷ 2。NaOH の滴下量が増えるほど CaCO_{3} は少なく求まる",
          cs.why,
          `→ ${L[cs.ok].text.split("：")[0]}`,
        ],
        explanation:
          "逆滴定では、NaOH の滴下量が多いほど CaCO_{3} が少なかったと判断する。操作2で加熱するのは、溶けた CO_{2} が NaOH を消費しないようにするためである。",
      };
    },
    () => backSeigoQ("egg"),
  ];
  return { title: "炭酸カルシウムの定量（逆滴定）", lead, graphs: [], questions: pickQuestions(pool, 3) };
}

// ---------- 5. 電気伝導度滴定 ----------
// イオンの電気の運びやすさ（1 mol あたりの相対値）
const LAM = { H: 350, OH: 199, Ba: 127, SO4: 160, Na: 50, Cl: 76 };
// 滴下量 v のときのイオンの物質量（mol）
function ionsCond(kind, n0, ct, v) {
  const x = (ct * v) / 1000;
  if (kind === "baoh-h2so4") return x < n0 ? { Ba: n0 - x, OH: 2 * (n0 - x) } : { H: 2 * (x - n0), SO4: x - n0 };
  if (kind === "baoh-hcl") return x < 2 * n0 ? { Ba: n0, OH: 2 * n0 - x, Cl: x } : { Ba: n0, Cl: x, H: x - 2 * n0 };
  if (kind === "h2so4-baoh") return x < n0 ? { H: 2 * (n0 - x), SO4: n0 - x } : { Ba: x - n0, OH: 2 * (x - n0) };
  if (kind === "h2so4-naoh") return x < 2 * n0 ? { H: 2 * n0 - x, SO4: n0, Na: x } : { Na: x, SO4: n0, OH: x - 2 * n0 };
  return {};
}
const condRaw = (kind, n0, ct, V0, v) => {
  const io = ionsCond(kind, n0, ct, v);
  return Object.entries(io).reduce((s, [k, m]) => s + LAM[k] * m, 0) / ((V0 + v) / 1000);
};

const conductometric = {
  id: "conductometric",
  name: "電気伝導度滴定：沈殿ができる中和",
  gen() {
    const setup = pick(["baoh-graph", "baoh-graph", "h2so4-graph", "baoh-table"]);
    const anaBa = setup !== "h2so4-graph";
    const kind = anaBa ? "baoh-h2so4" : "h2so4-baoh";
    const V0 = pick([50.0, 40.0, 100.0]);
    const ct = anaBa ? pick([0.1, 0.2, 0.05]) : pick([0.05, 0.1]);
    const Veq = setup === "baoh-table" ? pick([8, 12, 16, 20]) : pick([8, 10, 12, 16, 20, 24]);
    const n0 = (ct * Veq) / 1000;
    const c0 = n0 / (V0 / 1000);
    need(fits3(c0) && c0 >= 0.008 && c0 <= 0.1);
    const I0 = pick([40, 45, 50, 60]);
    const k = I0 / condRaw(kind, n0, ct, V0, 0);
    const cur = (kd, v) => Math.round((k * condRaw(kd, n0, ct, V0, v) + 0.3) * 10) / 10;
    const anaName = anaBa ? "水酸化バリウム Ba(OH)_{2} 水溶液" : "希硫酸 H_{2}SO_{4}";
    const titName = anaBa ? "希硫酸" : "水酸化バリウム水溶液";
    const titF = anaBa ? "H_{2}SO_{4}" : "Ba(OH)_{2}";
    const anaF = anaBa ? "Ba(OH)_{2}" : "H_{2}SO_{4}";
    const xstep = setup === "baoh-table" ? Veq / 4 : Veq <= 12 ? 2 : 4;
    const xmax = 2 * Veq;
    const vs = [];
    for (let v = 0; v <= xmax + 1e-9; v += xstep) vs.push(clean(v));
    const pts = vs.map((v) => [v, cur(kind, v)]);
    let graphs = [];
    let dataText;
    if (setup === "baoh-table") {
      dataText = `結果を表に示す。

${row(["滴下量（mL）", ...vs.map((v) => v.toFixed(1))])}
${row(["電流（mA）", ...pts.map((p) => p[1].toFixed(1))])}`;
    } else {
      dataText = "結果を図に示す。";
      graphs = [
        {
          id: "g1",
          title: `図　${titName}の滴下量と電流`,
          kind: "line",
          x: { label: `${titName}の滴下量（mL）`, min: 0, max: xmax, step: xstep },
          y: { label: "電流（mA）", ...axis(Math.max(...pts.map((p) => p[1]))) },
          series: [{ name: "電流", legend: false, marker: "circle", style: "solid", points: pts }],
        },
      ];
    }
    const lead = `濃度のわからない${anaName} ${s3(V0)} mL をビーカーにとり、電極を入れて一定の電圧をかけた。${s3(ct)} mol/L の${titName}をビュレットから少しずつ加えながら、流れる電流を測定した。${dataText}
${titName}を加えると、白い沈殿が生じた。原子量は Ba＝137 とする。`;
    const vsNotEq = vs.filter((v) => v > 0 && Math.abs(v - Veq) > 1e-9);
    const pool = [
      () => {
        const ans = answer(c0, { unit: "mol/L" });
        return {
          prompt: `${anaBa ? "Ba(OH)_{2} 水溶液" : "希硫酸"}のモル濃度は何 mol/L か。`,
          ...ans,
          steps: [
            `電流が最小になるところが中和点 → ${setup === "baoh-table" ? "表" : "図"}から滴下量 ${Veq} mL`,
            `Ba(OH)_{2} ＋ H_{2}SO_{4} → BaSO_{4} ＋ 2H_{2}O（1 : 1）：${titF} ＝ ${s3(ct)} × ${Veq}/1000 ＝ ${s3(n0)} mol ＝ ${anaF}`,
            `${s3(n0)} mol ÷ ${s3(V0 / 1000)} L ＝ ${eq(c0, ans)} mol/L`,
          ],
          explanation:
            "Ba(OH)_{2}（2価の塩基）と H_{2}SO_{4}（2価の酸）は物質量の比 1 : 1 で中和する。価数を片方だけかけると2倍・1/2の値になる。",
        };
      },
      () => {
        const v = pick(vsNotEq);
        const x = (ct * v) / 1000;
        const nP = Math.min(x, n0);
        const m = nP * 233;
        const ans = answer(m, { unit: "g" });
        return {
          prompt: `${titName}を ${v.toFixed(1)} mL 加えたとき、生じた BaSO_{4} の沈殿は何 g か。`,
          ...ans,
          steps: [
            `はじめの ${anaF} ＝ ${s3(n0)} mol（中和点 ${Veq} mL から）、加えた ${titF} ＝ ${s3(ct)} × ${v.toFixed(1)}/1000 ＝ ${s3(x)} mol`,
            `${v < Veq ? `加えた ${titF} がすべて反応（${anaF} が余る）` : `${anaF} がすべて反応（${titF} が余る）`} → BaSO_{4} ＝ ${s3(nP)} mol`,
            `BaSO_{4} の式量 137 ＋ 32 ＋ 16 × 4 ＝ 233 → ${s3(nP)} × 233 ＝ ${eq(m, ans)} g`,
          ],
          explanation: "沈殿の量は、少ない方の物質量で決まる。中和点より前は加えた量に比例して増え、中和点より後は増えない。",
        };
      },
      () => {
        const v = pick(vsNotEq.filter((x) => x < Veq));
        const x = (ct * v) / 1000;
        const rem = anaBa ? 2 * (n0 - x) : 2 * (n0 - x);
        need(rem >= 1e-3);
        const ion = anaBa ? "OH^{-}" : "H^{+}";
        const ans = answer(rem, { unit: "mol" });
        return {
          prompt: `${titName}を ${v.toFixed(1)} mL 加えたとき、水溶液中に残っている ${ion} の物質量は何 mol か。`,
          ...ans,
          steps: [
            `はじめの ${anaF} ＝ ${s3(n0)} mol → ${ion} ＝ ${s3(2 * n0)} mol`,
            `加えた ${titF} ＝ ${s3(x)} mol → 中和された ${ion} ＝ ${s3(2 * x)} mol`,
            `${s3(2 * n0)} − ${s3(2 * x)} ＝ ${eq(rem, ans)} mol`,
          ],
          explanation: `${anaF} 1 mol には ${ion} が 2 mol 含まれる。加えた ${titF} 1 mol は ${ion} を 2 mol 中和する。`,
        };
      },
      {
        prompt: "中和点で電流がほぼ 0 になる理由として最も適当なものを選べ。",
        ...textChoices(
          "Ba^{2+} と SO_{4}^{2-} は水に溶けにくい BaSO_{4} として沈殿し、H^{+} と OH^{-} は水になるので、水溶液中のイオンがほとんどなくなるから",
          [
            "中和点では水溶液が中性になり、中性の水溶液には電流が流れないから",
            "中和点では H^{+} と OH^{-} の物質量が等しくなり、正と負の電荷が打ち消し合うから",
            "生じた BaSO_{4} は水によく溶けるが、水中で電離しないから",
            "中和点では、加えた硫酸が電離せずに分子のまま存在するから",
          ],
        ),
        steps: [
          "Ba^{2+} ＋ SO_{4}^{2-} → BaSO_{4}↓、H^{+} ＋ OH^{-} → H_{2}O",
          "中和点では4種類のイオンがすべて水溶液から除かれ、電気を運ぶイオンがほとんど残らない",
        ],
        explanation:
          "塩酸と NaOH の中和のように NaCl ができる場合は、中和点でも Na^{+} と Cl^{-} が残るので電流は 0 にならない。中性かどうかではなく、イオンが残るかどうかで決まる。",
      },
      () => {
        const ok = anaBa
          ? "加えた硫酸が反応せずに残り、H^{+} と SO_{4}^{2-} が増えていくから"
          : "加えた水酸化バリウムが反応せずに残り、Ba^{2+} と OH^{-} が増えていくから";
        const sw = anaBa
          ? "加えた水酸化バリウムが反応せずに残り、Ba^{2+} と OH^{-} が増えていくから"
          : "加えた硫酸が反応せずに残り、H^{+} と SO_{4}^{2-} が増えていくから";
        return {
          prompt: "中和点を過ぎると、電流が再び大きくなる。その理由として最も適当なものを選べ。",
          ...textChoices(ok, [
            sw,
            "沈殿した BaSO_{4} が再び溶けて、イオンにもどるから",
            "中和で生じた水が電離して、イオンが増えるから",
            "水溶液の体積が増えて、イオンが動きやすくなるから",
          ]),
          steps: [
            `中和点を過ぎると、${anaF} はもう残っていない`,
            `加えた ${titF} は反応する相手がなく、そのまま電離したイオンとして増えていく`,
          ],
          explanation:
            "中和点の前は「はじめの物質のイオン」が減り、後は「加えた物質のイオン」が増える。体積が増えるとイオンの濃度はむしろ下がる。",
        };
      },
      () => {
        const alt = anaBa ? "baoh-hcl" : "h2so4-naoh";
        const altName = anaBa ? "塩酸" : "水酸化ナトリウム水溶液";
        const Va2 = 2 * Veq;
        const mx = Math.ceil((Va2 * 1.25) / 4) * 4;
        const vsm = [];
        for (let i = 0; i <= 40; i++) vsm.push(clean((mx * i) / 40));
        const mkPts = (kd, ctx) => {
          const pp = [];
          for (const v of [...vsm, Veq, Va2].sort((p, q) => p - q)) {
            const val = k * condRaw(kd, n0, ctx, V0, v) + 0.3;
            pp.push([v, Math.round(val * 10) / 10]);
          }
          return pp;
        };
        const ok = mkPts(alt, ct);
        const orig = mkPts(kind, ct);
        const zeroLate = mkPts(kind, ct / 2);
        const altEarly = mkPts(alt, ct * 2);
        const ymax = Math.max(...[ok, orig, zeroLate, altEarly].flat().map((p) => p[1]));
        const xs = { label: "滴下量（mL）", min: 0, max: mx, step: mx / 4 };
        const ys = { label: "電流（mA）", ...axis(ymax) };
        return {
          prompt: `${titName}のかわりに、同じモル濃度（${s3(ct)} mol/L）の${altName}を用いて同じ実験を行うと、電流はどのように変化するか。最も適当なものを選べ。ただし、横軸の目盛りは図と異なる。`,
          ...graphChoices(mini(xs, ys, ok), [mini(xs, ys, orig), mini(xs, ys, zeroLate), mini(xs, ys, altEarly)]),
          steps: [
            anaBa
              ? `Ba(OH)_{2} ＋ 2HCl → BaCl_{2} ＋ 2H_{2}O：HCl は1価なので、中和点は 2 倍の ${Va2} mL`
              : `H_{2}SO_{4} ＋ 2NaOH → Na_{2}SO_{4} ＋ 2H_{2}O：NaOH は1価なので、中和点は 2 倍の ${Va2} mL`,
            anaBa
              ? "BaCl_{2} は水に溶けて Ba^{2+} と Cl^{-} が残る → 中和点でも電流は 0 にならない"
              : "Na_{2}SO_{4} は水に溶けて Na^{+} と SO_{4}^{2-} が残る → 中和点でも電流は 0 にならない",
          ],
          explanation:
            "電流がほぼ 0 まで下がるのは、中和で生じる塩が沈殿する場合だけ。グラフを選ぶときは、中和点の位置（価数）と最小値の大きさ（沈殿するか）を分けて考える。",
        };
      },
      () => condSeigoQ(anaBa, titName),
      // 実験Ⅱ：同じ水溶液を1価の酸・塩基で滴定する（実験Ⅰで求めた濃度を使う）
      () => {
        const cx = pick([0.05, 0.1, 0.2]);
        const v = (2 * c0 * 10) / cx;
        need(v >= 4 && v <= 40);
        const ans = answer(v, { unit: "mL" });
        const other = anaBa ? "塩酸" : "水酸化ナトリウム水溶液";
        return {
          prompt: `上の実験（実験Ⅰ）に続けて、実験Ⅱとして、同じ${anaBa ? " Ba(OH)_{2} 水溶液" : "希硫酸"} 10.0 mL を ${s3(cx)} mol/L の${other}で中和滴定した。中和までに要する${other}は何 mL か。`,
          ...ans,
          steps: [
            `実験Ⅰ：電流が最小になる中和点 ${Veq} mL → ${anaF} ＝ ${s3(ct)} × ${Veq}/1000 ＝ ${s3(n0)} mol → ${s3(c0)} mol/L`,
            `${anaF} は2価、${anaBa ? "HCl" : "NaOH"} は1価：2 × ${s3(c0)} × 10.0 ＝ 1 × ${s3(cx)} × v`,
            `v ＝ ${eq(v, ans)} mL`,
          ],
          explanation:
            "実験Ⅰで濃度を決めてから、実験Ⅱの中和の式を立てる。実験Ⅰは2価どうし（物質量の比 1 : 1）、実験Ⅱは2価と1価（1 : 2）なので、価数のかけ方が変わることに注意する。",
        };
      },
    ];
    return { title: "電気伝導度による中和点の決定", lead, graphs, questions: pickQuestions(pool, 3) };
  },
};

// ---------- 6. 中和とイオンの物質量 ----------
const T6 = {
  hcl: { ana: "塩酸", af: "HCl", tit: "水酸化ナトリウム水溶液", tf: "NaOH", val: 1, cat: "Na^{+}" },
  h2so4: { ana: "希硫酸", af: "H_{2}SO_{4}", tit: "水酸化ナトリウム水溶液", tf: "NaOH", val: 2, cat: "Na^{+}" },
  ac: { ana: "酢酸水溶液", af: "CH_{3}COOH", tit: "水酸化ナトリウム水溶液", tf: "NaOH", val: 1, cat: "Na^{+}" },
  naoh: { ana: "水酸化ナトリウム水溶液", af: "NaOH", tit: "塩酸", tf: "HCl", val: 1, cat: "Cl^{-}" },
};
// 各イオンの物質量（mol）。x＝加えた滴下液の溶質の物質量
function ions6(key, n0, x) {
  const p = (v) => Math.max(0, v);
  if (key === "hcl") return { "H^{+}": p(n0 - x), "Cl^{-}": n0, "Na^{+}": x, "OH^{-}": p(x - n0) };
  if (key === "h2so4") return { "H^{+}": p(2 * n0 - x), "SO_{4}^{2-}": n0, "Na^{+}": x, "OH^{-}": p(x - 2 * n0) };
  if (key === "ac") return { "CH_{3}COO^{-}": Math.min(x, n0), "Na^{+}": x, "OH^{-}": p(x - n0) };
  return { "OH^{-}": p(n0 - x), "Na^{+}": n0, "Cl^{-}": x, "H^{+}": p(x - n0) };
}
const uni = (ion) => ion.replace("_{4}", "₄").replace("_{3}", "₃").replace("^{2-}", "²⁻").replace("^{+}", "⁺").replace("^{-}", "⁻");

const ionAmounts = {
  id: "ion-amounts",
  name: "中和とイオンの物質量",
  gen() {
    const key = pick(["hcl", "hcl", "h2so4", "ac", "naoh"]);
    const T = T6[key];
    const mode = pick(["given", "graph"]);
    const ca = pick([0.1, 0.2, 0.15, 0.12, 0.08]);
    const V0 = pick([10.0, 20.0, 25.0]);
    const n0 = (ca * V0) / 1000;
    need(n0 >= 1.5e-3);
    let ct;
    let Veq;
    if (mode === "graph") {
      Veq = pick([10, 12, 15, 16, 20, 25]);
      ct = clean((T.val * n0 * 1000) / Veq);
      need(fits3(ct) && ct >= 0.05 && ct <= 0.3);
    } else {
      ct = pick([0.1, 0.2, 0.25, 0.15, 0.12]);
      Veq = clean((T.val * n0 * 1000) / ct);
      need(Veq >= 6 && Veq <= 30 && fits3(Veq));
    }
    const nEq = T.val * n0; // 中和点までに加える滴下液の溶質
    const xmax = 2 * Veq;
    const mm = (v) => clean(Math.round(v * 1e5) / 100); // mol → ×10^-3 mol（小数第2位まで）
    const ionsAt = (v) => ions6(key, n0, (ct * v) / 1000);
    const allIons = Object.keys(ionsAt(0));
    const acNote = key === "ac" ? "酢酸の電離はごくわずかなので、酢酸から生じる H^{+} は無視できるものとする。" : "";
    // 図に描く2つ
    let shown = [];
    let graphs = [];
    const xstep = Veq % 5 === 0 ? 5 : 4;
    if (mode === "graph") {
      const pair = { hcl: ["Cl^{-}", "Na^{+}"], h2so4: ["SO_{4}^{2-}", "Na^{+}"], ac: ["CH3COOH", "Na^{+}"], naoh: ["Na^{+}", "Cl^{-}"] }[
        key
      ];
      shown = pair;
      const series = pair.map((ion, i) => {
        const pts = [0, Veq, xmax].map((v) => {
          const val = ion === "CH3COOH" ? Math.max(0, n0 - (ct * v) / 1000) : ionsAt(v)[ion];
          return [v, mm(val)];
        });
        return { name: ion === "CH3COOH" ? "CH₃COOH（分子）" : uni(ion), points: pts, marker: "none", style: i ? "dashed" : "solid" };
      });
      const ymax = Math.max(...series.flatMap((s) => s.points.map((p) => p[1])));
      graphs = [
        {
          id: "g1",
          title: `図　${T.tit}の滴下量と物質量`,
          kind: "line",
          x: { label: `${T.tit}の滴下量（mL）`, min: 0, max: xmax, step: xstep },
          y: { label: "物質量（×10⁻³ mol）", ...axis(ymax) },
          series,
        },
      ];
    }
    const showNames = shown.map((s) => (s === "CH3COOH" ? "酢酸分子 CH_{3}COOH" : s));
    const lead =
      mode === "given"
        ? `${s3(ca)} mol/L の${T.ana} ${s3(V0)} mL をビーカーにとり、${s3(ct)} mol/L の${T.tit}を少しずつ加えた。このときの、水溶液中のイオンの物質量の変化を考える。
${acNote}水の電離によって生じる H^{+} と OH^{-} は、${key === "ac" ? "中和点より前では" : "酸や塩基が残っている間は"}無視できるものとする。`
        : `${s3(ca)} mol/L の${T.ana} ${s3(V0)} mL をビーカーにとり、濃度のわからない${T.tit}を少しずつ加えた。図は、加えた${T.tit}の体積と、水溶液中の ${showNames.join(" と ")} の物質量の関係を表したものである。
${acNote}水の電離によって生じる H^{+} と OH^{-} は無視できるものとする。`;
    const ctStep =
      mode === "graph"
        ? `図から、${showNames.join(" と ")} の線の関係より中和点は ${Veq} mL → ${T.tf} の濃度 ＝ ${T.val === 2 ? "2 × " : ""}${s3(n0)} mol ÷ ${s3(Veq / 1000)} L ＝ ${s3(ct)} mol/L`
        : `中和点：${T.val === 2 ? "2 × " : ""}${s3(ca)} × ${s3(V0)} ＝ ${s3(ct)} × V → V ＝ ${clean(Veq)} mL`;
    const shapeOf = (ion) => [0, Veq, xmax].map((v) => [v, mm(ionsAt(v)[ion])]);
    const pool = [
      () => {
        need(mode === "graph");
        const ans = answer(ct, { unit: "mol/L" });
        const why = {
          hcl: "Cl^{-}（一定）と Na^{+}（増加）が等しくなるところ ＝ 加えた NaOH が HCl と同じ物質量になったところ ＝ 中和点",
          h2so4: `Na^{+} が SO_{4}^{2-} と等しくなるのは ${Veq / 2} mL。中和点は NaOH が H_{2}SO_{4} の2倍になるところなので ${Veq} mL`,
          ac: `CH_{3}COOH 分子が 0 になるところが中和点 → ${Veq} mL`,
          naoh: "Na^{+}（一定）と Cl^{-}（増加）が等しくなるところ ＝ 加えた HCl が NaOH と同じ物質量になったところ ＝ 中和点",
        }[key];
        return {
          prompt: `加えた${T.tit}のモル濃度は何 mol/L か。`,
          ...ans,
          steps: [
            why,
            `はじめの ${T.af} ＝ ${s3(ca)} × ${s3(V0)}/1000 ＝ ${s3(n0)} mol → 中和点までの ${T.tf} ＝ ${s3(nEq)} mol`,
            `${s3(nEq)} mol ÷ ${s3(Veq / 1000)} L ＝ ${eq(ct, ans)} mol/L`,
          ],
          explanation:
            key === "h2so4"
              ? "2本の線が交わる点が中和点とは限らない。硫酸は2価なので、Na^{+} が SO_{4}^{2-} の2倍になったところが中和点。"
              : "どのイオンが一定で、どのイオンが増えるかを確かめてから、図の意味を読み取る。",
        };
      },
      () => {
        const cand = allIons.filter((i) => !shown.includes(i));
        const ion = pick(cand);
        const ok = shapeOf(ion);
        const n1 = mm(n0);
        const nE = mm(nEq);
        const decoys = [
          [
            [0, 0],
            [Veq, 0],
            [xmax, mm((ct * xmax) / 1000 - nEq)],
          ],
          [
            [0, nE],
            [Veq, 0],
            [xmax, 0],
          ],
          [
            [0, n1],
            [Veq, n1],
            [xmax, n1],
          ],
          [
            [0, 0],
            [Veq, mm((ct * Veq) / 1000)],
            [xmax, mm((ct * xmax) / 1000)],
          ],
          [
            [0, 0],
            [Veq, n1],
            [xmax, n1],
          ],
          [
            [0, n1],
            [Veq / 2, 0],
            [xmax, 0],
          ],
          [
            [0, nE],
            [Veq, nE],
            [xmax, nE],
          ],
        ];
        const keyOf = (pts) => JSON.stringify(pts.map((p) => [clean(p[0]), clean(p[1])]));
        const seen = new Set([keyOf(ok)]);
        const wrong = [];
        for (const d of shuffle(decoys)) {
          if (seen.has(keyOf(d))) continue;
          seen.add(keyOf(d));
          wrong.push(d);
          if (wrong.length === 3) break;
        }
        need(wrong.length === 3);
        const ymax = Math.max(...[ok, ...wrong].flat().map((p) => p[1]));
        const xs = { label: "滴下量（mL）", min: 0, max: xmax, step: xstep };
        const ys = { label: "物質量（×10⁻³ mol）", ...axis(ymax) };
        const desc = {
          "H^{+}":
            key === "naoh"
              ? "中和点までは 0。中和点を過ぎると、加えた HCl の分だけ増える"
              : `はじめ ${T.val === 2 ? "H_{2}SO_{4} の2倍" : "HCl と同じ"}だけあり、加えた OH^{-} と反応して減り、中和点で 0`,
          "OH^{-}":
            key === "naoh"
              ? "はじめ NaOH と同じだけあり、加えた H^{+} と反応して減り、中和点で 0"
              : "中和点までは加えたそばから中和されて 0。中和点を過ぎると増える",
          "Na^{+}": key === "naoh" ? "反応しないので、はじめの量のまま一定" : "反応しないので、加えた分だけ増え続ける（はじめは 0）",
          "Cl^{-}": key === "naoh" ? "反応しないので、加えた分だけ増え続ける（はじめは 0）" : "反応しないので、はじめの量のまま一定",
          "SO_{4}^{2-}": "反応しないので、はじめの量のまま一定",
          "CH_{3}COO^{-}": "中和点までは加えた NaOH と同じだけ増え、中和点で酢酸がなくなると一定になる",
        }[ion];
        return {
          prompt: `${T.tit}の滴下量と、水溶液中の ${ion} の物質量の関係を表すグラフとして最も適当なものを選べ。`,
          ...graphChoices(
            mini(xs, ys, ok),
            wrong.map((w) => mini(xs, ys, w)),
          ),
          steps: [
            `中和点 ＝ ${clean(Veq)} mL（${mode === "graph" ? "図から" : `${T.val === 2 ? "2 × " : ""}${s3(ca)} × ${s3(V0)} ＝ ${s3(ct)} × V`}）`,
            `${ion}：${desc}`,
          ],
          explanation:
            "中和で実際に反応するのは H^{+} と OH^{-} だけ。それ以外のイオン（Na^{+}、Cl^{-}、SO_{4}^{2-} など）は反応せずにそのまま残る。",
        };
      },
      () => {
        const opts = [];
        const constIon = { hcl: "Cl^{-}", h2so4: "SO_{4}^{2-}", naoh: "Na^{+}", ac: "" }[key];
        for (const ion of allIons) {
          for (const f of [0.25, 0.4, 0.5, 0.6, 0.75, 1.2, 1.25, 1.4, 1.5, 1.6, 1.8]) {
            const v = clean(Veq * f);
            if (!fits3(v) || Math.abs(v * 10 - Math.round(v * 10)) > 1e-9) continue;
            const amt = ionsAt(v)[ion];
            if (amt >= 1e-3 && ion !== constIon) opts.push([ion, v, amt]);
          }
        }
        need(opts.length);
        const [ion, v, amt] = pick(opts);
        const ionExpr = (io, before, xx) => {
          const tion = key === "naoh" ? "Cl^{-}" : "Na^{+}";
          if (io === tion) return `加えた ${T.tf} と同じ物質量`;
          if (io === "CH_{3}COO^{-}")
            return before ? "中和で生じた分 ＝ 加えた NaOH と同じ物質量" : "酢酸がすべて中和された → はじめの CH_{3}COOH と同じ物質量";
          const startIon = key === "naoh" ? "OH^{-}" : "H^{+}";
          if (io === startIon) return `${T.val === 2 ? `2 × ${s3(n0)}` : s3(n0)} − ${s3(xx)}（はじめの量 − 中和された量）`;
          return `${s3(xx)} − ${s3(nEq)}（加えた量 − 中和に使われた量）`;
        };
        const ans = answer(amt, { unit: "mol" });
        const x = (ct * v) / 1000;
        return {
          prompt: `${T.tit}を ${s3(v)} mL 加えたとき、水溶液中の ${ion} の物質量は何 mol か。`,
          ...ans,
          steps: [
            mode === "graph" ? ctStep : `はじめの ${T.af} ＝ ${s3(n0)} mol、中和点 ${clean(Veq)} mL`,
            `加えた ${T.tf} ＝ ${s3(ct)} × ${s3(v)}/1000 ＝ ${s3(x)} mol（${v < Veq ? "中和点の前" : "中和点の後"}）`,
            `${ion}：${ionExpr(ion, v < Veq, x)} ＝ ${eq(amt, ans)} mol`,
          ],
          explanation: `中和点の前か後かを先に判断する。${v < Veq ? "中和点の前は、加えた OH^{-}（または H^{+}）はすべて反応して残らない。" : "中和点の後は、はじめの H^{+}（または OH^{-}）はすべてなくなり、余った分が残る。"}`,
        };
      },
      () => {
        const v = clean(Veq * pick([0.5, 1.5, 1.6, 1.4, 1.25, 0.75]));
        need(fits3(v) && Math.abs(v * 10 - Math.round(v * 10)) < 1e-9);
        const io = ionsAt(v);
        const tot = Object.values(io).reduce((s, y) => s + y, 0);
        const ans = answer(tot, { unit: "mol" });
        return {
          prompt: `${T.tit}を ${s3(v)} mL 加えたとき、水溶液中のイオンの物質量の総和は何 mol か。${key === "ac" ? "" : ""}`,
          ...ans,
          steps: [
            mode === "graph"
              ? ctStep
              : `はじめの ${T.af} ＝ ${s3(n0)} mol、中和点 ${clean(Veq)} mL、加えた ${T.tf} ＝ ${s3((ct * v) / 1000)} mol`,
            Object.entries(io)
              .filter(([, y]) => y > 1e-12)
              .map(([k2, y]) => `${k2}：${s3(y)} mol`)
              .join("、"),
            `合計 ＝ ${eq(tot, ans)} mol`,
          ],
          explanation:
            key === "ac"
              ? "酢酸はほとんど電離しないので、はじめはイオンがほとんどない。中和で生じた CH_{3}COONa は完全に電離するので、イオンは加えるほど増える。"
              : "中和点までは、減った H^{+}（OH^{-}）と同じ数の Na^{+}（Cl^{-}）が加わるので、イオンの総数は変わらない。中和点を過ぎると、加えた分だけ増える。",
        };
      },
      () => {
        // 強酸・強塩基では理由が「H+・OH- の電気の運びやすさ」になり化学基礎の範囲をこえるので、酢酸の場合だけ出す
        need(key === "ac");
        const ok = {
          hcl: "減少する：イオンの総数はほとんど変わらないが、電気を運びやすい H^{+} が、それより運びにくい Na^{+} に置きかわっていくから",
          h2so4:
            "減少する：イオンの総数はほとんど変わらないが、電気を運びやすい H^{+} が、それより運びにくい Na^{+} に置きかわっていくから",
          naoh: "減少する：イオンの総数はほとんど変わらないが、電気を運びやすい OH^{-} が、それより運びにくい Cl^{-} に置きかわっていくから",
          ac: "増加する：酢酸はわずかしか電離していないが、中和で生じた CH_{3}COONa はほぼ完全に電離し、イオンが増えていくから",
        }[key];
        const wr =
          key === "ac"
            ? [
                "減少する：中和によって H^{+} が減っていくから",
                "変わらない：中和点までは、イオンの総数が変わらないから",
                "増加する：中和が進むと酢酸の電離度が大きくなり、H^{+} が増えていくから",
                "減少する：生じた CH_{3}COONa は水に溶けても電離しないから",
              ]
            : [
                "減少する：中和によってイオンの総数が減っていくから",
                `増加する：加えた ${key === "naoh" ? "Cl^{-}" : "Na^{+}"} の分だけ、イオンの総数が増えていくから`,
                "変わらない：中和点までは、イオンの総数が変わらないから",
                `減少する：生じた ${key === "h2so4" ? "Na_{2}SO_{4}" : "NaCl"} が沈殿して、イオンが減っていくから`,
              ];
        return {
          prompt: "中和点までの間、水溶液の電気の通しやすさはどのように変化するか。その理由とあわせて最も適当なものを選べ。",
          ...textChoices(ok, wr),
          steps:
            key === "ac"
              ? [
                  "はじめ：CH_{3}COOH はほとんど分子のまま → イオンが少ない",
                  "NaOH を加えると CH_{3}COO^{-} と Na^{+} が増える → 電気を通しやすくなる",
                ]
              : [
                  `中和点まで：減った ${key === "naoh" ? "OH^{-}" : "H^{+}"} と同じ数の ${key === "naoh" ? "Cl^{-}" : "Na^{+}"} が加わる → イオンの総数はほぼ一定`,
                  `${key === "naoh" ? "OH^{-}" : "H^{+}"} は水溶液中でとくに電気を運びやすいイオンなので、置きかわると電気を通しにくくなる`,
                ],
          explanation:
            "電気の通しやすさは、イオンの数だけでなく種類にもよる。H^{+} と OH^{-} は他のイオンよりずっと電気を運びやすい。弱酸の場合は、はじめのイオンの数そのものが少ない。",
        };
      },
      () => {
        const conds = {
          hcl: [
            { t: "Na^{+} と H^{+} の物質量が等しくなる", f: 0.5, s: "x ＝ n − x → x ＝ n/2" },
            { t: "Na^{+} の物質量が H^{+} の物質量の2倍になる", f: 2 / 3, s: "x ＝ 2(n − x) → x ＝ 2n/3" },
            { t: "Cl^{-} の物質量が Na^{+} の物質量の4倍になる", f: 0.25, s: "n ＝ 4x → x ＝ n/4" },
          ],
          h2so4: [
            { t: "Na^{+} と H^{+} の物質量が等しくなる", f: 0.5, s: "x ＝ 2n − x → x ＝ n（中和点は x ＝ 2n）" },
            { t: "Na^{+} の物質量が H^{+} の物質量の2倍になる", f: 2 / 3, s: "x ＝ 2(2n − x) → x ＝ 4n/3（中和点は x ＝ 2n）" },
            { t: "H^{+} と SO_{4}^{2-} の物質量が等しくなる", f: 0.5, s: "2n − x ＝ n → x ＝ n（中和点は x ＝ 2n）" },
          ],
          ac: [
            { t: "CH_{3}COO^{-} の物質量と、残っている酢酸分子の物質量が等しくなる", f: 0.5, s: "x ＝ n − x → x ＝ n/2" },
            { t: "CH_{3}COO^{-} の物質量が、残っている酢酸分子の物質量の3倍になる", f: 0.75, s: "x ＝ 3(n − x) → x ＝ 3n/4" },
          ],
          naoh: [
            { t: "Cl^{-} と OH^{-} の物質量が等しくなる", f: 0.5, s: "x ＝ n − x → x ＝ n/2" },
            { t: "Cl^{-} の物質量が OH^{-} の物質量の2倍になる", f: 2 / 3, s: "x ＝ 2(n − x) → x ＝ 2n/3" },
          ],
        }[key];
        const cd = pick(conds.filter((c) => !(mode === "graph" && key === "h2so4" && c.t.includes("SO_{4}"))));
        const v = Veq * cd.f;
        const ans = answer(v, { dp: 1, unit: "mL" });
        return {
          prompt: `水溶液中の ${cd.t}のは、${T.tit}を何 mL 加えたときか。`,
          ...ans,
          steps: [
            mode === "graph" ? ctStep : `はじめの ${T.af} を n mol、加えた ${T.tf} を x mol とする（中和点は ${clean(Veq)} mL）`,
            `${cd.s}`,
            `中和点（x ＝ ${T.val === 2 ? "2n" : "n"}）の ${cd.f === 2 / 3 ? "2/3" : cd.f} 倍 → ${clean(Veq)} × ${cd.f === 2 / 3 ? "2/3" : cd.f} ＝ ${eq(v, ans)} mL`,
          ],
          explanation:
            "加えた量を x とおき、各イオンの物質量を x の式で表してから条件の式を立てる。中和点の前なら、H^{+}（OH^{-}）は「はじめの量 − x」で表せる。",
        };
      },
      () => {
        need(mode === "given");
        const ans = answer(Veq, { dp: 1, unit: "mL" });
        return {
          prompt: `中和点までに加える${T.tit}は何 mL か。`,
          ...ans,
          steps: [
            `${T.af} は${T.val}価の${key === "naoh" ? "塩基" : "酸"}、${T.tf} は1価の${key === "naoh" ? "酸" : "塩基"}`,
            `${T.val === 2 ? "2 × " : ""}${s3(ca)} × ${s3(V0)} ＝ ${s3(ct)} × V → V ＝ ${eq(Veq, ans)} mL`,
          ],
          explanation:
            T.val === 2
              ? "硫酸は2価の酸なので、NaOH は硫酸の2倍の物質量が必要。"
              : "酢酸のような弱酸でも、中和に必要な塩基の量は同じ濃度の強酸と変わらない。",
        };
      },
      () => ionSeigoQ(key, T),
    ];
    return { title: "中和の進行とイオンの物質量", lead, graphs, questions: pickQuestions(pool, 3) };
  },
};

export default [titrationTable, titrationCurve, carbonate, backTitration, conductometric, ionAmounts];

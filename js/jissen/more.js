// 実践問題：溶存酸素の定量・ビタミンCの定量（ヨウ素を使う滴定）・混合気体の平均分子量・同位体と原子量（年代測定）・金属の製錬。
// 各実験の gen() は、試料・手順・データの見せ方がちがう場面を毎回えらび、小問の候補から3つを出す。数値・文章はすべてオリジナル。
// 新しい問の形：係数の決定・酸化数・正誤の組合せ・会話文（先生と生徒）・2つの実験の結果を組み合わせる問。
import { pick, shuffle, clean, giv, fits3, need, answer, eq, VM, STD, fmtSig, sciStr, roundSig } from "../calc-gen.js";
import { numChoices, textChoices, graphChoices, axis, pickQuestions } from "./util.js";

// ---------- 小さな道具 ----------
const s3 = (x) => Number(x).toPrecision(3); // 0.01 → "0.0100"
const r2 = (x) => clean(Math.round(x * 100 + 1e-7) / 100);
const r1 = (x) => clean(Math.round(x * 10 + 1e-7) / 10);
const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const plain = (v) => String(clean(v));
const f3 = (v) => fmtSig(v, 3);
const sc3 = (v) => (v >= 0.01 && v < 1000 ? fmtSig(v, 3) : sciStr(v, 3));
const near = (a, b, tol = 0.004) => Math.abs(a - b) <= tol * Math.abs(b);
const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
const supStr = (n) => String(n).replace(/./g, (c) => SUP[c] || c);
// 物質量の軸の単位（×10⁻ⁿ mol）
const molScale = (maxMol) => {
  const e = Math.floor(Math.log10(maxMol) + 1e-9);
  return { k: 10 ** -e, label: `×10${supStr(e)} mol` };
};
// 四捨五入の境目に近い答えはつくり直す（途中で丸めた人の答えとずれないように）
const ans = (v, opt = {}) => {
  if (Number.isFinite(v) && v > 0) {
    const unitPow = opt.dp != null ? 10 ** -opt.dp : 10 ** (Math.floor(Math.log10(v) + 1e-9) - (opt.sig || 2) + 1);
    const x = v / unitPow;
    need(Math.abs(x - Math.floor(x) - 0.5) > 0.06);
  }
  return answer(v, opt);
};
const mini = (x, y, series) => ({ kind: "line", x, y, series });
const line = (points, extra = {}) => ({ name: "", points, legend: false, marker: "none", style: "solid", ...extra });

// 正誤の組合せの問。stmts: [{ t, ok, why }] から3つ（または n 個）を出す。選択肢は「正・正・誤」の形で、決まった順に並べる
function seigo(stmts, lead, n = 3) {
  const ss = shuffle(stmts).slice(0, n);
  const labels = ["ア", "イ", "ウ", "エ"];
  const code = ss.map((s) => (s.ok ? "正" : "誤")).join("・");
  const all = [];
  for (let m = 0; m < 1 << n; m++) all.push([...Array(n)].map((_, i) => ((m >> (n - 1 - i)) & 1 ? "誤" : "正")).join("・"));
  const wrong = shuffle(all.filter((c) => c !== code)).slice(0, 4);
  const list = all.filter((c) => c === code || wrong.includes(c));
  return {
    prompt: `${lead}記述${labels[0]}〜${labels[n - 1]}の正誤の組合せとして最も適当なものを選べ。\n${ss.map((s, i) => `${labels[i]}　${s.t}`).join("\n")}`,
    choices: list,
    correct: list.indexOf(code) + 1,
    steps: ss.map((s, i) => `${labels[i]}：${s.ok ? "正" : "誤"}。${s.why}`),
  };
}

// 係数の組合せの問
function coefChoices(correct, wrongs) {
  const fmt = (arr) => arr.map((v, i) => `${"abcd"[i]}＝${v}`).join("，");
  return textChoices(fmt(correct), wrongs.map(fmt));
}

// ビュレットの読みの表（3回分）。V は計算に使う平均の滴下量
function buretData(V, solName) {
  const layout = pick(["three", "three", "pre"]);
  const d = pick([0.01, 0.02, 0.03]);
  let vols;
  let used;
  let note;
  if (layout === "three") {
    vols = shuffle([V - d, V, V + d]).map(clean);
    used = [0, 1, 2];
    note = "3回とも正しく操作できた。";
  } else {
    const big = clean(V + pick([0.42, 0.58, 0.76, 1.04]));
    vols = Math.random() < 0.5 ? [big, clean(V - d), clean(V + d)] : [big, clean(V + d), clean(V - d)];
    used = [1, 2];
    note = `1回目は、おおよその滴下量を知るために${solName}を速く滴下した予備の滴定で、終点を過ぎてしまった。`;
  }
  const starts = vols.map(() => clean(rint(0, 150) / 100));
  const ends = vols.map((v, i) => clean(starts[i] + v));
  need(ends.every((e) => e < 49) && vols.every((v) => v > 0));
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

// ====================================================================
// 1. 水に溶けている酸素の定量（ヨウ素を使う方法）
// ====================================================================
const DO_REACT = `2Mn(OH)_{2} ＋ O_{2} → 2MnO(OH)_{2}　…(1)
MnO(OH)_{2} ＋ 2I^{-} ＋ 4H^{+} → Mn^{2+} ＋ I_{2} ＋ 3H_{2}O　…(2)
I_{2} ＋ 2S_{2}O_{3}^{2-} → 2I^{-} ＋ S_{4}O_{6}^{2-}　…(3)`;
const DO_ONE = [
  { k: "river", s: (t) => `ある川で採った水（水温 ${t}℃）`, short: "川の水", t: [10, 15, 20], lo: 7.0, hi: 10.0 },
  { k: "pond", s: (t) => `学校の池で採った水（水温 ${t}℃）`, short: "池の水", t: [20, 25], lo: 4.0, hi: 7.0 },
  { k: "tank", s: (t) => `エアポンプで空気を送り続けている水槽の水（水温 ${t}℃）`, short: "水槽の水", t: [22, 25], lo: 7.0, hi: 8.4 },
];
const DO_TWO = [
  {
    k: "bod",
    A: "採った直後の川の水",
    B: "同じ川の水を、空気が入らないように密閉して暗所に 20℃ で5日間置いた後の水",
    loA: 7.5,
    hiA: 9.5,
    dlo: 1.5,
    dhi: 4.0,
    diffQ: "5日間に、水中の微生物などのはたらきで消費された O_{2} は、水 1 L あたり何 mg か。",
    diffE: "暗所に置くと光合成で O_{2} が補われないので、減った分が微生物などに消費された O_{2} になる。",
  },
  {
    k: "depth",
    A: "湖の水面近くで採った水",
    B: "同じ湖の底近くで採った水",
    loA: 8.0,
    hiA: 10.0,
    dlo: 3.5,
    dhi: 6.0,
    diffQ: "水 1 L に溶けている O_{2} の質量は、水面近くの水の方が底近くの水より何 mg 多いか。",
    diffE: "どちらも試料 1 L あたりの質量（mg/L）に直してから差をとる。",
  },
  {
    k: "pump",
    A: "エアポンプで空気を送り続けていた水槽の水",
    B: "エアポンプを一晩止めた後の同じ水槽の水",
    loA: 7.4,
    hiA: 8.4,
    dlo: 1.5,
    dhi: 3.5,
    diffQ: "エアポンプを止めている間に、水 1 L に溶けている O_{2} は何 mg 減ったか。",
    diffE: "魚などの呼吸で O_{2} が使われ、空気から補われなかった分だけ減る。",
  },
];

const dissolvedOxygen = {
  id: "dissolved-oxygen",
  name: "水に溶けている酸素の定量",
  gen() {
    const layout = pick(["single", "two", "std", "talk"]);
    const V0 = pick([100, 200]);
    const C_LIST = layout === "std" ? [0.005, 0.01, 0.02] : [0.005, 0.01, 0.0125, 0.02];
    const vFor = (DO, c) => (DO * V0) / (8000 * c); // mL
    const doOf = (c, V) => (8000 * c * V) / V0; // mg/L
    let lead;
    let title;
    let c; // 計算に使う Na2S2O3 の濃度
    let samples = []; // { name, V, DO }
    let bur = null;
    let std = null;
    let scene2 = null;
    const intro =
      "水に溶けている酸素 O_{2} の量は、水の汚れや生物のようすを知る手がかりになる。次の方法で、試料の水に溶けている O_{2} の量を調べた。";
    const method = (V0s, subj = "試料の水") =>
      `${subj}を、容積 ${V0s} mL の試料びんに空気の泡が残らないように満たした。硫酸マンガン(Ⅱ) MnSO_{4} 水溶液と、ヨウ化カリウム KI を含む水酸化ナトリウム水溶液を加えてすぐに栓をし、よく振り混ぜると、生じた Mn(OH)_{2} が水中の O_{2} と反応し、褐色の沈殿 MnO(OH)_{2} ができた（反応(1)）。次に希硫酸を加えて沈殿を溶かすと、反応(2)により I_{2} が生じた。`;
    const notes = "加えた試薬の体積は無視でき、反応(1)〜(3)は完全に進むものとする。O_{2} の分子量は 32 とする。";
    if (layout === "two") {
      scene2 = pick(DO_TWO);
      const DOA = rnd(scene2.loA, scene2.hiA);
      const DOB = DOA - rnd(scene2.dlo, scene2.dhi);
      const cs = C_LIST.filter((cc) => vFor(DOA, cc) >= 12 && vFor(DOA, cc) <= 28 && vFor(DOB, cc) >= 4);
      need(cs.length > 0);
      c = pick(cs);
      const VA = r2(vFor(DOA, c));
      const VB = r2(vFor(DOB, c));
      samples = [
        { name: "試料A", desc: scene2.A, V: VA, DO: doOf(c, VA) },
        { name: "試料B", desc: scene2.B, V: VB, DO: doOf(c, VB) },
      ];
      title = "溶存酸素の比較";
      lead = `${intro}

試料A：${scene2.A}
試料B：${scene2.B}

操作　${method(V0)}びんの中身をすべてコニカルビーカーに移し、${s3(c)} mol/L のチオ硫酸ナトリウム Na_{2}S_{2}O_{3} 水溶液で滴定した。終点近くでデンプン水溶液を加え、溶液の色が変化したところを終点とした。試料A・Bのそれぞれについてこの操作を行った結果を表に示す。

| 試料 | 試料A | 試料B |
| 試料の水の体積（mL） | ${V0} | ${V0} |
| 終点までの滴下量（mL） | ${VA.toFixed(2)} | ${VB.toFixed(2)} |

${DO_REACT}
${notes}`;
    } else {
      const sc = pick(DO_ONE);
      const t = pick(sc.t);
      const DO = rnd(sc.lo, sc.hi);
      if (layout === "std") {
        const cNom = pick(C_LIST);
        const cTrue = cNom * rnd(0.95, 1.05);
        const reagent = pick([
          { f: "KIO_{3}", name: "ヨウ素酸カリウム", eqn: "IO_{3}^{-} ＋ 5I^{-} ＋ 6H^{+} → 3I_{2} ＋ 3H_{2}O", ion: "IO_{3}^{-}" },
          {
            f: "K_{2}Cr_{2}O_{7}",
            name: "二クロム酸カリウム",
            eqn: "Cr_{2}O_{7}^{2-} ＋ 6I^{-} ＋ 14H^{+} → 2Cr^{3+} ＋ 3I_{2} ＋ 7H_{2}O",
            ion: "Cr_{2}O_{7}^{2-}",
          },
        ]);
        const cio = clean(pick([1.0, 1.5, 2.0, 2.5]) * 1e-3 * (cNom / 0.01));
        need(fits3(cio));
        const V1 = r2((6 * cio * 10) / cTrue);
        need(V1 >= 7 && V1 <= 28);
        c = (6 * cio * 10) / V1;
        const V2 = r2(vFor(DO, c));
        need(V2 >= 6 && V2 <= 28);
        samples = [{ name: "試料", V: V2, DO: doOf(c, V2) }];
        std = { reagent, cio, V1 };
        title = "標定したチオ硫酸ナトリウムによる溶存酸素の定量";
        lead = `${intro}用いるチオ硫酸ナトリウム Na_{2}S_{2}O_{3} 水溶液の濃度はおよそ ${s3(cNom)} mol/L であるが、正確な濃度は実験Ⅰで求める。

実験Ⅰ　${s3(cio)} mol/L の${reagent.name} ${reagent.f} 水溶液 10.0 mL をコニカルビーカーにとり、過剰の KI 水溶液と希硫酸を加えると、次の反応で I_{2} が生じた。
${reagent.eqn}
この溶液を Na_{2}S_{2}O_{3} 水溶液で滴定すると、終点までに ${V1.toFixed(2)} mL を要した。

実験Ⅱ　${method(V0, sc.s(t))}びんの中身をすべてコニカルビーカーに移し、実験Ⅰと同じ Na_{2}S_{2}O_{3} 水溶液で滴定すると、終点までに ${V2.toFixed(2)} mL を要した。どちらの滴定でも、終点近くでデンプン水溶液を加えた。

${DO_REACT}
${notes}`;
      } else {
        const cs = C_LIST.filter((cc) => vFor(DO, cc) >= 8 && vFor(DO, cc) <= 26);
        need(cs.length > 0);
        c = pick(cs);
        const V = r2(vFor(DO, c) * rnd(0.995, 1.005));
        samples = [{ name: "試料", V, DO: doOf(c, V) }];
        if (layout === "single") {
          bur = buretData(V, "Na_{2}S_{2}O_{3} 水溶液");
          title = `${sc.short}に溶けている酸素の定量`;
          lead = `${intro}

操作　${method(V0, sc.s(t))}びんの中身をすべてコニカルビーカーに移し、${s3(c)} mol/L のチオ硫酸ナトリウム Na_{2}S_{2}O_{3} 水溶液をビュレットから滴下した。終点近くでデンプン水溶液を加え、溶液の色が変化したところを終点とした。同じ水を別の試料びんに採り、この操作を3回行った。${bur.note}

${bur.table}

${DO_REACT}
${notes}`;
        } else {
          title = `${sc.short}に溶けている酸素を調べる`;
          lead = `生徒が先生と相談しながら、${sc.short}に溶けている酸素 O_{2} の量を調べた。

生徒：「${sc.short}に、酸素がどれくらい溶けているかを調べたいです。水温は ${t}℃ でした。」
先生：「まず、試料びんに水を空気の泡が残らないように満たそう。このびんの容積は ${V0} mL だよ。」
生徒：「MnSO_{4} 水溶液と、KI を含む NaOH 水溶液を加えて栓をして振ったら、褐色の沈殿ができました。」
先生：「水中の O_{2} が反応(1)で沈殿に取りこまれたんだ。希硫酸を加えて沈殿を溶かすと、反応(2)で I_{2} が出てくるよ。」
生徒：「中身をすべてコニカルビーカーに移して、${s3(c)} mol/L の Na_{2}S_{2}O_{3} 水溶液で滴定しました。終点近くでデンプン水溶液を加えて、終点までに ${V.toFixed(2)} mL かかりました。」
先生：「加えた試薬の体積は無視していいよ。反応式から O_{2} と Na_{2}S_{2}O_{3} の物質量の関係を考えよう。」

${DO_REACT}
反応(1)〜(3)は完全に進むものとする。O_{2} の分子量は 32 とする。`;
        }
      }
    }
    const cStr = std ? f3(c) : s3(c);
    const doSteps = (smp) => {
      const nS = (c * smp.V) / 1000;
      const nO = nS / 4;
      const mg = nO * 32000;
      return {
        nS,
        nO,
        mg,
        list: [
          `Na_{2}S_{2}O_{3} ＝ ${cStr} mol/L × ${smp.V.toFixed(2)}/1000 L ＝ ${sc3(nS)} mol`,
          `(1)〜(3) より O_{2} 1 mol → MnO(OH)_{2} 2 mol → I_{2} 2 mol → S_{2}O_{3}^{2-} 4 mol なので、O_{2} ＝ ${sc3(nS)} ÷ 4 ＝ ${sc3(nO)} mol`,
          `O_{2} の質量 ＝ ${sc3(nO)} mol × 32 g/mol ＝ ${f3(mg)} mg（試料 ${V0} mL 中）`,
        ],
      };
    };
    const pool = [];
    // 実験Ⅰ：Na2S2O3 の濃度
    pool.push(() => {
      need(std);
      const nIO = (std.cio * 10) / 1000;
      const a = ans(c, { unit: "mol/L" });
      return {
        prompt: "実験Ⅰの結果から、Na_{2}S_{2}O_{3} 水溶液のモル濃度は何 mol/L か。",
        ...a,
        steps: [
          `${std.reagent.ion} ＝ ${s3(std.cio)} mol/L × 10.0/1000 L ＝ ${sc3(nIO)} mol`,
          `${std.reagent.ion} 1 mol から I_{2} 3 mol、I_{2} 1 mol と S_{2}O_{3}^{2-} 2 mol が反応 → S_{2}O_{3}^{2-} は ${std.reagent.ion} の 6 倍：${sc3(6 * nIO)} mol`,
          `濃度 ＝ ${sc3(6 * nIO)} mol ÷ ${std.V1.toFixed(2)}/1000 L ＝ ${eq(c, a)} mol/L`,
        ],
        explanation: `${std.reagent.ion} は直接滴定せず、いったん I_{2} に変えてから Na_{2}S_{2}O_{3} で滴定している。${std.reagent.ion} : I_{2} ＝ 1 : 3、I_{2} : S_{2}O_{3}^{2-} ＝ 1 : 2 をつなげて 1 : 6 になる。どちらか一方の比だけを使うと 1/2 や 1/3 の値になる。`,
      };
    });
    // 物質量の比
    pool.push(() => {
      const q = numChoices(4, [2, 1, 0.5, 0.25, 8, 6], plain, "mol");
      return {
        prompt: "この実験で、試料の水に溶けていた O_{2} 1 mol に対して、滴定で必要な Na_{2}S_{2}O_{3} は何 mol か。最も適当なものを選べ。",
        ...q,
        steps: [
          "反応(1)：O_{2} 1 mol から MnO(OH)_{2} 2 mol",
          "反応(2)：MnO(OH)_{2} 2 mol から I_{2} 2 mol",
          "反応(3)：I_{2} 2 mol と S_{2}O_{3}^{2-} 4 mol が反応 → O_{2} : Na_{2}S_{2}O_{3} ＝ 1 : 4",
        ],
        explanation:
          "3つの反応式の係数を順につなげる。反応(1)の係数 2 を見落とすと 1 : 2、反応(3)の係数 2 を見落とすと 1 : 2 になってしまう。",
      };
    });
    // 滴下量の平均
    pool.push(() => {
      need(bur);
      const a = ans(samples[0].V, { dp: 2, unit: "mL" });
      return {
        prompt: "終点までに要した Na_{2}S_{2}O_{3} 水溶液の体積として計算に用いる値は何 mL か。正しく測定できたものの平均で答えよ。",
        ...a,
        steps: bur.steps,
        explanation: "滴下量は「終点の目盛り − 滴下前の目盛り」。終点を過ぎた測定は平均に入れない。目盛りの値そのものを平均しないこと。",
      };
    });
    // 溶存酸素（mg/L）
    pool.push(() => {
      const smp = layout === "two" ? pick(samples) : samples[0];
      const d = doSteps(smp);
      const a = ans(smp.DO, { unit: "mg" });
      const who = layout === "two" ? `${smp.name}の水` : "試料の水";
      return {
        prompt: `${who} 1 L に溶けていた O_{2} の質量は何 mg か。`,
        ...a,
        steps: [
          ...(std ? [`実験Ⅰから Na_{2}S_{2}O_{3} の濃度 ＝ ${f3(c)} mol/L`] : []),
          ...d.list,
          `1 L あたり：${f3(d.mg)} mg × 1000/${V0} ＝ ${eq(smp.DO, a)} mg`,
        ],
        explanation: `${std ? "実験Ⅰで求めた正確な濃度を使う。およその濃度を使うと値がずれる。" : ""}O_{2} : Na_{2}S_{2}O_{3} ＝ 1 : 4 なので、Na_{2}S_{2}O_{3} の物質量を 4 で割る。最後に試料 ${V0} mL の値を 1 L あたりに直すのを忘れないこと。`,
      };
    });
    // 2つの試料の差
    pool.push(() => {
      need(layout === "two");
      const [A, B] = samples;
      const diff = A.DO - B.DO;
      const a = ans(diff, { unit: "mg" });
      return {
        prompt: scene2.diffQ,
        ...a,
        steps: [
          "1 L あたりの O_{2} の質量 ＝ 8000 × 濃度 × 滴下量 ÷ 試料の体積（O_{2} : Na_{2}S_{2}O_{3} ＝ 1 : 4、O_{2} 1 mol ＝ 32000 mg）",
          `試料A：${f3(A.DO)} mg/L、試料B：${f3(B.DO)} mg/L`,
          `差 ＝ ${f3(A.DO)} − ${f3(B.DO)} ＝ ${eq(diff, a)} mg`,
        ],
        explanation: `${scene2.diffE}試料の体積が同じなので、滴下量の差（${clean(A.V - B.V).toFixed(2)} mL）から一度に求めてもよい。`,
      };
    });
    // 酸化数
    pool.push(() => {
      const kind = pick(["mn", "s", "i"]);
      if (kind === "mn") {
        const q = textChoices("＋2 → ＋4 → ＋2", ["＋2 → ＋3 → ＋2", "＋4 → ＋2 → ＋4", "＋2 → ＋4 → 0", "0 → ＋2 → ＋4"]);
        return {
          prompt: "反応(1)・(2)で、Mn 原子の酸化数は Mn(OH)_{2} → MnO(OH)_{2} → Mn^{2+} とどのように変化するか。最も適当なものを選べ。",
          ...q,
          steps: [
            "OH は全体で −1、O は −2 として計算する",
            "Mn(OH)_{2}：x ＋ (−1)×2 ＝ 0 → ＋2、MnO(OH)_{2}：x ＋ (−2) ＋ (−1)×2 ＝ 0 → ＋4、Mn^{2+}：＋2",
          ],
          explanation:
            "反応(1)で Mn は酸化され（O_{2} が還元され）、反応(2)で Mn は還元される（I^{-} が酸化される）。Mn は電子を受け渡す仲立ちをしている。",
        };
      }
      if (kind === "s") {
        const q = textChoices("＋2", ["＋4", "＋6", "−2", "＋3"]);
        return {
          prompt: "S_{2}O_{3}^{2-} 中の S 原子の酸化数として最も適当なものを選べ。ただし、2個の S 原子の酸化数は等しいものとする。",
          ...q,
          steps: ["O の酸化数は −2、イオン全体の酸化数の和は −2", "2x ＋ (−2)×3 ＝ −2 より x ＝ ＋2"],
          explanation: "多原子イオンでは、酸化数の和がイオンの電荷に等しい。和を 0 として計算すると ＋3 になってしまう。",
        };
      }
      const q = textChoices("−1 → 0 と変化し、I^{-} は還元剤としてはたらく", [
        "−1 → 0 と変化し、I^{-} は酸化剤としてはたらく",
        "0 → −1 と変化し、I^{-} は還元剤としてはたらく",
        "＋1 → 0 と変化し、I^{-} は酸化剤としてはたらく",
        "−1 → ＋1 と変化し、I^{-} は還元剤としてはたらく",
      ]);
      return {
        prompt: "反応(2)における I 原子の酸化数の変化と I^{-} のはたらきについて、最も適当なものを選べ。",
        ...q,
        steps: [
          "I^{-} の酸化数は −1、単体 I_{2} の酸化数は 0",
          "酸化数が増える（電子を失う）→ I^{-} 自身は酸化され、MnO(OH)_{2} を還元している",
        ],
        explanation: "酸化数が増えた原子を含む物質が還元剤。自分が酸化される物質が「還元剤」であることを取りちがえないこと。",
      };
    });
    // 終点の色
    pool.push(() => {
      const q = textChoices("溶液の青紫色が消えて無色になったとき", [
        "無色の溶液が青紫色になり、その色が消えなくなったとき",
        "溶液がうすい赤紫色に色づいたとき",
        "溶液が黄色から赤色に変わったとき",
        "白色の沈殿が生じはじめたとき",
      ]);
      return {
        prompt: "この滴定の終点の判断として最も適当なものを選べ。",
        ...q,
        steps: [
          "デンプンは I_{2} があると青紫色を示す（ヨウ素デンプン反応）",
          "Na_{2}S_{2}O_{3} を加えると I_{2} が I^{-} に変わる → I_{2} がなくなると青紫色が消える",
        ],
        explanation:
          "I_{2} を減らしていく滴定なので、青紫色が「消えた」ときが終点。I_{2} を加えていく滴定（青紫色が現れたときが終点）と逆になる。",
      };
    });
    // 正誤
    pool.push(() => {
      const st = [
        {
          t: "試料びんに空気の泡が残っていると、求まる O_{2} の量は実際より大きくなる。",
          ok: true,
          why: "泡の中の O_{2} も反応(1)で沈殿に取りこまれ、水に溶けていた O_{2} として数えてしまう。",
        },
        {
          t: "反応(1)で、Mn(OH)_{2} は還元剤としてはたらいている。",
          ok: true,
          why: "Mn の酸化数が ＋2 → ＋4 と増えており、O_{2} を還元している。",
        },
        {
          t: "反応(3)で、S_{2}O_{3}^{2-} は酸化剤としてはたらいている。",
          ok: false,
          why: "S_{2}O_{3}^{2-} は I_{2} を I^{-} に還元しているので還元剤。",
        },
        {
          t: "反応(2)で生じる I_{2} の物質量は、はじめに水に溶けていた O_{2} の物質量の 2 倍である。",
          ok: true,
          why: "O_{2} 1 mol → MnO(OH)_{2} 2 mol → I_{2} 2 mol。",
        },
        {
          t: "濃度が 2 倍の Na_{2}S_{2}O_{3} 水溶液で滴定すると、終点までの滴下量も 2 倍になる。",
          ok: false,
          why: "必要な S_{2}O_{3}^{2-} の物質量は同じなので、濃度が 2 倍なら滴下量は半分になる。",
        },
        {
          t: "同じ水を 2 倍の体積だけとって同じ操作を行うと、終点までの滴下量は 2 倍になる。",
          ok: true,
          why: "O_{2} の物質量が 2 倍になるので、必要な Na_{2}S_{2}O_{3} も 2 倍。",
        },
      ];
      return { ...seigo(st, "この実験に関する"), explanation: "反応式の係数と、酸化数の増減（増えれば還元剤）から一つずつ確かめる。" };
    });
    // 別の水を調べたときの滴下量
    pool.push(() => {
      const Xs = [6.0, 6.5, 7.5, 8.5, 9.0, 11.0].filter((x) => Math.abs(x - samples[0].DO) > 0.6);
      need(Xs.length > 0);
      const X = pick(Xs);
      const Vb = pick([100, 200, 300].filter((v) => v !== V0));
      const nO = (X * Vb) / 1000 / 32000;
      const vol = ((nO * 4) / c) * 1000;
      need(vol >= 3 && vol <= 45);
      const a = ans(vol, { dp: 1, unit: "mL" });
      return {
        prompt: `同じ Na_{2}S_{2}O_{3} 水溶液を用いて、O_{2} を 1 L あたり ${X.toFixed(1)} mg 含む水 ${Vb} mL を同じ方法で調べると、終点までの滴下量は何 mL になるか。`,
        ...a,
        steps: [
          ...(std ? [`Na_{2}S_{2}O_{3} の濃度は実験Ⅰより ${f3(c)} mol/L`] : []),
          `O_{2} ＝ ${X.toFixed(1)} mg/L × ${Vb}/1000 L ÷ 32000 mg/mol ＝ ${sc3(nO)} mol`,
          `Na_{2}S_{2}O_{3} ＝ O_{2} × 4 ＝ ${sc3(nO * 4)} mol`,
          `体積 ＝ ${sc3(nO * 4)} ÷ ${cStr} × 1000 ＝ ${eq(vol, a)} mL`,
        ],
        explanation: `${std ? "実験Ⅰで求めた濃度を使う（2つの実験を組み合わせる）。" : ""}試料の体積が変わると O_{2} の物質量も変わる。1 L あたりの値に試料の体積（L）をかけてから物質量にする。`,
      };
    });
    return { title, lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 2. ビタミンC（アスコルビン酸）の定量
// ====================================================================
const VC = { f: "C_{6}H_{8}O_{6}", M: 176 };
const VC_EQ = "C_{6}H_{8}O_{6} ＋ I_{2} → C_{6}H_{6}O_{6} ＋ 2HI";
const THIO_EQ = "I_{2} ＋ 2S_{2}O_{3}^{2-} → 2I^{-} ＋ S_{4}O_{6}^{2-}";

const vitaminC = {
  id: "vitamin-c-iodine",
  name: "ヨウ素を使ったビタミンCの定量",
  gen() {
    const scene = pick(["tablet", "tablet", "drink", "juice"]);
    const method = scene === "juice" ? pick(["direct", "talk"]) : pick(["direct", "back", "talk"]);
    // 試料と量
    let label = 0; // 表示値（mg/粒 か mg/100 mL）
    let actual; // 真の値
    let Vf = 0; // 錠剤を溶かした体積
    let Va; // 滴定にとった体積
    if (scene === "tablet") {
      label = pick([100, 200, 250, 300, 500]);

      actual = label * rnd(0.92, 1.05);
      Vf = pick([100, 200, 250, 500]);
      Va = pick([10, 20]);
    } else if (scene === "drink") {
      label = pick([100, 150, 200, 250, 300]);
      actual = label * rnd(0.94, 1.08);
      Va = pick([10, 20]);
    } else {
      actual = rnd(30, 60);
      Va = pick([20, 25, 50]);
    }
    const perTaken = scene === "tablet" ? (actual * Va) / Vf : (actual * Va) / 100; // mg（滴定にとった中）
    const nTrue = perTaken / (VC.M * 1000);
    const sampleText =
      scene === "tablet"
        ? `ビタミンCのサプリメント（表示は「1粒あたりビタミンC ${label} mg」）`
        : scene === "drink"
          ? `ビタミンC入りの清涼飲料水（表示は「100 mL あたりビタミンC ${label} mg」）`
          : "果汁 100％ のオレンジジュース";
    const op1 =
      scene === "tablet"
        ? `操作1　このサプリメント 1粒を乳鉢ですりつぶし、水に溶かして ${Vf} mL のメスフラスコで ${Vf} mL とした（水溶液A）。\n操作2　水溶液A ${s3(Va)} mL をホールピペットでコニカルビーカーにとった。`
        : `操作1　${scene === "drink" ? "この清涼飲料水" : "このジュース"} ${s3(Va)} mL をホールピペットでコニカルビーカーにとった。`;
    const takeName = scene === "tablet" ? `水溶液A ${s3(Va)} mL` : `試料 ${s3(Va)} mL`;
    let lead;
    let V = 0; // 直接滴定の滴下量
    let cI = 0;
    let bur = null;
    let back = null;
    let nVc; // 測定値から求まる物質量（滴定にとった中）
    const commonNote = "試料中のビタミンC以外の成分は I_{2} と反応しないものとする。C_{6}H_{8}O_{6} の分子量は 176 とする。";
    if (method === "back") {
      const cIs = pick([0.01, 0.02, 0.025]);
      const VI = pick([20, 25]);
      const cS = pick([0.02, 0.025, 0.04, 0.05]);
      const Vb = r2(((2 * cIs * VI) / cS) * rnd(0.996, 1.004));
      need(Vb >= 12 && Vb <= 30);
      const Vs = r2(Vb - ((2 * nTrue) / cS) * 1000);
      need(Vs >= 3 && Vb - Vs >= 5);
      nVc = (cS * (Vb - Vs)) / 2000;
      back = { cI: cIs, VI, cS, Vb, Vs };
      lead = `ビタミンC（アスコルビン酸 C_{6}H_{8}O_{6}）は、ヨウ素 I_{2} と次のように反応する。
${VC_EQ}
${sampleText}に含まれるビタミンCの量を調べるため、次の実験を行った。

実験Ⅰ　${s3(cIs)} mol/L のヨウ素溶液（I_{2} を KI 水溶液に溶かしたもの）${s3(VI)} mL をコニカルビーカーにとり、デンプン水溶液を加えて、${s3(cS)} mol/L のチオ硫酸ナトリウム Na_{2}S_{2}O_{3} 水溶液で滴定すると、終点までに ${Vb.toFixed(2)} mL を要した。

実験Ⅱ
${op1}
ここに実験Ⅰと同じヨウ素溶液 ${s3(VI)} mL を加えてビタミンCをすべて反応させた後、デンプン水溶液を加え、残った I_{2} を同じ Na_{2}S_{2}O_{3} 水溶液で滴定すると、終点までに ${Vs.toFixed(2)} mL を要した。

I_{2} と Na_{2}S_{2}O_{3} は次のように反応する。
${THIO_EQ}
${commonNote}`;
    } else {
      const cs = (scene === "juice" ? [0.002, 0.0025, 0.005] : [0.005, 0.01, 0.02, 0.025]).filter((cc) => {
        const v = (nTrue / cc) * 1000;
        return v >= 8 && v <= 26;
      });
      need(cs.length > 0);
      cI = pick(cs);
      V = r2((nTrue / cI) * 1000);
      nVc = (cI * V) / 1000;
      if (method === "direct") {
        bur = buretData(V, "ヨウ素溶液");
        lead = `ビタミンC（アスコルビン酸 C_{6}H_{8}O_{6}）は、ヨウ素 I_{2} と次のように反応する。
${VC_EQ}
${sampleText}に含まれるビタミンCの量を調べるため、次の実験を行った。

${op1}
操作${scene === "tablet" ? 3 : 2}　デンプン水溶液を加え、${s3(cI)} mol/L のヨウ素溶液（I_{2} を KI 水溶液に溶かしたもの）をビュレットから滴下した。${scene === "tablet" ? "操作2・3" : "操作1・2"}を3回行った。${bur.note}

${bur.table}

${commonNote}`;
      } else {
        const who = scene === "tablet" ? "サプリメント" : scene === "drink" ? "清涼飲料水" : "オレンジジュース";
        const howTake =
          scene === "tablet"
            ? `1粒をすりつぶして水に溶かし、${Vf} mL にしました。その ${s3(Va)} mL をとりました。`
            : `${scene === "drink" ? "清涼飲料水" : "ジュース"} ${s3(Va)} mL をホールピペットでとりました。`;
        lead = `生徒が先生と相談しながら、${who}に含まれるビタミンC（アスコルビン酸 C_{6}H_{8}O_{6}）の量を調べた。

生徒：「${scene === "tablet" ? `袋には「1粒あたりビタミンC ${label} mg」と書いてあります。本当かどうか確かめたいです。` : scene === "drink" ? `ラベルには「100 mL あたりビタミンC ${label} mg」と書いてあります。本当かどうか確かめたいです。` : "ジュースにビタミンCがどれくらい入っているか調べたいです。"}」
先生：「ビタミンCはヨウ素と反応するよ。反応式は ${VC_EQ} だね。」
生徒：「${howTake}」
先生：「デンプン水溶液を加えて、${s3(cI)} mol/L のヨウ素溶液で滴定してみよう。」
生徒：「終点までに ${V.toFixed(2)} mL かかりました。」
先生：「${scene === "juice" ? "ジュースのほかの成分は I_{2} と反応しないと考えていいよ。" : "ほかの成分は I_{2} と反応しないと考えていいよ。"}分子量は 176 として計算しよう。」`;
      }
    }
    const mgTaken = nVc * VC.M * 1000;
    const result = scene === "tablet" ? (mgTaken * Vf) / Va : (mgTaken * 100) / Va; // mg/粒 か mg/100 mL
    const resultWhat =
      scene === "tablet"
        ? "サプリメント 1粒に含まれるビタミンC"
        : `${scene === "drink" ? "清涼飲料水" : "ジュース"} 100 mL に含まれるビタミンC`;
    const nSteps = () =>
      back
        ? [
            `実験Ⅰ：ヨウ素溶液 ${s3(back.VI)} mL 中の I_{2} は Na_{2}S_{2}O_{3} ${back.Vb.toFixed(2)} mL 分、実験Ⅱで残った I_{2} は ${back.Vs.toFixed(2)} mL 分`,
            `ビタミンCと反応した I_{2} ＝ ${s3(back.cS)} × (${back.Vb.toFixed(2)} − ${back.Vs.toFixed(2)})/1000 ÷ 2 ＝ ${sc3(nVc)} mol（I_{2} : S_{2}O_{3}^{2-} ＝ 1 : 2）`,
            `C_{6}H_{8}O_{6} も ${sc3(nVc)} mol（${takeName}中）`,
          ]
        : [
            `I_{2} ＝ ${s3(cI)} mol/L × ${V.toFixed(2)}/1000 L ＝ ${sc3(nVc)} mol`,
            `C_{6}H_{8}O_{6} : I_{2} ＝ 1 : 1 より、C_{6}H_{8}O_{6} も ${sc3(nVc)} mol（${takeName}中）`,
          ];

    const pool = [];
    // 滴下量の平均
    pool.push(() => {
      need(bur);
      const a = ans(V, { dp: 2, unit: "mL" });
      return {
        prompt: "終点までに要したヨウ素溶液の体積として計算に用いる値は何 mL か。正しく測定できたものの平均で答えよ。",
        ...a,
        steps: bur.steps,
        explanation: "滴下量は「終点の目盛り − 滴下前の目盛り」。終点を過ぎた測定は平均に入れない。",
      };
    });
    // 含まれる量（mg）
    pool.push(() => {
      const a = ans(result, { unit: "mg" });
      const last =
        scene === "tablet"
          ? `1粒（${Vf} mL）では ${Vf}/${Va} 倍：${f3(mgTaken)} × ${clean(Vf / Va)} ＝ ${eq(result, a)} mg`
          : `100 mL あたりでは 100/${Va} 倍：${f3(mgTaken)} × ${clean(100 / Va)} ＝ ${eq(result, a)} mg`;
      return {
        prompt: `${resultWhat}は何 mg か。`,
        ...a,
        steps: [...nSteps(), `質量 ＝ ${sc3(nVc)} mol × 176 g/mol ＝ ${f3(mgTaken)} mg`, last],
        explanation: back
          ? "2つの実験の滴下量の差が、ビタミンCと反応した I_{2} の分にあたる（逆滴定）。I_{2} : S_{2}O_{3}^{2-} ＝ 1 : 2 なので、Na_{2}S_{2}O_{3} の物質量を 2 で割る。実験Ⅱの滴下量だけを使うのは誤り。"
          : `${scene === "tablet" ? `滴定したのは水溶液A ${Va} mL だけなので、1粒（${Vf} mL）分に直す。` : `滴定したのは ${Va} mL だけなので、100 mL あたりに直す。`}C_{6}H_{8}O_{6} と I_{2} は 1 : 1 で反応する。`,
      };
    });
    // 表示値との比 / 必要な量
    pool.push(() => {
      if (scene === "juice") {
        const need100 = (100 / result) * 100;
        const a = ans(need100, { unit: "mL" });
        return {
          prompt: "ビタミンCを 100 mg とるには、このジュースを何 mL 飲めばよいか。",
          ...a,
          steps: [
            ...nSteps(),
            `100 mL あたりのビタミンC ＝ ${f3(result)} mg`,
            `100 mg ÷ ${f3(result)} mg × 100 mL ＝ ${eq(need100, a)} mL`,
          ],
          explanation: "まず 100 mL あたりの量を求め、比例で必要な体積を出す。滴定にとった体積あたりの量のまま比べないこと。",
        };
      }
      const pct = (result / label) * 100;
      const a = ans(pct, { unit: "％" });
      return {
        prompt: `測定で求めたビタミンCの量は、表示されている量の何％か。`,
        ...a,
        steps: [
          ...nSteps(),
          `${scene === "tablet" ? "1粒" : "100 mL"}あたり ${f3(result)} mg（${sc3(nVc)} × 176 × 1000 × ${scene === "tablet" ? `${Vf}/${Va}` : `100/${Va}`}）`,
          `${f3(result)} ÷ ${label} × 100 ＝ ${eq(pct, a)} ％`,
        ],
        explanation:
          "表示と同じ基準（1粒あたり、または 100 mL あたり）にそろえてから比べる。ビタミンCは空気中の酸素でも酸化されるため、表示より少なくなることがある。",
      };
    });
    // I2 のはたらき
    pool.push(() => {
      const q = textChoices("酸化剤としてはたらき、C_{6}H_{8}O_{6} から電子を受け取る", [
        "還元剤としてはたらき、C_{6}H_{8}O_{6} に電子を与える",
        "酸としてはたらき、C_{6}H_{8}O_{6} に H^{+} を与える",
        "塩基としてはたらき、C_{6}H_{8}O_{6} を中和する",
        "還元剤としてはたらき、C_{6}H_{8}O_{6} から電子を受け取る",
      ]);
      return {
        prompt: "この反応における I_{2} のはたらきとして最も適当なものを選べ。",
        ...q,
        steps: [
          "I_{2}（酸化数 0）は HI（I の酸化数 −1）に変わる",
          "酸化数が減る → I_{2} は還元される → 相手を酸化する酸化剤（電子を受け取る）",
        ],
        explanation:
          "ビタミンCは H 原子を失って（電子を失って）酸化され、I_{2} は電子を受け取って還元される。HI が生じるからといって酸塩基の反応ではない。",
      };
    });
    // 酸化数
    pool.push(() => {
      const q = textChoices("0 → −1", ["0 → ＋1", "−1 → 0", "＋1 → −1", "0 → −2"]);
      return {
        prompt: `反応 ${VC_EQ} で、I 原子の酸化数はどのように変化するか。最も適当なものを選べ。`,
        ...q,
        steps: ["単体の I_{2} の酸化数は 0", "HI では H が ＋1 なので I は −1。酸化数は 0 から −1 に減る"],
        explanation: "単体の酸化数は 0。化合物中の H は ＋1 として計算する。酸化数が減った I_{2} は還元された（酸化剤としてはたらいた）。",
      };
    });
    // 終点
    pool.push(() => {
      const right = back ? "溶液の青紫色が消えて無色になったとき" : "溶液がうすい青紫色になり、振り混ぜても色が消えなくなったとき";
      const wrong = back
        ? [
            "無色の溶液がうすい青紫色になり、色が消えなくなったとき",
            "溶液が赤紫色になったとき",
            "溶液が黄色から赤色に変わったとき",
            "白色の沈殿が生じたとき",
          ]
        : [
            "溶液の青紫色が消えて無色になったとき",
            "溶液が赤紫色になったとき",
            "溶液が黄色から赤色に変わったとき",
            "白色の沈殿が生じたとき",
          ];
      const q = textChoices(right, wrong);
      return {
        prompt: `${back ? "実験Ⅱ" : "この滴定"}の終点の判断として最も適当なものを選べ。`,
        ...q,
        steps: back
          ? ["デンプンは I_{2} があると青紫色", "Na_{2}S_{2}O_{3} で残った I_{2} を減らしていく → I_{2} がなくなると青紫色が消える"]
          : [
              "デンプンは I_{2} があると青紫色",
              "ビタミンCが残っている間は加えた I_{2} がすぐ反応して色が消える → ビタミンCがなくなると I_{2} が残り、青紫色が消えなくなる",
            ],
        explanation: back
          ? "逆滴定では I_{2} を減らしていくので、青紫色が消えたときが終点。直接 I_{2} を加える滴定とは色の変化が逆になる。"
          : "I_{2} を加えていく滴定なので、青紫色が現れて消えなくなったときが終点。一滴ごとに一瞬色づくだけのときはまだ終点ではない。",
      };
    });
    // 正誤
    pool.push(() => {
      const st = [
        {
          t: "C_{6}H_{8}O_{6} 1 mol と過不足なく反応する I_{2} は 2 mol である。",
          ok: false,
          why: "反応式の係数から 1 : 1。HI の係数 2 と取りちがえないこと。",
        },
        {
          t: "ホールピペットの内側が水でぬれていたので、はかり取る溶液で内側をすすいでから使った。",
          ok: true,
          why: "共洗い。水でぬれたまま使うと、はかり取った溶液がうすまってしまう。",
        },
        {
          t: "コニカルビーカーの内側が水でぬれていると、求まるビタミンCの量は小さくなる。",
          ok: false,
          why: "ビーカー内の物質量は変わらないので、滴下量も結果も変わらない。",
        },
        back
          ? {
              t: "実験Ⅱで Na_{2}S_{2}O_{3} の滴下量が少ないほど、試料に含まれるビタミンCは多い。",
              ok: true,
              why: "ビタミンCが多いほど残る I_{2} が少なく、それを滴定する Na_{2}S_{2}O_{3} も少ない。",
            }
          : {
              t: "終点の前は、滴下した I_{2} がすぐにビタミンCと反応するので、青紫色は振り混ぜると消える。",
              ok: true,
              why: "I_{2} が残らないうちはデンプンの青紫色は消える。",
            },
      ];
      return {
        ...seigo(st, "この実験に関する"),
        explanation: "反応式の係数、酸化数の増減、器具の扱い（共洗いが必要なのはホールピペット・ビュレット）を一つずつ確かめる。",
      };
    });
    // グラフ：生じた HI
    pool.push(() => {
      need(!back);
      const nEnd = 2 * nVc;
      const s = molScale(nEnd);
      const xa = axis(V * 1.6, 1);
      const xmax = xa.max;
      need(xmax > V * 1.3);
      const yv = (n) => clean(Math.round(n * s.k * 1000) / 1000);
      const ya = axis(yv(nEnd) * 1.5, 1);
      const X = { label: "加えたヨウ素溶液の体積（mL）", min: 0, max: xmax, step: xa.step };
      const Y = { label: `生じた HI の物質量（${s.label}）`, min: 0, max: ya.max, step: ya.step };
      const mk = (pts) => mini(X, Y, [line(pts)]);
      const correct = mk([
        [0, 0],
        [V, yv(nEnd)],
        [xmax, yv(nEnd)],
      ]);
      const w1 = mk([
        [0, 0],
        [V, yv(nVc)],
        [xmax, yv(nVc)],
      ]);
      const slopeEnd = Math.min(ya.max, yv((nEnd * xmax) / V));
      const w2 = mk([
        [0, 0],
        [r2((slopeEnd / yv(nEnd)) * V), slopeEnd],
      ]);
      const xb = Math.min(xmax, 2 * V);
      const w3 = mk([[0, 0], [xb, yv((nVc * xb) / V)], ...(xb < xmax ? [[xmax, yv((nVc * xb) / V)]] : [])]);
      return {
        prompt: `${scene === "tablet" ? "操作3" : method === "talk" ? "この滴定" : "操作2"}で、終点を過ぎてもヨウ素溶液を加え続けたとする。加えたヨウ素溶液の体積と、コニカルビーカー内で生じた HI の物質量の関係を表すグラフとして最も適当なものを選べ。`,
        ...graphChoices(correct, [w1, w2, w3]),
        steps: [
          `C_{6}H_{8}O_{6} 1 mol から HI 2 mol → 終点（${V.toFixed(2)} mL）で HI ＝ ${sc3(nVc)} × 2 ＝ ${sc3(nEnd)} mol`,
          "終点のあとはビタミンCが残っていないので、I_{2} を加えても HI は増えない（水平になる）",
        ],
        explanation:
          "HI は I_{2} 1 mol から 2 mol 生じる。終点で増え方が止まって水平になる。係数の 2 を見落とすと高さが半分のグラフを選んでしまう。",
      };
    });
    const titles = {
      tablet: "サプリメント中のビタミンCの定量",
      drink: "清涼飲料水中のビタミンCの定量",
      juice: "ジュース中のビタミンCの定量",
    };
    return { title: `${titles[scene]}${back ? "（逆滴定）" : ""}`, lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 3. 混合気体の密度と平均分子量
// ====================================================================
const GAS = {
  H2: { f: "H_{2}", name: "水素", M: 2 },
  He: { f: "He", name: "ヘリウム", M: 4 },
  CH4: { f: "CH_{4}", name: "メタン", M: 16 },
  NH3: { f: "NH_{3}", name: "アンモニア", M: 17 },
  N2: { f: "N_{2}", name: "窒素", M: 28 },
  CO: { f: "CO", name: "一酸化炭素", M: 28 },
  C2H6: { f: "C_{2}H_{6}", name: "エタン", M: 30 },
  O2: { f: "O_{2}", name: "酸素", M: 32 },
  Ar: { f: "Ar", name: "アルゴン", M: 40 },
  CO2: { f: "CO_{2}", name: "二酸化炭素", M: 44 },
  C3H8: { f: "C_{3}H_{8}", name: "プロパン", M: 44 },
  C4H10: { f: "C_{4}H_{10}", name: "ブタン", M: 58 },
};
const PAIRS = [
  { k: "H2O2", A: "H2", B: "O2", xs: [0.2, 0.25, 0.4, 0.5, 0.75, 0.8], scene: "水素と酸素だけからなる混合気体" },
  { k: "air", A: "N2", B: "O2", xs: [0.5, 0.6, 0.7, 0.75], scene: "窒素と酸素だけからなる気体（酸素の割合を高めた空気）" },
  {
    k: "COCO2",
    A: "CO",
    B: "CO2",
    xs: [0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75],
    scene: "一酸化炭素と二酸化炭素だけからなる混合気体（炭素を燃焼させて得た気体）",
  },
  { k: "natgas", A: "CH4", B: "C2H6", xs: [0.6, 0.7, 0.75, 0.8, 0.9], scene: "メタンとエタンだけからなる混合気体（天然ガスを模した気体）" },
  {
    k: "lpg",
    A: "C3H8",
    B: "C4H10",
    xs: [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8],
    scene: "プロパンとブタンだけからなる混合気体（LP ガスを模した気体）",
  },
  { k: "dive", A: "He", B: "O2", xs: [0.6, 0.7, 0.75, 0.8], scene: "ヘリウムと酸素だけからなる混合気体（潜水用の呼吸ガスを模した気体）" },
];

const mixedGas = {
  id: "mixed-gas-density",
  name: "混合気体の密度と平均分子量",
  gen() {
    const P = pick(PAIRS);
    const A = GAS[P.A];
    const B = GAS[P.B];
    const x = pick(P.xs);
    const Mtrue = x * A.M + (1 - x) * B.M;
    const layout = pick(["dens", "mass", "compare", "talk"]);
    const atoms = `原子量は H＝1.0${P.k === "dive" ? ", He＝4.0" : ""}, C＝12, N＝14, O＝16 とする。`;
    let lead;
    let Mm; // 測定値から求まる平均分子量
    let amt; // 小問で使う気体の量 { text, n }
    let mStep; // 平均分子量の求め方（途中式）
    let refGas = null;
    if (layout === "dens") {
      const d = Number((Mtrue / VM).toPrecision(3));
      Mm = d * VM;
      const Vq = pick([1.12, 2.24, 5.6, 11.2]);
      amt = { text: `この混合気体 ${s3(Vq)} L（${STD}）`, n: Vq / VM };
      mStep = [`1 mol（22.4 L）の質量 ＝ ${d.toPrecision(3)} g/L × 22.4 L ＝ ${f3(Mm)} g`];
      lead = `${P.scene}がある。この気体の密度を測定すると、${STD} で ${d.toPrecision(3)} g/L であった。気体はすべて理想気体とみなし、${STD} で 1 mol の体積は 22.4 L とする。${atoms}`;
    } else if (layout === "mass" || layout === "talk") {
      const V = pick([1.12, 2.24, 3.36, 4.48, 5.6]);
      const n = V / VM;
      const m = Number((n * Mtrue).toPrecision(3));
      Mm = m / n;
      amt = { text: `測定に用いた混合気体（${s3(V)} L）`, n };
      mStep = [`物質量 ＝ ${s3(V)} L ÷ 22.4 L/mol ＝ ${plain(n)} mol`, `平均のモル質量 ＝ ${s3(m)} g ÷ ${plain(n)} mol ＝ ${f3(Mm)} g/mol`];
      if (layout === "mass") {
        lead = `${P.scene}がある。この気体を、${STD} で ${s3(V)} L とって質量をはかると ${s3(m)} g であった。気体はすべて理想気体とみなし、${STD} で 1 mol の体積は 22.4 L とする。${atoms}`;
      } else {
        const vessel = pick([18, 22, 26]);
        lead = `生徒と先生が、混合気体の成分の割合を求める方法について話している。

先生：「この袋には、${P.scene.replace(/（.*）/, "")}が入っているよ。」
生徒：「どうやって割合を調べればいいですか。」
先生：「質量と体積がわかれば、平均分子量が求まるね。今日の実験室の気温は ${vessel} ℃だけど、体積は ${STD} に換算して考えればいいよ。」
生徒：「袋から気体を取り出して、${STD} に換算した体積が ${s3(V)} L になるようにしました。この気体の質量は ${s3(m)} g でした。」
先生：「${STD} で気体 1 mol の体積は 22.4 L だよ。平均分子量から、それぞれの気体の割合を考えてみよう。」

気体はすべて理想気体とみなす。${atoms}`;
      }
    } else {
      refGas = pick([GAS.O2, GAS.N2, GAS.Ar].filter((g) => Math.abs(g.M - Mtrue) > 1));
      const Vc = pick([0.224, 0.448, 0.56, 1.12]);
      const n = Vc / VM;
      const a = Number((n * refGas.M).toPrecision(3));
      const b = Number((n * Mtrue).toPrecision(3));
      need(near(a / n, refGas.M, 0.002));
      Mm = (refGas.M * b) / a;
      amt = { text: "実験Ⅱで容器に満たした混合気体", n: a / refGas.M };
      mStep = [
        "同じ温度・圧力・体積なので、容器に入る気体の物質量は実験Ⅰと実験Ⅱで等しい",
        `物質量 ＝ ${s3(a)} g ÷ ${refGas.M} g/mol ＝ ${plain(clean(a / refGas.M))} mol`,
        `平均のモル質量 ＝ ${s3(b)} g ÷ ${plain(clean(a / refGas.M))} mol ＝ ${f3(Mm)} g/mol`,
      ];
      lead = `${P.scene}の成分の割合を調べるため、次の実験を行った。

実験Ⅰ　容積が一定の容器の内部を真空にして質量をはかった。次に、${STD} で容器に${refGas.name} ${refGas.f} を満たして質量をはかると、${s3(a)} g 増えていた。
実験Ⅱ　同じ容器の内部を再び真空にし、${STD} で混合気体を満たして質量をはかると、真空のときより ${s3(b)} g 増えていた。

気体はすべて理想気体とみなし、${STD} で 1 mol の体積は 22.4 L とする。${atoms}${refGas.f === "Ar" ? "Ar の原子量は 40 とする。" : ""}`;
    }
    const xm = (B.M - Mm) / (B.M - A.M);
    need(Math.abs(xm - x) < 0.004);
    const nA = amt.n * x;
    const nB = amt.n * (1 - x);
    const pool = [];
    // 平均分子量
    pool.push(() => {
      const a = ans(Mm, { sig: 3 });
      return {
        prompt: `${layout === "compare" ? "実験Ⅰ・Ⅱの結果から、" : ""}この混合気体の平均分子量（見かけの分子量）はいくらか。`,
        ...a,
        unit: "",
        steps: [...mStep, `平均分子量 ＝ ${eq(Mm, a)}`],
        explanation:
          layout === "compare"
            ? "同温・同圧で同じ体積の気体は物質量が等しい（アボガドロの法則）。実験Ⅰの気体の分子量から容器内の物質量がわかり、実験Ⅱの質量をそれで割ると平均のモル質量になる。"
            : "混合気体 1 mol あたりの質量を求めると、その数値が平均分子量になる。",
      };
    });
    // 体積百分率
    pool.push(() => {
      const a = ans(x * 100, { unit: "％" });
      return {
        prompt: `この混合気体に含まれる${A.name}の体積百分率は何％か。`,
        ...a,
        steps: [
          `平均分子量 ${f3(Mm)}（${mStep.length > 1 ? "測定値から" : "密度 × 22.4 から"}）`,
          `${A.f} の物質量の割合を x とすると、${A.M}x ＋ ${B.M}(1 − x) ＝ ${f3(Mm)}`,
          `x ＝ (${B.M} − ${f3(Mm)}) ÷ (${B.M} − ${A.M}) ＝ ${plain(clean(Math.round(xm * 1000) / 1000))} → ${eq(x * 100, a)} ％`,
        ],
        explanation:
          "気体の体積の割合は物質量の割合と等しい。平均分子量は各成分の分子量を物質量の割合で重みづけした平均になる。質量の割合と取りちがえないこと。",
      };
    });
    // 成分の質量
    pool.push(() => {
      const mB = nB * B.M;
      const a = ans(mB, { unit: "g" });
      return {
        prompt: `${amt.text}に含まれる${B.name} ${B.f} の質量は何 g か。`,
        ...a,
        steps: [
          `混合気体の物質量 ＝ ${plain(clean(amt.n))} mol、${B.f} の割合 ＝ ${plain(clean(1 - x))}（平均分子量 ${f3(Mm)} から求める）`,
          `${B.f} ＝ ${plain(clean(amt.n))} × ${plain(clean(1 - x))} ＝ ${plain(clean(nB))} mol`,
          `質量 ＝ ${plain(clean(nB))} × ${B.M} ＝ ${eq(mB, a)} g`,
        ],
        explanation:
          "まず平均分子量から物質量の割合を出し、全体の物質量にかけて成分の物質量にする。体積百分率をそのまま質量の割合として使わないこと。",
      };
    });
    // 密度の比較（選ぶ）
    pool.push(() => {
      const cands = [GAS.H2, GAS.He, GAS.CH4, GAS.NH3, GAS.N2, GAS.O2, GAS.Ar, GAS.CO2].filter((g) => g !== A && g !== B);
      const heavier = cands.filter((g) => g.M > Mm + 1.5);
      const lighter = cands.filter((g) => g.M < Mm - 1.5);
      const dirs = [];
      if (heavier.length >= 1 && lighter.length >= 3) dirs.push(true);
      if (lighter.length >= 1 && heavier.length >= 3) dirs.push(false);
      need(dirs.length > 0);
      const askHeavy = pick(dirs);
      const right = askHeavy ? pick(heavier) : pick(lighter);
      const wrongs = askHeavy ? lighter : heavier;
      const fmt = (g) => `${g.name} ${g.f}`;
      const q = textChoices(fmt(right), shuffle(wrongs).slice(0, 4).map(fmt));
      return {
        prompt: `同じ温度・圧力で、この混合気体より密度が${askHeavy ? "大きい" : "小さい"}気体を、次のうちから一つ選べ。`,
        ...q,
        steps: [
          "同温・同圧では、気体の密度はモル質量（分子量）に比例する",
          `混合気体の平均分子量は ${f3(Mm)} → ${right.f}（${right.M}）は${askHeavy ? "これより大きい" : "これより小さい"}`,
        ],
        explanation: "同じ体積に同じ物質量が入るので、分子量の大きい気体ほど密度が大きい。混合気体は平均分子量で比べる。",
      };
    });
    // 反応後
    pool.push(() => {
      need(P.k !== "dive");
      const Vt = amt.n * VM; // 混合気体の体積（L）
      const VA = Vt * x;
      const VB = Vt * (1 - x);
      let val;
      let prompt;
      let steps;
      let expl;
      let unit = "L";
      if (P.k === "H2O2") {
        const leftH2 = VA - 2 * VB;
        val = leftH2 > 0 ? leftH2 : VB - VA / 2;
        const rest = leftH2 > 0 ? "H_{2}" : "O_{2}";
        prompt = `${amt.text}に点火して完全に反応させ、${STD} に戻した。残った気体の体積は何 L か。生じた水はすべて液体とし、その体積は無視できるものとする。`;
        steps = [
          `H_{2} ＝ ${f3(VA)} L、O_{2} ＝ ${f3(VB)} L（体積の比 ＝ 物質量の比）`,
          `2H_{2} ＋ O_{2} → 2H_{2}O より、H_{2} : O_{2} ＝ 2 : 1 で反応 → ${rest} が余る`,
          leftH2 > 0 ? `残る H_{2} ＝ ${f3(VA)} − ${f3(VB)} × 2` : `残る O_{2} ＝ ${f3(VB)} − ${f3(VA)} ÷ 2`,
        ];
        expl = "まずどちらが余るかを係数の比で決める。生じた水は液体なので、残る気体は余った方だけになる。";
      } else if (P.k === "air") {
        const mCuO = nB * 2 * 80;
        val = mCuO;
        unit = "g";
        prompt = `${amt.text}を、加熱した十分な量の銅に通して O_{2} をすべて反応させた（2Cu ＋ O_{2} → 2CuO）。生じた酸化銅(Ⅱ) CuO の質量は何 g か。Cu＝64 とする。`;
        steps = [
          `O_{2} の物質量 ＝ ${plain(clean(amt.n))} × ${plain(clean(1 - x))} ＝ ${plain(clean(nB))} mol`,
          `CuO は O_{2} の 2 倍：${plain(clean(nB * 2))} mol`,
          `CuO（式量 80）の質量 ＝ ${plain(clean(nB * 2))} × 80`,
        ];
        expl = "O_{2} 1 mol から CuO 2 mol ができる。O_{2} の質量（銅の質量の増加）と CuO の質量を取りちがえないこと。";
      } else if (P.k === "COCO2") {
        if (Math.random() < 0.5) {
          val = VA / 2;
          prompt = `${amt.text}に含まれる CO をすべて燃焼させるのに必要な O_{2} は、${STD} で何 L か。`;
          steps = [
            `CO ＝ ${f3(Vt)} × ${plain(x)} ＝ ${f3(VA)} L`,
            "2CO ＋ O_{2} → 2CO_{2} より、CO : O_{2} ＝ 2 : 1",
            `O_{2} ＝ ${f3(VA)} ÷ 2`,
          ];
          expl = "燃えるのは CO だけで、CO_{2} はこれ以上燃えない。混合気体全体の体積を使わないこと。";
        } else {
          val = Vt;
          prompt = `${amt.text}に十分な量の O_{2} を加えて CO をすべて燃焼させた。燃焼後の気体に含まれる CO_{2} の体積は、${STD} で何 L か。`;
          steps = [
            `CO ＝ ${f3(VA)} L、CO_{2} ＝ ${f3(VB)} L`,
            "2CO ＋ O_{2} → 2CO_{2} より、CO と同じ体積の CO_{2} が生じる",
            `CO_{2} ＝ ${f3(VB)} ＋ ${f3(VA)}`,
          ];
          expl = "はじめからあった CO_{2} も足す。C 原子の数は変わらないので、CO_{2} の体積はもとの混合気体の体積と同じになる。";
        }
      } else {
        const kA = P.k === "natgas" ? 2 : 5;
        const kB = P.k === "natgas" ? 3.5 : 6.5;
        val = VA * kA + VB * kB;
        prompt = `${amt.text}を完全燃焼させるのに必要な O_{2} は、${STD} で何 L か。`;
        steps =
          P.k === "natgas"
            ? [
                `CH_{4} ＝ ${f3(VA)} L、C_{2}H_{6} ＝ ${f3(VB)} L`,
                "CH_{4} ＋ 2O_{2} → CO_{2} ＋ 2H_{2}O、2C_{2}H_{6} ＋ 7O_{2} → 4CO_{2} ＋ 6H_{2}O",
                `O_{2} ＝ ${f3(VA)} × 2 ＋ ${f3(VB)} × 7/2`,
              ]
            : [
                `C_{3}H_{8} ＝ ${f3(VA)} L、C_{4}H_{10} ＝ ${f3(VB)} L`,
                "C_{3}H_{8} ＋ 5O_{2} → 3CO_{2} ＋ 4H_{2}O、2C_{4}H_{10} ＋ 13O_{2} → 8CO_{2} ＋ 10H_{2}O",
                `O_{2} ＝ ${f3(VA)} × 5 ＋ ${f3(VB)} × 13/2`,
              ];
        expl = `成分ごとに燃焼の反応式を書き、必要な O_{2} を足し合わせる。${P.k === "natgas" ? "2C_{2}H_{6}" : "2C_{4}H_{10}"} の係数 2 で割るのを忘れると多すぎる値になる。`;
      }
      const a = ans(val, { unit });
      steps.push(`＝ ${eq(val, a)} ${unit}`);
      return { prompt, ...a, steps, explanation: expl };
    });
    // 係数
    pool.push(() => {
      need(P.k === "natgas" || P.k === "lpg");
      const butane = P.k === "lpg" && Math.random() < 0.7;
      if (P.k === "natgas" || butane) {
        const f = butane ? "C_{4}H_{10}" : "C_{2}H_{6}";
        const right = butane ? [2, 13, 8, 10] : [2, 7, 4, 6];
        const wr = butane
          ? [
              [1, 13, 4, 5],
              [2, 9, 8, 10],
              [2, 13, 8, 5],
              [1, 6, 4, 5],
            ]
          : [
              [1, 7, 2, 3],
              [2, 5, 4, 6],
              [2, 7, 4, 3],
              [1, 4, 2, 3],
            ];
        return {
          prompt: `${f.replace(/_\{(\d+)\}/g, "_{$1}")} の完全燃焼は次の式で表される。係数 a〜d の組合せとして最も適当なものを選べ。ただし、係数は最も簡単な整数の比とする。\na ${f} ＋ b O_{2} → c CO_{2} ＋ d H_{2}O`,
          ...coefChoices(right, wr),
          steps: butane
            ? [
                "C と H の数から：C_{4}H_{10} 1 個 → CO_{2} 4 個、H_{2}O 5 個",
                "O 原子は 4×2 ＋ 5 ＝ 13 個 → O_{2} は 13/2 → 全体を 2 倍して 2, 13, 8, 10",
              ]
            : [
                "C と H の数から：C_{2}H_{6} 1 個 → CO_{2} 2 個、H_{2}O 3 個",
                "O 原子は 2×2 ＋ 3 ＝ 7 個 → O_{2} は 7/2 → 全体を 2 倍して 2, 7, 4, 6",
              ],
          explanation: "C → H → O の順に原子の数を合わせる。O_{2} の係数が分数になったら、全体を 2 倍して整数にする。",
        };
      }
      return {
        prompt:
          "プロパンの完全燃焼は次の式で表される。係数 a〜d の組合せとして最も適当なものを選べ。ただし、係数は最も簡単な整数の比とする。\na C_{3}H_{8} ＋ b O_{2} → c CO_{2} ＋ d H_{2}O",
        ...coefChoices(
          [1, 5, 3, 4],
          [
            [1, 4, 3, 4],
            [1, 5, 3, 8],
            [2, 7, 6, 4],
            [1, 3, 3, 4],
          ],
        ),
        steps: ["C_{3}H_{8} 1 個 → CO_{2} 3 個、H_{2}O 4 個", "O 原子は 3×2 ＋ 4 ＝ 10 個 → O_{2} は 5 個"],
        explanation: "C → H → O の順に原子の数を合わせる。H_{2}O の係数は H 原子の数の半分になる。",
      };
    });
    // 正誤
    pool.push(() => {
      const G2 = pick([A, B]);
      const st = [
        { t: "同じ温度・圧力で同じ体積の気体には、気体の種類によらず同じ数の分子が含まれる。", ok: true, why: "アボガドロの法則。" },
        {
          t: "混合気体の平均分子量は、成分の割合によらず、成分気体の分子量を足して 2 で割った値になる。",
          ok: false,
          why: "平均分子量は成分の物質量の割合で重みづけした平均で、割合によって変わる。",
        },
        {
          t: `同じ温度・圧力で、この混合気体の密度は${G2.name}の密度より大きい。`,
          ok: Mm > G2.M,
          why: `平均分子量 ${f3(Mm)} と ${G2.f} の分子量 ${G2.M} を比べる。同温・同圧では密度は分子量に比例する。`,
        },
        {
          t: `この混合気体に含まれる${A.name}と${B.name}の質量の比は、体積の比に等しい。`,
          ok: false,
          why: "体積の比は物質量の比。分子量がちがうので質量の比とは等しくない。",
        },
        {
          t: `この混合気体 22.4 L（${STD}）の質量は、平均分子量に g をつけた値になる。`,
          ok: true,
          why: "22.4 L は 1 mol なので、その質量は平均のモル質量に等しい。",
        },
      ];
      return {
        ...seigo(st, "この混合気体に関する"),
        explanation: "同温・同圧では「体積の比 ＝ 物質量の比」、密度は分子量に比例する。この2点で判断する。",
      };
    });
    const ttl = {
      dens: "混合気体の密度と組成",
      mass: "混合気体の質量と組成",
      compare: "容器を使った混合気体の平均分子量",
      talk: "混合気体の組成を調べる",
    };
    return { title: ttl[layout], lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 4. 同位体と原子量・放射性同位体による年代測定
// ====================================================================
const ELEM = [
  {
    sym: "Cl",
    name: "塩素",
    Z: 17,
    iso: [
      [35, 35.0, 75.8],
      [37, 37.0, 24.2],
    ],
    A: 35.5,
    di: [3, 1],
  },
  {
    sym: "Cu",
    name: "銅",
    Z: 29,
    iso: [
      [63, 62.9, 69.2],
      [65, 64.9, 30.8],
    ],
    A: 63.5,
  },
  {
    sym: "B",
    name: "ホウ素",
    Z: 5,
    iso: [
      [10, 10.0, 19.9],
      [11, 11.0, 80.1],
    ],
    A: 10.8,
  },
  {
    sym: "Li",
    name: "リチウム",
    Z: 3,
    iso: [
      [6, 6.02, 7.6],
      [7, 7.02, 92.4],
    ],
    A: null,
  },
  {
    sym: "Mg",
    name: "マグネシウム",
    Z: 12,
    iso: [
      [24, 24.0, 79.0],
      [25, 25.0, 10.0],
      [26, 26.0, 11.0],
    ],
    A: null,
  },
  {
    sym: "Br",
    name: "臭素",
    Z: 35,
    iso: [
      [79, 78.9, 50.7],
      [81, 80.9, 49.3],
    ],
    A: 79.9,
    di: [1, 1],
  },
  {
    sym: "Ag",
    name: "銀",
    Z: 47,
    iso: [
      [107, 107, 51.8],
      [109, 109, 48.2],
    ],
    A: 108,
  },
  {
    sym: "Ga",
    name: "ガリウム",
    Z: 31,
    iso: [
      [69, 68.9, 60.1],
      [71, 70.9, 39.9],
    ],
    A: 69.7,
  },
  {
    sym: "K",
    name: "カリウム",
    Z: 19,
    iso: [
      [39, 39.0, 93.3],
      [41, 41.0, 6.7],
    ],
    A: 39.1,
    note: "ごくわずかに含まれる ^{40}K は無視する。",
  },
];
const HALF = 5730;
const fmtRel = (v) => (v >= 100 ? String(v) : Number(v).toPrecision(3));

const isotopes = {
  id: "isotope-atomic-mass",
  name: "同位体と原子量・年代測定",
  gen() {
    const mode = pick(["forward", "forward", "reverse", "dating", "dating"]);
    const pool = [];
    let lead;
    let title;
    if (mode !== "dating") {
      const E = pick(mode === "reverse" ? ELEM.filter((e) => e.A && e.iso.length === 2) : ELEM);
      const iso = E.iso;
      const head = `| 同位体 | ${iso.map(([m]) => `^{${m}}${E.sym}`).join(" | ")} |`;
      const relRow = `| 相対質量 | ${iso.map(([, r]) => fmtRel(r)).join(" | ")} |`;
      const abRow = `| 存在比（％） | ${iso.map(([, , p]) => p.toFixed(1)).join(" | ")} |`;
      const Acalc = iso.reduce((s, [, r, p]) => s + (r * p) / 100, 0);
      if (mode === "forward") {
        title = `${E.name}の同位体と原子量`;
        lead = `${E.name}（元素記号 ${E.sym}、原子番号 ${E.Z}）には、天然に次の${iso.length === 2 ? "2" : "3"}種類の同位体が存在する。${E.note || ""}

${head}
${relRow}
${abRow}`;
      } else {
        title = `${E.name}の原子量と同位体の存在比`;
        lead = `${E.name}（元素記号 ${E.sym}、原子番号 ${E.Z}）には、天然に次の2種類の同位体が存在する。${E.note || ""}

${head}
${relRow}

${E.name}の原子量は ${E.A >= 100 ? E.A : E.A.toFixed(1)} である。`;
      }
      const [[m1, rA, pA], [m2, rB, pB]] = iso;
      const xRev = ((rB - E.A) / (rB - rA)) * 100; // 逆算した存在比（軽い方）
      // 原子量
      pool.push(() => {
        need(mode === "forward");
        const a = ans(Acalc, { dp: 1 });
        return {
          prompt: `表の値から、${E.name}の原子量を求めよ。`,
          ...a,
          unit: "",
          steps: [
            "原子量 ＝（各同位体の相対質量 × 存在比）の和",
            `＝ ${iso.map(([, r, p]) => `${fmtRel(r)} × ${p.toFixed(1)}/100`).join(" ＋ ")}`,
            `＝ ${eq(Acalc, a)}`,
          ],
          explanation: "原子量は同位体の相対質量を存在比で重みづけした平均。相対質量を単純に平均したり、質量数で計算したりしないこと。",
        };
      });
      // 存在比の逆算
      pool.push(() => {
        need(mode === "reverse");
        const a = ans(xRev, { dp: 0, unit: "％" });
        return {
          prompt: `^{${m1}}${E.sym} の存在比は何％か。`,
          ...a,
          steps: [
            `^{${m1}}${E.sym} を x ％とすると、^{${m2}}${E.sym} は（100 − x）％`,
            `${fmtRel(rA)} × x/100 ＋ ${fmtRel(rB)} × (100 − x)/100 ＝ ${E.A}`,
            `x ＝ (${fmtRel(rB)} − ${E.A}) ÷ (${fmtRel(rB)} − ${fmtRel(rA)}) × 100 ＝ ${eq(xRev, a)}`,
          ],
          explanation: "求める存在比を x とおいて、原子量の式に入れて解く。原子量が重い同位体寄りなら、重い同位体の方が多い。",
        };
      });
      // 中性子・電子の数
      pool.push(() => {
        const CH = { Cu: 2, Li: 1, Mg: 2, Ag: 1, K: 1 };
        const kind = E.di ? pick(["di", "atom"]) : CH[E.sym] ? pick(["atom", "ion"]) : "atom";
        let val;
        let prompt;
        let steps;
        if (kind === "di") {
          val = m1 - E.Z + (m2 - E.Z);
          prompt = `^{${m1}}${E.sym} 原子と ^{${m2}}${E.sym} 原子が結合した ${E.sym}_{2} 分子 1 個に含まれる中性子の数はいくつか。`;
          steps = [
            "中性子の数 ＝ 質量数 − 陽子の数（原子番号）",
            `^{${m1}}${E.sym}：${m1} − ${E.Z} ＝ ${m1 - E.Z}、^{${m2}}${E.sym}：${m2} − ${E.Z} ＝ ${m2 - E.Z}`,
            `合計 ${val}`,
          ];
        } else if (kind === "atom") {
          val = m2 - E.Z;
          prompt = `^{${m2}}${E.sym} 原子 1 個に含まれる中性子の数はいくつか。`;
          steps = ["中性子の数 ＝ 質量数 − 陽子の数（原子番号）", `${m2} − ${E.Z} ＝ ${val}`];
        } else {
          const ch = CH[E.sym];
          const m = pick(iso)[0];
          val = m - E.Z + (E.Z - ch);
          prompt = `^{${m}}${E.sym}^{${ch > 1 ? ch : ""}+} イオン 1 個に含まれる中性子の数と電子の数の和はいくつか。`;
          steps = [
            `陽子 ${E.Z} 個、中性子 ${m} − ${E.Z} ＝ ${m - E.Z} 個`,
            `電子は ${ch} 個失っているので ${E.Z} − ${ch} ＝ ${E.Z - ch} 個`,
            `和 ＝ ${m - E.Z} ＋ ${E.Z - ch} ＝ ${val}`,
          ];
        }
        const a = ans(val, { dp: 0 });
        return {
          prompt,
          ...a,
          unit: "",
          steps,
          explanation:
            "質量数 ＝ 陽子の数 ＋ 中性子の数。陽子の数は原子番号に等しい。陽イオンは電子を失っているので、電子の数は原子番号より少ない。",
        };
      });
      // 質量の割合
      pool.push(() => {
        need(mode === "forward" && iso.length === 2);
        const frac = ((rB * pB) / 100 / Acalc) * 100;
        const a = ans(frac, { unit: "％" });
        return {
          prompt: `天然の${E.name}の原子全体の質量のうち、^{${m2}}${E.sym} が占める割合は何％か。`,
          ...a,
          steps: [
            `原子 100 個で考える：^{${m2}}${E.sym} は ${pB.toFixed(1)} 個で、質量 ${fmtRel(rB)} × ${pB.toFixed(1)} ＝ ${r1(rB * pB)}`,
            `全体の質量 ＝ 原子量 × 100 ＝ ${r1(Acalc * 100)}`,
            `${r1(rB * pB)} ÷ ${r1(Acalc * 100)} × 100 ＝ ${eq(frac, a)} ％`,
          ],
          explanation: "存在比は原子の数の割合。質量の割合にするには相対質量をかけてから全体で割る。存在比の値をそのまま答えないこと。",
        };
      });
      // 二原子分子の割合
      pool.push(() => {
        need(E.di);
        const [u, v] = E.di;
        const p = u / (u + v);
        const q = 1 - p;
        const which = pick([0, 1, 2]);
        const fr = [p * p, 2 * p * q, q * q][which] * 100;
        const mass = [2 * m1, m1 + m2, 2 * m2][which];
        const fmt = (val) => String(clean(Math.round(val * 10) / 10));
        const wrongs = [p * 100, q * 100, p * p * 100, 2 * p * q * 100, q * q * 100, p * q * 100, 50, 100 / 3].filter(
          (w) => fmt(w) !== fmt(fr),
        );
        const qq = numChoices(fr, wrongs, fmt, "％");
        return {
          prompt: `簡単のため、^{${m1}}${E.sym} と ^{${m2}}${E.sym} の存在比を ${u} : ${v} とする。天然の ${E.sym}_{2} 分子のうち、相対質量が ${mass} のものは何％か。最も適当なものを選べ。`,
          ...qq,
          steps: [
            `^{${m1}}${E.sym} の割合 ${plain(p)}、^{${m2}}${E.sym} の割合 ${plain(q)}`,
            `${E.sym}_{2} の組合せ：^{${m1}}${E.sym}^{${m1}}${E.sym}（${2 * m1}）、^{${m1}}${E.sym}^{${m2}}${E.sym}（${m1 + m2}）、^{${m2}}${E.sym}^{${m2}}${E.sym}（${2 * m2}）`,
            `割合はそれぞれ ${plain(p)}^{2}、2 × ${plain(p)} × ${plain(q)}、${plain(q)}^{2} → 相対質量 ${mass} は ${fmt(fr)} ％`,
          ],
          explanation:
            "2つの原子をそれぞれ選ぶと考える。^{a}X^{b}X は「1個目が a で2個目が b」と「1個目が b で2個目が a」の2通りあるので 2 倍する。",
        };
      });
      // 同位体どうしで等しいもの
      pool.push(() => {
        const q = textChoices("陽子の数と電子の数", ["中性子の数", "質量数", "原子 1 個の質量", "中性子の数と電子の数"]);
        return {
          prompt: `^{${m1}}${E.sym} 原子と ^{${m2}}${E.sym} 原子で等しいものとして最も適当なものを選べ。`,
          ...q,
          steps: ["同位体は原子番号（陽子の数）が同じで、中性子の数が異なる原子", "原子では電子の数 ＝ 陽子の数 → 電子の数も等しい"],
          explanation:
            "同位体は中性子の数がちがうので、質量数も原子 1 個の質量も異なる。化学的性質を決める電子の数は同じなので、化学的性質はほぼ同じになる。",
        };
      });
      // 正誤
      pool.push(() => {
        const heavy = pB > pA;
        const st = [
          { t: "同位体どうしは、化学的性質がほぼ同じである。", ok: true, why: "電子の数（電子配置）が同じだから。" },
          { t: "同位体どうしは、陽子の数が異なる。", ok: false, why: "陽子の数（原子番号）は同じで、中性子の数が異なる。" },
          { t: "質量数は、陽子の数と中性子の数の和である。", ok: true, why: "電子の質量は非常に小さいので数えない。" },
          {
            t: `${E.name}の原子量は、^{${m1}}${E.sym} と ^{${m2}}${E.sym} の相対質量のちょうど中間の値である。`,
            ok: false,
            why: `存在比が等しくないので、存在比の大きい ^{${heavy ? m2 : m1}}${E.sym} 寄りの値になる。`,
          },
          {
            t: "原子量は、最も存在比の大きい同位体の質量数に等しい。",
            ok: false,
            why: "原子量はすべての同位体の相対質量を存在比で平均した値。",
          },
        ].filter((s) => !(s.t.includes("中間") && (iso.length !== 2 || Math.abs(pA - pB) < 5)));
        return {
          ...seigo(st, "同位体と原子量に関する"),
          explanation: "同位体は「陽子の数が同じで中性子の数がちがう」。原子量は存在比で重みづけした平均。",
        };
      });
    } else {
      // ---- 炭素の同位体と年代測定 ----
      const k = pick([1, 2, 3, 4]);
      const pct = 100 / 2 ** k;
      const sample = pick(["遺跡から出土した木炭", "地層から見つかった木片", "貝塚から出土した貝殻", "洞窟で見つかった動物の骨"]);
      const layout = pick(["pct", "count", "talk"]);
      const r0 = pick([13.6, 15.2, 16.0]);
      const r = r0 / 2 ** k;
      need(fits3(r));
      const table = `| 同位体 | ^{12}C | ^{13}C | ^{14}C |
| 相対質量 | 12.0 | 13.0 | 14.0 |
| 存在比（％） | 98.9 | 1.1 | ごくわずか |`;
      const intro14 = `^{14}C は放射線を出して別の元素に変わる放射性同位体で、その量が半分になるまでの時間（半減期）は ${HALF} 年である。大気中の CO_{2} に含まれる炭素のうち ^{14}C の割合はほぼ一定に保たれており、生きている生物の体内の炭素も同じ割合で ^{14}C を含む。生物が死ぬと新しい炭素を取りこまなくなるので、^{14}C の割合は半減期にしたがって減っていく。`;
      if (layout === "pct") {
        title = "炭素の同位体と年代測定";
        lead = `炭素には、次の3種類の同位体が天然に存在する。

${table}

${intro14}

${sample}の炭素に含まれる ^{14}C の割合を調べると、現在生きている生物の ${plain(pct)} ％であった。`;
      } else if (layout === "count") {
        title = "放射線の測定による年代測定";
        lead = `炭素には、次の3種類の同位体が天然に存在する。

${table}

${intro14}^{14}C が放射線を出す回数は、そこに含まれる ^{14}C の数に比例する。

実験Ⅰ　現在生きている植物から取り出した炭素 1.00 g では、^{14}C が放射線を出す回数は 1 分間に平均 ${r0.toFixed(1)} 回であった。
実験Ⅱ　${sample}から取り出した炭素 1.00 g では、同じ条件で 1 分間に平均 ${fmtSig(r, 3)} 回であった。`;
      } else {
        title = "年代測定の考え方";
        lead = `生徒と先生が、炭素の同位体を使った年代測定について話している。

生徒：「炭素には ^{12}C と ^{13}C のほかに、^{14}C という同位体もあるんですね。」
先生：「そう。^{12}C が 98.9 ％、^{13}C が 1.1 ％で、^{14}C はごくわずかだよ。相対質量はそれぞれ 12.0、13.0、14.0 としてよい。^{14}C は放射線を出して別の元素に変わっていく放射性同位体なんだ。」
生徒：「生きている生物の中の ^{14}C の割合は、大気と同じなんですよね。」
先生：「そうだね。死ぬと炭素を取りこまなくなるから、^{14}C は減っていく。量が半分になる時間、つまり半減期は ${HALF} 年だよ。」
生徒：「${sample}を調べたら、^{14}C の割合が現在生きている生物の ${plain(pct)} ％でした。」
先生：「では、${pct === 50 ? "それが何年前のものか" : "半減期を何回くり返したか"}考えてみよう。」`;
      }
      const ageSteps = () =>
        layout === "count"
          ? [
              `実験Ⅰ・Ⅱより、^{14}C の割合は現在の ${fmtSig(r, 3)} ÷ ${r0.toFixed(1)} ＝ 1/${2 ** k}`,
              `1/${2 ** k} ＝ (1/2)^{${k}} → 半減期 ${k} 回分`,
            ]
          : [`${plain(pct)} ％ ＝ 1/${2 ** k} ＝ (1/2)^{${k}}`, `→ 半減期 ${k} 回分`];
      // 年代
      pool.push(() => {
        const age = HALF * k;
        const a = ans(age, { sig: 3, unit: "年前" });
        return {
          prompt: `${layout === "count" ? "実験Ⅰ・Ⅱの結果から、" : ""}この${sample}の生物が死んだのはおよそ何年前と考えられるか。`,
          ...a,
          steps: [...ageSteps(), `${HALF} 年 × ${k} ＝ ${eq(age, a)} 年前`],
          explanation: "半減期ごとに 1/2 になるので、1/4 なら 2 回分、1/8 なら 3 回分。割合が 1/4 だから半減期の 4 倍、とするのは誤り。",
        };
      });
      // さらに時間がたったとき
      pool.push(() => {
        const mfut = pick([1, 2].filter((m) => k + m <= 4));
        const fut = pct / 2 ** mfut;
        const a = ans(fut, { dp: fut === Math.round(fut) ? 0 : Number.isInteger(fut * 10) ? 1 : 2, unit: "％" });
        return {
          prompt: `この${sample}を、今後さらに ${HALF * mfut} 年保存したとする。そのとき、含まれる炭素のうち ^{14}C の割合は、現在生きている生物の何％になるか。`,
          ...a,
          steps: [
            ...(layout === "count"
              ? [`現在は生きている生物の ${fmtSig(r, 3)} ÷ ${r0.toFixed(1)} × 100 ＝ ${plain(pct)} ％`]
              : [`現在は ${plain(pct)} ％`]),
            `${HALF * mfut} 年は半減期 ${mfut} 回分 → (1/2)^{${mfut}} 倍`,
            `${plain(pct)} × ${plain(1 / 2 ** mfut)} ＝ ${eq(fut, a)} ％`,
          ],
          explanation: "半減期は量に関係なく一定なので、今の値からさらに半分、半分になる。一定の量ずつ減ると考えて引き算しないこと。",
        };
      });
      // 炭素の原子量
      pool.push(() => {
        const Ac = 12.0 * 0.989 + 13.0 * 0.011;
        const a = ans(Ac, { dp: 1 });
        return {
          prompt: "^{14}C はごくわずかなので無視できるとして、炭素の原子量を求めよ。",
          ...a,
          unit: "",
          steps: ["原子量 ＝（相対質量 × 存在比）の和", `＝ 12.0 × 98.9/100 ＋ 13.0 × 1.1/100 ＝ ${eq(Ac, a)}`],
          explanation: "存在比の大きい ^{12}C の相対質量にとても近い値になる。12 と 13 を単純に平均して 12.5 としないこと。",
        };
      });
      // 中性子
      pool.push(() => {
        const ion = pick(["co2", "c"]);
        const val = ion === "co2" ? 8 + 8 + 8 : 8;
        const a = ans(val, { dp: 0 });
        return {
          prompt:
            ion === "co2"
              ? "^{14}C と ^{16}O からなる二酸化炭素 ^{14}C^{16}O_{2} 分子 1 個に含まれる中性子の数はいくつか。C の原子番号は 6、O の原子番号は 8 である。"
              : "^{14}C 原子 1 個に含まれる中性子の数はいくつか。C の原子番号は 6 である。",
          ...a,
          unit: "",
          steps:
            ion === "co2"
              ? ["中性子の数 ＝ 質量数 − 原子番号", "^{14}C：14 − 6 ＝ 8、^{16}O：16 − 8 ＝ 8", "8 ＋ 8 × 2 ＝ 24"]
              : ["中性子の数 ＝ 質量数 − 原子番号", "14 − 6 ＝ 8"],
          explanation: "^{14}C は ^{12}C より中性子が 2 個多い。陽子の数は同じなので、化学的には同じようにふるまう。",
        };
      });
      // グラフ
      pool.push(() => {
        const X = { label: "生物が死んでからの時間（×10³年）", min: 0, max: 24, step: 4 };
        const Y = { label: "14C の割合（現在の生物＝100）", min: 0, max: 100, step: 20 };
        const exp = (h) => {
          const pts = [];
          for (let t = 0; t <= 24; t += 1) pts.push([t, clean(Math.round(100 * 0.5 ** ((t * 1000) / h) * 10) / 10)]);
          return mini(X, Y, [line(pts)]);
        };
        const lin = mini(X, Y, [
          line([
            [0, 100],
            [11.46, 0],
            [24, 0],
          ]),
        ]);
        return {
          prompt:
            "生物が死んでからの時間と、その生物の炭素に含まれる ^{14}C の割合（現在生きている生物を 100 とする）の関係を表すグラフとして最も適当なものを選べ。",
          ...graphChoices(exp(HALF), [lin, exp(HALF / 2), exp(HALF * 2)]),
          steps: [
            `${HALF} 年（約 5.7×10^{3} 年）ごとに半分になる → 5.73 で 50、11.46 で 25、17.19 で 12.5`,
            "減り方はだんだんゆるやかになり、0 にはならない（直線ではない）",
          ],
          explanation:
            "半減期ごとに「残っている量の半分」が減るので、曲線になる。一定の量ずつ減る直線を選ぶと、半減期の 2 倍で 0 になってしまう。",
        };
      });
      // 正誤
      pool.push(() => {
        const st = [
          {
            t: "^{14}C と ^{12}C は陽子の数が同じなので、化学的性質はほぼ同じである。",
            ok: true,
            why: "どちらも原子番号 6 で電子の数が同じ。",
          },
          {
            t: "生物が生きている間は、体内の炭素に占める ^{14}C の割合は大気中とほぼ同じに保たれる。",
            ok: true,
            why: "呼吸や食物で炭素を取りこみ続けているから。",
          },
          {
            t: "^{14}C の割合が 1/2 になるまでの時間と、1/2 から 1/4 になるまでの時間は等しい。",
            ok: true,
            why: "半減期は残っている量によらず一定。",
          },
          { t: "^{14}C の原子核は、陽子 8 個と中性子 6 個からなる。", ok: false, why: "陽子 6 個（原子番号）と中性子 8 個。" },
          { t: "半減期の 2 倍の時間がたつと、^{14}C はすべてなくなる。", ok: false, why: "1/2 × 1/2 ＝ 1/4 が残る。" },
          {
            t: "生物が死んだ後、時間がたつほど体内の炭素に占める ^{14}C の割合は大きくなる。",
            ok: false,
            why: "新しい炭素を取りこまないので、^{14}C は減る一方。",
          },
        ];
        return {
          ...seigo(st, "炭素の同位体と年代測定に関する"),
          explanation: "同位体は陽子の数が同じで中性子の数がちがう。放射性同位体は半減期ごとに残りの半分になる。",
        };
      });
    }
    return { title, lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

// ====================================================================
// 5. 金属の製錬（鉄・銅・アルミニウム）
// ====================================================================
const SMELT_SEIGO = [
  {
    t: "高炉には、鉄鉱石・コークス・石灰石を入れ、下から熱風を吹きこむ。",
    ok: true,
    why: "コークスが燃えて高温になり、生じた気体が鉄の酸化物と反応する。",
  },
  {
    t: "高炉から得られる銑鉄は炭素を多く含み、酸素を吹きこんで炭素を減らすと鋼になる。",
    ok: true,
    why: "銑鉄は炭素を約 4％含みもろい。炭素を減らした鋼はねばり強い。",
  },
  {
    t: "イオン化傾向の大きい金属ほど、その化合物から単体を取り出しやすい。",
    ok: false,
    why: "イオン化傾向が大きい金属ほど陽イオンになりやすく、単体に戻しにくい。",
  },
  {
    t: "アルミニウムは、酸化アルミニウムを融解して電気分解することでつくられる。",
    ok: true,
    why: "Al はイオン化傾向が大きく、炭素などで還元できないので、融解した Al_{2}O_{3} を電気分解する。",
  },
  {
    t: "アルミニウムは、酸化アルミニウムを一酸化炭素で還元してつくられる。",
    ok: false,
    why: "Al はイオン化傾向が大きく、CO では還元できない。融解した Al_{2}O_{3} を電気分解する。",
  },
  {
    t: "アルミニウムを回収して再利用すると、鉱石からつくるよりはるかに少ないエネルギーですむ。",
    ok: true,
    why: "製錬に多量の電気エネルギーが必要なため、リサイクルの効果が大きい。",
  },
  {
    t: "製錬で金属の化合物が単体になるとき、金属の原子は酸化される。",
    ok: false,
    why: "酸化数が正から 0 に減るので、金属の原子は還元される。",
  },
];

const smelting = {
  id: "metal-smelting",
  name: "金属の製錬と物質量",
  gen() {
    const metal = pick(["fe2o3", "fe2o3", "fe3o4", "cu", "al"]);
    const layout = pick(["given", "analysis", "talk"]);
    const ind = layout !== "talk" ? Math.random() < 0.75 : true; // 工業の規模（t, m3）か、実験室の規模（g, L）か
    const U = ind ? { m: "t", v: "m^{3}", g: 1e6, l: 1e-3 } : { m: "g", v: "L", g: 1, l: 1 };
    const unitNote = ind ? (metal === "al" ? "1 t ＝ 1.0×10^{6} g とする。" : `1 t ＝ 1.0×10^{6} g、1 m^{3} ＝ 1.0×10^{3} L とする。`) : "";
    const gasNote = `気体の体積は ${STD} での値とし、1 mol の体積は 22.4 L とする。`;
    const pool = [];
    let lead;
    let title;
    // 共通の値
    let ore; // 鉱石（または原料）の質量（U.m）
    let frac; // 鉱石中の化合物の割合（測定値から求まる値）
    let comp; // 化合物 { f, name, M, k: 金属の原子の数, metal: { f, name, A } }
    let oreName;
    let reactEq;
    let analysis = null; // { w, d, text }
    if (metal === "fe2o3" || metal === "fe3o4") {
      comp =
        metal === "fe2o3"
          ? { f: "Fe_{2}O_{3}", name: "酸化鉄(Ⅲ)", M: 160, k: 2, O: 3, co: 3, ore: "赤鉄鉱" }
          : { f: "Fe_{3}O_{4}", name: "四酸化三鉄", M: 232, k: 3, O: 4, co: 4, ore: "磁鉄鉱" };
      comp.metal = { f: "Fe", name: "鉄", A: 56 };
      reactEq = metal === "fe2o3" ? "Fe_{2}O_{3} ＋ 3CO → 2Fe ＋ 3CO_{2}" : "Fe_{3}O_{4} ＋ 4CO → 3Fe ＋ 4CO_{2}";
      oreName = `${comp.ore}（主成分 ${comp.f}）を含む鉄鉱石`;
    } else if (metal === "cu") {
      comp = { f: "Cu_{2}S", name: "硫化銅(Ⅰ)", M: 160, k: 2, metal: { f: "Cu", name: "銅", A: 64 } };
      reactEq = "Cu_{2}S ＋ O_{2} → 2Cu ＋ SO_{2}";
      oreName = "硫化銅(Ⅰ) Cu_{2}S を含む銅の精鉱";
    } else {
      comp = { f: "Al_{2}O_{3}", name: "酸化アルミニウム", M: 102, k: 2, metal: { f: "Al", name: "アルミニウム", A: 27 } };
      reactEq = "2Al_{2}O_{3} → 4Al ＋ 3O_{2}";
      oreName = "ボーキサイト（Al_{2}O_{3} を含む鉱石）";
    }
    const Mx = comp.metal;
    const fracList =
      metal === "al" ? [0.45, 0.5, 0.55, 0.6] : metal === "cu" ? [0.6, 0.65, 0.7, 0.75, 0.8] : [0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9];
    ore = ind ? pick([100, 200, 250, 400, 500, 800, 1000]) : pick([10, 20, 25, 40, 50]);
    let fTrue = pick(fracList);
    if (layout === "analysis") {
      // 実験Ⅰ：鉱石の一部（w g）を分析し、化合物の割合を求める
      const w = pick([5, 10, 20]);
      let d;
      let text;
      if (metal === "fe2o3" || metal === "fe3o4") {
        d = Number(((w * fTrue * comp.O * 16) / comp.M).toPrecision(3));
        frac = (d * comp.M) / (comp.O * 16) / w;
        text = `実験Ⅰ　鉄鉱石の粉末 ${s3(w)} g を、水素を流しながら十分に加熱して ${comp.f} をすべて Fe に還元すると、固体の質量が ${s3(d)} g 減少した（${metal === "fe2o3" ? "Fe_{2}O_{3} ＋ 3H_{2} → 2Fe ＋ 3H_{2}O" : "Fe_{3}O_{4} ＋ 4H_{2} → 3Fe ＋ 4H_{2}O"}）。鉱石中の ${comp.f} 以外の成分は変化しないものとする。`;
      } else if (metal === "cu") {
        d = Number(((w * fTrue * 128) / 160).toPrecision(3));
        frac = (d * 160) / 128 / w;
        text = `実験Ⅰ　精鉱 ${s3(w)} g から、含まれる銅をすべて単体の銅として取り出すと、${s3(d)} g の銅が得られた。精鉱中の銅はすべて Cu_{2}S として含まれていたものとする。`;
      } else {
        d = Number((w * fTrue).toPrecision(3));
        frac = d / w;
        text = `実験Ⅰ　ボーキサイト ${s3(w)} g から、含まれる Al_{2}O_{3} だけをすべて取り出すと、${s3(d)} g であった。`;
      }
      need(Math.abs(frac - fTrue) < 0.004);
      analysis = { w, d, text };
    } else {
      frac = fTrue;
    }
    const nComp = (ore * frac * U.g) / comp.M; // mol
    const nMetal = nComp * comp.k;
    const mMetal = (nMetal * Mx.A) / U.g; // U.m
    const fracStr = `${plain(clean(frac * 100))} ％`;
    const where = ind ? "製鉄所" : "実験室";
    const matName = metal === "al" ? "ボーキサイト" : metal === "cu" ? "精鉱" : "鉄鉱石";
    const oreStr = ind ? giv(ore) : s3(ore);
    // 係数を問うときは、本文に係数つきの反応式を書かない
    const hideEq = metal !== "cu" && layout !== "talk" && Math.random() < 0.5;
    const eqText = hideEq
      ? metal === "al"
        ? "全体としては、Al_{2}O_{3} が Al と O_{2} に分かれる変化とみなせる。"
        : `${comp.f} は CO によって還元され、Fe と CO_{2} が生じる。`
      : `この反応は次の式で表される。\n${reactEq}`;
    const eqRef = hideEq
      ? metal === "al"
        ? "Al_{2}O_{3} から Al と O_{2} が生じる変化"
        : `${comp.f} と CO から Fe と CO_{2} が生じる反応`
      : `反応 ${reactEq}`;
    if (layout === "given") {
      title = `${Mx.name}の製錬`;
      lead = `${metal === "al" ? "アルミニウムは、ボーキサイトから取り出した Al_{2}O_{3} を融解し、電気分解してつくられる。" : metal === "cu" ? "銅は、黄銅鉱 CuFeS_{2} などの鉱石から硫化銅(Ⅰ) Cu_{2}S をつくり、これを炉の中で空気と反応させてつくられる。" : "鉄は、高炉の中で鉄鉱石をコークスから生じた一酸化炭素 CO で還元してつくられる。"}${eqText}

${ind ? `ある${metal === "al" || metal === "cu" ? "工場" : where}で` : "実験室で"}、${comp.f} を質量で ${fracStr} 含む${matName} ${oreStr} ${U.m} を原料として用いた。${comp.f} 以外の成分は反応しないものとし、${comp.f} はすべて反応するものとする。
${metal === "al" ? "" : gasNote}${unitNote}原子量は O＝16, S＝32, Al＝27, Fe＝56, Cu＝64 とする。`;
    } else if (layout === "analysis") {
      title = `鉱石の分析と${Mx.name}の製錬`;
      lead = `${oreName}から${Mx.name}をつくる。${hideEq ? eqText : `製錬の反応は次の式で表される。\n${reactEq}`}

${hideEq ? analysis.text.replace(/（Fe_\{[^）]*）/, "") : analysis.text}
実験Ⅱ　実験Ⅰと同じ${metal === "al" ? "ボーキサイト" : metal === "cu" ? "精鉱" : "鉄鉱石"} ${oreStr} ${U.m} を原料として用い、含まれる ${comp.f} をすべて反応させた。

${metal === "al" ? "" : gasNote}${unitNote}原子量は H＝1.0, O＝16, S＝32, Al＝27, Fe＝56, Cu＝64 とする。`;
    } else {
      title = `${Mx.name}の製錬を考える`;
      const plant = metal === "al" ? "アルミニウム工場" : metal === "cu" ? "銅の製錬所" : "製鉄所";
      lead = `${plant}の見学を終えた生徒が、先生と話している。

生徒：「${metal === "al" ? "ボーキサイトから取り出した Al_{2}O_{3} を融解して電気分解していました。" : metal === "cu" ? "Cu_{2}S を炉に入れて空気を吹きこむと、銅ができるそうです。" : "高炉には、鉄鉱石とコークスと石灰石を入れて、下から熱風を吹きこむそうです。"}」
先生：「反応式は ${reactEq} だね。」
生徒：「原料の${metal === "al" ? "ボーキサイト" : metal === "cu" ? "精鉱" : "鉄鉱石"}には ${comp.f} が質量で ${fracStr} 含まれていて、1 日に ${giv(ore)} t 使うそうです。工場の広さは約 ${pick([30, 50, 80])} 万 m^{2} だと聞きました。」
先生：「${comp.f} 以外の成分は反応せず、${comp.f} はすべて反応するとして計算してみよう。1 t は 1.0×10^{6} g だよ。${metal === "al" ? "" : `気体は ${STD} で 1 mol あたり 22.4 L、1 m^{3} は 1.0×10^{3} L だよ。`}」

原子量は O＝16, S＝32, Al＝27, Fe＝56, Cu＝64 とする。`;
    }
    const fracSteps = analysis
      ? metal === "fe2o3" || metal === "fe3o4"
        ? [
            `実験Ⅰ：減少した ${s3(analysis.d)} g は ${comp.f} 中の O → O ＝ ${s3(analysis.d)} ÷ 16 ＝ ${f3(analysis.d / 16)} mol`,
            `${comp.f} ＝ O ÷ ${comp.O} ＝ ${sc3(analysis.d / 16 / comp.O)} mol → ${f3((analysis.d / 16 / comp.O) * comp.M)} g → 割合 ＝ ${f3((analysis.d / 16 / comp.O) * comp.M)} ÷ ${s3(analysis.w)} × 100 ＝ ${plain(clean(frac * 100))} ％`,
          ]
        : metal === "cu"
          ? [
              `実験Ⅰ：Cu ＝ ${s3(analysis.d)} ÷ 64 ＝ ${f3(analysis.d / 64)} mol → Cu_{2}S はその半分`,
              `Cu_{2}S の質量 ＝ ${f3(analysis.d / 128)} × 160 ＝ ${f3((analysis.d / 128) * 160)} g → 割合 ＝ ${f3((analysis.d / 128) * 160)} ÷ ${s3(analysis.w)} × 100 ＝ ${plain(clean(frac * 100))} ％`,
            ]
          : [
              `実験Ⅰ：ボーキサイト ${s3(analysis.w)} g に Al_{2}O_{3} が ${s3(analysis.d)} g 含まれていた`,
              `割合 ＝ ${s3(analysis.d)} ÷ ${s3(analysis.w)} × 100 ＝ ${plain(clean(frac * 100))} ％`,
            ]
      : [];
    const compMassStr = `${comp.f} ＝ ${oreStr} ${U.m} × ${plain(clean(frac))} ＝ ${f3(ore * frac)} ${U.m}`;
    const nCompStr = `${comp.f}（式量 ${comp.M}）の物質量 ＝ ${f3(ore * frac)}${ind ? "×10^{6}" : ""} g ÷ ${comp.M} ＝ ${sc3(nComp)} mol`;
    // 係数
    pool.push(() => {
      need(hideEq);
      if (metal === "al") {
        return {
          prompt:
            "Al_{2}O_{3} の電気分解による全体の変化を次の式で表す。係数 a〜c の組合せとして最も適当なものを選べ。ただし、係数は最も簡単な整数の比とする。\na Al_{2}O_{3} → b Al ＋ c O_{2}",
          ...coefChoices(
            [2, 4, 3],
            [
              [1, 2, 3],
              [2, 4, 6],
              [1, 2, 1],
              [2, 2, 3],
            ],
          ),
          steps: ["Al_{2}O_{3} 1 個から Al 2 個、O 原子 3 個（O_{2} は 3/2 個）", "全体を 2 倍して 2, 4, 3"],
          explanation: "O 原子は O_{2} として出ていくので、O の数を偶数にそろえる必要がある。分数が出たら全体を 2 倍する。",
        };
      }
      const fe2 = metal === "fe2o3";
      return {
        prompt: `鉄の製錬の反応を次の式で表す。係数 a〜c の組合せとして最も適当なものを選べ。\n${comp.f} ＋ a CO → b Fe ＋ c CO_{2}`,
        ...coefChoices(
          fe2 ? [3, 2, 3] : [4, 3, 4],
          fe2
            ? [
                [3, 2, 2],
                [2, 2, 3],
                [3, 1, 3],
                [1, 2, 1],
              ]
            : [
                [3, 3, 3],
                [4, 3, 3],
                [2, 3, 2],
                [4, 2, 4],
              ],
        ),
        steps: fe2
          ? ["Fe の数：Fe_{2}O_{3} に 2 個 → b ＝ 2", "O の数：3 ＋ a ＝ 2c、C の数：a ＝ c → a ＝ c ＝ 3"]
          : ["Fe の数：Fe_{3}O_{4} に 3 個 → b ＝ 3", "O の数：4 ＋ a ＝ 2c、C の数：a ＝ c → a ＝ c ＝ 4"],
        explanation: "C の数から a と c は等しい。O の数を数えると、鉄の酸化物の O の数だけ CO が必要だとわかる。",
      };
    });
    // 金属の質量
    pool.push(() => {
      const a = ans(mMetal, { unit: U.m });
      return {
        prompt: `${layout === "analysis" ? "実験Ⅰの結果を用いると、実験Ⅱで" : "この原料から"}得られる${Mx.name}の質量は何 ${U.m} か。`,
        ...a,
        steps: [
          ...fracSteps,
          compMassStr,
          nCompStr,
          `${Mx.f} は ${comp.f} の ${comp.k} 倍：${sc3(nMetal)} mol → ${sc3(nMetal)} × ${Mx.A} g ＝ ${eq(mMetal, a)} ${U.m}`,
        ],
        explanation: `${analysis ? "実験Ⅰで求めた割合を実験Ⅱの原料に当てはめる。" : ""}${comp.f} 1 mol から ${Mx.f} が ${comp.k} mol 得られる。式量の比（${comp.k * Mx.A}/${comp.M}）をかけてもよい。鉱石全体の質量に直接かけないこと。`,
      };
    });
    // 銑鉄（炭素を含む）
    pool.push(() => {
      need(metal === "fe2o3" || metal === "fe3o4");
      need(ind);
      const C = pick([4.0, 4.5]);
      const pig = mMetal / (1 - C / 100);
      const a = ans(pig, { unit: "t" });
      return {
        prompt: `高炉から得られる銑鉄は、質量で ${C.toFixed(1)} ％の炭素を含み、残りはすべて鉄とする。${analysis ? "実験Ⅱで" : "この原料から"}得られる銑鉄は何 t か。`,
        ...a,
        steps: [
          ...fracSteps,
          `得られる Fe ＝ ${f3(mMetal)} t（${comp.f} ${f3(ore * frac)} t × ${comp.k * 56}/${comp.M}）`,
          `銑鉄の ${clean(100 - C)} ％が Fe なので、銑鉄 ＝ ${f3(mMetal)} ÷ ${plain(clean(1 - C / 100))} ＝ ${eq(pig, a)} t`,
        ],
        explanation: "銑鉄は鉄だけでなく炭素も含むので、鉄の質量より重くなる。鉄の質量に 0.96 などをかけて小さくしてしまわないこと。",
      };
    });
    // 気体の体積（CO または SO2）
    pool.push(() => {
      need(metal !== "al");
      const isFe = metal !== "cu";
      const nGas = isFe ? nComp * comp.co : nComp;
      const vol = nGas * VM * U.l;
      const a = ans(vol, { unit: U.v });
      const gas = isFe ? "CO" : "SO_{2}";
      return {
        prompt: `${isFe ? "反応に必要な CO " : "反応で生じる SO_{2} "}の体積は何 ${U.v} か。`,
        ...a,
        steps: [
          ...fracSteps,
          nCompStr,
          `反応式より ${gas} は ${comp.f} の ${isFe ? comp.co : 1} 倍：${sc3(nGas)} mol`,
          `体積 ＝ ${sc3(nGas)} × 22.4 L${ind ? " ÷ 1000" : ""} ＝ ${eq(vol, a)} ${U.v}`,
        ],
        explanation: isFe
          ? `${comp.f} 1 mol に CO が ${comp.co} mol 必要。得られる Fe の物質量（${comp.k} 倍）と取りちがえないこと。${ind ? "L から m^{3} への換算（÷1000）も忘れずに。" : ""}`
          : `Cu_{2}S 1 mol から SO_{2} 1 mol。Cu の物質量（2 倍）を使うと 2 倍の値になる。${ind ? "L から m^{3} への換算（÷1000）も忘れずに。" : ""}`,
      };
    });
    // 原料の割合（純度）を逆に求める
    pool.push(() => {
      need(layout !== "talk");
      if (analysis) {
        const a = ans(frac * 100, { unit: "％" });
        return {
          prompt: `実験Ⅰの結果から、この${metal === "al" ? "ボーキサイト" : metal === "cu" ? "精鉱" : "鉄鉱石"}に含まれる ${comp.f} の割合は質量で何％か。`,
          ...a,
          steps: fracSteps,
          explanation:
            metal === "fe2o3" || metal === "fe3o4"
              ? `減った質量は ${comp.f} から抜けた酸素の質量。${comp.f} 1 mol から O が ${comp.O} mol 抜ける。減少量を鉄の質量としないこと。`
              : metal === "cu"
                ? "Cu_{2}S 1 mol に Cu 2 mol が含まれる。銅の質量をそのまま Cu_{2}S の質量としないこと。"
                : "取り出した Al_{2}O_{3} の質量を、もとのボーキサイトの質量で割る。",
        };
      }
      const f2v = pick(fracList.filter((f) => f !== frac));
      const ore2 = ind ? pick([100, 200, 500]) : pick([10, 20, 50]);
      const m2 = Number(((ore2 * f2v * comp.k * Mx.A) / comp.M).toPrecision(3));
      const fcalc = ((m2 / Mx.A / comp.k) * comp.M) / ore2;
      need(Math.abs(fcalc - f2v) < 0.004);
      const a = ans(fcalc * 100, { unit: "％" });
      return {
        prompt: `別の${metal === "al" ? "ボーキサイト" : metal === "cu" ? "精鉱" : "鉄鉱石"} ${giv(ore2)} ${U.m} を用いて同じように反応させると、${Mx.name}が ${giv(m2)} ${U.m} 得られた。この原料に含まれる ${comp.f} の割合は質量で何％か。`,
        ...a,
        steps: [
          `${Mx.f} ＝ ${giv(m2)}${ind ? "×10^{6}" : ""} g ÷ ${Mx.A} ＝ ${sc3((m2 * U.g) / Mx.A)} mol`,
          `${comp.f} はその 1/${comp.k}：${sc3((m2 * U.g) / Mx.A / comp.k)} mol → ${f3((m2 / Mx.A / comp.k) * comp.M)} ${U.m}`,
          `${f3((m2 / Mx.A / comp.k) * comp.M)} ÷ ${giv(ore2)} × 100 ＝ ${eq(fcalc * 100, a)} ％`,
        ],
        explanation: `得られた金属から ${comp.f} の質量にもどしてから原料の質量で割る。金属の質量をそのまま原料の質量で割ると、${comp.f} の割合ではなく${Mx.name}の割合になる。`,
      };
    });
    // 必要な原料（アルミニウム）
    pool.push(() => {
      need(metal === "al");
      const target = ind ? pick([1.0, 2.0, 5.0, 10]) : pick([2.7, 5.4, 10.8]);
      const nAl = (target * U.g) / 27;
      const needOre = ((nAl / 2) * 102) / U.g / frac;
      const a = ans(needOre, { unit: U.m });
      return {
        prompt: `${layout === "analysis" ? "実験Ⅰと同じボーキサイトから" : "このボーキサイトから"}アルミニウムを ${giv(target)} ${U.m} つくるには、ボーキサイトが何 ${U.m} 必要か。`,
        ...a,
        steps: [
          ...fracSteps,
          `Al ＝ ${giv(target)}${ind ? "×10^{6}" : ""} g ÷ 27 ＝ ${sc3(nAl)} mol → Al_{2}O_{3} はその半分：${sc3(nAl / 2)} mol`,
          `Al_{2}O_{3} の質量 ＝ ${sc3(nAl / 2)} × 102 ＝ ${f3(((nAl / 2) * 102) / U.g)} ${U.m}`,
          `ボーキサイト ＝ ${f3(((nAl / 2) * 102) / U.g)} ÷ ${plain(clean(frac))} ＝ ${eq(needOre, a)} ${U.m}`,
        ],
        explanation:
          "2Al_{2}O_{3} から 4Al なので Al_{2}O_{3} : Al ＝ 1 : 2。最後にボーキサイト中の Al_{2}O_{3} の割合で割る（かけると小さすぎる値になる）。",
      };
    });
    // 酸化数
    pool.push(() => {
      if (metal === "fe2o3") {
        const q = textChoices("＋3", ["＋2", "＋6", "−3", "0"]);
        return {
          prompt: "Fe_{2}O_{3} 中の Fe 原子の酸化数として最も適当なものを選べ。",
          ...q,
          steps: ["O の酸化数は −2、化合物全体の酸化数の和は 0", "2x ＋ (−2)×3 ＝ 0 より x ＝ ＋3"],
          explanation: "Fe は ＋3 → 0 と酸化数が減るので還元される。化学式の数字 2 や 3 をそのまま酸化数としないこと。",
        };
      }
      if (metal === "fe3o4") {
        const q = textChoices("＋2 → ＋4", ["＋4 → ＋2", "−2 → ＋4", "0 → ＋4", "＋2 → ＋2（変化しない）"]);
        return {
          prompt: `${eqRef}で、CO 中の C 原子の酸化数はどのように変化するか。最も適当なものを選べ。`,
          ...q,
          steps: [
            "CO：x ＋ (−2) ＝ 0 → ＋2、CO_{2}：x ＋ (−2)×2 ＝ 0 → ＋4",
            "酸化数が増える → CO は酸化される → 相手（Fe_{3}O_{4}）を還元する還元剤",
          ],
          explanation: "自分が酸化される物質が還元剤。Fe_{3}O_{4} 中の Fe は ＋2 と ＋3 の両方を含み、どちらも 0 に減って還元される。",
        };
      }
      if (metal === "cu") {
        const q = textChoices("−2 → ＋4", ["＋2 → ＋4", "−2 → ＋6", "＋4 → −2", "0 → ＋4"]);
        return {
          prompt: "反応 Cu_{2}S ＋ O_{2} → 2Cu ＋ SO_{2} で、S 原子の酸化数はどのように変化するか。最も適当なものを選べ。",
          ...q,
          steps: ["Cu_{2}S：Cu は ＋1 なので 2×(＋1) ＋ x ＝ 0 → S は −2", "SO_{2}：x ＋ (−2)×2 ＝ 0 → ＋4"],
          explanation:
            "この反応では S が酸化され（−2 → ＋4）、Cu（＋1 → 0）と O（0 → −2）が還元される。Cu_{2}S の Cu を ＋2 とすると S の酸化数をまちがえる。",
        };
      }
      const q = textChoices("＋3", ["＋2", "＋6", "−3", "＋1.5"]);
      return {
        prompt: "Al_{2}O_{3} 中の Al 原子の酸化数として最も適当なものを選べ。",
        ...q,
        steps: ["O の酸化数は −2、化合物全体の和は 0", "2x ＋ (−2)×3 ＝ 0 より x ＝ ＋3"],
        explanation: "Al は ＋3 → 0 と還元される。イオン化傾向が大きく、炭素や CO では還元できないので電気分解を使う。",
      };
    });
    // 還元剤・酸化された原子
    pool.push(() => {
      need(metal !== "al");
      if (metal === "cu") {
        const q = textChoices("Cu_{2}S 中の S 原子", [
          "Cu_{2}S 中の Cu 原子",
          "O_{2} 中の O 原子",
          "Cu_{2}S 中の Cu 原子と S 原子の両方",
          "どの原子も酸化されていない",
        ]);
        return {
          prompt: "反応 Cu_{2}S ＋ O_{2} → 2Cu ＋ SO_{2} で酸化された原子として最も適当なものを選べ。",
          ...q,
          steps: ["Cu：＋1 → 0（還元）、O：0 → −2（還元）", "S：−2 → ＋4（酸化数が増える → 酸化された）"],
          explanation:
            "1つの反応で、Cu と O の2種類の原子が還元され、S が酸化されている。O_{2} がいつも酸化剤であることから、O が酸化されたと考えないこと。",
        };
      }
      const q = textChoices("CO", ["CO_{2}", "O_{2}", "Fe", comp.f]);
      return {
        prompt: `${eqRef}で、還元剤としてはたらいている物質として最も適当なものを選べ。`,
        ...q,
        steps: ["CO（C：＋2）は CO_{2}（C：＋4）になる → 酸化数が増える", "自分が酸化される物質が還元剤 → CO が鉄の酸化物を還元している"],
        explanation: "鉄の酸化物は O を失って還元され、CO は O を受け取って酸化される。還元されてできる Fe を還元剤と取りちがえないこと。",
      };
    });
    // 正誤
    pool.push(() => {
      const extra =
        metal === "cu"
          ? [
              {
                t: "炉で得られた銅（粗銅）は、さらに電気分解を利用して純度を高める。",
                ok: true,
                why: "粗銅を陽極、純銅を陰極にして電気分解する（電解精錬）。",
              },
            ]
          : metal === "al"
            ? []
            : [];
      return {
        ...seigo([...SMELT_SEIGO, ...extra], "金属の製錬に関する"),
        explanation: "製錬は金属の化合物を還元して単体にする操作。イオン化傾向が大きい金属ほど還元しにくく、Al は電気分解でつくる。",
      };
    });
    return { title, lead, graphs: [], questions: pickQuestions(pool, 3) };
  },
};

export default [dissolvedOxygen, vitaminC, mixedGas, isotopes, smelting];

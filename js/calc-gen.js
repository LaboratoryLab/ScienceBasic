// 化学基礎の計算問題を、数値を変えて自動でつくる（#c-calc の計算問題ページで使う）。
// 画面の部品は js/calc.js、ここは問題をつくるだけ（DOM を使わないので scripts/test-calc.mjs からも読める）。
//
// つくる問題（1問）の形：
//   { prompt, answer, display, unit, sci, format, steps, explanation }
//   answer は計算どおりの値（丸める前）、display は画面に出す答え（有効数字をそろえたもの）。
//   答え合わせは、answer から 2% 以内か display から 0.5% 以内なら正解（js/calc.js の isCorrect）。
// 数値の決め方：
//   - 与える数値は有効数字3桁まで、答えは有効数字2桁（pH は整数、原子量は小数第1位）。
//   - 答えの丸めの差が 2.5% をこえる組み合わせ（四捨五入の境目に近いもの）はつくり直す。
//   - 答えは 0 以上（数字キーボードで − を打てないため）。10 の指数を入れる問題は指数が 0 以上のときだけにする。
//   - 物質・反応・濃度は高校化学の範囲で現実にある値にする。

// ---------- 定数 ----------
export const ATOMIC = {
  H: 1.0,
  C: 12,
  N: 14,
  O: 16,
  Na: 23,
  Mg: 24,
  Al: 27,
  S: 32,
  Cl: 35.5,
  Ar: 40,
  K: 39,
  Ca: 40,
  Mn: 55,
  Fe: 56,
  Cu: 64,
  Zn: 65,
};
const NA = 6.0e23;
const VM = 22.4; // 0℃・1.013×10^5 Pa での気体 1 mol の体積（L）
const STD = "0℃・1.013×10^{5} Pa";
export const CONSTANTS_NOTE =
  "原子量 H＝1.0, C＝12, N＝14, O＝16, Na＝23, Mg＝24, Al＝27, S＝32, Cl＝35.5, K＝39, Ca＝40, Cu＝64, Zn＝65　アボガドロ定数 6.0×10^{23}/mol　気体 1 mol の体積 22.4 L（0℃・1.013×10^{5} Pa）";

// ---------- 小さな道具 ----------
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const clean = (x) => Number(x.toPrecision(12)); // 浮動小数の誤差を落とす
const exp10 = (x) => Math.floor(Math.log10(Math.abs(x)) + 1e-9);

// 有効数字 n 桁の文字列。大きい数（1万以上）は □×10^{□} の形
export function fmtSig(x, n = 2) {
  if (x === 0) return "0";
  const e = exp10(x);
  const r = clean(Math.round(x / 10 ** (e - n + 1)) * 10 ** (e - n + 1));
  const e2 = exp10(r);
  if (e2 >= 4 || e2 < -3) return sciStr(r, n);
  const dec = Math.max(0, n - 1 - e2);
  return r.toFixed(dec);
}
// □.□×10^{□}
export function sciStr(x, n = 2) {
  const e = exp10(x);
  const m = clean(x / 10 ** e);
  return `${m.toFixed(n - 1)}×10^{${e}}`;
}
// 有効数字 n 桁に丸めた値
export const roundSig = (x, n = 2) => {
  if (x === 0) return 0;
  const e = exp10(x);
  return clean(Math.round(x / 10 ** (e - n + 1)) * 10 ** (e - n + 1));
};
// 与える数値の書き方：計算に使う桁だけを書く（ただし少なくとも2桁）
function giv(x, min = 2) {
  const s = String(clean(Number(x.toPrecision(3))));
  const digits = s.replace(/^[0.]+/, "").replace(".", "").length;
  if (digits >= min || (Number.isInteger(x) && Math.abs(x) >= 10)) return s;
  return clean(x).toFixed(Math.max(0, min - 1 - exp10(x)));
}
// 3桁までの数か
const fits3 = (x) => Math.abs(clean(Number(x.toPrecision(3))) - x) < 1e-9 * Math.max(1, Math.abs(x));

class Retry extends Error {}
const need = (cond) => {
  if (!cond) throw new Retry();
};

// 答えをまとめる。sig は有効数字の桁数、dp は小数第何位まで（pH・原子量）
function answer(value, { sig = 2, dp = null, unit = "", sci = null } = {}) {
  need(Number.isFinite(value) && value > 0);
  let shown;
  let display;
  if (dp !== null) {
    shown = clean(Math.round(value * 10 ** dp) / 10 ** dp);
    display = shown.toFixed(dp);
  } else {
    shown = roundSig(value, sig);
    display = fmtSig(value, sig);
  }
  need(Math.abs(shown - value) <= 0.025 * value);
  const useSci = sci === null ? exp10(shown) >= 4 : sci;
  if (useSci) {
    need(exp10(shown) >= 0); // 指数の欄に − を入れさせない
    display = sciStr(shown, sig);
  }
  const format =
    dp === 0
      ? "整数で答えよ。"
      : dp
        ? `小数第${dp}位まで答えよ。`
        : useSci
          ? `有効数字${sig}桁で、□.□×10^{□} の形で答えよ。`
          : `有効数字${sig}桁で答えよ。`;
  return { answer: clean(value), display, unit, sci: useSci, format };
}
// 途中式で、計算の値と丸めた答えを並べる（同じなら1つ）
const eq = (value, a) => {
  const exact = a.sci ? sciStr(value, 3) : String(clean(Number(value.toPrecision(4))));
  const shown = a.display;
  const same =
    Math.abs(Number(exact.replace("×10^{", "e").replace("}", "")) - Number(shown.replace("×10^{", "e").replace("}", ""))) < 1e-9 * value;
  return same ? `${shown}` : `${exact} ≒ ${shown}`;
};

// ---------- 物質 ----------
// f: 画面に出す式（_{ } で下付き）, el: 元素の数, gas: 常温で気体
function sub(name, f, el, extra = {}) {
  const M = clean(Object.entries(el).reduce((a, [k, v]) => a + ATOMIC[k] * v, 0));
  return { name, f, el, M, ...extra };
}
const S = {
  H2O: sub("水", "H_{2}O", { H: 2, O: 1 }),
  CO2: sub("二酸化炭素", "CO_{2}", { C: 1, O: 2 }, { gas: true }),
  O2: sub("酸素", "O_{2}", { O: 2 }, { gas: true }),
  H2: sub("水素", "H_{2}", { H: 2 }, { gas: true }),
  N2: sub("窒素", "N_{2}", { N: 2 }, { gas: true }),
  NH3: sub("アンモニア", "NH_{3}", { N: 1, H: 3 }, { gas: true }),
  CH4: sub("メタン", "CH_{4}", { C: 1, H: 4 }, { gas: true }),
  C3H8: sub("プロパン", "C_{3}H_{8}", { C: 3, H: 8 }, { gas: true }),
  NaCl: sub("塩化ナトリウム", "NaCl", { Na: 1, Cl: 1 }),
  NaOH: sub("水酸化ナトリウム", "NaOH", { Na: 1, O: 1, H: 1 }),
  KOH: sub("水酸化カリウム", "KOH", { K: 1, O: 1, H: 1 }),
  H2SO4: sub("硫酸", "H_{2}SO_{4}", { H: 2, S: 1, O: 4 }),
  CaCO3: sub("炭酸カルシウム", "CaCO_{3}", { Ca: 1, C: 1, O: 3 }),
  C6H12O6: sub("グルコース", "C_{6}H_{12}O_{6}", { C: 6, H: 12, O: 6 }),
  C2H5OH: sub("エタノール", "C_{2}H_{5}OH", { C: 2, H: 6, O: 1 }),
  CuSO4: sub("硫酸銅(Ⅱ)", "CuSO_{4}", { Cu: 1, S: 1, O: 4 }),
  MgO: sub("酸化マグネシウム", "MgO", { Mg: 1, O: 1 }),
  CuO: sub("酸化銅(Ⅱ)", "CuO", { Cu: 1, O: 1 }),
  Mg: sub("マグネシウム", "Mg", { Mg: 1 }),
  Zn: sub("亜鉛", "Zn", { Zn: 1 }),
  Al: sub("アルミニウム", "Al", { Al: 1 }),
  Cu: sub("銅", "Cu", { Cu: 1 }),
  HCl: sub("塩化水素", "HCl", { H: 1, Cl: 1 }, { gas: true }),
  NaHCO3: sub("炭酸水素ナトリウム", "NaHCO_{3}", { Na: 1, H: 1, C: 1, O: 3 }),
  Na2CO3: sub("炭酸ナトリウム", "Na_{2}CO_{3}", { Na: 2, C: 1, O: 3 }),
  H2O2: sub("過酸化水素", "H_{2}O_{2}", { H: 2, O: 2 }),
  SO2: sub("二酸化硫黄", "SO_{2}", { S: 1, O: 2 }, { gas: true }),
};
const label = (s) => `${s.name}（${s.f}）`;
const molarMassStep = (s) => {
  const parts = Object.entries(s.el).map(([k, v]) => (v === 1 ? `${ATOMIC[k]}` : `${ATOMIC[k]}×${v}`));
  return parts.length > 1 || Object.values(s.el)[0] > 1
    ? `${s.f} のモル質量 ＝ ${parts.join(" ＋ ")} ＝ ${s.M} g/mol`
    : `${s.f} のモル質量 ＝ ${s.M} g/mol`;
};

const NICE_MOL = [0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 0.8, 1.2, 1.5, 2, 2.5, 3];
const NICE_GAS_MOL = [0.1, 0.15, 0.2, 0.25, 0.4, 0.5, 0.75, 1.5, 2, 2.5, 3];

// ---------- 1. 物質量 ----------
const mole = {
  id: "mole",
  title: "物質量（mol）の計算",
  unit: "物質量と化学反応式",
  desc: "質量・粒子の数・気体の体積と物質量の行き来。すべての計算の土台です。",
  types: [
    {
      id: "m2n",
      name: "質量 → 物質量",
      gen() {
        const s = pick([S.H2O, S.CO2, S.O2, S.NaCl, S.NaOH, S.H2SO4, S.CaCO3, S.C6H12O6, S.CH4, S.NH3, S.C2H5OH, S.MgO]);
        const n = pick(NICE_MOL);
        const m = clean(n * s.M);
        need(fits3(m));
        const a = answer(n, { unit: "mol" });
        return {
          prompt: `${label(s)} ${giv(m)} g の物質量は何 mol か。`,
          ...a,
          steps: [molarMassStep(s), `物質量 ＝ 質量 ÷ モル質量 ＝ ${giv(m)} g ÷ ${s.M} g/mol`, `＝ ${eq(n, a)} mol`],
          explanation: "質量（g）をモル質量（g/mol）で割ると物質量（mol）になる。モル質量は分子量（式量）に g/mol を付けた値。",
        };
      },
    },
    {
      id: "n2m",
      name: "物質量 → 質量",
      gen() {
        const s = pick([S.H2O, S.CO2, S.O2, S.NaCl, S.NaOH, S.H2SO4, S.CaCO3, S.C6H12O6, S.NH3, S.C2H5OH, S.CuSO4]);
        const n = pick(NICE_MOL);
        const m = n * s.M;
        const a = answer(m, { unit: "g" });
        return {
          prompt: `${label(s)} ${giv(n)} mol の質量は何 g か。`,
          ...a,
          steps: [molarMassStep(s), `質量 ＝ 物質量 × モル質量 ＝ ${giv(n)} mol × ${s.M} g/mol`, `＝ ${eq(m, a)} g`],
          explanation: "物質量（mol）にモル質量（g/mol）をかけると質量（g）になる。",
        };
      },
    },
    {
      id: "n2count",
      name: "物質量 ⇄ 粒子の数",
      gen() {
        const s = pick([S.H2O, S.CO2, S.CH4, S.NH3, S.C3H8, S.H2SO4, S.C2H5OH]);
        const n = pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.5, 0.75, 1.5, 2, 2.5]);
        const v = Math.random();
        if (v < 0.35) {
          const count = n * NA;
          const a = answer(count, { unit: "個", sci: true });
          return {
            prompt: `${label(s)} ${giv(n)} mol に含まれる分子は何個か。`,
            ...a,
            steps: ["分子の数 ＝ 物質量 × アボガドロ定数", `＝ ${giv(n)} mol × 6.0×10^{23}/mol`, `＝ ${eq(count, a)} 個`],
            explanation: "1 mol は 6.0×10^{23} 個の粒子の集まり。物質量にアボガドロ定数をかけると粒子の数になる。",
          };
        }
        if (v < 0.7) {
          // 分子の中の原子の数
          const [el, k] = pick(Object.entries(s.el).filter(([, c]) => c >= 2));
          const elName = { H: "水素", O: "酸素", C: "炭素", N: "窒素" }[el];
          const count = n * k * NA;
          const a = answer(count, { unit: "個", sci: true });
          return {
            prompt: `${label(s)} ${giv(n)} mol に含まれる${elName}原子は何個か。`,
            ...a,
            steps: [
              `${s.f} 1分子に${elName}原子（${el}）は ${k} 個 → ${el} 原子の物質量 ＝ ${giv(n)} mol × ${k} ＝ ${giv(clean(n * k))} mol`,
              `原子の数 ＝ ${giv(clean(n * k))} mol × 6.0×10^{23}/mol`,
              `＝ ${eq(count, a)} 個`,
            ],
            explanation: `分子 1 mol の中に、${elName}原子は分子式の数字の数だけ mol ある。まず原子の物質量を出してから、アボガドロ定数をかける。`,
          };
        }
        const count = n * NA;
        const a = answer(n, { unit: "mol" });
        return {
          prompt: `${label(s)} の分子 ${sciStr(count, 2)} 個は何 mol か。`,
          ...a,
          steps: ["物質量 ＝ 粒子の数 ÷ アボガドロ定数", `＝ ${sciStr(count, 2)} ÷ 6.0×10^{23}/mol`, `＝ ${eq(n, a)} mol`],
          explanation: "粒子の数をアボガドロ定数（6.0×10^{23}/mol）で割ると物質量になる。",
        };
      },
    },
    {
      id: "gas",
      name: "気体の体積 ⇄ 物質量",
      gen() {
        const s = pick([S.CO2, S.O2, S.H2, S.N2, S.NH3, S.CH4, S.C3H8]);
        const n = pick(NICE_GAS_MOL);
        const V = clean(n * VM);
        if (Math.random() < 0.5) {
          need(fits3(V));
          const a = answer(n, { unit: "mol" });
          return {
            prompt: `${STD} で ${giv(V)} L の${label(s)}の物質量は何 mol か。`,
            ...a,
            steps: [`${STD} では、気体 1 mol の体積は 22.4 L`, `物質量 ＝ ${giv(V)} L ÷ 22.4 L/mol`, `＝ ${eq(n, a)} mol`],
            explanation: `${STD} では、気体の種類によらず 1 mol の体積は 22.4 L。体積を 22.4 L/mol で割ると物質量になる。`,
          };
        }
        const a = answer(V, { unit: "L" });
        return {
          prompt: `${label(s)} ${giv(n)} mol の体積は、${STD} で何 L か。`,
          ...a,
          steps: [`${STD} では、気体 1 mol の体積は 22.4 L`, `体積 ＝ ${giv(n)} mol × 22.4 L/mol`, `＝ ${eq(V, a)} L`],
          explanation: `${STD} では、気体の種類によらず 1 mol の体積は 22.4 L。`,
        };
      },
    },
    {
      id: "m2v",
      name: "質量 ⇄ 気体の体積",
      gen() {
        const s = pick([S.CO2, S.O2, S.N2, S.NH3, S.CH4, S.C3H8, S.H2]);
        const n = pick(NICE_GAS_MOL);
        const m = clean(n * s.M);
        const V = clean(n * VM);
        if (Math.random() < 0.5) {
          need(fits3(m));
          const a = answer(V, { unit: "L" });
          return {
            prompt: `${label(s)} ${giv(m)} g の体積は、${STD} で何 L か。`,
            ...a,
            steps: [
              molarMassStep(s),
              `物質量 ＝ ${giv(m)} g ÷ ${s.M} g/mol ＝ ${giv(n)} mol`,
              `体積 ＝ ${giv(n)} mol × 22.4 L/mol ＝ ${eq(V, a)} L`,
            ],
            explanation: "質量 → 物質量 → 体積 の順に、いったん物質量を通して考える。",
          };
        }
        need(fits3(V));
        const a = answer(m, { unit: "g" });
        return {
          prompt: `${STD} で ${giv(V)} L の${label(s)}の質量は何 g か。`,
          ...a,
          steps: [
            `物質量 ＝ ${giv(V)} L ÷ 22.4 L/mol ＝ ${giv(n)} mol`,
            molarMassStep(s),
            `質量 ＝ ${giv(n)} mol × ${s.M} g/mol ＝ ${eq(m, a)} g`,
          ],
          explanation: "体積 → 物質量 → 質量 の順に、いったん物質量を通して考える。",
        };
      },
    },
    {
      id: "molar",
      name: "気体の分子量を求める",
      gen() {
        const s = pick([
          S.CO2,
          S.O2,
          S.N2,
          S.NH3,
          S.CH4,
          S.SO2,
          sub("アルゴン", "Ar", { Ar: 1 }),
          sub("エタン", "C_{2}H_{6}", { C: 2, H: 6 }),
        ]);
        if (Math.random() < 0.55) {
          const n = pick([0.1, 0.15, 0.2, 0.25, 0.5]);
          const m = clean(n * s.M);
          const V = clean(n * VM);
          need(fits3(m) && fits3(V));
          const a = answer(s.M, { dp: 0 });
          return {
            prompt: `ある気体 ${giv(m)} g の体積は、${STD} で ${giv(V)} L だった。この気体の分子量はいくらか。`,
            ...a,
            unit: "",
            steps: [
              `物質量 ＝ ${giv(V)} L ÷ 22.4 L/mol ＝ ${giv(n)} mol`,
              `モル質量 ＝ 質量 ÷ 物質量 ＝ ${giv(m)} g ÷ ${giv(n)} mol ＝ ${s.M} g/mol`,
              `分子量 ＝ ${a.display}`,
            ],
            explanation: "体積から物質量を出し、質量を物質量で割るとモル質量（g/mol）になる。その数値が分子量。",
          };
        }
        const d = clean(Number((s.M / VM).toPrecision(3)));
        const M = d * VM;
        const a = answer(M, { dp: 0 });
        need(Math.abs(Number(a.display) - s.M) < 0.01);
        return {
          prompt: `ある気体の密度は、${STD} で ${d.toPrecision(3)} g/L だった。この気体の分子量はいくらか。`,
          ...a,
          unit: "",
          steps: [
            `気体 1 mol（22.4 L）の質量を求める`,
            `1 mol の質量 ＝ ${d.toPrecision(3)} g/L × 22.4 L ＝ ${clean(Number(M.toPrecision(4)))} g`,
            `分子量 ≒ ${a.display}`,
          ],
          explanation: "密度（g/L）に 1 mol の体積 22.4 L をかけると、1 mol の質量、つまりモル質量になる。",
        };
      },
    },
  ],
};

// ---------- 2. 原子量と同位体 ----------
const isotope = {
  id: "isotope",
  title: "原子量と同位体の存在比",
  unit: "物質の構成",
  desc: "同位体の相対質量と存在比から原子量を求める計算と、その逆。",
  types: [
    {
      id: "mass",
      name: "存在比 → 原子量",
      gen() {
        const a0 = 6 + Math.floor(Math.random() * 75);
        const d = pick([1, 2]);
        const p = d === 1 ? pick([10, 20, 30, 40, 60, 70, 80, 90]) : pick([10, 15, 20, 25, 30, 35, 40, 60, 65, 70, 75, 80, 85, 90]);
        const am = clean((a0 * p + (a0 + d) * (100 - p)) / 100);
        const a = answer(am, { dp: 1 });
        return {
          prompt: `ある元素 X には、相対質量が ${a0} と ${a0 + d} の2種類の同位体があり、存在比はそれぞれ ${p}％、${100 - p}％である。X の原子量はいくらか。`,
          ...a,
          unit: "",
          steps: [
            "原子量 ＝（同位体の相対質量 × 存在比）の和",
            `＝ ${a0} × ${p}/100 ＋ ${a0 + d} × ${100 - p}/100`,
            `＝ ${clean((a0 * p) / 100)} ＋ ${clean(((a0 + d) * (100 - p)) / 100)} ＝ ${a.display}`,
          ],
          explanation: "原子量は、同位体の相対質量を存在比で重みづけした平均値。存在比の大きい同位体の相対質量に近い値になる。",
        };
      },
    },
    {
      id: "ratio",
      name: "原子量 → 存在比",
      gen() {
        const a0 = 6 + Math.floor(Math.random() * 75);
        const d = pick([1, 2]);
        const p = d === 1 ? pick([10, 20, 30, 40, 60, 70, 80, 90]) : pick([10, 15, 20, 25, 30, 35, 40, 60, 65, 70, 75, 80, 85, 90]);
        const am = clean((a0 * p + (a0 + d) * (100 - p)) / 100);
        const a = answer(p, { dp: 0, unit: "％" });
        return {
          prompt: `ある元素 Y には、相対質量が ${a0} と ${a0 + d} の2種類の同位体がある。Y の原子量が ${am.toFixed(1)} のとき、相対質量 ${a0} の同位体の存在比は何％か。`,
          ...a,
          steps: [
            `相対質量 ${a0} の同位体を x ％とすると、${a0 + d} の同位体は（100 − x）％`,
            `${a0} × x/100 ＋ ${a0 + d} × (100 − x)/100 ＝ ${am.toFixed(1)}`,
            `${a0 + d} − ${d === 1 ? "" : d}x/100 ＝ ${am.toFixed(1)} より、x ＝ ${p}`,
          ],
          explanation: "求める存在比を x ％とおき、原子量の式（相対質量 × 存在比の和）に入れて x を解く。",
        };
      },
    },
  ],
};

// ---------- 3. 溶液の濃度 ----------
const SOLUTES = [
  S.NaOH,
  S.NaCl,
  S.C6H12O6,
  S.CuSO4,
  S.KOH,
  sub("塩化カリウム", "KCl", { K: 1, Cl: 1 }),
  sub("尿素", "CO(NH_{2})_{2}", { C: 1, O: 1, N: 2, H: 4 }),
];
const NICE_C = [0.05, 0.1, 0.2, 0.25, 0.4, 0.5, 1];
const VOLS = [100, 200, 250, 500];
// 市販の濃い水溶液（質量パーセント濃度・密度）。値は高校の教科書・資料の程度の近似
const STOCKS = [
  { s: S.H2SO4, name: "濃硫酸", w: 98, d: 1.84 },
  { s: sub("塩化水素", "HCl", { H: 1, Cl: 1 }), name: "濃塩酸", w: 36.5, d: 1.18 },
  { s: sub("硝酸", "HNO_{3}", { H: 1, N: 1, O: 3 }), name: "濃硝酸", w: 63, d: 1.4 },
  { s: S.NH3, name: "濃アンモニア水", w: 28, d: 0.9 },
  { s: S.NaOH, name: "水酸化ナトリウム水溶液", w: 20, d: 1.2 },
  { s: S.H2SO4, name: "希硫酸", w: 49, d: 1.4 },
  { s: sub("酢酸", "CH_{3}COOH", { C: 2, H: 4, O: 2 }), name: "酢酸水溶液", w: 6, d: 1.0 },
  { s: S.NaCl, name: "塩化ナトリウム水溶液", w: 11.7, d: 1.0 },
];
const HYDRATES = [
  { f: "CuSO_{4}・5H_{2}O", name: "硫酸銅(Ⅱ)五水和物", anh: "CuSO_{4}", M: 250, aM: 160, k: 5 },
  { f: "(COOH)_{2}・2H_{2}O", name: "シュウ酸二水和物", anh: "(COOH)_{2}", M: 126, aM: 90, k: 2 },
  { f: "Na_{2}CO_{3}・10H_{2}O", name: "炭酸ナトリウム十水和物", anh: "Na_{2}CO_{3}", M: 286, aM: 106, k: 10 },
];
const conc = {
  id: "conc",
  title: "溶液の濃度",
  unit: "物質量と化学反応式",
  desc: "モル濃度、質量パーセント濃度との換算、希釈、水和物からの溶液づくり。",
  types: [
    {
      id: "molarity",
      name: "モル濃度を求める",
      gen() {
        const s = pick(SOLUTES);
        const c = pick(NICE_C);
        const V = pick(VOLS);
        const n = clean((c * V) / 1000);
        const m = clean(n * s.M);
        need(fits3(m));
        const a = answer(c, { unit: "mol/L" });
        return {
          prompt: `${label(s)} ${giv(m)} g を水に溶かして ${V} mL の水溶液をつくった。この水溶液のモル濃度は何 mol/L か。`,
          ...a,
          steps: [
            molarMassStep(s),
            `溶質の物質量 ＝ ${giv(m)} g ÷ ${s.M} g/mol ＝ ${giv(n)} mol`,
            `モル濃度 ＝ ${giv(n)} mol ÷ ${giv(V / 1000)} L ＝ ${eq(c, a)} mol/L`,
          ],
          explanation:
            "モル濃度は溶液 1 L あたりの溶質の物質量。体積は mL を L に直してから割る。溶媒（水）の体積ではなく、溶液全体の体積で割る。",
        };
      },
    },
    {
      id: "solute",
      name: "必要な溶質の質量",
      gen() {
        const s = pick(SOLUTES);
        const c = pick(NICE_C);
        const V = pick(VOLS);
        const n = clean((c * V) / 1000);
        const m = n * s.M;
        const a = answer(m, { unit: "g" });
        return {
          prompt: `${giv(c)} mol/L の${s.name}水溶液を ${V} mL つくるには、${s.f} が何 g 必要か。`,
          ...a,
          steps: [
            `必要な溶質の物質量 ＝ ${giv(c)} mol/L × ${giv(V / 1000)} L ＝ ${giv(n)} mol`,
            molarMassStep(s),
            `質量 ＝ ${giv(n)} mol × ${s.M} g/mol ＝ ${eq(m, a)} g`,
          ],
          explanation: "モル濃度 × 溶液の体積（L）で溶質の物質量が出る。それをモル質量で質量に直す。",
        };
      },
    },
    {
      id: "percent",
      name: "質量パーセント濃度 ⇄ モル濃度",
      gen() {
        const st = pick(STOCKS);
        const c = (1000 * st.d * st.w) / 100 / st.s.M;
        const dStr = st.d.toFixed(2).replace(/0$/, st.d === 1 ? "0" : "");
        if (Math.random() < 0.6) {
          const a = answer(c, { unit: "mol/L" });
          return {
            prompt: `質量パーセント濃度 ${st.w.toFixed(1).replace(/\.0$/, st.w < 10 ? ".0" : "")}％ の${st.name}（${st.s.f}、密度 ${dStr} g/cm^{3}）のモル濃度は何 mol/L か。`,
            ...a,
            steps: [
              `溶液 1 L（1000 cm^{3}）の質量 ＝ 1000 cm^{3} × ${dStr} g/cm^{3} ＝ ${clean(1000 * st.d)} g`,
              `その中の ${st.s.f} の質量 ＝ ${clean(1000 * st.d)} g × ${st.w}/100 ＝ ${clean(Number(((1000 * st.d * st.w) / 100).toPrecision(4)))} g`,
              `物質量 ＝ ${clean(Number(((1000 * st.d * st.w) / 100).toPrecision(4)))} g ÷ ${st.s.M} g/mol ＝ ${eq(c, a)} mol → 1 L あたりなので ${a.display} mol/L`,
            ],
            explanation:
              "溶液 1 L を考えると速い。密度で 1 L の質量を出し、質量パーセント濃度で溶質の質量、モル質量で物質量に直すと、それがモル濃度になる。",
          };
        }
        const cGiven = roundSig(c, 3);
        const w = (cGiven * st.s.M) / (10 * st.d);
        const a = answer(w, { unit: "％" });
        return {
          prompt: `モル濃度 ${giv(cGiven)} mol/L の${st.name}（${st.s.f}、密度 ${dStr} g/cm^{3}）の質量パーセント濃度は何％か。`,
          ...a,
          steps: [
            `溶液 1 L の質量 ＝ 1000 cm^{3} × ${dStr} g/cm^{3} ＝ ${clean(1000 * st.d)} g`,
            `その中の ${st.s.f} の質量 ＝ ${giv(cGiven)} mol × ${st.s.M} g/mol ＝ ${clean(Number((cGiven * st.s.M).toPrecision(4)))} g`,
            `質量パーセント濃度 ＝ ${clean(Number((cGiven * st.s.M).toPrecision(4)))} g ÷ ${clean(1000 * st.d)} g × 100 ＝ ${eq(w, a)} ％`,
          ],
          explanation: "溶液 1 L を考え、溶液の質量（密度から）と溶質の質量（モル濃度とモル質量から）を出して割合にする。",
        };
      },
    },
    {
      id: "dilute",
      name: "希釈",
      gen() {
        const c1 = pick([0.1, 0.2, 0.5, 1, 2, 6]);
        const V2 = pick([100, 200, 250, 500, 1000]);
        const V1 = pick([5, 10, 20, 25, 50].filter((x) => x < V2 / 2));
        const c2 = clean((c1 * V1) / V2);
        const sol = pick(["塩酸", "水酸化ナトリウム水溶液", "硫酸", "塩化ナトリウム水溶液"]);
        if (Math.random() < 0.5) {
          const a = answer(c2, { unit: "mol/L" });
          return {
            prompt: `${giv(c1)} mol/L の${sol} ${giv(V1, 3)} mL をはかり取り、水を加えて ${V2} mL にした。この水溶液のモル濃度は何 mol/L か。`,
            ...a,
            steps: [
              "水を加えても溶質の物質量は変わらない",
              `溶質の物質量 ＝ ${giv(c1)} mol/L × ${giv(V1 / 1000)} L ＝ ${giv(clean((c1 * V1) / 1000))} mol`,
              `モル濃度 ＝ ${giv(clean((c1 * V1) / 1000))} mol ÷ ${giv(V2 / 1000)} L ＝ ${eq(c2, a)} mol/L`,
            ],
            explanation: `うすめる前と後で溶質の物質量は同じ（c_{1}V_{1} ＝ c_{2}V_{2}）。体積が ${clean(V2 / V1)} 倍になったので、濃度は 1/${clean(V2 / V1)} になる。`,
          };
        }
        need(fits3(c2) && c2 >= 0.01);
        const a = answer(V1, { unit: "mL" });
        return {
          prompt: `${giv(c1)} mol/L の${sol}を水でうすめて、${giv(c2)} mol/L の水溶液を ${V2} mL つくりたい。もとの${sol}を何 mL はかり取ればよいか。`,
          ...a,
          steps: [
            `つくる水溶液に含まれる溶質 ＝ ${giv(c2)} mol/L × ${giv(V2 / 1000)} L ＝ ${giv(clean((c2 * V2) / 1000))} mol`,
            `この物質量を ${giv(c1)} mol/L の水溶液からとるので、${giv(clean((c2 * V2) / 1000))} mol ÷ ${giv(c1)} mol/L ＝ ${giv(clean(V1 / 1000))} L`,
            `＝ ${eq(V1, a)} mL`,
          ],
          explanation:
            "うすめる前と後で溶質の物質量は同じ（c_{1}V_{1} ＝ c_{2}V_{2}）。つくりたい溶液の溶質の物質量から、はかり取る体積を逆算する。",
        };
      },
    },
    {
      id: "hydrate",
      name: "水和物から溶液をつくる",
      gen() {
        const h = pick(HYDRATES);
        const c = pick([0.05, 0.1, 0.2]);
        const V = pick([100, 200, 250, 500]);
        const n = clean((c * V) / 1000);
        const m = n * h.M;
        const a = answer(m, { unit: "g" });
        return {
          prompt: `${h.name}（${h.f}、式量 ${h.M}）を水に溶かして、${giv(c)} mol/L の ${h.anh} 水溶液を ${V} mL つくる。必要な ${h.f} は何 g か。`,
          ...a,
          steps: [
            `必要な ${h.anh} の物質量 ＝ ${giv(c)} mol/L × ${giv(V / 1000)} L ＝ ${giv(n)} mol`,
            `${h.f} 1 mol から ${h.anh} は 1 mol できる（水和水 ${h.k}H_{2}O は溶媒の水になる）`,
            `質量 ＝ ${giv(n)} mol × ${h.M} g/mol ＝ ${eq(m, a)} g`,
          ],
          explanation: `水和物 1 mol には溶質 ${h.anh} が 1 mol 含まれる。質量は水和水を含めた式量 ${h.M}（${h.anh} だけなら ${h.aM}）で計算する。`,
        };
      },
    },
  ],
};

// ---------- 4. 化学反応の量的関係 ----------
// r: [[係数, 物質]]（左辺）, p: [[係数, 物質]]（右辺）
const RX = [
  {
    eq: "2H_{2} ＋ O_{2} → 2H_{2}O",
    r: [
      [2, S.H2],
      [1, S.O2],
    ],
    p: [[2, S.H2O]],
  },
  {
    eq: "CH_{4} ＋ 2O_{2} → CO_{2} ＋ 2H_{2}O",
    r: [
      [1, S.CH4],
      [2, S.O2],
    ],
    p: [
      [1, S.CO2],
      [2, S.H2O],
    ],
  },
  {
    eq: "C_{3}H_{8} ＋ 5O_{2} → 3CO_{2} ＋ 4H_{2}O",
    r: [
      [1, S.C3H8],
      [5, S.O2],
    ],
    p: [
      [3, S.CO2],
      [4, S.H2O],
    ],
  },
  {
    eq: "C_{2}H_{5}OH ＋ 3O_{2} → 2CO_{2} ＋ 3H_{2}O",
    r: [
      [1, S.C2H5OH],
      [3, S.O2],
    ],
    p: [
      [2, S.CO2],
      [3, S.H2O],
    ],
  },
  { eq: "Mg ＋ 2HCl → MgCl_{2} ＋ H_{2}", r: [[1, S.Mg]], p: [[1, S.H2]], acid: true },
  { eq: "Zn ＋ 2HCl → ZnCl_{2} ＋ H_{2}", r: [[1, S.Zn]], p: [[1, S.H2]], acid: true },
  { eq: "2Al ＋ 6HCl → 2AlCl_{3} ＋ 3H_{2}", r: [[2, S.Al]], p: [[3, S.H2]], acid: true },
  { eq: "CaCO_{3} ＋ 2HCl → CaCl_{2} ＋ H_{2}O ＋ CO_{2}", r: [[1, S.CaCO3]], p: [[1, S.CO2]], acid: true },
  {
    eq: "2NaHCO_{3} → Na_{2}CO_{3} ＋ H_{2}O ＋ CO_{2}",
    r: [[2, S.NaHCO3]],
    p: [
      [1, S.Na2CO3],
      [1, S.CO2],
    ],
  },
  {
    eq: "2Mg ＋ O_{2} → 2MgO",
    r: [
      [2, S.Mg],
      [1, S.O2],
    ],
    p: [[2, S.MgO]],
  },
  {
    eq: "2Cu ＋ O_{2} → 2CuO",
    r: [
      [2, S.Cu],
      [1, S.O2],
    ],
    p: [[2, S.CuO]],
  },
  { eq: "2H_{2}O_{2} → 2H_{2}O ＋ O_{2}", r: [[2, S.H2O2]], p: [[1, S.O2]] },
  {
    eq: "N_{2} ＋ 3H_{2} → 2NH_{3}",
    r: [
      [1, S.N2],
      [3, S.H2],
    ],
    p: [[2, S.NH3]],
  },
];
const rxNote = (rx) => (rx.acid ? "（塩酸は十分にあるものとする）" : "");
const stoich = {
  id: "stoich",
  title: "化学反応の量的関係",
  unit: "物質量と化学反応式",
  desc: "化学反応式の係数の比＝物質量の比を使って、反応する量・生じる量を求める。過不足のある反応も。",
  types: [
    {
      id: "mass",
      name: "質量 → 質量",
      gen() {
        const rx = pick(RX);
        const [ca, A] = pick(rx.r);
        const [cb, B] = pick([...rx.p, ...rx.r.filter((x) => x[1] !== A)]);
        const isProd = rx.p.some((x) => x[1] === B);
        const nA = pick(NICE_MOL.filter((x) => x <= 1.5));
        const mA = clean(nA * A.M);
        need(fits3(mA));
        const nB = clean((nA * cb) / ca);
        const mB = nB * B.M;
        const a = answer(mB, { unit: "g" });
        return {
          prompt: `化学反応式 ${rx.eq} で、${A.f} ${giv(mA)} g がすべて反応したとき、${isProd ? `生じる ${B.f}` : `反応する ${B.f}`}は何 g か。${rxNote(rx)}`,
          ...a,
          steps: [
            `${A.f} の物質量 ＝ ${giv(mA)} g ÷ ${A.M} g/mol ＝ ${giv(nA)} mol`,
            `係数の比 ${A.f} : ${B.f} ＝ ${ca} : ${cb} より、${B.f} は ${giv(nA)} × ${cb}/${ca} ＝ ${giv(nB)} mol`,
            `質量 ＝ ${giv(nB)} mol × ${B.M} g/mol ＝ ${eq(mB, a)} g`,
          ],
          explanation:
            "化学反応式の係数の比は、反応する（生じる）物質の物質量の比。質量 → 物質量 → 係数の比 → 物質量 → 質量 の順に進める。",
        };
      },
    },
    {
      id: "gasvol",
      name: "質量 → 気体の体積",
      gen() {
        const rx = pick(RX.filter((r) => [...r.p, ...r.r].some((x) => x[1].gas) && r.r.some((x) => !x[1].gas)));
        const [ca, A] = pick(rx.r.filter((x) => !x[1].gas));
        const [cb, B] = pick([...rx.p, ...rx.r].filter((x) => x[1].gas));
        const isProd = rx.p.some((x) => x[1] === B);
        const nA = pick(NICE_MOL.filter((x) => x <= 1));
        const mA = clean(nA * A.M);
        need(fits3(mA));
        const nB = clean((nA * cb) / ca);
        const V = nB * VM;
        const a = answer(V, { unit: "L" });
        return {
          prompt: `化学反応式 ${rx.eq} で、${A.f} ${giv(mA)} g がすべて反応したとき、${isProd ? `発生する ${B.f}` : `反応する ${B.f}`} の体積は ${STD} で何 L か。${rxNote(rx)}`,
          ...a,
          steps: [
            `${A.f} の物質量 ＝ ${giv(mA)} g ÷ ${A.M} g/mol ＝ ${giv(nA)} mol`,
            `係数の比 ${A.f} : ${B.f} ＝ ${ca} : ${cb} より、${B.f} は ${giv(nA)} × ${cb}/${ca} ＝ ${giv(nB)} mol`,
            `体積 ＝ ${giv(nB)} mol × 22.4 L/mol ＝ ${eq(V, a)} L`,
          ],
          explanation: "係数の比で気体の物質量を出し、22.4 L/mol をかけて体積にする。",
        };
      },
    },
    {
      id: "volratio",
      name: "気体どうしの体積",
      gen() {
        const rx = pick(RX.filter((r) => r.r.length === 2 && r.r.every((x) => x[1].gas)));
        const [ca, A] = pick(rx.r);
        const [cb, B] = pick([...rx.r.filter((x) => x[1] !== A), ...rx.p.filter((x) => x[1].gas)]);
        const isProd = rx.p.some((x) => x[1] === B);
        const VA = pick([10, 20, 30, 40, 50, 60, 100, 150, 200]);
        const VB = clean((VA * cb) / ca);
        const a = answer(VB, { unit: "mL" });
        return {
          prompt: `化学反応式 ${rx.eq} で、${A.f} ${VA} mL がすべて反応したとき、${isProd ? `生じる ${B.f}` : `反応する ${B.f}`} は何 mL か。体積はすべて同温・同圧で測るものとする。`,
          ...a,
          steps: [
            "同温・同圧では、気体の体積の比 ＝ 物質量の比 ＝ 係数の比",
            `${A.f} : ${B.f} ＝ ${ca} : ${cb}`,
            `${B.f} ＝ ${VA} mL × ${cb}/${ca} ＝ ${eq(VB, a)} mL`,
          ],
          explanation:
            "同温・同圧では、気体の体積は物質量に比例する（アボガドロの法則）。物質量に直さなくても、体積の比がそのまま係数の比になる。",
        };
      },
    },
    {
      id: "excess",
      name: "過不足のある反応",
      gen() {
        const v = Math.random();
        if (v < 0.4) {
          // 金属と塩酸
          const rx = pick(RX.filter((r) => r.acid));
          const [ca, A] = rx.r[0];
          const hclCoef = {
            "Mg ＋ 2HCl → MgCl_{2} ＋ H_{2}": 2,
            "Zn ＋ 2HCl → ZnCl_{2} ＋ H_{2}": 2,
            "2Al ＋ 6HCl → 2AlCl_{3} ＋ 3H_{2}": 6,
            "CaCO_{3} ＋ 2HCl → CaCl_{2} ＋ H_{2}O ＋ CO_{2}": 2,
          }[rx.eq];
          const [cg, G] = rx.p[rx.p.length - 1];
          const nA = pick([0.01, 0.02, 0.03, 0.04, 0.05]);
          const mA = clean(nA * A.M);
          need(fits3(mA));
          const c = pick([0.5, 1, 2]);
          const Vml = pick([20, 30, 40, 50, 60, 80, 100]);
          const nH = clean((c * Vml) / 1000);
          const needH = clean((nA * hclCoef) / ca);
          need(Math.abs(needH - nH) > 1e-9);
          const limitMetal = needH < nH;
          const nG = limitMetal ? clean((nA * cg) / ca) : clean((nH * cg) / hclCoef);
          const V = nG * VM;
          const a = answer(V, { unit: "L" });
          return {
            prompt: `${A.name}（${A.f}）${giv(mA)} g に ${giv(c)} mol/L の塩酸 ${Vml} mL を加えて反応させた（${rx.eq}）。発生する ${G.f} の体積は ${STD} で何 L か。`,
            ...a,
            steps: [
              `${A.f} ＝ ${giv(mA)} g ÷ ${A.M} g/mol ＝ ${giv(nA)} mol、HCl ＝ ${giv(c)} mol/L × ${giv(Vml / 1000)} L ＝ ${giv(nH)} mol`,
              `${A.f} ${giv(nA)} mol と過不足なく反応する HCl は ${giv(nA)} × ${hclCoef}/${ca} ＝ ${giv(needH)} mol → ${limitMetal ? `HCl が余り、${A.f} がすべて反応する` : `HCl が足りず、HCl がすべて反応する（${A.f} が余る）`}`,
              `${G.f} ＝ ${limitMetal ? `${giv(nA)} × ${cg}/${ca}` : `${giv(nH)} × ${cg}/${hclCoef}`} ＝ ${giv(nG)} mol → ${giv(nG)} mol × 22.4 L/mol ＝ ${eq(V, a)} L`,
            ],
            explanation:
              "両方の物質量を出し、係数の比と比べて、どちらがすべて反応する（足りない）かを決める。生じる量は、すべて反応する方の物質量で決まる。",
          };
        }
        // 気体の混合物の燃焼（水は液体になる）
        const methane = Math.random() < 0.5;
        if (!methane) {
          const H = pick([10, 20, 30, 40, 50, 60, 80]);
          const O = pick([10, 20, 30, 40, 50]);
          need(H !== 2 * O);
          const rest = H > 2 * O ? H - 2 * O : O - H / 2;
          const restGas = H > 2 * O ? "H_{2}" : "O_{2}";
          const a = answer(rest, { dp: 0, unit: "mL" });
          return {
            prompt: `水素 ${H} mL と酸素 ${O} mL を混ぜて点火し、完全に反応させた（2H_{2} ＋ O_{2} → 2H_{2}O）。反応後に残る気体の体積は何 mL か。生じた水はすべて液体とし、体積は反応の前後で同温・同圧で測るものとする。`,
            ...a,
            steps: [
              "同温・同圧では体積の比 ＝ 係数の比。H_{2} : O_{2} ＝ 2 : 1 で反応する",
              H > 2 * O
                ? `O_{2} ${O} mL と反応する H_{2} は ${2 * O} mL → H_{2} が余る`
                : `H_{2} ${H} mL と反応する O_{2} は ${clean(H / 2)} mL → O_{2} が余る`,
              `残る気体は ${restGas}：${H > 2 * O ? `${H} − ${2 * O}` : `${O} − ${clean(H / 2)}`} ＝ ${a.display} mL`,
            ],
            explanation: "どちらの気体がすべて反応するかを係数の比で決め、余った方が残る。生じた水は液体なので、気体の体積には入れない。",
          };
        }
        const C = pick([10, 20, 30, 40]);
        const O = pick([30, 40, 50, 60, 80, 100]);
        need(O !== 2 * C);
        let rest;
        let lines;
        if (O > 2 * C) {
          rest = C + (O - 2 * C);
          lines = [
            `CH_{4} ${C} mL と反応する O_{2} は ${2 * C} mL → O_{2} が ${O - 2 * C} mL 余る`,
            `生じる CO_{2} は ${C} mL。残る気体 ＝ CO_{2} ${C} mL ＋ O_{2} ${O - 2 * C} mL ＝ ${C + O - 2 * C} mL`,
          ];
        } else {
          const used = clean(O / 2);
          rest = clean(C - used + used);
          lines = [
            `O_{2} ${O} mL と反応する CH_{4} は ${used} mL → CH_{4} が ${clean(C - used)} mL 余る`,
            `生じる CO_{2} は ${used} mL。残る気体 ＝ CH_{4} ${clean(C - used)} mL ＋ CO_{2} ${used} mL ＝ ${rest} mL`,
          ];
        }
        const a = answer(rest, { dp: 0, unit: "mL" });
        return {
          prompt: `メタン ${C} mL と酸素 ${O} mL を混ぜて点火し、完全に反応させた（CH_{4} ＋ 2O_{2} → CO_{2} ＋ 2H_{2}O）。反応後に残る気体の体積は何 mL か。生じた水はすべて液体とし、体積は反応の前後で同温・同圧で測るものとする。`,
          ...a,
          steps: ["同温・同圧では体積の比 ＝ 係数の比。CH_{4} : O_{2} : CO_{2} ＝ 1 : 2 : 1", ...lines],
          explanation: "余った気体に加えて、生じた CO_{2} も気体として残ることに注意する。水は液体なので数えない。",
        };
      },
    },
  ],
};

// ---------- 5. 中和の量的関係 ----------
const ACIDS = [
  { f: "HCl", name: "塩酸", n: 1, M: 36.5 },
  { f: "H_{2}SO_{4}", name: "硫酸", n: 2, M: 98 },
  { f: "CH_{3}COOH", name: "酢酸水溶液", n: 1, M: 60 },
  { f: "(COOH)_{2}", name: "シュウ酸水溶液", n: 2, M: 90 },
  { f: "HNO_{3}", name: "硝酸", n: 1, M: 63 },
];
const BASES = [
  { f: "NaOH", name: "水酸化ナトリウム水溶液", n: 1, M: 40 },
  { f: "KOH", name: "水酸化カリウム水溶液", n: 1, M: 56 },
  { f: "Ba(OH)_{2}", name: "水酸化バリウム水溶液", n: 2, M: 171 },
  { f: "Ca(OH)_{2}", name: "水酸化カルシウム水溶液", n: 2, M: 74 },
];
const valence = (x, kind) => `${x.f} は${x.n}価の${kind}`;
// 滴定の組をつくる。unknown の濃度と体積、既知の濃度から、滴下量（5〜30 mL）を逆算する
function titrationSet() {
  for (let i = 0; i < 50; i++) {
    const acid = pick(ACIDS);
    const base = pick(BASES.filter((b) => b.f !== "Ca(OH)_{2}"));
    const acidUnknown = Math.random() < 0.65;
    const cu = pick([0.04, 0.05, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25]);
    const Vu = pick([10, 20, 25]);
    const ck = pick([0.05, 0.1, 0.2]);
    const [un, kn] = acidUnknown ? [acid, base] : [base, acid];
    const Vk = clean((un.n * cu * Vu) / (kn.n * ck));
    if (Vk >= 5 && Vk <= 30 && fits3(Vk) && Number((Vk * 10).toFixed(6)) % 1 === 0)
      return { acid, base, acidUnknown, cu, Vu, ck, Vk, un, kn };
  }
  throw new Retry();
}
const neutRule = "中和の条件：酸の価数 × 酸の物質量 ＝ 塩基の価数 × 塩基の物質量（H^{+} の数 ＝ OH^{-} の数）";
const neut = {
  id: "neut",
  title: "中和の量的関係（中和滴定）",
  unit: "酸と塩基",
  desc: "価数 × 濃度 × 体積 の関係で、滴定から濃度を求める・必要な体積を求める。",
  types: [
    {
      id: "conc",
      name: "滴定から濃度を求める",
      gen() {
        const t = titrationSet();
        const a = answer(t.cu, { unit: "mol/L" });
        return {
          prompt: `濃度のわからない${t.un.name}（${t.un.f}）${t.Vu.toFixed(1)} mL を、${giv(t.ck)} mol/L の${t.kn.name}（${t.kn.f}）で滴定したところ、中和点までに ${t.Vk.toFixed(1)} mL を要した。${t.un.name}のモル濃度は何 mol/L か。`,
          ...a,
          steps: [
            `${valence(t.acid, "酸")}、${valence(t.base, "塩基")}。${neutRule}`,
            `${t.un.n} × c × ${t.Vu.toFixed(1)}/1000 L ＝ ${t.kn.n} × ${giv(t.ck)} mol/L × ${t.Vk.toFixed(1)}/1000 L`,
            `c ＝ ${eq(t.cu, a)} mol/L`,
          ],
          explanation:
            "中和点では、酸が出す H^{+} の物質量と塩基が出す OH^{-} の物質量が等しい。価数を忘れずにかける。弱酸・弱塩基でも、中和に必要な量は価数と物質量だけで決まる。",
        };
      },
    },
    {
      id: "vol",
      name: "中和に必要な体積",
      gen() {
        const t = titrationSet();
        const a = answer(t.Vk, { unit: "mL" });
        return {
          prompt: `${giv(t.cu)} mol/L の${t.un.name}（${t.un.f}）${t.Vu.toFixed(1)} mL を中和するのに、${giv(t.ck)} mol/L の${t.kn.name}（${t.kn.f}）は何 mL 必要か。`,
          ...a,
          steps: [
            `${valence(t.acid, "酸")}、${valence(t.base, "塩基")}。${neutRule}`,
            `${t.un.n} × ${giv(t.cu)} × ${t.Vu.toFixed(1)}/1000 ＝ ${t.kn.n} × ${giv(t.ck)} × V/1000`,
            `V ＝ ${eq(t.Vk, a)} mL`,
          ],
          explanation: "価数 × モル濃度 × 体積 が、酸と塩基で等しくなる体積を求める。体積の単位は両辺でそろっていれば mL のままでもよい。",
        };
      },
    },
    {
      id: "dilute",
      name: "うすめてから滴定（もとの濃度）",
      gen() {
        const k = pick([5, 10, 20]);
        const cOrig = pick([0.5, 0.6, 0.75, 0.8, 1, 1.2, 1.5]);
        const cd = clean(cOrig / k);
        const Vu = pick([10, 20]);
        const ck = pick([0.05, 0.1]);
        const Vk = clean((cd * Vu) / ck);
        need(Vk >= 5 && Vk <= 30 && Number((Vk * 10).toFixed(6)) % 1 === 0);
        const a = answer(cOrig, { unit: "mol/L" });
        return {
          prompt: `食酢を正確に ${k} 倍にうすめた。この水溶液 ${Vu.toFixed(1)} mL を ${giv(ck)} mol/L の水酸化ナトリウム水溶液で滴定したところ、中和点までに ${Vk.toFixed(1)} mL を要した。うすめる前の食酢に含まれる酢酸（CH_{3}COOH）のモル濃度は何 mol/L か。ただし、食酢中の酸は酢酸だけとする。`,
          ...a,
          steps: [
            `CH_{3}COOH も NaOH も1価。うすめた水溶液の濃度を c とすると、1 × c × ${Vu.toFixed(1)} ＝ 1 × ${giv(ck)} × ${Vk.toFixed(1)}`,
            `c ＝ ${giv(cd)} mol/L（これはうすめたあとの濃度）`,
            `もとの食酢は ${k} 倍の濃さ：${giv(cd)} × ${k} ＝ ${eq(cOrig, a)} mol/L`,
          ],
          explanation: "滴定で求まるのは、うすめたあとの濃度。最後にうすめた倍率をかけて、もとの濃度に戻すのを忘れない。",
        };
      },
    },
    {
      id: "solidgas",
      name: "固体・気体を中和する",
      gen() {
        if (Math.random() < 0.5) {
          const n = pick([0.01, 0.02, 0.025, 0.03, 0.04, 0.05]);
          const m = clean(n * 40);
          const acid = pick([ACIDS[0], ACIDS[1]]);
          const c = pick([0.1, 0.2, 0.25, 0.5]);
          const V = clean((n / acid.n / c) * 1000);
          const a = answer(V, { unit: "mL" });
          return {
            prompt: `水酸化ナトリウム（NaOH）${giv(m)} g を水に溶かした水溶液を、${giv(c)} mol/L の${acid.name}（${acid.f}）で中和するには何 mL 必要か。`,
            ...a,
            steps: [
              `NaOH の物質量 ＝ ${giv(m)} g ÷ 40 g/mol ＝ ${giv(n)} mol（1価の塩基）`,
              `${acid.n} × ${giv(c)} × V/1000 ＝ 1 × ${giv(n)}`,
              `V ＝ ${eq(V, a)} mL`,
            ],
            explanation: "固体は質量から物質量に直してから、中和の条件（価数 × 物質量 が等しい）に入れる。",
          };
        }
        const n = pick([0.01, 0.02, 0.025, 0.04, 0.05]);
        const Vg = clean(n * VM);
        need(fits3(Vg));
        const c = pick([0.1, 0.2, 0.25, 0.5]);
        const V = clean((n / 2 / c) * 1000);
        const a = answer(V, { unit: "mL" });
        return {
          prompt: `アンモニア（NH_{3}）${giv(Vg)} L（${STD}）を、${giv(c)} mol/L の硫酸（H_{2}SO_{4}）にすべて吸収させてちょうど中和したい。硫酸は何 mL 必要か。`,
          ...a,
          steps: [
            `NH_{3} の物質量 ＝ ${giv(Vg)} L ÷ 22.4 L/mol ＝ ${giv(n)} mol（1価の塩基）`,
            `H_{2}SO_{4} は2価：2 × ${giv(c)} × V/1000 ＝ 1 × ${giv(n)}`,
            `V ＝ ${eq(V, a)} mL`,
          ],
          explanation: "気体は体積から物質量に直す。NH_{3} は1価の塩基、H_{2}SO_{4} は2価の酸として、中和の条件に入れる。",
        };
      },
    },
  ],
};

// ---------- 6. pH ----------
const ph = {
  id: "ph",
  title: "pH の計算",
  unit: "酸と塩基",
  desc: "水素イオン濃度と pH、電離度、うすめたとき・混ぜたときの pH（25℃）。",
  types: [
    {
      id: "strong",
      name: "強酸・強塩基の pH",
      gen() {
        const k = pick([1, 2, 3, 4]);
        const v = pick(["HCl", "H2SO4", "NaOH", "BaOH2"]);
        const c = v === "H2SO4" || v === "BaOH2" ? clean(5 * 10 ** -(k + 1)) : clean(10 ** -k);
        const cStr = sciStr(c, 2);
        const isAcid = v === "HCl" || v === "H2SO4";
        const pH = isAcid ? k : 14 - k;
        const f = {
          HCl: "塩酸（HCl）",
          H2SO4: "硫酸（H_{2}SO_{4}）",
          NaOH: "水酸化ナトリウム水溶液（NaOH）",
          BaOH2: "水酸化バリウム水溶液（Ba(OH)_{2}）",
        }[v];
        const two = v === "H2SO4" || v === "BaOH2";
        const ion = isAcid ? "H^{+}" : "OH^{-}";
        const a = answer(pH, { dp: 0 });
        return {
          prompt: `${cStr} mol/L の${f}の pH はいくらか。ただし、電離度は 1 とし、水のイオン積は 1.0×10^{-14} (mol/L)^{2} とする。`,
          ...a,
          unit: "",
          steps: [
            two ? `2価なので [${ion}] ＝ 2 × ${cStr} ＝ 1.0×10^{-${k}} mol/L` : `1価なので [${ion}] ＝ 濃度 ＝ 1.0×10^{-${k}} mol/L`,
            isAcid
              ? `pH ＝ −log_{10}[H^{+}] ＝ −log_{10}(1.0×10^{-${k}})`
              : `[H^{+}] ＝ 1.0×10^{-14} ÷ 1.0×10^{-${k}} ＝ 1.0×10^{-${14 - k}} mol/L`,
            isAcid ? `pH ＝ ${k}` : `pH ＝ −log_{10}(1.0×10^{-${14 - k}}) ＝ ${14 - k}`,
          ],
          explanation: isAcid
            ? "[H^{+}] ＝ 1.0×10^{-n} mol/L のとき pH ＝ n。2価の強酸では [H^{+}] は濃度の2倍になる。"
            : "塩基では先に [OH^{-}] を出し、水のイオン積 [H^{+}][OH^{-}] ＝ 1.0×10^{-14} から [H^{+}] を求める。[OH^{-}] ＝ 1.0×10^{-n} なら pH ＝ 14 − n。",
        };
      },
    },
    {
      id: "weak",
      name: "電離度を使う（弱酸・弱塩基）",
      gen() {
        // 電離度は実際の酢酸・アンモニアに近い 0.004〜0.03 の範囲にする
        const [k, c] = pick([
          [3, 0.05],
          [3, 0.1],
          [3, 0.2],
          [2, 1],
        ]);
        const alpha = clean(10 ** -k / c);
        const acid = Math.random() < 0.6;
        const pH = acid ? k : 14 - k;
        const a = answer(pH, { dp: 0 });
        return {
          prompt: `${giv(c)} mol/L の${acid ? "酢酸水溶液（CH_{3}COOH）" : "アンモニア水（NH_{3}）"}の電離度が ${giv(alpha)} のとき、この水溶液の pH はいくらか。水のイオン積は 1.0×10^{-14} (mol/L)^{2} とする。`,
          ...a,
          unit: "",
          steps: [
            `[${acid ? "H^{+}" : "OH^{-}"}] ＝ 濃度 × 電離度 ＝ ${giv(c)} × ${giv(alpha)} ＝ 1.0×10^{-${k}} mol/L`,
            acid ? `pH ＝ −log_{10}(1.0×10^{-${k}})` : `[H^{+}] ＝ 1.0×10^{-14} ÷ 1.0×10^{-${k}} ＝ 1.0×10^{-${14 - k}} mol/L`,
            acid ? `pH ＝ ${k}` : `pH ＝ ${14 - k}`,
          ],
          explanation: `弱${acid ? "酸" : "塩基"}は一部しか電離しない。電離した分だけが ${acid ? "H^{+}" : "OH^{-}"} になるので、濃度に電離度をかける。`,
        };
      },
    },
    {
      id: "dilute",
      name: "うすめたときの pH",
      gen() {
        const acid = Math.random() < 0.5;
        const p0 = acid ? pick([1, 2, 3]) : pick([11, 12, 13]);
        const m = pick([1, 2]);
        const p1 = acid ? p0 + m : p0 - m;
        need(acid ? p1 <= 5 : p1 >= 9);
        const a = answer(p1, { dp: 0 });
        return {
          prompt: `pH ${p0} の${acid ? "塩酸" : "水酸化ナトリウム水溶液"}を、水で ${10 ** m} 倍にうすめた。うすめたあとの pH はいくらか。`,
          ...a,
          unit: "",
          steps: acid
            ? [`[H^{+}] ＝ 1.0×10^{-${p0}} mol/L`, `${10 ** m} 倍にうすめると [H^{+}] ＝ 1.0×10^{-${p0 + m}} mol/L`, `pH ＝ ${p1}`]
            : [
                `[OH^{-}] ＝ 1.0×10^{-${14 - p0}} mol/L`,
                `${10 ** m} 倍にうすめると [OH^{-}] ＝ 1.0×10^{-${14 - p0 + m}} mol/L`,
                `[H^{+}] ＝ 1.0×10^{-${p1}} mol/L → pH ＝ ${p1}`,
              ],
          explanation: acid
            ? "強酸を 10 倍にうすめるごとに pH は 1 大きくなる（7 に近づく）。ただし、どれだけうすめても酸性の水溶液の pH が 7 をこえることはない。"
            : "強塩基は [OH^{-}] が 1/10 になるごとに pH が 1 小さくなる（7 に近づく）。先に [OH^{-}] で考えると間違えにくい。",
        };
      },
    },
    {
      id: "mix",
      name: "酸と塩基を混ぜたときの pH",
      gen() {
        const c = pick([0.1, 0.2]);
        const Vt = pick([100, 200]);
        const k = pick([1, 2]);
        const excess = clean((10 ** -k * Vt) / 1000); // 余る H+ か OH- の物質量
        const diff = clean((excess / c) * 1000); // 体積の差（mL）
        const acidMore = Math.random() < 0.5;
        const Vsmall = clean((Vt - diff) / 2);
        const Vbig = clean(Vsmall + diff);
        need(Vsmall > 0 && Vsmall % 5 === 0 && Vbig % 5 === 0);
        const [Va, Vb] = acidMore ? [Vbig, Vsmall] : [Vsmall, Vbig];
        const pH = acidMore ? k : 14 - k;
        const a = answer(pH, { dp: 0 });
        return {
          prompt: `${giv(c)} mol/L の塩酸 ${giv(Va, 3)} mL と ${giv(c)} mol/L の水酸化ナトリウム水溶液 ${giv(Vb, 3)} mL を混ぜた。混合後の水溶液の pH はいくらか。混合後の体積は ${Vt} mL とし、水のイオン積は 1.0×10^{-14} (mol/L)^{2} とする。`,
          ...a,
          unit: "",
          steps: [
            `H^{+} ＝ ${giv(c)} × ${giv(Va, 3)}/1000 ＝ ${giv(clean((c * Va) / 1000))} mol、OH^{-} ＝ ${giv(c)} × ${giv(Vb, 3)}/1000 ＝ ${giv(clean((c * Vb) / 1000))} mol`,
            `中和して ${acidMore ? "H^{+}" : "OH^{-}"} が ${giv(excess)} mol 余る → 濃度 ＝ ${giv(excess)} mol ÷ ${giv(Vt / 1000)} L ＝ 1.0×10^{-${k}} mol/L`,
            acidMore ? `pH ＝ ${k}` : `[H^{+}] ＝ 1.0×10^{-${14 - k}} mol/L → pH ＝ ${14 - k}`,
          ],
          explanation:
            "まず H^{+} と OH^{-} の物質量を比べ、中和で打ち消し合ったあとに余った方の物質量を、混合後の体積で割って濃度にする。",
        };
      },
    },
  ],
};

// ---------- 7. 酸化還元滴定 ----------
const OXIDANTS = [
  { f: "KMnO_{4}", name: "過マンガン酸カリウム水溶液", e: 5, half: "MnO_{4}^{-} ＋ 8H^{+} ＋ 5e^{-} → Mn^{2+} ＋ 4H_{2}O" },
  { f: "K_{2}Cr_{2}O_{7}", name: "二クロム酸カリウム水溶液", e: 6, half: "Cr_{2}O_{7}^{2-} ＋ 14H^{+} ＋ 6e^{-} → 2Cr^{3+} ＋ 7H_{2}O" },
];
const REDUCTANTS = [
  { f: "H_{2}O_{2}", name: "過酸化水素水", e: 2, half: "H_{2}O_{2} → O_{2} ＋ 2H^{+} ＋ 2e^{-}" },
  { f: "(COOH)_{2}", name: "シュウ酸水溶液", e: 2, half: "(COOH)_{2} → 2CO_{2} ＋ 2H^{+} ＋ 2e^{-}" },
  { f: "FeSO_{4}", name: "硫酸鉄(Ⅱ)水溶液", e: 1, half: "Fe^{2+} → Fe^{3+} ＋ e^{-}" },
];
function redoxSet() {
  for (let i = 0; i < 60; i++) {
    const ox = Math.random() < 0.75 ? OXIDANTS[0] : OXIDANTS[1];
    const red = pick(ox === OXIDANTS[1] ? [REDUCTANTS[2], REDUCTANTS[0]] : REDUCTANTS);
    const redUnknown = Math.random() < 0.65;
    const cu = redUnknown ? pick([0.02, 0.04, 0.05, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2]) : pick([0.01, 0.02, 0.025, 0.04, 0.05]);
    const Vu = pick([10, 20, 25]);
    const ck = redUnknown ? pick([0.01, 0.02, 0.04, 0.05]) : pick([0.05, 0.1, 0.2]);
    const [un, kn] = redUnknown ? [red, ox] : [ox, red];
    const Vk = clean((un.e * cu * Vu) / (kn.e * ck));
    if (Vk >= 5 && Vk <= 30 && Number((Vk * 10).toFixed(6)) % 1 === 0) return { ox, red, redUnknown, cu, Vu, ck, Vk, un, kn };
  }
  throw new Retry();
}
const redoxRule = "酸化剤が受け取る電子の物質量 ＝ 還元剤が出す電子の物質量";
const redox = {
  id: "redox",
  title: "酸化還元滴定",
  unit: "酸化還元反応",
  desc: "半反応式の電子の数を使って、酸化剤・還元剤の濃度や必要な体積を求める。",
  types: [
    {
      id: "conc",
      name: "滴定から濃度を求める",
      gen() {
        const t = redoxSet();
        const a = answer(t.cu, { unit: "mol/L" });
        return {
          // 酸化剤（KMnO4 など）はふつうビュレットに入れるので、濃度のわからない酸化剤は滴下する側にする
          prompt: t.redUnknown
            ? `濃度のわからない${t.un.name}（${t.un.f}）${t.Vu.toFixed(1)} mL に硫酸を加えて酸性にし、${giv(t.ck)} mol/L の${t.kn.name}（${t.kn.f}）で滴定したところ、終点までに ${t.Vk.toFixed(1)} mL を要した。${t.un.name}のモル濃度は何 mol/L か。`
            : `${giv(t.ck)} mol/L の${t.kn.name}（${t.kn.f}）${t.Vk.toFixed(1)} mL に硫酸を加えて酸性にし、濃度のわからない${t.un.name}（${t.un.f}）で滴定したところ、終点までに ${t.Vu.toFixed(1)} mL を要した。${t.un.name}のモル濃度は何 mol/L か。`,
          ...a,
          steps: [
            `酸化剤：${t.ox.half}（1 mol が e^{-} ${t.ox.e} mol を受け取る）`,
            `還元剤：${t.red.half}（1 mol が e^{-} ${t.red.e} mol を出す）。${redoxRule}`,
            `${t.un.e} × c × ${t.Vu.toFixed(1)} ＝ ${t.kn.e} × ${giv(t.ck)} × ${t.Vk.toFixed(1)} より、c ＝ ${eq(t.cu, a)} mol/L`,
          ],
          explanation:
            "酸化還元滴定の終点では、酸化剤が受け取った電子と還元剤が出した電子の物質量が等しい。半反応式の e^{-} の係数を、中和の価数と同じように使う。",
        };
      },
    },
    {
      id: "vol",
      name: "必要な体積を求める",
      gen() {
        const t = redoxSet();
        const a = answer(t.Vk, { unit: "mL" });
        return {
          prompt: `${giv(t.cu)} mol/L の${t.un.name}（${t.un.f}）${t.Vu.toFixed(1)} mL と硫酸酸性で過不足なく反応する、${giv(t.ck)} mol/L の${t.kn.name}（${t.kn.f}）は何 mL か。`,
          ...a,
          steps: [
            `酸化剤：${t.ox.half}`,
            `還元剤：${t.red.half}。${redoxRule}`,
            `${t.un.e} × ${giv(t.cu)} × ${t.Vu.toFixed(1)} ＝ ${t.kn.e} × ${giv(t.ck)} × V より、V ＝ ${eq(t.Vk, a)} mL`,
          ],
          explanation: "電子の数 × モル濃度 × 体積 が、酸化剤と還元剤で等しくなる体積を求める。",
        };
      },
    },
    {
      id: "ratio",
      name: "反応する物質量の比",
      gen() {
        const ox = OXIDANTS[0];
        const red = pick([REDUCTANTS[0], REDUCTANTS[1], REDUCTANTS[2]]);
        const nOx = pick([0.002, 0.004, 0.005, 0.01, 0.02]);
        const nRed = clean((nOx * ox.e) / red.e);
        const a = answer(nRed, { unit: "mol" });
        return {
          prompt: `硫酸酸性で、KMnO_{4} ${giv(nOx)} mol と過不足なく反応する ${red.f} は何 mol か。`,
          ...a,
          steps: [
            `MnO_{4}^{-} 1 mol は e^{-} を 5 mol 受け取る：${ox.half}`,
            `${red.f} 1 mol は e^{-} を ${red.e} mol 出す：${red.half}`,
            `5 × ${giv(nOx)} ＝ ${red.e} × n より、n ＝ ${eq(nRed, a)} mol`,
          ],
          explanation: `電子の数をそろえると、KMnO_{4} : ${red.f} ＝ ${red.e === 5 ? "1 : 1" : `${red.e} : 5`} の物質量の比で反応する。`,
        };
      },
    },
  ],
};

export const KINDS = [mole, isotope, conc, stoich, neut, ph, redox];
export const findKind = (id) => KINDS.find((k) => k.id === id);

// 種類の id の配列から n 問つくる。種類はなるべく均等に、順番はまぜる
export function generate(kind, typeIds, n) {
  const types = kind.types.filter((t) => typeIds.includes(t.id));
  if (!types.length) return [];
  const order = [];
  while (order.length < n) order.push(...shuffle(types));
  const out = [];
  const seen = new Set();
  for (const t of order.slice(0, n)) {
    let q = null;
    for (let i = 0; i < 400 && !q; i++) {
      try {
        const c = t.gen();
        if (seen.has(c.prompt) && i < 200) continue;
        q = c;
      } catch (e) {
        if (!(e instanceof Retry)) throw e;
      }
    }
    if (!q) throw new Error(`${kind.title}「${t.name}」の問題をつくれませんでした`);
    seen.add(q.prompt);
    out.push({ type: t.id, typeName: t.name, ...q });
  }
  return out;
}

// 答え合わせ：計算どおりの値から 2% 以内、または画面の答え（丸めた値）から 0.5% 以内なら正解
export function isCorrect(v, q) {
  if (!Number.isFinite(v)) return false;
  const shown = Number(q.display.replace("×10^{", "e").replace("}", ""));
  return Math.abs(v - q.answer) <= Math.abs(q.answer) * 0.02 + 1e-12 || Math.abs(v - shown) <= Math.abs(shown) * 0.005 + 1e-12;
}

// 物質量の換算（質量・物質量・粒子の数・気体の体積のどれからでも）、混合気体の平均分子量、
// 気体の分子量と捕集法、質量パーセント濃度とモル濃度の換算、溶液の調製・希釈
import { createCanvas, controls, slider, select, button, note, loop, text, arrow, roundRect, axes, plotLine, COLORS } from "./lib.js";

const NA = 6.0e23;
// 原子量は問題で使う値（H 1.0、He 4.0、C 12、N 14、O 16、S 32、Cl 35.5、Na 23）
export const SUBSTANCES = {
  h2: { label: "水素 H₂", f: "H₂", M: 2, gas: true, atoms: { H: 2 } },
  he: { label: "ヘリウム He", f: "He", M: 4, gas: true, atoms: { He: 1 } },
  ch4: { label: "メタン CH₄", f: "CH₄", M: 16, gas: true, atoms: { C: 1, H: 4 } },
  nh3: { label: "アンモニア NH₃", f: "NH₃", M: 17, gas: true, atoms: { N: 1, H: 3 } },
  h2o: { label: "水 H₂O", f: "H₂O", M: 18, gas: false, atoms: { H: 2, O: 1 } },
  n2: { label: "窒素 N₂", f: "N₂", M: 28, gas: true, atoms: { N: 2 } },
  o2: { label: "酸素 O₂", f: "O₂", M: 32, gas: true, atoms: { O: 2 } },
  hcl: { label: "塩化水素 HCl", f: "HCl", M: 36.5, gas: true, atoms: { H: 1, Cl: 1 } },
  co2: { label: "二酸化炭素 CO₂", f: "CO₂", M: 44, gas: true, atoms: { C: 1, O: 2 } },
  so2: { label: "二酸化硫黄 SO₂", f: "SO₂", M: 64, gas: true, atoms: { S: 1, O: 2 } },
  cl2: { label: "塩素 Cl₂", f: "Cl₂", M: 71, gas: true, atoms: { Cl: 2 } },
  nacl: { label: "塩化ナトリウム NaCl", f: "NaCl", M: 58.5, gas: false, ionic: true, atoms: { Na: 1, Cl: 1 } },
  glucose: { label: "グルコース C₆H₁₂O₆", f: "C₆H₁₂O₆", M: 180, gas: false, atoms: { C: 6, H: 12, O: 6 } },
};
const GASES = Object.keys(SUBSTANCES).filter((k) => SUBSTANCES[k].gas);
const AIR = 28.8;

export const SOLUTES = {
  nacl: { label: "塩化ナトリウム NaCl（式量 58.5）", M: 58.5, hydrate: null },
  naoh: { label: "水酸化ナトリウム NaOH（式量 40）", M: 40, hydrate: null },
  oxalic: { label: "シュウ酸二水和物 (COOH)₂・2H₂O（式量 126）", M: 126, hydrate: "(COOH)₂", M0: 90 },
  cuso4: { label: "硫酸銅(Ⅱ)五水和物 CuSO₄・5H₂O（式量 250）", M: 250, hydrate: "CuSO₄", M0: 160 },
};
// 質量パーセント濃度からモル濃度を求める溶質
const ACIDS = {
  hcl: { label: "塩化水素 HCl（36.5 g/mol）", f: "HCl", M: 36.5 },
  h2so4: { label: "硫酸 H₂SO₄（98.0 g/mol）", f: "H₂SO₄", M: 98 },
  hno3: { label: "硝酸 HNO₃（63 g/mol）", f: "HNO₃", M: 63 },
  naoh: { label: "水酸化ナトリウム NaOH（40 g/mol）", f: "NaOH", M: 40 },
  nacl: { label: "塩化ナトリウム NaCl（58.5 g/mol）", f: "NaCl", M: 58.5 },
};
// 気体の性質（捕集法を決める）
const H2S = { f: "H₂S", M: 34 };
const GAS_TABLE = [
  ["h2", "溶けにくい", "—", "水上置換"],
  ["ch4", "溶けにくい", "—", "水上置換"],
  ["nh3", "非常によく溶ける", "塩基性", "上方置換"],
  ["n2", "溶けにくい", "—", "水上置換"],
  ["o2", "溶けにくい", "—", "水上置換"],
  ["h2s", "溶ける", "弱い酸性", "下方置換"],
  ["hcl", "非常によく溶ける", "酸性", "下方置換"],
  ["co2", "少し溶ける", "弱い酸性", "下方置換"],
  ["so2", "よく溶ける", "酸性", "下方置換"],
  ["cl2", "溶ける", "酸性", "下方置換"],
];

const STEPS = [
  "① 電子てんびんで溶質をはかり取る",
  "② ビーカーで少量の水に溶かす",
  "③ メスフラスコに移し、ビーカーとガラス棒を洗った水も入れる",
  "④ 標線まで水を加える（液面の底を標線に合わせる）",
  "⑤ 栓をしてよく振り混ぜる → 完成",
];
// 溶液をつくるときの操作のまちがい（濃度への影響をモデルで示す）
const ERRORS = {
  none: { label: "なし（正しい操作）" },
  wet: { label: "メスフラスコが純水でぬれたまま使った" },
  rinse: { label: "メスフラスコをつくる溶液で共洗いした" },
  over: { label: "標線をこえるまで水を入れた" },
  hydrate: { label: "水和水を考えずに（無水物の式量で）計算した" },
};

const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
const sup = (n) => [...String(n)].map((c) => SUP[c]).join("");

// 有効数字 digits 桁の「a.b×10ⁿ」
export function sci(v, digits = 2) {
  if (!Number.isFinite(v)) return "—";
  if (v === 0) return "0";
  const e = Math.floor(Math.log10(Math.abs(v)));
  let m = v / 10 ** e;
  let ee = e;
  if (Number(m.toFixed(digits - 1)) >= 10) {
    m /= 10;
    ee += 1;
  }
  return `${m.toFixed(digits - 1)}×10${sup(ee)}`;
}
// 有効数字 s 桁で、末尾の 0 を付けない（10^s 以上は整数に丸める）
function num(v, s = 3) {
  if (!Number.isFinite(v)) return "—";
  if (Math.abs(v) < 1e-12) return "0";
  if (Math.abs(v) >= 10 ** s) return String(Math.round(v));
  return String(parseFloat(v.toPrecision(s)));
}

// 有効数字 3 桁（末尾の 0 も残す）
const p3 = (v) => (!Number.isFinite(v) ? "—" : Math.abs(v) >= 1000 ? String(Math.round(v)) : v.toPrecision(3));

// 問題の数値で開く場面（授業用 <id>、問題演習 <id>-p）。場面ごとに表示と値を合わせる
const SCENES = {
  "mole-01": [
    { label: "問1〜3 ドライアイス CO₂ 11 g の換算", mode: "mole", sub: "co2", kind: "mass", val: 11, cmp: "none" },
    {
      label: "問4 同じ質量（11 g）で分子の数を比べる",
      mode: "mole",
      sub: "co2",
      kind: "mass",
      val: 11,
      cmp: "mass",
      list: ["co2", "o2", "n2", "h2o", "nh3"],
    },
  ],
  "mole-01-p": [
    { label: "問1〜3 メタン CH₄ 8.0 g の換算（H 原子の数）", mode: "mole", sub: "ch4", kind: "mass", val: 8, cmp: "none" },
    {
      label: "問4 同じ体積（11.2 L）で質量を比べる",
      mode: "mole",
      sub: "ch4",
      kind: "vol",
      val: 11.2,
      cmp: "vol",
      list: ["h2", "he", "ch4", "o2", "nh3"],
    },
  ],
  "gas-01": [
    { label: "問1・2・4 空気（N₂：O₂＝4：1）11.2 L", mode: "avg", a: "n2", b: "o2", pa: 80, vol: 11.2, target: 28.8 },
    { label: "問3 H₂ と O₂ の混合気体（平均分子量 20）", mode: "avg", a: "h2", b: "o2", pa: 40, vol: 11.2, target: 20 },
  ],
  "gas-01-p": [
    { label: "問1・2・4 He：O₂＝4：1 の混合気体 5.6 L", mode: "avg", a: "he", b: "o2", pa: 80, vol: 5.6, target: 28.8 },
    { label: "問3 N₂ と CO₂ の混合気体（平均分子量 32）", mode: "avg", a: "co2", b: "n2", pa: 25, vol: 5.6, target: 32 },
  ],
  "gas-02": [{ label: "気体 G：560 mL で 1.60 g", mode: "gasid", vmL: 560, gm: 1.6 }],
  "gas-02-p": [{ label: "気体 X：1.12 L（1120 mL）で 0.85 g", mode: "gasid", vmL: 1120, gm: 0.85 }],
  "solution-01": [
    {
      label: "操作1〜3・問2 シュウ酸二水和物 1.26 g → 100 mL",
      mode: "prep",
      solute: "oxalic",
      mass: 1.26,
      flask: 100,
      err: "none",
      step: 4,
    },
    { label: "問1 メスフラスコが純水でぬれていた", mode: "prep", solute: "oxalic", mass: 1.26, flask: 100, err: "wet", step: 0 },
    { label: "操作4・問3 溶液A 10.0 mL を 100 mL にうすめる", mode: "dilute", dir: "conc", c1: 0.1, v1: 10, v2: 100, name: "溶液A" },
    { label: "問4 水和水を考えずに分子量 90 で計算した", mode: "prep", solute: "oxalic", mass: 1.26, flask: 100, err: "hydrate", step: 4 },
  ],
  "solution-01-p": [
    { label: "操作1〜3・問2 CuSO₄・5H₂O 6.25 g → 250 mL", mode: "prep", solute: "cuso4", mass: 6.25, flask: 250, err: "none", step: 4 },
    { label: "操作4・問3 0.0200 mol/L を 100 mL つくる体積 V", mode: "dilute", dir: "vol", c1: 0.1, c2: 0.02, v2: 100, name: "溶液A" },
    { label: "問4 標線をこえて水を入れた", mode: "prep", solute: "cuso4", mass: 6.25, flask: 250, err: "over", step: 4 },
  ],
  "concentration-01": [
    { label: "問1 濃塩酸（36.5 %・1.18 g/cm³）のモル濃度", mode: "conc", acid: "hcl", pct: 36.5, d: 1.18 },
    { label: "問2・3 0.10 mol/L の塩酸を 500 mL つくる", mode: "dilute", dir: "vol", c1: 11.8, c2: 0.1, v2: 500, name: "濃塩酸" },
    { label: "問4 10 % の NaCl 水溶液 200 g に水 50 g", mode: "pct", dir: "conc", w0: 200, p0: 10, water: 50 },
  ],
  "concentration-01-p": [
    { label: "問1 濃硫酸（98.0 %・1.84 g/cm³）のモル濃度", mode: "conc", acid: "h2so4", pct: 98, d: 1.84 },
    { label: "問2・3 0.50 mol/L の希硫酸を 200 mL つくる", mode: "dilute", dir: "vol", c1: 18.4, c2: 0.5, v2: 200, name: "濃硫酸" },
    { label: "問4 12 % の NaCl 水溶液 150 g を 4.0 % に", mode: "pct", dir: "water", w0: 150, p0: 12, p1: 4 },
  ],
  "mixgas-01": [
    { label: "問1 濃硫酸（98 %・1.84 g/cm³）のモル濃度", mode: "conc", acid: "h2so4", pct: 98, d: 1.84 },
    { label: "問4 標準状態で 5.6 L の気体の分子の数", mode: "mole", sub: "o2", kind: "vol", val: 5.6, cmp: "none" },
  ],
  "mixgas-01-p": [
    { label: "問1 濃硝酸（63 %・1.40 g/cm³）のモル濃度", mode: "conc", acid: "hno3", pct: 63, d: 1.4 },
    { label: "問4 メタン 3.36 L に含まれる H 原子", mode: "mole", sub: "ch4", kind: "vol", val: 3.36, cmp: "none" },
  ],
};
export const PRESETS = Object.keys(SCENES);

// 入力する量（mole モード）
const KINDS = {
  mass: { label: "質量（g）", name: "質量", min: 0, max: 100, step: 0.1, fmt: (v) => `${v.toFixed(1)} g` },
  mol: { label: "物質量（mol）", name: "物質量", min: 0, max: 5, step: 0.01, fmt: (v) => `${v.toFixed(2)} mol` },
  num: { label: "粒子の数（×10²³ 個）", name: "粒子の数", min: 0, max: 30, step: 0.1, fmt: (v) => `${v.toFixed(1)}×10²³ 個` },
  vol: { label: "気体の体積（L）", name: "気体の体積（0℃・1.013×10⁵ Pa）", min: 0, max: 100, step: 0.01, fmt: (v) => `${v.toFixed(2)} L` },
};

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 440, "物質量の換算、混合気体の平均分子量、気体の捕集法、濃度の換算、溶液の調製と希釈");
    const scenes = SCENES[preset] || null;
    const st = {
      mode: "mole",
      sub: "co2",
      kind: "mol",
      val: 0.5,
      cmp: "none",
      list: null,
      a: "n2",
      b: "o2",
      pa: 80,
      vol: 11.2,
      target: 20,
      vmL: 560,
      gm: 1.6,
      acid: "hcl",
      pct: 36.5,
      d: 1.18,
      solute: "nacl",
      mass: 5.85,
      flask: 100,
      err: "none",
      step: 0,
      dir: "conc",
      c1: 0.1,
      c2: 0.01,
      v1: 10,
      v2: 100,
      name: "",
      w0: 200,
      p0: 10,
      water: 50,
      p1: 4,
      scene: 0,
    };
    const ui = controls(root);
    if (scenes) {
      select(ui, {
        label: "問題の場面",
        value: "0",
        options: scenes.map((s, i) => ({ value: String(i), label: s.label })),
        onChange: (v) => applyScene(Number(v)),
      });
    }
    const modeSel = select(ui, {
      label: "見るもの",
      value: st.mode,
      options: [
        { value: "mole", label: "物質量の換算（質量・粒子の数・体積）" },
        { value: "avg", label: "混合気体の平均分子量" },
        { value: "gasid", label: "気体の分子量と捕集法" },
        { value: "conc", label: "質量パーセント濃度 → モル濃度" },
        { value: "prep", label: "溶液の調製（メスフラスコ）" },
        { value: "dilute", label: "溶液の希釈（モル濃度）" },
        { value: "pct", label: "質量パーセント濃度の希釈" },
      ],
      onChange: (v) => {
        st.list = null;
        setup(v);
      },
    });
    const holder = document.createElement("div");
    holder.className = "sim-controls-inner";
    ui.appendChild(holder);
    const noteEl = note(root, "");

    function applyScene(i) {
      st.scene = i;
      const s = scenes[i];
      st.list = null;
      st.step = 0;
      st.name = "";
      for (const [k, v] of Object.entries(s)) if (k !== "label") st[k] = v;
      modeSel.value = s.mode;
      setup(s.mode);
    }

    const sel = (label, value, options, on) => select(holder, { label, value, options, onChange: on });
    const optsOf = (obj, keys = Object.keys(obj)) => keys.map((value) => ({ value, label: obj[value].label }));
    const sl = (o) => slider(holder, o);

    function setup(mode) {
      st.mode = mode;
      holder.innerHTML = "";
      if (mode === "mole") {
        sel("物質", st.sub, optsOf(SUBSTANCES), (v) => {
          const n = moleN();
          st.sub = v;
          if (!SUBSTANCES[v].gas && st.kind === "vol") st.kind = "mass";
          st.val = fromN(n, st.kind);
          setup("mole");
        });
        sel(
          "入力する量",
          st.kind,
          Object.entries(KINDS).map(([value, k]) => ({ value, label: k.label })),
          (v) => {
            // いまの物質量を保ったまま入力のしかたを変える
            const n = moleN();
            st.kind = v;
            st.val = fromN(n, v);
            setup("mole");
          },
        );
        const K = KINDS[st.kind];
        sl({ label: K.name, min: K.min, max: K.max, step: K.step, value: st.val, format: K.fmt, onInput: (v) => (st.val = v) });
        sel(
          "比べる",
          st.cmp,
          [
            { value: "none", label: "比べない" },
            { value: "mass", label: "同じ質量で分子（粒子）の数を比べる" },
            { value: "vol", label: "同じ体積（同温・同圧）で質量を比べる" },
          ],
          (v) => (st.cmp = v),
        );
        noteEl.innerHTML =
          "物質量（mol）が中心。質量（g）＝物質量×モル質量（g/mol、分子量や式量に g/mol を付けたもの）、粒子の数＝物質量×アボガドロ定数 6.0×10²³/mol、気体の体積（0℃・1.013×10⁵ Pa）＝物質量×22.4 L/mol。気体の体積は気体の種類によらない。原子の数は「分子の数×1分子中の原子の数」。He などの貴ガスは原子1個で分子（単原子分子）。原子量は H 1.0、He 4.0、C 12、N 14、O 16、S 32、Cl 35.5 として計算している。";
      } else if (mode === "avg") {
        sel("気体A", st.a, optsOf(SUBSTANCES, GASES), (v) => (st.a = v));
        sel("気体B", st.b, optsOf(SUBSTANCES, GASES), (v) => (st.b = v));
        sl({
          label: "気体A の体積の割合",
          min: 0,
          max: 100,
          step: 1,
          value: st.pa,
          format: (v) => `${v}％（A：B＝${v}：${100 - v}）`,
          onInput: (v) => (st.pa = v),
        });
        sl({
          label: "混合気体の体積（0℃・1.013×10⁵ Pa）",
          min: 0,
          max: 50,
          step: 0.1,
          value: st.vol,
          format: (v) => `${v.toFixed(1)} L`,
          onInput: (v) => (st.vol = v),
        });
        sl({
          label: "グラフに引く平均分子量",
          min: 2,
          max: 72,
          step: 0.1,
          value: st.target,
          format: (v) => v.toFixed(1),
          onInput: (v) => (st.target = v),
        });
        noteEl.innerHTML =
          "同じ温度・圧力では、気体の<strong>体積の比＝物質量の比</strong>。混合気体 1 mol の質量（平均分子量）＝ M<sub>A</sub>×（A の割合）＋ M<sub>B</sub>×（B の割合）。同温・同圧の気体の密度は分子量（平均分子量）に比例するので、空気（平均分子量 28.8）と比べると重いか軽いかがわかる。質量百分率は「その気体の質量 ÷ 全体の質量」で、体積百分率とはちがう。";
      } else if (mode === "gasid") {
        sl({
          label: "気体の体積（0℃・1.013×10⁵ Pa）",
          min: 10,
          max: 3000,
          step: 10,
          value: st.vmL,
          format: (v) => `${v} mL`,
          onInput: (v) => (st.vmL = v),
        });
        sl({
          label: "その質量",
          min: 0.01,
          max: 5,
          step: 0.01,
          value: st.gm,
          format: (v) => `${v.toFixed(2)} g`,
          onInput: (v) => (st.gm = v),
        });
        noteEl.innerHTML =
          "体積から物質量（÷22.4 L/mol）、質量 ÷ 物質量 でモル質量（g/mol）＝分子量がわかる。捕集法：水に<strong>溶けにくい</strong>気体は<strong>水上置換</strong>（空気がまざりにくい）。水に溶ける気体は、空気（平均分子量 28.8）より軽ければ<strong>上方置換</strong>、重ければ<strong>下方置換</strong>。";
      } else if (mode === "conc") {
        sel("溶質", st.acid, optsOf(ACIDS), (v) => (st.acid = v));
        sl({
          label: "質量パーセント濃度",
          min: 1,
          max: 100,
          step: 0.1,
          value: st.pct,
          format: (v) => `${v.toFixed(1)} %`,
          onInput: (v) => (st.pct = v),
        });
        sl({ label: "密度", min: 1, max: 2, step: 0.01, value: st.d, format: (v) => `${v.toFixed(2)} g/cm³`, onInput: (v) => (st.d = v) });
        noteEl.innerHTML =
          "質量パーセント濃度（溶液の質量に対する溶質の質量）からモル濃度（溶液 1 L 中の溶質の物質量）を求めるときは、<strong>溶液 1 L（1000 cm³）</strong>で考える。溶液の質量＝体積×密度、溶質の質量＝溶液の質量×濃度、物質量＝溶質の質量÷モル質量。";
      } else if (mode === "prep") {
        sel("溶質", st.solute, optsOf(SOLUTES), (v) => ((st.solute = v), (st.step = 0)));
        sl({
          label: "はかり取る質量",
          min: 0.1,
          max: 20,
          step: 0.01,
          value: st.mass,
          format: (v) => `${v.toFixed(2)} g`,
          onInput: (v) => ((st.mass = v), (st.step = 0)),
        });
        sel(
          "メスフラスコ",
          String(st.flask),
          [100, 250, 500].map((v) => ({ value: String(v), label: `${v} mL` })),
          (v) => ((st.flask = Number(v)), (st.step = 0)),
        );
        sel("操作のまちがい", st.err, optsOf(ERRORS), (v) => (st.err = v));
        button(holder, "← 前の操作", () => (st.step = Math.max(0, st.step - 1)));
        button(holder, "次の操作 →", () => (st.step = Math.min(STEPS.length - 1, st.step + 1)), false);
        noteEl.innerHTML =
          "モル濃度（mol/L）＝溶質の物質量（mol）÷溶液の体積（L）。溶媒の水の体積ではなく、できあがった<strong>溶液全体</strong>の体積で割るので、メスフラスコで体積を合わせる。メスフラスコは純水でぬれたまま使ってよい（あとで標線まで水を入れるので、溶質の量は変わらない）。共洗いすると溶質が余分に入り、標線をこえると溶液の体積が大きくなる。水和物は水和物の式量で物質量を求める（水和物 1 mol から溶質 1 mol）。ずれの大きさはモデル。";
      } else if (mode === "dilute") {
        sel(
          "求めるもの",
          st.dir === "vol" ? "vol" : "conc",
          [
            { value: "conc", label: "うすめたあとの濃度" },
            { value: "vol", label: "はかり取るもとの溶液の体積" },
          ],
          (v) => {
            st.dir = v;
            setup("dilute");
          },
        );
        sl({
          label: "もとの溶液の濃度",
          min: 0.01,
          max: 20,
          step: 0.01,
          value: st.c1,
          format: (v) => `${v.toFixed(2)} mol/L`,
          onInput: (v) => (st.c1 = v),
        });
        if (st.dir !== "vol")
          sl({
            label: "はかり取る体積",
            min: 0.5,
            max: 100,
            step: 0.5,
            value: st.v1,
            format: (v) => `${v.toFixed(1)} mL`,
            onInput: (v) => (st.v1 = v),
          });
        else
          sl({
            label: "つくりたい濃度",
            min: 0.001,
            max: 2,
            step: 0.001,
            value: st.c2,
            format: (v) => `${num(v, 3)} mol/L`,
            onInput: (v) => (st.c2 = v),
          });
        sel(
          "メスフラスコ（できる溶液の体積）",
          String(st.v2),
          [50, 100, 200, 250, 500, 1000].map((v) => ({ value: String(v), label: `${v} mL` })),
          (v) => (st.v2 = Number(v)),
        );
        noteEl.innerHTML =
          "水でうすめても溶質の物質量は変わらない。c₁×V₁＝c₂×V₂（濃度×体積＝物質量）。10 mL を 100 mL にうすめると、濃度は 1/10 になる。メスフラスコは純水でぬれていてもよいが、<strong>ホールピペットとビュレットは使う溶液で共洗い</strong>してから使う（水でぬれていると溶液がうすまる）。濃い酸、特に<strong>濃硫酸は、水に少しずつ加えて</strong>うすめる（水を濃硫酸に注ぐと激しく発熱して飛び散る）。";
      } else {
        sel(
          "求めるもの",
          st.dir === "water" ? "water" : "conc",
          [
            { value: "conc", label: "水を加えたあとの濃度" },
            { value: "water", label: "目標の濃度にするために加える水" },
          ],
          (v) => {
            st.dir = v;
            setup("pct");
          },
        );
        sl({
          label: "はじめの水溶液の質量",
          min: 10,
          max: 500,
          step: 1,
          value: st.w0,
          format: (v) => `${v} g`,
          onInput: (v) => (st.w0 = v),
        });
        sl({
          label: "はじめの濃度",
          min: 1,
          max: 50,
          step: 0.5,
          value: st.p0,
          format: (v) => `${v.toFixed(1)} %`,
          onInput: (v) => (st.p0 = v),
        });
        if (st.dir === "water")
          sl({
            label: "目標の濃度",
            min: 0.5,
            max: 50,
            step: 0.5,
            value: st.p1,
            format: (v) => `${v.toFixed(1)} %`,
            onInput: (v) => (st.p1 = v),
          });
        else
          sl({ label: "加える水", min: 0, max: 1000, step: 5, value: st.water, format: (v) => `${v} g`, onInput: (v) => (st.water = v) });
        noteEl.innerHTML =
          "質量パーセント濃度（%）＝溶質の質量 ÷ 溶液（溶質＋水）の質量 × 100。水を加えても<strong>溶質の質量は変わらない</strong>ので、まず溶質の質量を求め、うすめたあとの溶液の質量で割る。";
      }
    }
    if (scenes) applyScene(0);
    else setup("mole");

    const anim = loop(root, () => draw());

    // ---------- 物質量の換算 ----------
    function moleN() {
      const s = SUBSTANCES[st.sub];
      if (st.kind === "mass") return st.val / s.M;
      if (st.kind === "num") return (st.val * 1e23) / NA;
      if (st.kind === "vol") return st.val / 22.4;
      return st.val;
    }
    function fromN(n, kind) {
      const s = SUBSTANCES[st.sub];
      const K = KINDS[kind];
      let v = kind === "mass" ? n * s.M : kind === "num" ? (n * NA) / 1e23 : kind === "vol" ? n * 22.4 : n;
      v = Math.round(v / K.step) * K.step;
      return Math.min(K.max, Math.max(K.min, +v.toFixed(4)));
    }

    function box(x, y, w, h, title, value, color, on) {
      roundRect(ctx, x, y, w, h, 10);
      ctx.fillStyle = on ? "#fff7e8" : "#fff";
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = on ? 3.5 : 2;
      ctx.stroke();
      text(ctx, title, x + w / 2, y + 22, { size: 13, color: COLORS.muted, align: "center" });
      text(ctx, value, x + w / 2, y + 48, { size: 16, bold: true, color, align: "center" });
      if (on) text(ctx, "問題で与えられた量", x + w / 2, y + h + 16, { size: 12, color: COLORS.orange, align: "center", bold: true });
    }
    // 2本の矢印（物質量から外へ「×」、外から物質量へ「÷」）。入力から物質量へ、物質量から外へ向かう矢印を太くする
    function pair(x1, y1, x2, y2, color, input) {
      const dx = x2 - x1,
        dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const ox = (-dy / len) * 11,
        oy = (dx / len) * 11;
      arrow(ctx, x1 - ox, y1 - oy, x2 - ox, y2 - oy, { color, width: input ? 1.5 : 3.5 });
      arrow(ctx, x2 + ox, y2 + oy, x1 + ox, y1 + oy, { color, width: input ? 3.5 : 1.5 });
    }

    function drawMole() {
      const s = SUBSTANCES[st.sub];
      const n = moleN();
      const cx = 230,
        cy = 175;
      text(ctx, s.label, cx, 50, { size: 16, bold: true, align: "center" });
      text(ctx, `モル質量 ${s.M} g/mol`, cx, 70, { size: 13, color: COLORS.muted, align: "center" });
      ctx.fillStyle = "#e4eef9";
      ctx.beginPath();
      ctx.arc(cx, cy, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.blue;
      ctx.lineWidth = st.kind === "mol" ? 4 : 3;
      ctx.stroke();
      text(ctx, "物質量", cx, cy - 10, { size: 14, color: COLORS.muted, align: "center" });
      text(ctx, `${num(n, 3)} mol`, cx, cy + 18, { size: 19, bold: true, color: COLORS.blue, align: "center" });
      if (st.kind === "mol") text(ctx, "問題で与えられた量", cx, cy - 66, { size: 12, color: COLORS.orange, align: "center", bold: true });
      const k = st.kind;
      // 質量
      box(10, 140, 120, 70, "質量", `${num(n * s.M, 3)} g`, COLORS.orange, k === "mass");
      pair(cx - 58, cy, 132, cy, COLORS.orange, k === "mass");
      text(ctx, `÷ ${s.M}`, 152, cy - 18, { size: 12, color: COLORS.orange, align: "center" });
      text(ctx, `× ${s.M}`, 152, cy + 30, { size: 12, color: COLORS.orange, align: "center" });
      // 粒子の数
      box(352, 140, 128, 70, s.ionic ? "粒子（組成式）の数" : "分子の数", `${sci(n * NA)} 個`, COLORS.purple, k === "num");
      pair(cx + 58, cy, 350, cy, COLORS.purple, k === "num");
      text(ctx, "×6.0×10²³", 319, cy - 18, { size: 12, color: COLORS.purple, align: "center" });
      text(ctx, "÷6.0×10²³", 319, cy + 30, { size: 12, color: COLORS.purple, align: "center" });
      // 気体の体積
      if (s.gas) {
        box(160, 262, 140, 70, "体積（0℃・1気圧）", `${num(n * 22.4, 3)} L`, COLORS.green, k === "vol");
        pair(cx, cy + 58, cx, 260, COLORS.green, k === "vol");
        text(ctx, "÷ 22.4", cx - 16, 246, { size: 12, color: COLORS.green, align: "right" });
        text(ctx, "× 22.4", cx + 16, 246, { size: 12, color: COLORS.green });
      } else text(ctx, "0℃・1気圧で気体ではないので、22.4 L/mol は使えない", cx, 290, { size: 13, color: COLORS.muted, align: "center" });

      // 原子の数
      const y0 = 372;
      text(ctx, `${s.f} ${s.ionic ? "1組（組成式）" : "1分子"}中の原子と、その数`, 10, y0, { size: 13, bold: true });
      Object.entries(s.atoms).forEach(([el, c], i) => {
        const y = y0 + 20 + i * 19;
        text(ctx, `${el} 原子 ${c} 個 → ${num(n, 3)} × ${c} ＝ ${num(n * c, 3)} mol → ${sci(n * c * NA)} 個`, 20, y, { size: 13 });
      });

      // 比べる
      if (st.cmp !== "none") {
        const keys = st.list || GASES;
        const x0 = 500,
          bw = 96;
        const mass = n * s.M;
        const vol = n * 22.4;
        const vals = keys.map((key) => (st.cmp === "mass" ? mass / SUBSTANCES[key].M : (vol / 22.4) * SUBSTANCES[key].M));
        const vmax = Math.max(...vals, 1e-12);
        text(ctx, st.cmp === "mass" ? `同じ質量 ${num(mass, 3)} g で比べる` : `同じ体積 ${num(vol, 3)} L で比べる`, x0, 50, {
          size: 14,
          bold: true,
        });
        text(ctx, st.cmp === "mass" ? "分子の数 ∝ 物質量 ＝ 質量 ÷ 分子量" : "質量 ＝ 物質量（どれも同じ）× 分子量", x0, 70, {
          size: 12,
          color: COLORS.muted,
        });
        const rowH = Math.min(30, 280 / keys.length);
        keys.forEach((key, i) => {
          const y = 86 + i * rowH;
          const v = vals[i];
          const best = v >= vmax - 1e-9 && v > 0;
          text(ctx, `${SUBSTANCES[key].f}（${SUBSTANCES[key].M}）`, x0, y + 13, { size: 12, bold: best });
          ctx.fillStyle = best ? COLORS.red : key === st.sub ? COLORS.blue : "#b9c7c0";
          ctx.fillRect(x0 + 84, y + 2, Math.max(1, bw * (v / vmax)), 14);
          const lab = st.cmp === "mass" ? `${num(v, 2)} mol` : `${num(v, 3)} g`;
          text(ctx, lab, x0 + 90 + bw * (v / vmax), y + 14, { size: 12, color: best ? COLORS.red : COLORS.ink });
        });
        text(ctx, st.cmp === "mass" ? "分子量が小さいほど分子の数は多い" : "分子量が大きいほど質量は大きい", x0, 100 + keys.length * rowH, {
          size: 12,
          color: COLORS.red,
          bold: true,
        });
      }
    }

    // ---------- 混合気体の平均分子量 ----------
    function drawAvg() {
      const A = SUBSTANCES[st.a],
        B = SUBSTANCES[st.b];
      const xa = st.pa / 100;
      const avg = A.M * xa + B.M * (1 - xa);
      const n = st.vol / 22.4;
      text(ctx, `${A.f} と ${B.f} の混合気体（体積比 ${st.pa}：${100 - st.pa}）`, 14, 52, { size: 14, bold: true });
      const na = Math.round(xa * 20);
      roundRect(ctx, 14, 64, 200, 96, 8);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      for (let i = 0; i < 20; i++) {
        ctx.fillStyle = i < na ? COLORS.blue : COLORS.red;
        ctx.beginPath();
        ctx.arc(34 + (i % 5) * 40, 82 + Math.floor(i / 5) * 21, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      text(ctx, `● ${A.f}（分子量 ${A.M}）`, 226, 84, { size: 13, color: COLORS.blue, bold: true });
      text(ctx, `● ${B.f}（分子量 ${B.M}）`, 226, 106, { size: 13, color: COLORS.red, bold: true });
      text(ctx, "体積の比 ＝ 物質量の比", 226, 132, { size: 12, color: COLORS.muted });
      const lines = [
        [`混合気体 1 mol 中：${A.f} ${num(xa, 3)} mol、${B.f} ${num(1 - xa, 3)} mol`, COLORS.ink, false],
        [
          `1 mol の質量 ＝ ${A.M}×${num(xa, 3)} ＋ ${B.M}×${num(1 - xa, 3)} ＝ ${num(A.M * xa, 3)} ＋ ${num(B.M * (1 - xa), 3)}`,
          COLORS.ink,
          false,
        ],
        [`平均分子量 ＝ ${num(avg, 3)}`, COLORS.green, true],
        [
          `${num(st.vol, 3)} L ÷ 22.4 ＝ ${num(n, 3)} mol → 質量 ＝ ${num(n, 3)} × ${num(avg, 3)} ＝ ${num(n * avg, 3)} g`,
          COLORS.ink,
          false,
        ],
        [
          `質量百分率：${A.f} ${num(avg ? ((A.M * xa) / avg) * 100 : 0, 3)} ％、${B.f} ${num(avg ? ((B.M * (1 - xa)) / avg) * 100 : 0, 3)} ％`,
          COLORS.purple,
          false,
        ],
        [`（${A.f} の質量 ${num(A.M * xa, 3)} g ÷ 1 mol の質量 ${num(avg, 3)} g × 100）`, COLORS.muted, false],
      ];
      lines.forEach(([l, c, b], i) => text(ctx, l, 14, 188 + i * 24, { size: b ? 16 : 13, color: c, bold: b }));

      // グラフ：A の割合と平均分子量
      const box = { x: 540, y: 56, w: 190, h: 170 };
      const yMax = Math.max(A.M, B.M, st.target, AIR) * 1.1;
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: 100,
        yMin: 0,
        yMax,
        xLabel: `${A.f} の割合（％）`,
        yLabel: "平均分子量",
        xTicks: [0, 50, 100],
        yTicks: [0, Math.round(yMax / 2), Math.round(yMax)],
      });
      plotLine(
        ctx,
        [
          [0, B.M],
          [100, A.M],
        ],
        px,
        py,
        { color: COLORS.green, width: 3 },
      );
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = COLORS.orange;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px(0), py(st.target));
      ctx.lineTo(px(100), py(st.target));
      ctx.stroke();
      ctx.setLineDash([]);
      if (A.M !== B.M) {
        const xt = ((st.target - B.M) / (A.M - B.M)) * 100;
        if (xt >= 0 && xt <= 100) {
          ctx.fillStyle = COLORS.orange;
          ctx.beginPath();
          ctx.arc(px(xt), py(st.target), 5, 0, Math.PI * 2);
          ctx.fill();
          text(ctx, `平均分子量 ${num(st.target, 3)} になるのは`, box.x - 20, box.y + box.h + 50, { size: 12, color: COLORS.orange });
          text(ctx, `${A.f} ${num(xt, 3)} ％ のとき`, box.x - 20, box.y + box.h + 70, { size: 14, bold: true, color: COLORS.orange });
          text(ctx, `${A.M}x ＋ ${B.M}(1 − x) ＝ ${num(st.target, 3)}`, box.x - 20, box.y + box.h + 90, { size: 12, color: COLORS.muted });
        } else text(ctx, "この2つではその平均分子量にならない", box.x - 20, box.y + box.h + 50, { size: 12, color: COLORS.muted });
      }
      ctx.fillStyle = COLORS.green;
      ctx.beginPath();
      ctx.arc(px(st.pa), py(avg), 6, 0, Math.PI * 2);
      ctx.fill();

      // 分子量の数直線（密度の比較）
      const y = 398,
        x0 = 30,
        x1 = 740;
      const mx = (m) => x0 + ((x1 - x0) * m) / 75;
      text(ctx, "同温・同圧での密度の比較（分子量が大きいほど重い。青は空気より軽い気体）", 14, 342, { size: 13, bold: true });
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
      const marks = [
        ["H₂", 2],
        ["He", 4],
        ["CH₄", 16],
        ["NH₃", 17],
        ["N₂", 28],
        ["O₂", 32],
        ["HCl", 36.5],
        ["CO₂", 44],
        ["SO₂", 64],
        ["Cl₂", 71],
      ];
      marks.forEach(([f, m], i) => {
        ctx.fillStyle = COLORS.muted;
        ctx.fillRect(mx(m) - 1, y - 5, 2, 10);
        text(ctx, f, mx(m), y + (i % 2 ? 34 : 19), { size: 12, color: m < AIR ? COLORS.blue : COLORS.ink, align: "center" });
      });
      ctx.fillStyle = COLORS.red;
      ctx.fillRect(mx(AIR) - 1.5, y - 12, 3, 18);
      text(ctx, "空気 28.8", mx(AIR) + 6, y - 16, { size: 12, color: COLORS.red, bold: true });
      ctx.fillStyle = COLORS.green;
      ctx.beginPath();
      ctx.moveTo(mx(avg), y - 3);
      ctx.lineTo(mx(avg) - 7, y - 15);
      ctx.lineTo(mx(avg) + 7, y - 15);
      ctx.fill();
      text(ctx, `混合気体 ${num(avg, 3)}`, mx(avg), y - 34, { size: 12, color: COLORS.green, align: "center", bold: true });
    }

    // ---------- 気体の分子量と捕集法 ----------
    function drawGasId() {
      const n = st.vmL / 22400;
      const M = st.gm / n;
      text(ctx, "体積と質量から分子量を求める", 14, 52, { size: 14, bold: true });
      text(ctx, `物質量 ＝ ${st.vmL} mL ÷ 22400 mL/mol ＝ ${num(n, 3)} mol`, 14, 78, { size: 13 });
      text(ctx, `モル質量 ＝ ${st.gm.toFixed(2)} g ÷ ${num(n, 3)} mol ＝ ${num(M, 3)} g/mol`, 14, 102, { size: 13 });
      text(ctx, `→ 分子量 ${num(M, 3)}`, 14, 132, { size: 18, bold: true, color: COLORS.green });
      const cols = [14, 110, 180, 320, 420, 520];
      const heads = ["気体", "分子量", "水への溶けやすさ", "水溶液", "空気と比べて", "捕集法"];
      const y0 = 172;
      heads.forEach((h, i) => text(ctx, h, cols[i], y0, { size: 12, bold: true, color: COLORS.muted }));
      let match = null;
      GAS_TABLE.forEach(([k, sol, aq, how], i) => {
        const g = k === "h2s" ? H2S : SUBSTANCES[k];
        const y = y0 + 22 + i * 21;
        const hit = Math.abs(g.M - M) < 1;
        if (hit) {
          match = { g, how };
          ctx.fillStyle = "#fff1d6";
          ctx.fillRect(8, y - 15, 610, 20);
        }
        const c = hit ? COLORS.ink : COLORS.muted;
        text(ctx, g.f, cols[0], y, { size: 13, bold: hit, color: c });
        text(ctx, String(g.M), cols[1], y, { size: 13, bold: hit, color: c });
        text(ctx, sol, cols[2], y, { size: 12, color: c });
        text(ctx, aq, cols[3], y, { size: 12, color: c });
        text(ctx, g.M < AIR ? "軽い" : "重い", cols[4], y, { size: 12, color: c });
        text(ctx, how, cols[5], y, { size: 13, bold: hit, color: hit ? COLORS.red : c });
      });
      const methods = ["水上置換", "上方置換", "下方置換"];
      methods.forEach((m, i) => {
        const x = 430 + i * 108,
          y = 36;
        const on = match && match.how === m;
        roundRect(ctx, x, y, 100, 110, 8);
        ctx.fillStyle = on ? "#fff1d6" : "#fff";
        ctx.fill();
        ctx.strokeStyle = on ? COLORS.red : COLORS.line;
        ctx.lineWidth = on ? 3 : 1.5;
        ctx.stroke();
        text(ctx, m, x + 50, y + 102, { size: 12, align: "center", bold: on, color: on ? COLORS.red : COLORS.ink });
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 2;
        if (i === 0) {
          ctx.fillStyle = COLORS.water;
          ctx.fillRect(x + 10, y + 50, 80, 28);
          ctx.strokeRect(x + 10, y + 34, 80, 44);
          ctx.fillStyle = "#fff";
          ctx.fillRect(x + 38, y + 14, 20, 30);
          ctx.strokeRect(x + 38, y + 14, 20, 50);
          ctx.beginPath();
          ctx.moveTo(x + 4, y + 72);
          ctx.lineTo(x + 48, y + 72);
          ctx.lineTo(x + 48, y + 60);
          ctx.stroke();
        } else {
          const up = i === 1;
          // 試験管（上方置換は口が下、下方置換は口が上）
          const tx = x + 36,
            ty = up ? y + 12 : y + 30,
            th = 54;
          ctx.beginPath();
          if (up) {
            ctx.moveTo(tx, ty + th);
            ctx.lineTo(tx, ty);
            ctx.lineTo(tx + 28, ty);
            ctx.lineTo(tx + 28, ty + th);
          } else {
            ctx.moveTo(tx, ty);
            ctx.lineTo(tx, ty + th);
            ctx.lineTo(tx + 28, ty + th);
            ctx.lineTo(tx + 28, ty);
          }
          ctx.stroke();
          ctx.strokeStyle = COLORS.blue;
          ctx.beginPath();
          ctx.moveTo(x + 8, up ? y + 86 : y + 16);
          ctx.lineTo(x + 50, up ? y + 86 : y + 16);
          ctx.lineTo(x + 50, up ? y + 22 : y + 76);
          ctx.stroke();
        }
      });
      const msg = match ? `分子量 ${match.g.M} の ${match.g.f} → ${match.how}` : "表の気体の中に、この分子量に近いものはない";
      text(ctx, msg, 14, 425, { size: 15, bold: true, color: match ? COLORS.red : COLORS.muted });
    }

    // ---------- 質量パーセント濃度 → モル濃度 ----------
    function drawConc() {
      const A = ACIDS[st.acid];
      const sol = 1000 * st.d;
      const m = (sol * st.pct) / 100;
      const n = m / A.M;
      text(ctx, `${A.f} の水溶液（${st.pct.toFixed(1)} %、密度 ${st.d.toFixed(2)} g/cm³）`, 14, 54, { size: 15, bold: true });
      text(ctx, "溶液 1 L（＝1000 cm³）を取り出して考える", 14, 76, { size: 13, color: COLORS.muted });
      ctx.fillStyle = "rgba(70,140,220,0.2)";
      ctx.fillRect(40, 120, 110, 140);
      ctx.fillStyle = "rgba(70,140,220,0.65)";
      const hs = 140 * Math.min(1, st.pct / 100);
      ctx.fillRect(40, 260 - hs, 110, hs);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.strokeRect(40, 110, 110, 150);
      text(ctx, "溶液 1 L", 95, 284, { size: 13, align: "center", bold: true });
      text(ctx, `濃い色 ＝ ${A.f} の質量`, 95, 304, { size: 12, align: "center", color: COLORS.blue });
      text(ctx, `（質量の ${st.pct.toFixed(1)} %）`, 95, 322, { size: 12, align: "center", color: COLORS.blue });
      const steps = [
        ["溶液の体積", "1000 cm³", COLORS.ink, ""],
        ["溶液の質量", `${num(sol, 4)} g`, COLORS.orange, `× ${st.d.toFixed(2)} g/cm³（密度）`],
        [`${A.f} の質量`, `${num(m, 4)} g`, COLORS.purple, `× ${st.pct.toFixed(1)} / 100`],
        [`${A.f} の物質量`, `${num(n, 3)} mol`, COLORS.blue, `÷ ${A.M} g/mol（モル質量）`],
      ];
      steps.forEach(([t, v, c, op], i) => {
        const x = 220,
          y = 96 + i * 80;
        roundRect(ctx, x, y, 200, 52, 8);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.strokeStyle = c;
        ctx.lineWidth = 2;
        ctx.stroke();
        text(ctx, t, x + 100, y + 20, { size: 12, color: COLORS.muted, align: "center" });
        text(ctx, v, x + 100, y + 42, { size: 16, bold: true, color: c, align: "center" });
        if (i) {
          arrow(ctx, x + 100, y - 26, x + 100, y - 2, { color: c });
          text(ctx, op, x + 112, y - 9, { size: 12, color: c });
        }
      });
      arrow(ctx, 424, 362, 452, 362, { color: COLORS.green });
      text(ctx, "溶液 1 L 中の物質量なので", 460, 344, { size: 13, color: COLORS.muted });
      text(ctx, `モル濃度 ${num(n, 3)} mol/L`, 460, 372, { size: 20, bold: true, color: COLORS.green });
      text(ctx, `${num(sol, 4)} × ${(st.pct / 100).toFixed(3)} ÷ ${A.M} ＝ ${num(n, 3)}`, 460, 398, { size: 13 });
    }

    // ---------- 溶液の調製 ----------
    function flaskShape(x, y, s) {
      ctx.beginPath();
      ctx.moveTo(x - 7 * s, y);
      ctx.lineTo(x - 7 * s, y + 70 * s);
      ctx.bezierCurveTo(x - 45 * s, y + 80 * s, x - 45 * s, y + 130 * s, x, y + 130 * s);
      ctx.bezierCurveTo(x + 45 * s, y + 130 * s, x + 45 * s, y + 80 * s, x + 7 * s, y + 70 * s);
      ctx.lineTo(x + 7 * s, y);
    }
    // level: 0〜1（1 で標線）。1 をこえると標線より上
    function drawFlask(x, y, s, level, color) {
      ctx.save();
      flaskShape(x, y, s);
      ctx.closePath();
      ctx.clip();
      const yTop = level > 1 ? y + 30 * s - (level - 1) * 400 * s : y + 130 * s - level * 100 * s;
      ctx.fillStyle = color;
      ctx.fillRect(x - 50 * s, yTop, 100 * s, 140 * s);
      ctx.restore();
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      flaskShape(x, y, s);
      ctx.stroke();
      ctx.strokeStyle = COLORS.red;
      ctx.beginPath();
      ctx.moveTo(x - 10 * s, y + 30 * s);
      ctx.lineTo(x + 10 * s, y + 30 * s);
      ctx.stroke();
      text(ctx, "標線", x + 14 * s, y + 34 * s, { size: 12, color: COLORS.red });
    }

    function drawPrep() {
      const so = SOLUTES[st.solute];
      const n = st.mass / so.M;
      const V = st.flask / 1000;
      // 操作のまちがいによる、実際の濃度と計算した濃度（ずれの大きさはモデル）
      let actual = n / V;
      let calc = n / V;
      if (st.err === "rinse") actual = (n * 1.03) / V;
      else if (st.err === "over") actual = n / (V * 1.04);
      else if (st.err === "hydrate" && so.hydrate) calc = st.mass / so.M0 / V;
      const blue = st.solute === "cuso4";
      const liquid = blue ? "rgba(70,140,220,0.55)" : "rgba(214,236,247,0.9)";
      STEPS.forEach((s, i) =>
        text(ctx, s, 14, 50 + i * 22, { size: 13, bold: i === st.step, color: i <= st.step ? COLORS.ink : COLORS.muted }),
      );
      const step = st.step;
      ctx.fillStyle = "#e8ece9";
      ctx.fillRect(30, 330, 120, 30);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(30, 330, 120, 30);
      text(ctx, step === 0 ? `${st.mass.toFixed(2)} g` : "0.00 g", 90, 350, { size: 14, bold: true, align: "center" });
      text(ctx, "電子てんびん", 90, 380, { size: 12, color: COLORS.muted, align: "center" });
      if (step === 0) {
        ctx.fillStyle = blue ? "#4a86c8" : "#f2f2f2";
        ctx.beginPath();
        ctx.moveTo(65, 330);
        ctx.lineTo(90, 310);
        ctx.lineTo(115, 330);
        ctx.fill();
        ctx.strokeStyle = COLORS.muted;
        ctx.stroke();
      }
      if (step >= 1) {
        const bx = 190;
        ctx.fillStyle = step === 1 ? liquid : "rgba(214,236,247,0.4)";
        ctx.fillRect(bx, step === 1 ? 300 : 352, 70, step === 1 ? 60 : 8);
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx, 270, 70, 90);
        text(ctx, "ビーカー", bx + 35, 380, { size: 12, color: COLORS.muted, align: "center" });
        if (step === 1) {
          ctx.strokeStyle = "#9aa";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(bx + 45, 260);
          ctx.lineTo(bx + 35, 350);
          ctx.stroke();
        }
      }
      const fx = 380,
        fy = 170;
      const level = step < 2 ? 0 : step === 2 ? 0.45 : st.err === "over" ? 1.04 : 1;
      drawFlask(fx, fy, 1.3, level, liquid);
      if (st.err === "wet" && step < 2) {
        ctx.fillStyle = "rgba(120,180,230,0.9)";
        ctx.fillRect(fx - 26, fy + 160, 52, 7);
        text(ctx, "内側が純水でぬれている", fx, fy + 188, { size: 12, color: COLORS.blue, align: "center", bold: true });
      }
      if (st.err === "rinse" && step < 2)
        text(ctx, "溶液で共洗い（溶質が残る）", fx, fy + 188, { size: 12, color: COLORS.red, align: "center", bold: true });
      text(ctx, `${st.flask} mL メスフラスコ`, fx, 384, { size: 12, color: COLORS.muted, align: "center" });
      if (step === 2) arrow(ctx, 265, 290, 345, 250, { color: COLORS.blue });
      if (st.err === "over" && step >= 3) text(ctx, "標線をこえた！", fx + 20, fy - 6, { size: 13, color: COLORS.red, bold: true });
      const x0 = 480;
      text(ctx, "計算", x0, 50, { size: 14, bold: true });
      const Mcalc = st.err === "hydrate" && so.hydrate ? so.M0 : so.M;
      text(ctx, `物質量 ${st.mass.toFixed(2)} g ÷ ${Mcalc} g/mol`, x0, 76, { size: 13 });
      text(ctx, `＝ ${sci(st.mass / Mcalc, 3)} mol`, x0, 96, { size: 13 });
      text(ctx, `濃度 ${sci(st.mass / Mcalc, 3)} ÷ ${V.toFixed(3)} L`, x0, 122, { size: 13 });
      text(ctx, `＝ ${p3(calc)} mol/L`, x0, 148, { size: 17, bold: true, color: step === 4 ? COLORS.green : COLORS.muted });
      if (so.hydrate) text(ctx, `水和物 1 mol → ${so.hydrate} 1 mol`, x0, 172, { size: 12, color: COLORS.orange });
      if (st.err !== "none" && step === 4) {
        roundRect(ctx, x0 - 8, 190, 278, 160, 8);
        ctx.fillStyle = "#fbf3f1";
        ctx.fill();
        text(ctx, "操作のまちがい", x0, 212, { size: 13, bold: true, color: COLORS.red });
        const E = ERRORS[st.err].label;
        const label = E.length > 22 ? [E.slice(0, 22), E.slice(22)] : [E];
        label.forEach((l, i) => text(ctx, l, x0, 232 + i * 18, { size: 12 }));
        const y = 232 + label.length * 18 + 10;
        if (st.err === "hydrate" && !so.hydrate) text(ctx, "この溶質は水和物ではない", x0, y, { size: 13 });
        else {
          text(ctx, `実際の濃度：${p3(actual)} mol/L`, x0, y, { size: 13, bold: true });
          text(ctx, `計算した濃度：${p3(calc)} mol/L`, x0, y + 22, { size: 13 });
          const r = calc / actual;
          const msg =
            Math.abs(r - 1) < 1e-6
              ? "濃度はずれない"
              : st.err === "hydrate"
                ? "計算した濃度が実際より大きくなる"
                : r > 1
                  ? "実際の濃度は計算より小さい"
                  : "実際の濃度は計算より大きい";
          text(ctx, msg, x0, y + 50, { size: 14, bold: true, color: COLORS.red });
        }
      } else if (st.err !== "none") text(ctx, "「次の操作 →」で完成させるとずれがわかる", x0 - 8, 200, { size: 12, color: COLORS.muted });
    }

    // ---------- 希釈 ----------
    function drawDilute() {
      const v1 = st.dir === "vol" ? (st.c2 * st.v2) / st.c1 : st.v1;
      const n = (st.c1 * v1) / 1000;
      const c2 = n / (st.v2 / 1000);
      const name = st.name || "もとの溶液";
      ctx.fillStyle = "rgba(70,140,220,0.6)";
      ctx.fillRect(30, 200, 100, 120);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.strokeRect(30, 170, 100, 150);
      text(ctx, name, 80, 345, { size: 13, bold: true, align: "center" });
      text(ctx, `${p3(st.c1)} mol/L`, 80, 365, { size: 13, align: "center" });
      ctx.strokeStyle = COLORS.muted;
      ctx.beginPath();
      ctx.moveTo(200, 60);
      ctx.lineTo(200, 140);
      ctx.moveTo(190, 140);
      ctx.lineTo(190, 190);
      ctx.lineTo(210, 190);
      ctx.lineTo(210, 140);
      ctx.moveTo(200, 190);
      ctx.lineTo(200, 260);
      ctx.stroke();
      ctx.fillStyle = "rgba(70,140,220,0.6)";
      ctx.fillRect(191, 142, 18, 47);
      text(ctx, `${p3(v1)} mL はかり取る`, 200, 285, {
        size: 13,
        color: st.dir === "vol" ? COLORS.red : COLORS.ink,
        align: "center",
        bold: true,
      });
      arrow(ctx, 235, 200, 300, 200, { color: COLORS.blue });
      const shade = Math.max(0.08, Math.min(0.6, 0.6 * (c2 / st.c1)));
      drawFlask(380, 130, 1.4, 1, `rgba(70,140,220,${shade.toFixed(3)})`);
      text(ctx, `水を加えて ${st.v2} mL にする`, 380, 345, { size: 13, align: "center", color: COLORS.muted });
      const x0 = 480;
      text(ctx, "溶質の物質量は変わらない", x0, 60, { size: 14, bold: true });
      if (st.dir !== "vol") {
        text(ctx, `${p3(st.c1)} mol/L × ${p3(v1)}/1000 L`, x0, 88, { size: 13 });
        text(ctx, `＝ ${sci(n, 3)} mol`, x0, 110, { size: 13 });
        text(ctx, `濃度 ＝ ${sci(n, 3)} mol ÷ ${(st.v2 / 1000).toFixed(3)} L`, x0, 140, { size: 13 });
        text(ctx, `＝ ${sci(c2, 2)} mol/L`, x0, 168, { size: 18, bold: true, color: COLORS.green });
        text(ctx, `（${num(st.v2 / v1, 3)} 倍にうすめた）`, x0, 192, { size: 12, color: COLORS.muted });
      } else {
        text(ctx, `必要な溶質 ＝ ${p3(st.c2)} × ${st.v2}/1000 L`, x0, 88, { size: 13 });
        text(ctx, `＝ ${sci(n, 3)} mol`, x0, 110, { size: 13 });
        text(ctx, `${name}の体積 ＝ 物質量 ÷ 濃度`, x0, 136, { size: 13 });
        text(ctx, `＝ ${sci(n, 3)} ÷ ${p3(st.c1)} ＝ ${sci(v1 / 1000, 3)} L`, x0, 158, { size: 13 });
        text(ctx, `＝ ${p3(v1)} mL`, x0, 186, { size: 18, bold: true, color: COLORS.green });
        text(ctx, `（${num(st.v2 / v1, 3)} 倍にうすめる）`, x0, 208, { size: 12, color: COLORS.muted });
      }
      if (v1 > st.v2) text(ctx, "メスフラスコの体積より多くなるので、つくれない", x0 - 8, 230, { size: 12, color: COLORS.red, bold: true });
      if (st.c1 >= 5) {
        roundRect(ctx, x0 - 8, 246, 276, 112, 8);
        ctx.fillStyle = "#fbf3f1";
        ctx.fill();
        [
          "濃い酸をうすめるときは、",
          "ビーカーの水に少しずつ加えて混ぜ、",
          "冷えてからメスフラスコに移す。",
          "ビーカーを洗った水も入れ、",
          "標線まで水を加えて振り混ぜる。",
        ].forEach((l, i) => text(ctx, l, x0, 268 + i * 19, { size: 12, color: i ? COLORS.ink : COLORS.red, bold: !i }));
      }
    }

    // ---------- 質量パーセント濃度の希釈 ----------
    function drawPct() {
      const solute = (st.w0 * st.p0) / 100;
      let water, w1, p1;
      if (st.dir === "water") {
        p1 = st.p1;
        w1 = solute / (p1 / 100);
        water = w1 - st.w0;
      } else {
        water = st.water;
        w1 = st.w0 + water;
        p1 = (solute / w1) * 100;
      }
      const scale = 230 / Math.max(st.w0, w1, 1);
      const bar = (x, w, label, pct) => {
        const h = w * scale;
        const hs = ((w * pct) / 100) * scale;
        ctx.fillStyle = COLORS.water;
        ctx.fillRect(x, 320 - h, 90, h);
        ctx.fillStyle = COLORS.orange;
        ctx.fillRect(x, 320 - hs, 90, hs);
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, 320 - h, 90, h);
        text(ctx, label, x + 45, 342, { size: 13, bold: true, align: "center" });
        text(ctx, `${num(w, 4)} g`, x + 45, 362, { size: 13, align: "center" });
        text(ctx, `${num(pct, 3)} %`, x + 45, 382, { size: 13, align: "center", color: COLORS.orange, bold: true });
      };
      text(ctx, "水溶液の質量（橙＝溶質、水色＝水）", 14, 54, { size: 13, bold: true });
      bar(40, st.w0, "はじめ", st.p0);
      arrow(ctx, 140, 250, 210, 250, { color: COLORS.blue });
      text(ctx, `水 ${num(water, 4)} g`, 175, 236, { size: 12, color: COLORS.blue, align: "center", bold: true });
      if (water >= 0) bar(220, w1, "水を加えたあと", p1);
      const x0 = 380;
      text(ctx, "溶質の質量は変わらない", x0, 80, { size: 14, bold: true });
      text(ctx, `溶質 ＝ ${st.w0} g × ${num(st.p0 / 100, 3)} ＝ ${num(solute, 4)} g`, x0, 110, { size: 13 });
      if (st.dir === "water") {
        text(ctx, `${num(p1, 3)} % の溶液の質量 ＝ ${num(solute, 4)} ÷ ${num(p1 / 100, 3)}`, x0, 140, { size: 13 });
        text(ctx, `＝ ${num(w1, 4)} g`, x0, 162, { size: 13 });
        text(ctx, `加える水 ＝ ${num(w1, 4)} − ${st.w0} ＝ ${num(water, 4)} g`, x0, 194, { size: 18, bold: true, color: COLORS.green });
        if (water < 0)
          text(ctx, "目標がはじめの濃度より高いので、水を加えてもできない", x0, 222, { size: 12, color: COLORS.red, bold: true });
      } else {
        text(ctx, `溶液 ＝ ${st.w0} ＋ ${water} ＝ ${num(w1, 4)} g`, x0, 140, { size: 13 });
        text(ctx, `濃度 ＝ ${num(solute, 4)} ÷ ${num(w1, 4)} × 100`, x0, 170, { size: 13 });
        text(ctx, `＝ ${num(p1, 3)} %`, x0, 198, { size: 18, bold: true, color: COLORS.green });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (scenes) {
        const tag = preset.endsWith("-p") ? "問題演習の条件" : "授業用の条件";
        text(ctx, `${tag}：${scenes[st.scene].label}`, 14, 22, { size: 13, bold: true, color: COLORS.green });
      }
      if (st.mode === "mole") drawMole();
      else if (st.mode === "avg") drawAvg();
      else if (st.mode === "gasid") drawGasId();
      else if (st.mode === "conc") drawConc();
      else if (st.mode === "prep") drawPrep();
      else if (st.mode === "dilute") drawDilute();
      else drawPct();
    }

    return { destroy: () => anim.stop() };
  },
};

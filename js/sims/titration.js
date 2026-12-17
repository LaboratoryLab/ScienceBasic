// 中和滴定（滴定曲線と指示薬）
// ビーカーに酸・ビュレットに塩基、またはその逆。混合液の滴定、濃度を求める計算（希釈・質量パーセント濃度）、
// 器具の扱いの誤り、中和点でできる塩、豆電球（イオンの濃度）まで、問題の数値で追えるようにする。
import { createCanvas, controls, slider, select, button, note, loop, text, axes, plotLine, roundRect, COLORS, clamp, lerp } from "./lib.js";

const KW = 1.0e-14;
const KA_AC = 2.7e-5; // 酢酸の電離定数（25℃ の目安）
// kind: acid / base、n: 価数、K: 電離定数（強酸・強塩基は Infinity）、M: モル質量（g/mol）
export const SPECIES = {
  hcl: { kind: "acid", label: "塩酸 HCl（強酸・1価）", f: "HCl", n: 1, K: Infinity, M: 36.5 },
  hno3: { kind: "acid", label: "硝酸 HNO₃（強酸・1価）", f: "HNO₃", n: 1, K: Infinity, M: 63 },
  sulfuric: { kind: "acid", label: "硫酸 H₂SO₄（強酸・2価）", f: "H₂SO₄", n: 2, K: Infinity, M: 98 },
  acetic: { kind: "acid", label: "酢酸 CH₃COOH（弱酸・1価）", f: "CH₃COOH", n: 1, K: KA_AC, M: 60 },
  naoh: { kind: "base", label: "水酸化ナトリウム NaOH（強塩基・1価）", f: "NaOH", n: 1, K: Infinity, M: 40 },
  baoh2: { kind: "base", label: "水酸化バリウム Ba(OH)₂（強塩基・2価）", f: "Ba(OH)₂", n: 2, K: Infinity, M: 171 },
  nh3: { kind: "base", label: "アンモニア NH₃（弱塩基・1価）", f: "NH₃", n: 1, K: 2.3e-5, M: 17 },
  // 酢酸イオンは H⁺ を受け取る（塩基としてはたらく）。Kb ＝ Kw ÷ Ka
  ch3coona: { kind: "base", label: "酢酸ナトリウム CH₃COONa（弱酸の塩）", f: "CH₃COONa", n: 1, K: KW / KA_AC, M: 82, salt: true },
};
export const INDICATORS = {
  pp: { label: "フェノールフタレイン（変色域 pH 8.0〜9.8）", short: "フェノールフタレイン", lo: 8.0, hi: 9.8 },
  mo: { label: "メチルオレンジ（変色域 pH 3.1〜4.4）", short: "メチルオレンジ", lo: 3.1, hi: 4.4 },
  btb: { label: "BTB（変色域 pH 6.0〜7.6）", short: "BTB", lo: 6.0, hi: 7.6 },
};
const ERRORS = {
  none: { label: "正しく扱う", comment: "" },
  buret: { label: "ビュレットが純水でぬれたまま", comment: "ビュレットの溶液がうすまり、終点までの滴下量が多くなる。" },
  pipet: { label: "ホールピペットが純水でぬれたまま", comment: "はかり取った溶液がうすまり（物質量が減り）、滴下量が少なくなる。" },
  beaker: { label: "コニカルビーカーが純水でぬれたまま", comment: "中の酸・塩基の物質量は変わらないので、滴下量は変わらない。" },
  flask: { label: "メスフラスコが純水でぬれたまま", comment: "標線まで純水を加えるので、うすめた溶液の濃度は変わらない。" },
};
const WET = 0.95; // 器具に残った純水でうすまる割合（説明用）

// 溶液（成分の一覧）に滴下したときの pH。電荷のつり合いを [H⁺] について二分法で解く
// items: [{ sp, c, V }]（V は mL）、tt: { sp, c }、v: 滴下量（mL）、extra: 余分な水（mL）
export function solve(items, tt, v, extra = 0) {
  const all = [...items, { sp: tt.sp, c: tt.c, V: v }];
  const vt = all.reduce((s, x) => s + x.V, 0) + extra;
  const comp = all.filter((x) => x.V > 0).map((x) => ({ s: SPECIES[x.sp], C: (x.c * x.V) / vt }));
  const f = (h) => {
    let r = h - KW / h;
    for (const { s, C } of comp) {
      if (s.kind === "acid") r -= s.K === Infinity ? s.n * C : (C * s.K) / (s.K + h);
      else r += s.K === Infinity ? s.n * C : (C * h) / (h + KW / s.K);
    }
    return r;
  };
  let lo = -15;
  let hi = 1;
  for (let i = 0; i < 70; i++) {
    const mid = (lo + hi) / 2;
    if (f(10 ** mid) > 0) hi = mid;
    else lo = mid;
  }
  const h = 10 ** ((lo + hi) / 2);
  // 豆電球の明るさの目安：イオンの濃度（電荷をかけて合計）
  let ions = h + KW / h;
  let ba = 0;
  let so4 = 0;
  for (const { s, C } of comp) {
    if (s.salt) ions += C + (C * KA_AC) / (KA_AC + h);
    else if (s.kind === "acid") ions += s.K === Infinity ? s.n * C : (C * s.K) / (s.K + h);
    else ions += s.K === Infinity ? s.n * C : (C * h) / (h + KW / s.K);
    if (s.f === "Ba(OH)₂") ba += C;
    if (s.f === "H₂SO₄") so4 += C;
  }
  ions -= 4 * Math.min(ba, so4); // BaSO₄ は沈殿してイオンでなくなる
  return { pH: -Math.log10(h), ions: Math.max(0, ions) };
}

// 中和点の滴下量：ビーカーの酸（塩基）の価数×物質量 ＝ ビュレットの塩基（酸）の価数×物質量
export const equivalence = (items, tt) => items.reduce((s, x) => s + SPECIES[x.sp].n * x.c * x.V, 0) / (SPECIES[tt.sp].n * tt.c);

export const usable = (ind, [a, b]) => {
  const [lo, hi] = a < b ? [a, b] : [b, a];
  return ind.lo >= lo - 0.4 && ind.hi <= hi + 0.1;
};

const mix = (c1, c2, t) => `rgb(${c1.map((c, i) => Math.round(lerp(c, c2[i], clamp(t, 0, 1)))).join(",")})`;
function indicatorColor(key, p) {
  if (key === "pp") return p < 8 ? "rgba(214,236,247,0.85)" : mix([230, 215, 235], [222, 50, 150], (p - 8) / 1.8);
  if (key === "btb") {
    if (p < 6) return "rgb(235,205,60)";
    if (p > 7.6) return "rgb(60,110,205)";
    return p < 6.8 ? mix([235, 205, 60], [80, 170, 90], (p - 6) / 0.8) : mix([80, 170, 90], [60, 110, 205], (p - 6.8) / 0.8);
  }
  return p < 3.1 ? "rgb(220,60,45)" : p > 4.4 ? "rgb(240,200,50)" : mix([220, 60, 45], [240, 200, 50], (p - 3.1) / 1.3);
}
function colorName(key, p) {
  if (key === "pp") return p < 8 ? "無色" : p < 9.8 ? "うすい赤" : "赤";
  if (key === "btb") return p < 6 ? "黄" : p <= 7.6 ? "緑" : "青";
  return p < 3.1 ? "赤" : p <= 4.4 ? "橙" : "黄";
}

// 中和でできる塩
const SALT = {
  "hcl-naoh": "NaCl",
  "hno3-naoh": "NaNO₃",
  "sulfuric-naoh": "Na₂SO₄",
  "acetic-naoh": "CH₃COONa",
  "hcl-nh3": "NH₄Cl",
  "hno3-nh3": "NH₄NO₃",
  "sulfuric-nh3": "(NH₄)₂SO₄",
  "acetic-nh3": "CH₃COONH₄",
  "hcl-baoh2": "BaCl₂",
  "hno3-baoh2": "Ba(NO₃)₂",
  "sulfuric-baoh2": "BaSO₄（白い沈殿）",
  "acetic-baoh2": "(CH₃COO)₂Ba",
  "hcl-ch3coona": "CH₃COOH ＋ NaCl",
  "hno3-ch3coona": "CH₃COOH ＋ NaNO₃",
  "sulfuric-ch3coona": "2CH₃COOH ＋ Na₂SO₄",
};
function saltLine(acid, base) {
  const a = SPECIES[acid];
  const b = SPECIES[base];
  const name = SALT[`${acid}-${base}`] || "";
  if (b.salt) return `${name}（弱酸の塩＋強酸 → 弱酸が遊離。弱い酸性）`;
  const sa = a.K === Infinity;
  const sb = b.K === Infinity;
  if (sa && sb) return `${name}（強酸と強塩基の塩 → 中性）`;
  if (!sa && sb) return `${name}（弱酸と強塩基の塩 → 弱い塩基性）`;
  if (sa && !sb) return `${name}（強酸と弱塩基の塩 → 弱い酸性）`;
  return `${name}（弱酸と弱塩基 → pH の変化がゆるやか）`;
}

const f3 = (x) => (x >= 100 ? x.toFixed(0) : x.toPrecision(3));
const fv = (x) => x.toFixed(x >= 10 ? 1 : 2);

const DEFAULT = {
  bk: "hcl",
  cBk: 0.1,
  vBk: 10,
  mix: "none",
  cMix: 0.1,
  vMix: 10,
  tt: "naoh",
  cT: 0.1,
  ind: "pp",
  find: "v",
  dil: 1,
  err: "none",
  cmp: "none",
  names: {},
};

// 問題の場面（simPresets の名前 → 小問ごとの条件）
const VINEGAR = { bk: "acetic", cBk: 0.072, tt: "naoh", cT: 0.1, ind: "pp", find: "c", dil: 10, names: { bk: "うすめた食酢" } };
const AMMONIA = { bk: "nh3", cBk: 0.085, tt: "sulfuric", cT: 0.05, ind: "mo", find: "c", dil: 20, names: { bk: "うすめたアンモニア水" } };
const SCENES = {
  "titration-01": [
    { label: "問1〜4：うすめた食酢 10.0 mL を 0.100 mol/L NaOH で", cfg: VINEGAR },
    { label: "問5：ビュレットを共洗いせず、ぬれたまま使うと", cfg: { ...VINEGAR, err: "buret" } },
    { label: "問5：ホールピペットがぬれたまま使うと", cfg: { ...VINEGAR, err: "pipet" } },
    { label: "問5：コニカルビーカーがぬれたまま使うと", cfg: { ...VINEGAR, err: "beaker" } },
  ],
  "titration-01-p": [
    { label: "問1〜4：うすめたアンモニア水 10.0 mL を 0.0500 mol/L 硫酸で", cfg: AMMONIA },
    { label: "問5：メスフラスコがぬれたまま使うと", cfg: { ...AMMONIA, err: "flask" } },
    { label: "問5：ビュレットを共洗いせず、ぬれたまま使うと", cfg: { ...AMMONIA, err: "buret" } },
  ],
  "titration-02": [
    {
      label: "リード・問1：酸X（酢酸）に塩基Y（NaOH）",
      cfg: { bk: "acetic", tt: "naoh", ind: "pp", cmp: "hcl", names: { bk: "酸X（酢酸）", tt: "塩基Y（NaOH）" } },
    },
    {
      label: "問2：メチルオレンジを使うと",
      cfg: { bk: "acetic", tt: "naoh", ind: "mo", names: { bk: "酸X（酢酸）", tt: "塩基Y（NaOH）" } },
    },
    { label: "問3：0.050 mol/L 硫酸 10 mL を NaOH で", cfg: { bk: "sulfuric", cBk: 0.05, tt: "naoh", ind: "pp" } },
  ],
  "titration-02-p": [
    { label: "表：P（塩酸）を NaOH で", cfg: { bk: "hcl", tt: "naoh", ind: "pp", cmp: "sulfuric", names: { bk: "P（塩酸）" } } },
    { label: "表：Q（硫酸）を NaOH で", cfg: { bk: "sulfuric", tt: "naoh", ind: "mo", cmp: "hcl", names: { bk: "Q（硫酸）" } } },
    { label: "表：R（酢酸）を NaOH で", cfg: { bk: "acetic", tt: "naoh", ind: "pp", cmp: "hcl", names: { bk: "R（酢酸）" } } },
    { label: "問3：Q を 0.050 mol/L Ba(OH)₂ で", cfg: { bk: "sulfuric", tt: "baoh2", cT: 0.05, ind: "pp", names: { bk: "Q（硫酸）" } } },
  ],
  "acid-base-id-01": [
    { label: "実験2：A 10.0 mL を B で中和", cfg: { bk: "sulfuric", tt: "naoh", ind: "btb", names: { bk: "A（硫酸）", tt: "B（NaOH）" } } },
    { label: "実験3：C 10.0 mL を B で中和", cfg: { bk: "hcl", tt: "naoh", ind: "btb", names: { bk: "C（塩酸）", tt: "B（NaOH）" } } },
    { label: "実験4：B に電流を流す", cfg: { bk: "naoh", tt: "hcl", ind: "btb", names: { bk: "B（NaOH）" } } },
    { label: "実験4：D に電流を流す", cfg: { bk: "nh3", tt: "hcl", ind: "btb", names: { bk: "D（アンモニア水）" } } },
    { label: "問2：C 10.0 mL を D で滴定", cfg: { bk: "hcl", tt: "nh3", ind: "mo", names: { bk: "C（塩酸）", tt: "D（アンモニア水）" } } },
    {
      label: "問3：A 10.0 mL と C 10.0 mL の混合液を B で",
      cfg: { bk: "sulfuric", mix: "hcl", tt: "naoh", ind: "btb", names: { bk: "A（硫酸）", mix: "C（塩酸）", tt: "B（NaOH）" } },
    },
  ],
  "acid-base-id-01-p": [
    { label: "実験2：A 10.0 mL を B で中和", cfg: { bk: "hno3", tt: "baoh2", ind: "btb", names: { bk: "A（硝酸）", tt: "B（Ba(OH)₂）" } } },
    {
      label: "実験3：D 10.0 mL を B で中和",
      cfg: { bk: "acetic", tt: "baoh2", ind: "btb", names: { bk: "D（酢酸）", tt: "B（Ba(OH)₂）" } },
    },
    { label: "実験4：A に電流を流す", cfg: { bk: "hno3", tt: "naoh", ind: "btb", names: { bk: "A（硝酸）" } } },
    { label: "実験4：D に電流を流す", cfg: { bk: "acetic", tt: "naoh", ind: "btb", names: { bk: "D（酢酸）" } } },
    { label: "問2：D 10.0 mL を B で滴定", cfg: { bk: "acetic", tt: "baoh2", ind: "pp", names: { bk: "D（酢酸）", tt: "B（Ba(OH)₂）" } } },
    {
      label: "問3：B 15.0 mL と C 10.0 mL の混合液を A で",
      cfg: {
        bk: "baoh2",
        vBk: 15,
        mix: "nh3",
        tt: "hno3",
        ind: "btb",
        names: { bk: "B（Ba(OH)₂）", mix: "C（アンモニア水）", tt: "A（硝酸）" },
      },
    },
  ],
  "ph-01": [{ label: "問5：0.10 mol/L 塩酸 10 mL を NaOH で（点線は酢酸）", cfg: { bk: "hcl", tt: "naoh", cmp: "acetic" } }],
  "ph-01-p": [{ label: "問5：0.10 mol/L 硫酸 10 mL を NaOH で（点線は酢酸）", cfg: { bk: "sulfuric", tt: "naoh", cmp: "acetic" } }],
  "salt-01": [{ label: "問2：酢酸水溶液に NaOH 水溶液を加える", cfg: { bk: "acetic", tt: "naoh", ind: "pp" } }],
  "salt-01-p": [{ label: "問1：酢酸ナトリウム水溶液に塩酸を加える", cfg: { bk: "ch3coona", tt: "hcl", ind: "mo" } }],
  "acid-base-def-01": [
    { label: "問4：0.10 mol/L 硫酸 15 mL を 0.20 mol/L NaOH で", cfg: { bk: "sulfuric", vBk: 15, tt: "naoh", cT: 0.2 } },
  ],
  "acid-base-def-01-p": [
    {
      label: "問4：0.050 mol/L Ba(OH)₂ 20 mL を 0.040 mol/L 塩酸で",
      cfg: { bk: "baoh2", cBk: 0.05, vBk: 20, tt: "hcl", cT: 0.04, ind: "pp" },
    },
  ],
};
export const PRESETS = Object.keys(SCENES);

const VOLS = [5, 10, 15, 20, 25].map((v) => ({ value: String(v), label: `${v.toFixed(1)} mL` }));

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 720, 590, "ビュレットから滴下したときのコニカルビーカーの色、滴定曲線、中和の計算");
    const scenes = SCENES[preset] || null;
    const st = { ...DEFAULT, names: {}, v: 0, running: false, drops: [], scene: 0 };
    let curve = [];
    let cmpCurve = [];
    let xMax = 25;

    const opt = (keys) => keys.map((k) => ({ value: k, label: SPECIES[k].label }));
    const fill = (sel, options, value) => {
      sel.innerHTML = "";
      for (const o of options) {
        const el = document.createElement("option");
        el.value = o.value;
        el.textContent = o.label;
        sel.appendChild(el);
      }
      sel.value = value;
    };
    const wrap = (el) => el.parentNode;
    const kindOf = (k) => SPECIES[k].kind;
    // ビュレットに入れられる溶液：ビーカーと反対の性質のもの（酢酸ナトリウムには強酸）
    const titrants = () =>
      Object.keys(SPECIES).filter(
        (k) => kindOf(k) !== kindOf(st.bk) && !SPECIES[k].salt && !(SPECIES[st.bk].salt && SPECIES[k].K !== Infinity),
      );
    const sameKind = () =>
      SPECIES[st.bk].salt ? [] : Object.keys(SPECIES).filter((k) => kindOf(k) === kindOf(st.bk) && !SPECIES[k].salt && k !== st.bk);

    const ui = controls(root);
    if (scenes)
      select(ui, {
        label: "問題の場面",
        value: "0",
        options: scenes.map((s, i) => ({ value: String(i), label: s.label })),
        onChange: (v) => apply(Number(v)),
      });
    const bkSel = select(ui, {
      label: "ビーカーの溶液",
      value: st.bk,
      options: opt(Object.keys(SPECIES)),
      onChange: (v) => {
        st.bk = v;
        st.names = {};
        if (!titrants().includes(st.tt)) st.tt = titrants()[0];
        if (st.mix !== "none" && !sameKind().includes(st.mix)) st.mix = "none";
        st.cmp = "none";
        sync();
      },
    });
    const cBk = slider(ui, {
      label: "その濃度",
      min: 0.01,
      max: 0.2,
      step: 0.001,
      value: st.cBk,
      format: (v) => (st.find === "c" ? "？（滴定で求める）" : `${f3(v)} mol/L`),
      onInput: (v) => ((st.cBk = v), changed()),
    });
    const vBkSel = select(ui, { label: "体積", value: "10", options: VOLS, onChange: (v) => ((st.vBk = Number(v)), changed()) });
    const mixSel = select(ui, {
      label: "ビーカーに混ぜる溶液",
      value: "none",
      options: [{ value: "none", label: "なし" }],
      onChange: (v) => ((st.mix = v), delete st.names.mix, sync()),
    });
    const cMix = slider(ui, {
      label: "混ぜる溶液の濃度",
      min: 0.01,
      max: 0.2,
      step: 0.001,
      value: st.cMix,
      format: (v) => `${f3(v)} mol/L`,
      onInput: (v) => ((st.cMix = v), changed()),
    });
    const vMixSel = select(ui, { label: "混ぜる体積", value: "10", options: VOLS, onChange: (v) => ((st.vMix = Number(v)), changed()) });

    const ui2 = controls(root);
    const ttSel = select(ui2, {
      label: "ビュレットの溶液",
      value: st.tt,
      options: opt(titrants()),
      onChange: (v) => ((st.tt = v), delete st.names.tt, changed()),
    });
    const cT = slider(ui2, {
      label: "その濃度",
      min: 0.01,
      max: 0.2,
      step: 0.001,
      value: st.cT,
      format: (v) => `${f3(v)} mol/L`,
      onInput: (v) => ((st.cT = v), changed()),
    });
    const indSel = select(ui2, {
      label: "指示薬",
      value: st.ind,
      options: Object.entries(INDICATORS).map(([value, i]) => ({ value, label: i.label })),
      onChange: (v) => ((st.ind = v), reset()),
    });
    const findSel = select(ui2, {
      label: "求めるもの",
      value: st.find,
      options: [
        { value: "v", label: "中和点までの滴下量" },
        { value: "c", label: "ビーカーの溶液の濃度（伏せて滴定する）" },
      ],
      onChange: (v) => {
        st.find = v;
        if (v === "c") st.mix = "none";
        sync();
      },
    });
    const dilSel = select(ui2, {
      label: "ビーカーの溶液は、もとの溶液を",
      value: "1",
      options: [1, 5, 10, 20, 50].map((d) => ({ value: String(d), label: d === 1 ? "うすめていない" : `${d}倍にうすめたもの` })),
      onChange: (v) => (st.dil = Number(v)),
    });
    const errSel = select(ui2, {
      label: "器具の扱い",
      value: st.err,
      options: Object.entries(ERRORS).map(([value, e]) => ({ value, label: e.label })),
      onChange: (v) => ((st.err = v), changed()),
    });
    const cmpSel = select(ui2, {
      label: "比べる（灰色の点線）",
      value: "none",
      options: [{ value: "none", label: "なし" }],
      onChange: (v) => ((st.cmp = v), changed()),
    });

    const ui3 = controls(root);
    const vol = slider(ui3, {
      label: "滴下量",
      min: 0,
      max: xMax,
      step: 0.05,
      value: 0,
      format: (v) => `${v.toFixed(2)} mL`,
      onInput: (v) => ((st.v = v), (st.running = false), (playBtn.textContent = "滴下する")),
    });
    const playBtn = button(
      ui3,
      "滴下する",
      () => {
        if (st.v >= xMax) st.v = 0;
        st.running = !st.running;
        playBtn.textContent = st.running ? "止める" : "滴下する";
      },
      false,
    );
    button(ui3, "はじめから", () => reset());
    note(
      root,
      "コニカルビーカーの酸（または塩基）に、ビュレットから塩基（または酸）を滴下する。<strong>中和点</strong>では「酸の価数×酸の物質量 ＝ 塩基の価数×塩基の物質量」が成り立ち、その前後で pH が急に変わる。指示薬は、変色域がこの急な変化の範囲に入るものを選ぶ。混合液では、ビーカーの酸（塩基）すべての H⁺（OH⁻）の合計で考える。豆電球の明るさは、溶液中のイオンの濃度の目安（強酸・強塩基はほぼ完全に電離して明るく、弱酸・弱塩基は暗い）。器具の扱いの誤りは、残った純水で溶液が約5％うすまるとして計算した。グラフは 25℃ の計算値。",
    );

    function items(actual = true) {
      const k = actual && st.err === "pipet" ? WET : 1;
      const list = [{ sp: st.bk, c: st.cBk * k, V: st.vBk }];
      if (st.mix !== "none") list.push({ sp: st.mix, c: st.cMix * k, V: st.vMix });
      return list;
    }
    const titrant = (actual = true) => ({ sp: st.tt, c: st.cT * (actual && st.err === "buret" ? WET : 1) });
    const extra = () => (st.err === "beaker" ? 5 : 0);
    const cmpItems = () => [{ sp: st.cmp, c: st.cBk, V: st.vBk }];

    function rebuild() {
      const veAct = equivalence(items(), titrant());
      const veCmp = st.cmp !== "none" ? equivalence(cmpItems(), titrant()) : 0;
      const need = Math.max(veAct, veCmp, equivalence(items(false), titrant(false))) * 1.5;
      xMax = need <= 25 ? 25 : need <= 50 ? 50 : 80;
      vol.input.max = xMax;
      curve = [];
      cmpCurve = [];
      for (let v = 0; v <= xMax + 1e-9; v += xMax / 400) {
        curve.push([v, solve(items(), titrant(), v, extra()).pH]);
        if (st.cmp !== "none") cmpCurve.push([v, solve(cmpItems(), titrant(), v).pH]);
      }
    }
    function reset() {
      st.v = 0;
      st.running = false;
      st.drops = [];
      vol.value = 0;
      playBtn.textContent = "滴下する";
    }
    function changed() {
      rebuild();
      reset();
    }
    // 状態を操作部品に反映する
    function sync() {
      bkSel.value = st.bk;
      cBk.value = st.cBk;
      vBkSel.value = String(st.vBk);
      fill(mixSel, [{ value: "none", label: "なし" }, ...opt(sameKind())], st.mix);
      cMix.value = st.cMix;
      vMixSel.value = String(st.vMix);
      wrap(mixSel).hidden = st.find === "c" || !!SPECIES[st.bk].salt;
      wrap(cMix.input).hidden = st.mix === "none";
      wrap(vMixSel).hidden = st.mix === "none";
      fill(ttSel, opt(titrants()), st.tt);
      cT.value = st.cT;
      indSel.value = st.ind;
      findSel.value = st.find;
      dilSel.value = String(st.dil);
      wrap(dilSel).hidden = st.find !== "c";
      errSel.value = st.err;
      fill(cmpSel, [{ value: "none", label: "なし" }, ...opt(sameKind())], st.cmp);
      changed();
    }
    function apply(i) {
      st.scene = i;
      Object.assign(st, DEFAULT, scenes[i].cfg);
      st.names = { ...(scenes[i].cfg.names || {}) };
      sync();
    }
    if (scenes) apply(0);
    else sync();

    const anim = loop(
      root,
      (dt) => {
        if (st.running) {
          const ve = equivalence(items(), titrant());
          const speed = Math.abs(st.v - ve) < 1 ? 0.35 : 1.6; // 中和点の近くでは1滴ずつゆっくり
          st.v = Math.min(xMax, st.v + speed * (xMax / 25) * dt);
          vol.value = st.v;
          if (Math.random() < dt * 6) st.drops.push({ y: 210 });
          if (st.v >= xMax) {
            st.running = false;
            playBtn.textContent = "滴下する";
          }
        }
        st.drops.forEach((d) => (d.y += 220 * dt));
        st.drops = st.drops.filter((d) => d.y < 290);
        draw();
      },
      { player: false },
    );

    const nm = (role, key) => st.names[role] || SPECIES[key].f;

    function flaskPath(bx, fy) {
      ctx.beginPath();
      ctx.moveTo(bx - 12, fy);
      ctx.lineTo(bx - 12, fy + 25);
      ctx.lineTo(bx - 55, fy + 105);
      ctx.lineTo(bx + 55, fy + 105);
      ctx.lineTo(bx + 12, fy + 25);
      ctx.lineTo(bx + 12, fy);
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const ttA = titrant();
      const res = solve(items(), ttA, st.v, extra());
      const p = res.pH;
      const veAct = equivalence(items(), ttA); // 実際に色が変わる滴下量
      const veCalc = equivalence(items(false), titrant(false)); // 器具を正しく扱ったときの滴下量
      const found = st.find !== "c" || st.v >= veAct - 0.005;
      const acidBk = kindOf(st.bk) === "acid";

      // 見出し
      text(ctx, scenes ? `問題の条件　${scenes[st.scene].label}` : "中和滴定", 14, 22, { size: 14, bold: true, color: COLORS.green });

      // ビュレット
      const bx = 130;
      const top = 50;
      const bot = 190;
      const cap = Math.max(50, xMax);
      ctx.fillStyle = "#fff";
      ctx.fillRect(bx - 9, top, 18, bot - top);
      const level = top + ((bot - top) * Math.min(st.v, cap)) / cap;
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(bx - 9, level, 18, bot - level);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx - 9, top, 18, bot - top);
      const stepM = cap > 50 ? 20 : 10;
      for (let m = 0; m <= cap; m += stepM) {
        const y = top + ((bot - top) * m) / cap;
        ctx.beginPath();
        ctx.moveTo(bx + 9, y);
        ctx.lineTo(bx + 15, y);
        ctx.stroke();
        text(ctx, String(m), bx + 18, y + 4, { size: 12, color: COLORS.muted });
      }
      text(ctx, "ビュレット", bx - 14, top + 20, { size: 12, color: COLORS.muted, align: "right" });
      text(ctx, nm("tt", st.tt), bx - 14, top + 40, { size: 12, color: COLORS.blue, align: "right", bold: true });
      text(ctx, `${f3(st.cT)} mol/L`, bx - 14, top + 58, { size: 12, color: COLORS.blue, align: "right" });
      ctx.fillStyle = COLORS.muted;
      ctx.fillRect(bx - 3, bot, 6, 18);
      ctx.fillRect(bx - 12, bot + 6, 24, 6);
      ctx.fillStyle = "rgba(120,170,220,0.9)";
      st.drops.forEach((d) => {
        ctx.beginPath();
        ctx.arc(bx, d.y, 3, 0, Math.PI * 2);
        ctx.fill();
      });

      // コニカルビーカー
      const fy = 250;
      const vTot = st.vBk + (st.mix !== "none" ? st.vMix : 0) + extra() + st.v;
      const fillH = clamp(30 + vTot * 0.9, 30, 80);
      ctx.save();
      flaskPath(bx, fy);
      ctx.clip();
      ctx.fillStyle = indicatorColor(st.ind, p);
      ctx.fillRect(bx - 60, fy + 105 - fillH, 120, fillH);
      ctx.restore();
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      flaskPath(bx, fy);
      ctx.stroke();
      text(ctx, `${nm("bk", st.bk)} ${st.vBk.toFixed(1)} mL`, bx, fy + 124, { size: 12, align: "center", bold: true });
      if (st.mix !== "none")
        text(ctx, `＋ ${nm("mix", st.mix)} ${st.vMix.toFixed(1)} mL`, bx, fy + 142, { size: 12, align: "center", bold: true });

      // 読み取り
      const ind = INDICATORS[st.ind];
      roundRect(ctx, 210, 44, 210, 120, 8);
      ctx.fillStyle = "#f6f8f7";
      ctx.fill();
      text(ctx, `滴下量 ${st.v.toFixed(2)} mL`, 222, 68, { size: 13 });
      text(ctx, `pH ${p.toFixed(2)}`, 222, 92, { size: 15, bold: true });
      text(ctx, `指示薬の色：${colorName(st.ind, p)}`, 222, 116, { size: 13 });
      const veText = veAct > xMax ? `中和点 ${fv(veAct)} mL（目盛りの外）` : `中和点 ${fv(veAct)} mL`;
      text(ctx, found ? veText : "中和点 ？（終点まで滴下する）", 222, 140, { size: 13, color: COLORS.red, bold: true });

      // 豆電球（ビーカーの溶液に電圧をかけたときの明るさ）
      const b = Math.sqrt(clamp(res.ions / 0.2, 0, 1));
      const lx = 236;
      const ly = 230;
      if (b > 0.05) {
        ctx.fillStyle = `rgba(255,210,60,${(0.35 * b).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(lx, ly, 18 + 14 * b, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = b > 0.05 ? mix([245, 240, 220], [255, 215, 60], b) : "#eef0ef";
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(lx, ly, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.muted;
      ctx.fillRect(lx - 7, ly + 15, 14, 9);
      text(ctx, "豆電球（ビーカーの溶液）", 270, ly - 8, { size: 12, color: COLORS.muted });
      text(ctx, b > 0.6 ? "明るくつく" : b > 0.05 ? "暗くつく" : "ほとんどつかない", 270, ly + 12, { size: 13, bold: true });
      text(ctx, `イオンの濃度 約${res.ions < 0.01 ? res.ions.toFixed(4) : res.ions.toFixed(3)} mol/L`, 270, ly + 32, {
        size: 12,
        color: COLORS.muted,
      });

      // 滴定曲線
      const box = { x: 460, y: 56, w: 236, h: 270 };
      const ticks = xMax === 25 ? [0, 5, 10, 15, 20, 25] : xMax === 50 ? [0, 10, 20, 30, 40, 50] : [0, 20, 40, 60, 80];
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax,
        yMin: 0,
        yMax: 14,
        xLabel: "滴下量（mL）",
        yLabel: "pH",
        xTicks: ticks,
        yTicks: [0, 2, 4, 6, 7, 8, 10, 12, 14],
      });
      ctx.fillStyle = st.ind === "pp" ? "rgba(222,50,150,0.15)" : st.ind === "btb" ? "rgba(80,170,90,0.18)" : "rgba(240,160,40,0.2)";
      ctx.fillRect(box.x, py(ind.hi), box.w, py(ind.lo) - py(ind.hi));
      text(ctx, "変色域", box.x + box.w - 4, py(ind.hi) - 4, { size: 12, color: COLORS.muted, align: "right" });
      if (cmpCurve.length) {
        plotLine(ctx, cmpCurve, px, py, { color: "#9aa59f", width: 2, dash: [5, 4] });
        text(ctx, `点線：同じ濃度・体積の${SPECIES[st.cmp].f}`, box.x + box.w, 40, { size: 12, color: COLORS.muted, align: "right" });
      }
      if (found && veAct <= xMax) {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = COLORS.red;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px(veAct), box.y);
        ctx.lineTo(px(veAct), box.y + box.h);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (st.find !== "c") plotLine(ctx, curve, px, py, { color: COLORS.line, width: 2 });
      plotLine(
        ctx,
        curve.filter(([v]) => v <= st.v + 1e-9),
        px,
        py,
        { color: COLORS.blue, width: 3 },
      );
      ctx.fillStyle = COLORS.blue;
      ctx.beginPath();
      ctx.arc(px(st.v), py(p), 5, 0, Math.PI * 2);
      ctx.fill();

      // 下の欄：指示薬・塩・計算
      let y = 416;
      const line = (s, o = {}) => {
        text(ctx, s, 14, y, { size: 13, ...o });
        y += 22;
      };
      if (found) {
        const j = [solve(items(), ttA, veAct * 0.99, extra()).pH, solve(items(), ttA, veAct * 1.01, extra()).pH];
        const ok = Object.values(INDICATORS).filter((i) => usable(i, j));
        line(
          `中和点の pH ${solve(items(), ttA, veAct, extra()).pH.toFixed(1)}（前後で ${j[0].toFixed(1)} → ${j[1].toFixed(1)}）　使える指示薬：${ok.length ? ok.map((i) => i.short).join("、") : "なし（変化がゆるやか）"}`,
          { bold: true, color: usable(ind, j) ? COLORS.green : COLORS.red },
        );
        const made = [st.bk, ...(st.mix !== "none" ? [st.mix] : [])].map((k) => (acidBk ? saltLine(k, st.tt) : saltLine(st.tt, k)));
        line(`中和点でできるもの：${made.join("／")}`, { size: 12 });
      } else {
        line("終点（指示薬の色が変わるところ）まで滴下すると、中和点の pH と使える指示薬が出る。", { color: COLORS.muted });
        y += 22;
      }

      // 計算
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(14, y - 12);
      ctx.lineTo(W - 14, y - 12);
      ctx.stroke();
      y += 6;
      line("中和の条件：酸が出す H⁺ の物質量 ＝ 塩基が出す OH⁻（受け取る H⁺）の物質量", { bold: true });
      const tS = SPECIES[st.tt];
      if (st.find === "v") {
        const terms = items(false)
          .map((x) => `${SPECIES[x.sp].n} × ${f3(x.c)} × ${x.V.toFixed(1)}`)
          .join(" ＋ ");
        const right = `${tS.n} × ${f3(st.cT)} × V`;
        line(`${acidBk ? `${terms} ＝ ${right}` : `${right} ＝ ${terms}`}　（価数 × mol/L × mL）`);
        line(`V ＝ ${fv(veCalc)} mL`, { bold: true, color: COLORS.red });
        if (st.err !== "none") {
          line(`実際に色が変わった滴下量：${fv(veAct)} mL`, {
            bold: true,
            color: Math.abs(veAct - veCalc) > 0.01 ? COLORS.red : COLORS.green,
          });
          line(ERRORS[st.err].comment, { size: 12, color: COLORS.muted });
        }
      } else if (!found) {
        line("ビーカーの溶液の濃度を c として、終点の滴下量から c を求める。まず終点まで滴下する。", { color: COLORS.muted });
      } else {
        const bS = SPECIES[st.bk];
        const ve = fv(veAct);
        const left = `${bS.n} × c × ${st.vBk.toFixed(1)}`;
        const right = `${tS.n} × ${f3(st.cT)} × ${ve}`;
        const c = (tS.n * st.cT * veAct) / (bS.n * st.vBk);
        line(`終点 ${ve} mL：${acidBk ? `${left} ＝ ${right}` : `${right} ＝ ${left}`}　→　c ＝ ${f3(c)} mol/L`, {
          bold: true,
          color: COLORS.red,
        });
        const c0 = c * st.dil;
        const g = c0 * bS.M;
        if (st.dil > 1) line(`うすめる前の濃度：${f3(c)} × ${st.dil} ＝ ${f3(c0)} mol/L`);
        line(`質量パーセント濃度（密度 1.0 g/cm³）：1 L（1000 g）中に ${f3(c0)} × ${bS.M} ＝ ${f3(g)} g → ${f3(g / 10)} ％`);
        if (st.err !== "none") {
          const diff = c - st.cBk;
          const same = Math.abs(diff) < 1e-4;
          const word = same ? "正しく求まる" : diff > 0 ? "実際より大きく求めてしまう" : "実際より小さく求めてしまう";
          line(`実際の濃度 ${f3(st.cBk)} mol/L → ${word}`, { bold: true, color: same ? COLORS.green : COLORS.red });
          line(ERRORS[st.err].comment, { size: 12, color: COLORS.muted });
        }
      }
    }

    return { destroy: () => anim.stop() };
  },
};

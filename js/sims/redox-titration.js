// 酸化還元滴定：KMnO₄ とシュウ酸・過酸化水素、H₂O₂ と KI（ヨウ素）、Ca²⁺ の定量、酸化数の求め方
import { createCanvas, controls, slider, select, button, note, loop, text, axes, plotLine, roundRect, COLORS, clamp } from "./lib.js";

export const ACIDIFIERS = {
  h2so4: { label: "希硫酸（正しい方法）", factor: 1, comment: "硫酸は酸化も還元もされないので、終点が正しく求まる。" },
  hcl: { label: "塩酸を使った場合", factor: 1.15, comment: "Cl⁻ も KMnO₄ に酸化されるので、そのぶん KMnO₄ の滴下量が多くなる。" },
  hno3: {
    label: "硝酸を使った場合",
    factor: 0.85,
    comment: "硝酸は酸化剤としてもはたらき、還元剤の一部を酸化するので、滴下量が少なくなる。",
  },
};
// 還元剤（どちらも 1 個で電子 2 個を出す）
const REDS = {
  oxalic: { label: "シュウ酸 (COOH)₂", f: "(COOH)₂", half: "(COOH)₂ → 2CO₂ ＋ 2H⁺ ＋ 2e⁻", ox: "C の酸化数 ＋3 → ＋4" },
  h2o2: { label: "過酸化水素 H₂O₂", f: "H₂O₂", half: "H₂O₂ → O₂ ＋ 2H⁺ ＋ 2e⁻", ox: "O の酸化数 −1 → 0", gas: "O₂" },
};
const SAMPLES = {
  drink: { label: "飲料 20.0 mL（1本 250 mL）", short: "試料：飲料 20.0 mL", n: 0.3 },
  shell: { label: "卵の殻 0.250 g を溶かした 100 mL のうち 20.0 mL", short: "試料：卵の殻の液 20.0 mL", n: 0.48 },
};
const UNWASHED = 1.1; // 沈殿を洗わないとき、まわりに残ったシュウ酸イオンのぶん（説明用）

// 酸化数の求め方（x が求める原子の酸化数）
const OX = {
  kmno4: { f: "KMnO₄", el: "Mn", eq: "(＋1) ＋ x ＋ (−2)×4 ＝ 0", x: "＋7" },
  mn2: { f: "Mn²⁺", el: "Mn", eq: "単原子イオンは、イオンの電荷が酸化数", x: "＋2" },
  oxalic: { f: "(COOH)₂", el: "C", eq: "(＋1)×2 ＋ 2x ＋ (−2)×4 ＝ 0", x: "＋3" },
  co2: { f: "CO₂", el: "C", eq: "x ＋ (−2)×2 ＝ 0", x: "＋4" },
  k2cr2o7: { f: "K₂Cr₂O₇", el: "Cr", eq: "(＋1)×2 ＋ 2x ＋ (−2)×7 ＝ 0", x: "＋6" },
  h2so4: { f: "H₂SO₄", el: "S", eq: "(＋1)×2 ＋ x ＋ (−2)×4 ＝ 0", x: "＋6" },
  hno3: { f: "HNO₃", el: "N", eq: "(＋1) ＋ x ＋ (−2)×3 ＝ 0", x: "＋5" },
  so2: { f: "SO₂", el: "S", eq: "x ＋ (−2)×2 ＝ 0", x: "＋4" },
  h2s: { f: "H₂S", el: "S", eq: "(＋1)×2 ＋ x ＝ 0", x: "−2" },
  s: { f: "S（単体）", el: "S", eq: "単体の原子の酸化数は 0", x: "0" },
  nh4: { f: "NH₄⁺", el: "N", eq: "x ＋ (＋1)×4 ＝ ＋1（イオンの電荷）", x: "−3" },
  no3: { f: "NO₃⁻", el: "N", eq: "x ＋ (−2)×3 ＝ −1（イオンの電荷）", x: "＋5" },
  h2o2: { f: "H₂O₂", el: "O", eq: "(＋1)×2 ＋ 2x ＝ 0", x: "−1" },
  ch4: { f: "CH₄", el: "C", eq: "x ＋ (＋1)×4 ＝ 0", x: "−4" },
};

// 終点の滴下量（mL）：KMnO₄ が受け取る電子 5 個 ＝ 還元剤が出す電子 2 個、つまり物質量の比 2：5
export const endpoint = (nRed, cK, factor = 1) => ((2 / 5) * nRed * factor) / cK;

const MODES = [
  { value: "kmno4", label: "KMnO₄ をビュレットから滴下（ビーカーに還元剤）" },
  { value: "reverse", label: "還元剤をビュレットから滴下（ビーカーに KMnO₄）" },
  { value: "iodine", label: "H₂O₂ を KI 水溶液に加える（ヨウ素ができる）" },
  { value: "calcium", label: "Ca²⁺ の定量（シュウ酸カルシウムの沈殿を使う）" },
  { value: "oxnum", label: "酸化数の求め方" },
];

const DEFAULT = {
  mode: "kmno4",
  red: "oxalic",
  prep: "conc",
  cRed: 0.05,
  mass: 1.89,
  flask: 250,
  vRed: 10,
  cK: 0.02,
  vK: 10,
  acid: "h2so4",
  find: "v",
  add: 10,
  starch: "no",
  sample: "drink",
  wash: "yes",
  ox: Object.keys(OX).slice(0, 4),
  oxNote: "",
};
const OX_A = ["kmno4", "mn2", "oxalic", "co2"];
const SCENES = {
  "redox-01": [
    { label: "問2：KMnO₄ の濃度を求める（シュウ酸 0.050 mol/L 20.0 mL）", cfg: { cRed: 0.05, vRed: 20, cK: 0.025, find: "cK" } },
    { label: "問3：塩酸で酸性にすると", cfg: { cRed: 0.05, vRed: 20, cK: 0.025, find: "cK", acid: "hcl" } },
    { label: "問4：酸化数の変化", cfg: { mode: "oxnum", ox: OX_A } },
  ],
  "redox-01-p": [
    {
      label: "問2・問3：結晶 1.89 g を 250 mL にしたシュウ酸 10.0 mL で",
      cfg: { prep: "crystal", mass: 1.89, flask: 250, vRed: 10, cK: 0.016, find: "cK" },
    },
    { label: "問4：硝酸で酸性にすると", cfg: { prep: "crystal", mass: 1.89, flask: 250, vRed: 10, cK: 0.016, find: "cK", acid: "hno3" } },
    { label: "問5：酸化数の変化", cfg: { mode: "oxnum", ox: OX_A } },
  ],
  "redox-02": [
    { label: "実験1・問3：0.10 mol/L H₂O₂ 10 mL を KI 水溶液に", cfg: { mode: "iodine", cRed: 0.1, vRed: 10, add: 10 } },
    { label: "問2：実験2（KMnO₄ に H₂O₂ を加える）", cfg: { mode: "reverse", red: "h2o2", cRed: 0.1, cK: 0.02, vK: 10 } },
    {
      label: "問1・問4：酸化数",
      cfg: {
        mode: "oxnum",
        ox: ["k2cr2o7", "h2so4", "kmno4", "hno3", "so2", "h2s", "s"],
        oxNote: "SO₂ ＋ 2H₂S → 3S ＋ 2H₂O：SO₂ の S は ＋4 → 0（減る：酸化剤）、H₂S の S は −2 → 0（増える：還元剤）",
      },
    },
  ],
  "redox-02-p": [
    {
      label: "実験2・問3：0.020 mol/L KMnO₄ 10 mL に 0.050 mol/L H₂O₂ を滴下",
      cfg: { mode: "reverse", red: "h2o2", cRed: 0.05, cK: 0.02, vK: 10 },
    },
    { label: "実験1・問4：0.050 mol/L H₂O₂ 20 mL を KI 水溶液に", cfg: { mode: "iodine", cRed: 0.05, vRed: 20, add: 20, starch: "yes" } },
    { label: "問1：酸化数", cfg: { mode: "oxnum", ox: ["nh4", "no3", "h2o2", "ch4"] } },
  ],
  "calcium-01": [
    { label: "問2・問3：飲料 20.0 mL を 0.0200 mol/L KMnO₄ で", cfg: { mode: "calcium", sample: "drink", cK: 0.02 } },
    { label: "問4：沈殿を水で洗わないと", cfg: { mode: "calcium", sample: "drink", cK: 0.02, wash: "no" } },
    { label: "問1：酸化数の変化", cfg: { mode: "oxnum", ox: OX_A } },
  ],
  "calcium-01-p": [
    { label: "問2・問3：卵の殻の液 20.0 mL を 0.0100 mol/L KMnO₄ で", cfg: { mode: "calcium", sample: "shell", cK: 0.01 } },
    { label: "問4：沈殿を塩酸に溶かすと", cfg: { mode: "calcium", sample: "shell", cK: 0.01, acid: "hcl" } },
    { label: "問1：酸化数の変化", cfg: { mode: "oxnum", ox: OX_A } },
  ],
};
export const PRESETS = Object.keys(SCENES);

const f3 = (x) => (x >= 100 ? x.toFixed(0) : x.toPrecision(3));
// 問題文の書き方に近づける（0.050・0.020 のように有効数字 2 けたで足りるときは 2 けた）
const fin = (x) => (Number(x.toPrecision(2)) === x ? x.toPrecision(2) : x.toPrecision(3));
const fv = (x) => x.toFixed(x >= 10 ? 1 : 2);
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
function sci(x, d = 3) {
  let e = Math.floor(Math.log10(x));
  let m = x / 10 ** e;
  if (Number(m.toFixed(d - 1)) >= 10) {
    m /= 10;
    e += 1;
  }
  return `${m.toFixed(d - 1)}×10${e < 0 ? "⁻" : ""}${[...String(Math.abs(e))].map((ch) => SUP[ch]).join("")}`;
}

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 720, 530, "酸化還元滴定の色の変化、電子のやりとり、物質量の計算");
    const scenes = SCENES[preset] || null;
    const st = { ...DEFAULT, scene: 0, v: 0, running: false, flash: 0, drops: [], bubbles: [] };
    const wrap = (el) => el.parentNode;

    const ui = controls(root);
    if (scenes)
      select(ui, {
        label: "問題の場面",
        value: "0",
        options: scenes.map((s, i) => ({ value: String(i), label: s.label })),
        onChange: (v) => apply(Number(v)),
      });
    const modeSel = select(ui, { label: "場面", value: st.mode, options: MODES, onChange: (v) => ((st.mode = v), sync()) });
    const ui2 = controls(root);
    const redSel = select(ui2, {
      label: "還元剤",
      value: st.red,
      options: Object.entries(REDS).map(([value, r]) => ({ value, label: r.label })),
      onChange: (v) => ((st.red = v), sync()),
    });
    const prepSel = select(ui2, {
      label: "シュウ酸水溶液",
      value: st.prep,
      options: [
        { value: "conc", label: "濃度で指定する" },
        { value: "crystal", label: "結晶 (COOH)₂・2H₂O からつくる" },
      ],
      onChange: (v) => ((st.prep = v), sync()),
    });
    const cRedSl = slider(ui2, {
      label: "還元剤の濃度",
      min: 0.01,
      max: 0.1,
      step: 0.001,
      value: st.cRed,
      format: (v) => `${f3(v)} mol/L`,
      onInput: (v) => ((st.cRed = v), reset()),
    });
    const massSl = slider(ui2, {
      label: "(COOH)₂・2H₂O の質量",
      min: 0.5,
      max: 3,
      step: 0.01,
      value: st.mass,
      format: (v) => `${v.toFixed(2)} g`,
      onInput: (v) => ((st.mass = v), reset()),
    });
    const flaskSel = select(ui2, {
      label: "メスフラスコ",
      value: String(st.flask),
      options: [100, 250, 500].map((v) => ({ value: String(v), label: `${v} mL` })),
      onChange: (v) => ((st.flask = Number(v)), reset()),
    });
    const vRedSel = select(ui2, {
      label: "還元剤の体積",
      value: String(st.vRed),
      options: [10, 20].map((v) => ({ value: String(v), label: `${v.toFixed(1)} mL` })),
      onChange: (v) => ((st.vRed = Number(v)), (st.add = Math.min(st.add, st.vRed)), sync()),
    });
    const vKSel = select(ui2, {
      label: "KMnO₄ 水溶液の体積",
      value: String(st.vK),
      options: [10, 20].map((v) => ({ value: String(v), label: `${v.toFixed(1)} mL` })),
      onChange: (v) => ((st.vK = Number(v)), reset()),
    });
    const sampleSel = select(ui2, {
      label: "試料",
      value: st.sample,
      options: Object.entries(SAMPLES).map(([value, s]) => ({ value, label: s.label })),
      onChange: (v) => ((st.sample = v), reset()),
    });
    const cKSl = slider(ui2, {
      label: "KMnO₄ の濃度",
      min: 0.005,
      max: 0.04,
      step: 0.001,
      value: st.cK,
      format: (v) => (st.find === "cK" && st.mode === "kmno4" ? "？（滴定で求める）" : `${f3(v)} mol/L`),
      onInput: (v) => ((st.cK = v), reset()),
    });
    const acidSel = select(ui2, {
      label: "酸性にする酸",
      value: st.acid,
      options: Object.entries(ACIDIFIERS).map(([value, a]) => ({ value, label: a.label })),
      onChange: (v) => ((st.acid = v), reset()),
    });
    const washSel = select(ui2, {
      label: "沈殿を",
      value: st.wash,
      options: [
        { value: "yes", label: "水でよく洗う" },
        { value: "no", label: "洗わずに使う" },
      ],
      onChange: (v) => ((st.wash = v), reset()),
    });
    const findSel = select(ui2, {
      label: "求めるもの",
      value: st.find,
      options: [
        { value: "v", label: "終点の滴下量" },
        { value: "cK", label: "KMnO₄ の濃度（伏せて滴定する）" },
      ],
      onChange: (v) => ((st.find = v), sync()),
    });
    const addSl = slider(ui2, {
      label: "加えた過酸化水素水",
      min: 0,
      max: 20,
      step: 0.5,
      value: st.add,
      format: (v) => `${v.toFixed(1)} mL`,
      onInput: (v) => (st.add = Math.min(v, st.vRed)),
    });
    const starchSel = select(ui2, {
      label: "デンプン水溶液",
      value: st.starch,
      options: [
        { value: "no", label: "加えない" },
        { value: "yes", label: "加える" },
      ],
      onChange: (v) => (st.starch = v),
    });
    const ui3 = controls(root);
    const vol = slider(ui3, {
      label: "滴下量",
      min: 0,
      max: 25,
      step: 0.05,
      value: 0,
      format: (v) => `${v.toFixed(2)} mL`,
      onInput: (v) => ((st.v = v), (st.running = false), (play.textContent = "滴下する")),
    });
    const play = button(
      ui3,
      "滴下する",
      () => {
        if (st.v >= vmax()) st.v = 0;
        st.running = !st.running;
        play.textContent = st.running ? "止める" : "滴下する";
      },
      false,
    );
    const again = button(ui3, "はじめから", () => reset());
    note(
      root,
      "酸化剤の MnO₄⁻（赤紫色）は電子 5 個を受け取って Mn²⁺（ほぼ無色）になり、還元剤の (COOH)₂ や H₂O₂ は電子 2 個を出す。受け取る電子と出す電子の数が等しくなる点が終点で、物質量の比は MnO₄⁻：還元剤 ＝ 2：5。KMnO₄ を滴下するときは、赤紫色が消えなくなったところが終点（指示薬はいらない）。H₂O₂ は KI のような強い還元剤に対しては酸化剤（O −1 → −2）、KMnO₄ に対しては還元剤（O −1 → 0）としてはたらく。塩酸・硝酸を使ったときや沈殿を洗わないときのずれは、説明のために大きさを決めたモデル。",
    );

    const groups = {
      kmno4: [redSel, prepSel, cRedSl.input, massSl.input, flaskSel, vRedSel, cKSl.input, acidSel, findSel],
      reverse: [redSel, cRedSl.input, vKSel, cKSl.input, acidSel],
      iodine: [cRedSl.input, vRedSel, addSl.input, starchSel],
      calcium: [sampleSel, cKSl.input, acidSel, washSel],
      oxnum: [],
    };
    const allEls = [...new Set(Object.values(groups).flat())];

    const cRedNow = () =>
      st.mode === "kmno4" && st.red === "oxalic" && st.prep === "crystal" ? st.mass / 126 / (st.flask / 1000) : st.cRed;
    // 終点（実際に色が変わる滴下量）と、正しく扱ったときの滴下量
    function ends() {
      const fac = ACIDIFIERS[st.acid].factor;
      if (st.mode === "kmno4") {
        const n = cRedNow() * st.vRed;
        return { act: endpoint(n, st.cK, fac), calc: endpoint(n, st.cK) };
      }
      if (st.mode === "calcium") {
        const n = SAMPLES[st.sample].n;
        return { act: endpoint(n, st.cK, fac * (st.wash === "no" ? UNWASHED : 1)), calc: endpoint(n, st.cK) };
      }
      // 還元剤を滴下：MnO₄⁻ を全部還元するのに要る還元剤（物質量の比 2：5）。硫酸以外は還元剤の一部が別の反応に使われるとみなす
      const need = (5 / 2) * st.cK * st.vK;
      return { act: need / st.cRed / fac, calc: need / st.cRed };
    }
    const vmax = () => Math.max(10, Math.ceil((ends().act * 1.5) / 5) * 5);

    function reset() {
      st.v = 0;
      st.running = false;
      st.drops = [];
      st.bubbles = [];
      vol.input.max = vmax();
      vol.value = 0;
      play.textContent = "滴下する";
    }
    function sync() {
      modeSel.value = st.mode;
      for (const el of allEls) wrap(el).hidden = !groups[st.mode].includes(el);
      const crystal = st.mode === "kmno4" && st.red === "oxalic" && st.prep === "crystal";
      if (st.mode === "kmno4") {
        wrap(prepSel).hidden = st.red !== "oxalic";
        wrap(cRedSl.input).hidden = crystal;
        wrap(massSl.input).hidden = !crystal;
        wrap(flaskSel).hidden = !crystal;
      }
      const titr = st.mode === "kmno4" || st.mode === "reverse" || st.mode === "calcium";
      wrap(vol.input).hidden = !titr;
      play.hidden = !titr;
      again.hidden = !titr;
      redSel.value = st.red;
      prepSel.value = st.prep;
      cRedSl.value = st.cRed;
      massSl.value = st.mass;
      flaskSel.value = String(st.flask);
      vRedSel.value = String(st.vRed);
      vKSel.value = String(st.vK);
      sampleSel.value = st.sample;
      cKSl.value = st.cK;
      acidSel.value = st.acid;
      washSel.value = st.wash;
      findSel.value = st.find;
      addSl.input.max = st.vRed;
      addSl.value = st.add;
      starchSel.value = st.starch;
      reset();
    }
    function apply(i) {
      st.scene = i;
      Object.assign(st, DEFAULT, scenes[i].cfg);
      sync();
    }
    if (scenes) apply(0);
    else sync();

    const anim = loop(
      root,
      (dt) => {
        const { act } = ends();
        if (st.running) {
          const speed = Math.abs(st.v - act) < 0.8 ? 0.3 : 1.5;
          st.v = Math.min(vmax(), st.v + speed * dt);
          vol.value = st.v;
          if (Math.random() < dt * 5) st.drops.push({ y: 196 });
          if (st.v >= vmax()) {
            st.running = false;
            play.textContent = "滴下する";
          }
        }
        st.drops.forEach((d) => (d.y += 220 * dt));
        if (st.drops.some((d) => d.y >= 262)) {
          st.flash = 1;
          // H₂O₂ が反応している間は O₂ の泡が出る
          const gas =
            (st.mode === "reverse" && st.red === "h2o2" && st.v < act) || (st.mode === "kmno4" && st.red === "h2o2" && st.v < act);
          if (gas) for (let k = 0; k < 3; k++) st.bubbles.push({ x: 110 + (Math.random() - 0.5) * 60, y: 330 });
        }
        st.drops = st.drops.filter((d) => d.y < 262);
        st.bubbles.forEach((b) => (b.y -= 50 * dt));
        st.bubbles = st.bubbles.filter((b) => b.y > 270);
        st.flash = Math.max(0, st.flash - dt * 2.5);
        draw();
      },
      { player: false },
    );

    // ---------- 描画の部品 ----------
    function buret(lines, color, cap) {
      const bx = 110;
      const top = 50;
      const bot = 178;
      ctx.fillStyle = "#fff";
      ctx.fillRect(bx - 9, top, 18, bot - top);
      const full = Math.max(cap, 30);
      const level = top + ((bot - top) * Math.min(st.v, full)) / full;
      ctx.fillStyle = color;
      ctx.fillRect(bx - 9, level, 18, bot - level);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx - 9, top, 18, bot - top);
      lines.forEach((s, i) =>
        text(ctx, s, bx - 14, top + 22 + i * 18, { size: 12, color: i ? COLORS.muted : COLORS.purple, align: "right", bold: !i }),
      );
      ctx.fillStyle = COLORS.muted;
      ctx.fillRect(bx - 3, bot, 6, 18);
      ctx.fillRect(bx - 12, bot + 6, 24, 6);
      ctx.fillStyle = color;
      st.drops.forEach((d) => {
        ctx.beginPath();
        ctx.arc(bx, d.y, 3, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    function flaskShape(bx, fy) {
      ctx.beginPath();
      ctx.moveTo(bx - 12, fy);
      ctx.lineTo(bx - 12, fy + 25);
      ctx.lineTo(bx - 55, fy + 105);
      ctx.lineTo(bx + 55, fy + 105);
      ctx.lineTo(bx + 12, fy + 25);
      ctx.lineTo(bx + 12, fy);
    }
    function flask(fill, label) {
      const bx = 110;
      const fy = 228;
      ctx.save();
      flaskShape(bx, fy);
      ctx.clip();
      ctx.fillStyle = "rgba(214,236,247,0.85)";
      ctx.fillRect(bx - 60, fy + 50, 120, 60);
      ctx.fillStyle = fill;
      ctx.fillRect(bx - 60, fy + 50, 120, 60);
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.lineWidth = 1.5;
      for (const b of st.bubbles) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      flaskShape(bx, fy);
      ctx.stroke();
      [].concat(label).forEach((s, i) => text(ctx, s, bx, fy + 124 + i * 17, { size: 12, color: COLORS.ink, align: "center", bold: !i }));
    }
    let y = 0;
    const line = (s, o = {}) => {
      text(ctx, s, 14, y, { size: 13, ...o });
      y += 22;
    };
    function rule() {
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(14, 380);
      ctx.lineTo(W - 14, 380);
      ctx.stroke();
      y = 402;
    }
    function readout(lines) {
      roundRect(ctx, 210, 130, 220, 20 + lines.length * 22, 8);
      ctx.fillStyle = "#f6f8f7";
      ctx.fill();
      lines.forEach(([s, o], i) => text(ctx, s, 222, 154 + i * 22, { size: 13, ...o }));
    }
    function legend(a, b) {
      [
        [a, COLORS.orange],
        [b, COLORS.purple],
      ].forEach(([s, c], i) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(222, 276 + i * 22);
        ctx.lineTo(246, 276 + i * 22);
        ctx.stroke();
        text(ctx, s, 254, 281 + i * 22, { size: 12, color: c, bold: true });
      });
    }
    function graph(n0Red, nK0, ve, act) {
      // 残っている還元剤と MnO₄⁻（mmol）
      const box = { x: 470, y: 150, w: 220, h: 170 };
      const xMax = vmax();
      const yMax = Math.max(n0Red, nK0, ve(xMax), 0.1) * 1.15;
      const ticks = [];
      for (let t = 0; t <= xMax; t += xMax > 25 ? 10 : 5) ticks.push(t);
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax,
        yMin: 0,
        yMax,
        xLabel: "滴下量（mL）",
        yLabel: "残っている量（mmol）",
        xTicks: ticks,
        yTicks: [0, +(yMax / 2).toPrecision(2), +yMax.toPrecision(2)],
      });
      const a = [];
      const b = [];
      for (let i = 0; i <= 100; i++) {
        const v = (xMax * i) / 100;
        a.push([v, Math.max(0, n0Red * (1 - Math.min(v, act) / act))]);
        b.push([v, ve(v)]);
      }
      plotLine(ctx, a, px, py, { color: COLORS.orange, width: 2.5 });
      plotLine(ctx, b, px, py, { color: COLORS.purple, width: 2.5 });
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      ctx.arc(px(st.v), py(Math.max(0, n0Red * (1 - Math.min(st.v, act) / act))), 4, 0, Math.PI * 2);
      ctx.fill();
      return { px, py, box };
    }

    // ---------- 場面ごとの描画 ----------
    function drawKmno4() {
      const R0 = REDS[st.red];
      const cR = cRedNow();
      const { act, calc } = ends();
      const nRed = cR * st.vRed;
      const hidden = st.find === "cK";
      const found = !hidden || st.v >= act - 0.005;
      buret(["KMnO₄ 水溶液", hidden ? "濃度 ？" : `${fin(st.cK)} mol/L`, "（赤紫色）"], "rgb(120,30,110)", vmax());
      const excess = Math.max(0, st.v - act) * st.cK;
      const pink = st.v >= act - 0.02 ? clamp(0.2 + excess / (st.cK * 0.6), 0, 1) : 0;
      const alpha = Math.max(pink * 0.55, st.v < act ? st.flash * 0.25 : 0);
      flask(`rgba(170,40,150,${alpha.toFixed(3)})`, [
        `${R0.f} ${st.vRed.toFixed(1)} mL ＋ 酸`,
        `${st.prep === "crystal" && st.red === "oxalic" ? f3(cR) : fin(cR)} mol/L`,
      ]);
      text(ctx, "MnO₄⁻ ＋ 8H⁺ ＋ 5e⁻ → Mn²⁺ ＋ 4H₂O　　Mn の酸化数 ＋7 → ＋2（酸化剤）", 210, 50, { size: 13 });
      text(ctx, `${R0.half}　　${R0.ox}（還元剤）`, 210, 74, { size: 13 });
      text(ctx, `電子の数をそろえる：MnO₄⁻ 2 個 と ${R0.f} 5 個`, 210, 98, { size: 13, bold: true, color: COLORS.purple });
      readout([
        [`滴下量 ${st.v.toFixed(2)} mL`],
        [
          st.v < act - 0.02 ? "色：すぐ消える" : st.v <= act + 0.02 ? "色：終点（うすい赤紫）" : "色：うすい赤紫が残る",
          { bold: true, color: st.v < act - 0.02 ? COLORS.ink : COLORS.purple },
        ],
        [found ? `終点 ${fv(act)} mL` : "終点 ？（色が消えなくなるまで）", { color: COLORS.red, bold: true }],
        [
          ACIDIFIERS[st.acid].factor === 1 ? "（計算どおり）" : "（計算からずれる）",
          { size: 12, color: ACIDIFIERS[st.acid].factor === 1 ? COLORS.green : COLORS.red },
        ],
        ["指示薬なしで終点がわかる", { size: 12, color: COLORS.muted }],
      ]);
      graph(nRed, 0, (v) => Math.max(0, v - act) * st.cK, act);
      legend(`残っている ${R0.f}`, "MnO₄⁻（余った分）");

      rule();
      line("酸化剤が受け取る電子 ＝ 還元剤が出す電子（電子の数 × mol/L × mL）", { bold: true });
      if (st.red === "oxalic" && st.prep === "crystal")
        line(
          `シュウ酸水溶液：(COOH)₂・2H₂O ${st.mass.toFixed(2)} g ÷ 126 g/mol ＝ ${sci(st.mass / 126)} mol → ÷ ${(st.flask / 1000).toFixed(3)} L ＝ ${f3(cR)} mol/L`,
          {
            size: 12,
          },
        );
      if (!hidden) {
        line(`5 × ${fin(st.cK)} × V ＝ 2 × ${fin(cR)} × ${st.vRed.toFixed(1)}　→　V ＝ ${fv(calc)} mL`, { bold: true, color: COLORS.red });
        if (st.acid !== "h2so4") line(`実際の終点：${fv(act)} mL。${ACIDIFIERS[st.acid].comment}`, { size: 12, color: COLORS.red });
      } else if (!found)
        line("KMnO₄ の濃度を c として、終点の滴下量から c を求める。まず赤紫色が消えなくなるまで滴下する。", { color: COLORS.muted });
      else {
        const c = (2 * cR * st.vRed) / (5 * act);
        line(
          `終点 ${fv(act)} mL：5 × c × ${fv(act)} ＝ 2 × ${st.prep === "crystal" && st.red === "oxalic" ? f3(cR) : fin(cR)} × ${st.vRed.toFixed(1)}　→　c ＝ ${f3(c)} mol/L（${sci(c)} mol/L）`,
          { bold: true, color: COLORS.red },
        );
        if (st.acid !== "h2so4") {
          line(`実際の濃度 ${f3(st.cK)} mol/L → ${c > st.cK ? "実際より大きく" : "実際より小さく"}求めてしまう`, {
            bold: true,
            color: COLORS.red,
          });
          line(ACIDIFIERS[st.acid].comment, { size: 12, color: COLORS.muted });
        }
      }
    }

    function drawReverse() {
      const R0 = REDS[st.red];
      const { act, calc } = ends();
      const nK = st.cK * st.vK;
      buret([R0.f, `${fin(st.cRed)} mol/L`], "rgba(120,170,220,0.9)", vmax());
      const left = Math.max(0, 1 - st.v / act);
      flask(`rgba(150,30,140,${(0.75 * left).toFixed(3)})`, [`KMnO₄ ${st.vK.toFixed(1)} mL ＋ 硫酸`, `${fin(st.cK)} mol/L`]);
      text(ctx, "MnO₄⁻ ＋ 8H⁺ ＋ 5e⁻ → Mn²⁺ ＋ 4H₂O　　Mn の酸化数 ＋7 → ＋2（酸化剤）", 210, 50, { size: 13 });
      text(ctx, `${R0.half}　　${R0.ox}（還元剤）`, 210, 74, { size: 13 });
      text(ctx, `2MnO₄⁻ ＋ 5${R0.f} … → MnO₄⁻：${R0.f} ＝ 2：5`, 210, 98, { size: 13, bold: true, color: COLORS.purple });
      readout([
        [`滴下量 ${st.v.toFixed(2)} mL`],
        [
          st.v < act - 0.02 ? "色：赤紫（MnO₄⁻ が残っている）" : "色：赤紫が消えた",
          { bold: true, color: st.v < act - 0.02 ? COLORS.purple : COLORS.ink },
        ],
        [`赤紫色が消えた ${fv(act)} mL`, { color: COLORS.red, bold: true }],
        [R0.gas ? `${R0.gas} の泡が出る（${R0.f} が酸化された）` : "CO₂ が発生する", { size: 12, color: COLORS.muted }],
      ]);
      graph(nK, 0, (v) => Math.max(0, v - act) * st.cRed, act);
      legend("残っている MnO₄⁻", `${R0.f}（余った分）`);
      rule();
      line("酸化剤が受け取る電子 ＝ 還元剤が出す電子（電子の数 × mol/L × mL）", { bold: true });
      line(
        `MnO₄⁻：${fin(st.cK)} mol/L × ${st.vK.toFixed(1)} mL ＝ ${sci(nK / 1000, 2)} mol　→　${R0.f}：× 5/2 ＝ ${sci((nK * 2.5) / 1000, 2)} mol`,
      );
      line(`5 × ${fin(st.cK)} × ${st.vK.toFixed(1)} ＝ 2 × ${fin(st.cRed)} × V　→　V ＝ ${fv(calc)} mL`, { bold: true, color: COLORS.red });
      if (st.acid !== "h2so4")
        line(`実際：${fv(act)} mL（酸の種類で還元剤の一部が別の反応に使われるとしたモデル）`, { size: 12, color: COLORS.red });
    }

    function drawIodine() {
      const n = st.cRed * st.add; // mmol
      const conc = n / (st.add + 20); // KI 水溶液 20 mL に加えたとする（色の濃さの目安）
      const t = clamp(conc / 0.03, 0, 1);
      const fill =
        st.starch === "yes" && n > 0 ? `rgba(50,40,150,${(0.15 + 0.7 * t).toFixed(3)})` : `rgba(150,80,20,${(0.75 * t).toFixed(3)})`;
      st.v = st.add;
      buret(["H₂O₂ 水溶液", `${fin(st.cRed)} mol/L`], "rgba(120,170,220,0.9)", 25);
      flask(fill, "KI 水溶液（十分な量）＋ 硫酸");
      text(ctx, "H₂O₂ ＋ 2H⁺ ＋ 2e⁻ → 2H₂O　　O の酸化数 −1 → −2（H₂O₂ は酸化剤）", 210, 50, { size: 13 });
      text(ctx, "2I⁻ → I₂ ＋ 2e⁻　　I の酸化数 −1 → 0（I⁻ は還元剤）", 210, 74, { size: 13 });
      text(ctx, "H₂O₂ ＋ 2I⁻ ＋ 2H⁺ → I₂ ＋ 2H₂O　（H₂O₂：I₂ ＝ 1：1）", 210, 98, { size: 13, bold: true, color: COLORS.purple });
      readout([
        [`加えた H₂O₂ 水溶液 ${st.add.toFixed(1)} mL`],
        [n > 0 ? (st.starch === "yes" ? "色：青紫（ヨウ素デンプン反応）" : "色：褐色（I₂ ができた）") : "色：無色", { bold: true }],
        [`できた I₂ ${f3(n)} mmol`, { color: COLORS.red, bold: true }],
      ]);
      // くらべ：KMnO₄ に対しては還元剤
      roundRect(ctx, 460, 140, 240, 110, 8);
      ctx.fillStyle = "#f3efe6";
      ctx.fill();
      text(ctx, "くらべる：KMnO₄ と反応するとき", 470, 162, { size: 12, bold: true });
      text(ctx, "H₂O₂ → O₂ ＋ 2H⁺ ＋ 2e⁻", 470, 186, { size: 13 });
      text(ctx, "O −1 → 0（H₂O₂ は還元剤）", 470, 208, { size: 13 });
      text(ctx, "相手が強い酸化剤だと還元剤になる", 470, 232, { size: 12, color: COLORS.muted });
      rule();
      line("H₂O₂ 1 mol から I₂ 1 mol ができる（反応式の係数の比）", { bold: true });
      line(`H₂O₂：${fin(st.cRed)} mol/L × ${(st.add / 1000).toFixed(4)} L ＝ ${n ? sci(n / 1000, 2) : "0"} mol`);
      line(`I₂：H₂O₂ と同じ ${n ? sci(n / 1000, 2) : "0"} mol`, { bold: true, color: COLORS.red });
      line("デンプン水溶液を加えると、I₂ があれば青紫色になる（ヨウ素デンプン反応）。", { size: 12, color: COLORS.muted });
    }

    function drawCalcium() {
      const S = SAMPLES[st.sample];
      const { act } = ends();
      const found = st.v >= act - 0.005;
      buret(["KMnO₄ 水溶液", `${f3(st.cK)} mol/L`, "（赤紫色）"], "rgb(120,30,110)", vmax());
      const excess = Math.max(0, st.v - act) * st.cK;
      const alpha = Math.max((st.v >= act - 0.02 ? clamp(0.2 + excess / (st.cK * 0.6), 0, 1) : 0) * 0.55, st.v < act ? st.flash * 0.25 : 0);
      flask(`rgba(170,40,150,${alpha.toFixed(3)})`, ["沈殿を溶かしたシュウ酸", st.acid === "h2so4" ? "（希硫酸）" : "（塩酸）"]);
      // 手順
      const steps = ["Ca²⁺", "CaC₂O₄（白い沈殿）", "H₂C₂O₄", "KMnO₄ で滴定"];
      steps.forEach((s, i) => {
        const x = 210 + i * 125;
        roundRect(ctx, x, 36, 112, 30, 8);
        ctx.fillStyle = i === 3 ? "#efe3f1" : "#eef4fb";
        ctx.fill();
        text(ctx, s, x + 56, 56, { size: 12, align: "center", bold: true });
        if (i < 3) text(ctx, "→", x + 118, 56, { size: 13, align: "center" });
      });
      text(ctx, "1 mol　→　1 mol　→　1 mol（ろ過して洗い、希硫酸に溶かす）", 210, 88, { size: 12, color: COLORS.muted });
      text(ctx, "2MnO₄⁻ ＋ 5H₂C₂O₄ ＋ 6H⁺ → 2Mn²⁺ ＋ 10CO₂ ＋ 8H₂O", 210, 110, { size: 13, color: COLORS.purple, bold: true });
      readout([
        [`滴下量 ${st.v.toFixed(2)} mL`],
        [
          st.v < act - 0.02 ? "色：すぐ消える" : "色：うすい赤紫が残る（終点）",
          { bold: true, color: st.v < act - 0.02 ? COLORS.ink : COLORS.purple },
        ],
        [found ? `終点 ${fv(act)} mL` : "終点 ？（色が消えなくなるまで）", { color: COLORS.red, bold: true }],
        [S.short, { size: 12, color: COLORS.muted }],
      ]);
      rule();
      if (!found) {
        line("試料の Ca²⁺ の量は伏せてある。赤紫色が消えなくなるまで滴下すると、滴下量から計算が出る。", { color: COLORS.muted });
        return;
      }
      const nK = st.cK * act; // mmol
      const nOx = (nK * 5) / 2;
      line(`MnO₄⁻：${f3(st.cK)} mol/L × ${(act / 1000).toPrecision(3)} L ＝ ${sci(nK / 1000)} mol`);
      line(`MnO₄⁻：H₂C₂O₄ ＝ 2：5 → H₂C₂O₄ ＝ ${sci(nOx / 1000)} mol ＝ Ca²⁺（Ca²⁺：C₂O₄²⁻ ＝ 1：1）`, { bold: true, color: COLORS.red });
      if (st.sample === "drink") {
        const mg = nOx * 40;
        line(`20.0 mL 中の Ca：${sci(nOx / 1000)} mol × 40 g/mol ＝ ${f3(mg)} mg　→　1本 250 mL（12.5 倍）：${f3(mg * 12.5)} mg`, {
          bold: true,
        });
      } else {
        const all = nOx * 5;
        line(
          `100 mL 全体（20.0 mL の 5 倍）：${sci(all / 1000)} mol → CaCO₃ ${sci(all / 1000)} mol × 100 g/mol ＝ ${(all / 10).toFixed(3)} g`,
          { bold: true },
        );
        line(`CaCO₃ の割合：${(all / 10).toFixed(3)} g ÷ 0.250 g × 100 ＝ ${f3((all / 10 / 0.25) * 100)} ％`, {
          bold: true,
          color: COLORS.red,
        });
      }
      const err =
        st.wash === "no"
          ? "沈殿のまわりに残ったシュウ酸イオンも滴定されるので、滴下量が多くなり、"
          : st.acid !== "h2so4"
            ? `${ACIDIFIERS[st.acid].comment}そのため`
            : "";
      if (err)
        line(`${err}カルシウムを${ends().act > ends().calc ? "大きく" : "小さく"}求めてしまう。`, {
          size: 12,
          bold: true,
          color: COLORS.red,
        });
    }

    function drawOxnum() {
      text(ctx, "酸化数の求め方：化合物全体の酸化数の合計は 0、イオンではイオンの電荷", 30, 30, {
        size: 14,
        bold: true,
        color: COLORS.green,
      });
      text(ctx, "H は ＋1、O は −2（H₂O₂ などの過酸化物は −1）、単体の原子は 0、アルカリ金属（K・Na）は ＋1", 30, 54, {
        size: 12,
        color: COLORS.muted,
      });
      const cols = [
        ["物質", 40],
        ["原子", 190],
        ["求め方（x がその原子の酸化数）", 260],
        ["酸化数", 610],
      ];
      for (const [h, x] of cols) text(ctx, h, x, 88, { size: 12, color: COLORS.muted, bold: true });
      ctx.strokeStyle = COLORS.line;
      ctx.beginPath();
      ctx.moveTo(30, 96);
      ctx.lineTo(W - 30, 96);
      ctx.stroke();
      const rowH = Math.min(34, 280 / st.ox.length);
      st.ox.forEach((k, i) => {
        const o = OX[k];
        const yy = 122 + i * rowH;
        text(ctx, o.f, 40, yy, { size: 15, bold: true });
        text(ctx, o.el, 190, yy, { size: 14 });
        text(ctx, o.eq, 260, yy, { size: 13 });
        text(ctx, o.x, 610, yy, {
          size: 16,
          bold: true,
          color: o.x.startsWith("＋") ? COLORS.red : o.x === "0" ? COLORS.ink : COLORS.blue,
        });
      });
      const yy = 122 + st.ox.length * rowH + 10;
      text(ctx, "酸化数が増える ＝ 電子を失う（酸化された・還元剤）／減る ＝ 電子を受け取る（還元された・酸化剤）", 30, yy, {
        size: 12,
        color: COLORS.muted,
      });
      if (st.oxNote) text(ctx, st.oxNote, 30, yy + 24, { size: 12, bold: true, color: COLORS.purple });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "kmno4") drawKmno4();
      else if (st.mode === "reverse") drawReverse();
      else if (st.mode === "iodine") drawIodine();
      else if (st.mode === "calcium") drawCalcium();
      else drawOxnum();
      if (scenes)
        text(ctx, `問題の条件　${scenes[st.scene].label}`, W - 14, H - 10, { size: 12, bold: true, color: COLORS.green, align: "right" });
    }

    return { destroy: () => anim.stop() };
  },
};

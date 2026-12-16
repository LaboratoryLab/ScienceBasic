// 金属の製錬と電解精錬：溶鉱炉での鉄の還元、イオン化傾向と取り出し方、銅の電解精錬
import { createCanvas, controls, select, slider, note, loop, text, arrow, roundRect, rng, COLORS } from "./lib.js";

const AM = { C: 12, O: 16, Fe: 56 };
// 鉄鉱石：nFe は 1 式あたりの Fe の数、nCO は係数、ox は Fe の酸化数
export const ORES = {
  Fe2O3: { name: "Fe₂O₃（赤鉄鉱）", f: "Fe₂O₃", nFe: 2, nO: 3, eq: "Fe₂O₃ ＋ 3CO → 2Fe ＋ 3CO₂", ox: "+3" },
  Fe3O4: { name: "Fe₃O₄（磁鉄鉱）", f: "Fe₃O₄", nFe: 3, nO: 4, eq: "Fe₃O₄ ＋ 4CO → 3Fe ＋ 4CO₂", ox: "+2 と +3（平均 +8/3）" },
};
export function oreMass(key) {
  const o = ORES[key];
  return AM.Fe * o.nFe + AM.O * o.nO;
}
// 鉱石 m kg から得られる鉄（kg）
export function ironFrom(key, m) {
  const n = m / oreMass(key); // kmol
  return { n, nFe: n * ORES[key].nFe, mFe: n * ORES[key].nFe * AM.Fe };
}

// イオン化列。how：取り出し方
export const SERIES = [
  { s: "K", g: 1 },
  { s: "Ca", g: 1 },
  { s: "Na", g: 1 },
  { s: "Mg", g: 1 },
  { s: "Al", g: 1 },
  { s: "Zn", g: 2 },
  { s: "Fe", g: 2 },
  { s: "Ni", g: 2 },
  { s: "Sn", g: 2 },
  { s: "Pb", g: 2 },
  { s: "Cu", g: 2 },
  { s: "Hg", g: 3 },
  { s: "Ag", g: 3 },
  { s: "Pt", g: 3 },
  { s: "Au", g: 3 },
];
const GROUP = {
  1: { label: "溶融塩電解でつくる", color: "#f3d6d2" },
  2: { label: "C や CO で還元してつくる（Cu は硫化物から）", color: "#dfe9f6" },
  3: { label: "単体で産出することもある", color: "#f4ebc9" },
};
const big = (s) => SERIES.findIndex((m) => m.s === s) <= SERIES.findIndex((m) => m.s === "Al");
// 取り出し方の結果
export function extract(metal, how) {
  const strong = big(metal);
  if (how === "aq")
    return strong
      ? { ok: false, msg: `陰極では ${metal} は出ず、水が還元されて H₂ が発生する` }
      : { ok: true, msg: `陰極に ${metal} が析出する` };
  if (how === "melt") return { ok: true, msg: `陰極に ${metal} が析出する（水がないので H₂ は出ない）` };
  return strong
    ? { ok: false, msg: `${metal} の酸化物は安定で、CO では還元されない` }
    : { ok: true, msg: `${metal} の酸化物が還元されて ${metal} が得られる` };
}

// 電解精錬の不純物：Cu よりイオン化傾向が大きいものはイオンになって溶液に残る
export const IMP = {
  Zn: { name: "亜鉛 Zn", ion: "Zn²⁺", big: true, color: "#8fa3b8" },
  Fe: { name: "鉄 Fe", ion: "Fe²⁺", big: true, color: "#9b6b4a" },
  Ni: { name: "ニッケル Ni", ion: "Ni²⁺", big: true, color: "#6aa38a" },
  Ag: { name: "銀 Ag", big: false, color: "#c0c4c8" },
  Au: { name: "金 Au", big: false, color: "#e0b83a" },
};

const PRESET_DATA = {
  "metal-01": {
    scene: "blast",
    ore: "Fe2O3",
    m: 80,
    metal: "Al",
    imp: ["Zn", "Ag", "Fe", "Ni"],
    tag: "授業用の問題の条件：Fe₂O₃ 80 kg、Al の取り出し方、粗銅の不純物 Zn・Ag・Fe・Ni",
  },
  "metal-01-p": {
    scene: "blast",
    ore: "Fe3O4",
    m: 116,
    metal: "Na",
    imp: ["Zn", "Ni", "Ag"],
    tag: "問題演習の条件：Fe₃O₄ 116 kg、溶融塩電解、粗銅の不純物 Zn・Ni・Ag",
  },
};
export const PRESETS = Object.keys(PRESET_DATA);

export default {
  mount(root, { preset } = {}) {
    const pd = PRESET_DATA[preset] || {};
    const { ctx, W, H } = createCanvas(root, 760, 480, "金属の製錬と銅の電解精錬");
    const st = {
      scene: pd.scene || "blast",
      ore: pd.ore || "Fe2O3",
      m: pd.m || 80,
      metal: pd.metal || "Al",
      how: "aq",
      imp: pd.imp || ["Zn", "Fe", "Ni", "Ag", "Au"],
      p: 0.5,
    };
    const ui = controls(root);
    select(ui, {
      label: "場面",
      value: st.scene,
      options: [
        { value: "blast", label: "溶鉱炉で鉄をつくる" },
        { value: "series", label: "イオン化傾向と取り出し方" },
        { value: "refine", label: "銅の電解精錬" },
      ],
      onChange: (v) => ((st.scene = v), refresh()),
    });
    const parts = {};
    const box = (k) => ((parts[k] = controls(root)), parts[k]);
    const bb = box("blast");
    select(bb, {
      label: "鉄鉱石",
      value: st.ore,
      options: Object.entries(ORES).map(([value, o]) => ({ value, label: o.name })),
      onChange: (v) => (st.ore = v),
    });
    slider(bb, { label: "鉄鉱石の質量", min: 10, max: 500, step: 1, value: st.m, format: (v) => `${v} kg`, onInput: (v) => (st.m = v) });
    const bs = box("series");
    select(bs, {
      label: "金属",
      value: st.metal,
      options: SERIES.filter((m) => !["Pt", "Au", "Hg"].includes(m.s)).map((m) => ({ value: m.s, label: m.s })),
      onChange: (v) => (st.metal = v),
    });
    select(bs, {
      label: "方法",
      value: st.how,
      options: [
        { value: "aq", label: "水溶液を電気分解" },
        { value: "melt", label: "化合物を融解して電気分解" },
        { value: "co", label: "酸化物を CO で還元" },
      ],
      onChange: (v) => (st.how = v),
    });
    const br = box("refine");
    slider(br, {
      label: "電気分解の進み",
      min: 0,
      max: 1,
      step: 0.05,
      value: st.p,
      format: (v) => `${Math.round(v * 100)} %`,
      onInput: (v) => (st.p = v),
    });
    function refresh() {
      for (const [k, el] of Object.entries(parts)) el.style.display = k === st.scene ? "" : "none";
    }
    refresh();
    note(
      root,
      "<strong>製錬</strong>：鉱石（酸化物など）を還元して金属を取り出す。溶鉱炉では、コークス C から生じた CO が鉄の酸化物から O を奪い（CO が<strong>還元剤</strong>、C の酸化数 +2 → +4 で酸化される）、鉄の酸化数は 0 になる。イオン化傾向の大きい K〜Al は、酸化物が還元されにくく、水溶液を電気分解すると陰極で水が還元されて H₂ が出るため、化合物を融解して電気分解する（<strong>溶融塩電解</strong>。Al は氷晶石を加えて Al₂O₃ を融解する）。<strong>電解精錬</strong>：粗銅を陽極、純銅を陰極にして CuSO₄ 水溶液を電気分解する。Cu よりイオン化傾向の大きい不純物（Zn・Fe・Ni など）はイオンとして溶け出して溶液に残り、小さい Ag・Au はイオンにならず陽極の下にたまる（<strong>陽極泥</strong>）。陰極には Cu だけが析出する。原子量は問題の値（C 12、O 16、Fe 56）。図は模式図。",
    );
    loop(root, () => draw());

    const fmt = (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(2).replace(/0$/, ""));

    function drawBlast() {
      const o = ORES[st.ore];
      // 溶鉱炉の模式図
      const cx = 140;
      ctx.fillStyle = "#e9e3dc";
      ctx.beginPath();
      ctx.moveTo(cx - 50, 70);
      ctx.lineTo(cx + 50, 70);
      ctx.lineTo(cx + 85, 300);
      ctx.lineTo(cx + 70, 380);
      ctx.lineTo(cx - 70, 380);
      ctx.lineTo(cx - 85, 300);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      const R = rng(3);
      for (let i = 0; i < 40; i++) {
        const y = 90 + R() * 200,
          w = 40 + ((y - 70) / 230) * 70;
        ctx.fillStyle = i % 2 ? "#7c4a3a" : "#333";
        ctx.beginPath();
        ctx.arc(cx + (R() - 0.5) * w, y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#e8733a";
      ctx.fillRect(cx - 68, 345, 136, 33);
      text(ctx, "とけた鉄", cx, 367, { size: 13, bold: true, align: "center", color: "#fff" });
      text(ctx, `鉄鉱石 ${o.f}・コークス C`, cx, 60, { size: 12, align: "center" });
      arrow(ctx, cx + 120, 320, cx + 82, 320, { color: COLORS.red });
      text(ctx, "熱風", cx + 124, 325, { size: 12, color: COLORS.red });
      text(ctx, "C → CO", cx + 96, 260, { size: 12, color: COLORS.muted });
      arrow(ctx, cx, 300, cx, 160, { color: COLORS.blue, width: 2.5 });
      text(ctx, "CO が上へ", cx + 86, 190, { size: 12, color: COLORS.blue, bold: true });
      // 反応式と酸化数
      const x0 = 300;
      text(ctx, o.eq, x0, 80, { size: 19, bold: true });
      text(ctx, "酸化数の変化", x0, 116, { size: 13, bold: true, color: COLORS.purple });
      text(ctx, `Fe：${o.ox} → 0　（減少：還元された）`, x0, 140, { size: 14 });
      text(ctx, "C：+2（CO）→ +4（CO₂）（増加：酸化された）", x0, 164, { size: 14, color: COLORS.orange, bold: true });
      text(ctx, `→ 還元剤は CO、酸化されたのは CO、還元されたのは ${o.f}`, x0, 190, { size: 13, color: COLORS.green, bold: true });
      // 量の計算
      const M = oreMass(st.ore);
      const r = ironFrom(st.ore, st.m);
      let y = 236;
      text(ctx, "得られる鉄の質量", x0, y, { size: 13, bold: true, color: COLORS.purple });
      y += 26;
      text(ctx, `${o.f} の式量 ＝ 56 × ${o.nFe} ＋ 16 × ${o.nO} ＝ ${M}`, x0, y, { size: 14 });
      y += 26;
      text(ctx, `${o.f}：${st.m} kg ÷ ${M} g/mol ＝ ${fmt(r.n)} kmol（${fmt(r.n * 1000)} mol）`, x0, y, { size: 14 });
      y += 26;
      text(ctx, `${o.f} 1 mol から Fe ${o.nFe} mol → Fe ${fmt(r.nFe)} kmol`, x0, y, { size: 14 });
      y += 30;
      text(ctx, `Fe：${fmt(r.nFe)} kmol × 56 ＝ ${fmt(r.mFe)} kg`, x0, y, { size: 18, bold: true, color: COLORS.red });
      // 質量の帯
      y += 30;
      const s = 300 / 500;
      ctx.fillStyle = "#c9a08a";
      ctx.fillRect(x0, y, st.m * s, 18);
      ctx.fillStyle = "#e8733a";
      ctx.fillRect(x0, y + 24, r.mFe * s, 18);
      text(ctx, `鉱石 ${st.m} kg`, x0 + st.m * s + 8, y + 14, { size: 12 });
      text(ctx, `鉄 ${fmt(r.mFe)} kg（残りは酸素）`, x0 + r.mFe * s + 8, y + 38, { size: 12 });
    }

    function drawSeries() {
      const x0 = 30,
        y0 = 70,
        cw = 46;
      text(ctx, "イオン化傾向　大 ←", x0, y0 - 14, { size: 12, color: COLORS.muted });
      text(ctx, "→ 小", x0 + cw * 15, y0 - 14, { size: 12, color: COLORS.muted, align: "right" });
      SERIES.forEach((m, i) => {
        const x = x0 + i * cw;
        ctx.fillStyle = GROUP[m.g].color;
        ctx.fillRect(x, y0, cw - 2, 40);
        if (m.s === st.metal) {
          ctx.strokeStyle = COLORS.red;
          ctx.lineWidth = 3;
          ctx.strokeRect(x, y0, cw - 2, 40);
        }
        text(ctx, m.s, x + cw / 2 - 1, y0 + 26, { size: 15, bold: true, align: "center" });
      });
      // 帯の説明
      [1, 2, 3].forEach((g, k) => {
        const xs = SERIES.map((m, i) => (m.g === g ? i : -1)).filter((i) => i >= 0);
        const a = x0 + xs[0] * cw,
          b = x0 + (xs[xs.length - 1] + 1) * cw - 2;
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(a, y0 + 48);
        ctx.lineTo(a, y0 + 54);
        ctx.lineTo(b, y0 + 54);
        ctx.lineTo(b, y0 + 48);
        ctx.stroke();
        const lbl = g === 2 ? ["C や CO で還元してつくる", "（Cu は硫化物から）"] : [GROUP[g].label];
        lbl.forEach((l, j) =>
          text(ctx, l, (a + b) / 2, y0 + 72 + j * 18 + (k === 1 ? 0 : 0), { size: 12, align: "center", color: COLORS.ink }),
        );
      });
      // 方法の結果
      const r = extract(st.metal, st.how);
      const cy = 200;
      const label = {
        aq: `${st.metal} の塩の水溶液を電気分解`,
        melt: `${st.metal} の化合物を融解して電気分解`,
        co: `${st.metal} の酸化物を CO で還元`,
      }[st.how];
      text(ctx, label, 30, cy, { size: 16, bold: true });
      // 電解槽か炉の簡単な図
      const bx = 60,
        by = cy + 24;
      if (st.how !== "co") {
        ctx.fillStyle = st.how === "aq" ? COLORS.water : "#f6d6b8";
        ctx.fillRect(bx, by + 40, 220, 120);
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by + 20, 220, 140);
        ctx.fillStyle = "#555";
        ctx.fillRect(bx + 40, by, 14, 130);
        ctx.fillRect(bx + 166, by, 14, 130);
        text(ctx, "陽極", bx + 47, by - 6, { size: 12, align: "center" });
        text(ctx, "陰極", bx + 173, by - 6, { size: 12, align: "center" });
        text(ctx, st.how === "aq" ? "水溶液" : "融解した化合物（水なし）", bx + 110, by + 182, {
          size: 12,
          align: "center",
          color: COLORS.muted,
        });
        if (r.ok) {
          ctx.fillStyle = "#b9b9b9";
          ctx.fillRect(bx + 180, by + 50, 8, 80);
          text(ctx, st.metal, bx + 196, by + 96, { size: 13, bold: true });
        } else {
          ctx.fillStyle = "#fff";
          ctx.strokeStyle = COLORS.blue;
          ctx.lineWidth = 1.5;
          for (let k = 0; k < 6; k++) {
            ctx.beginPath();
            ctx.arc(bx + 196 + (k % 2) * 8, by + 120 - k * 14, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          text(ctx, "H₂", bx + 214, by + 70, { size: 13, bold: true, color: COLORS.blue });
        }
      } else {
        ctx.fillStyle = "#e9e3dc";
        ctx.fillRect(bx + 40, by + 20, 140, 140);
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(bx + 40, by + 20, 140, 140);
        text(ctx, "酸化物 ＋ CO", bx + 110, by + 80, { size: 13, align: "center" });
        text(ctx, r.ok ? `→ ${st.metal}` : "→ 変化なし", bx + 110, by + 110, {
          size: 14,
          align: "center",
          bold: true,
          color: r.ok ? COLORS.green : COLORS.red,
        });
      }
      const tx = 340;
      text(ctx, r.ok ? "取り出せる" : "取り出せない", tx, cy + 60, { size: 18, bold: true, color: r.ok ? COLORS.green : COLORS.red });
      text(ctx, r.msg, tx, cy + 90, { size: 13 });
      if (big(st.metal)) {
        text(ctx, `${st.metal} はイオン化傾向が大きい（Al まで）`, tx, cy + 130, { size: 13, color: COLORS.purple, bold: true });
        text(ctx, "→ 溶融塩電解でつくる", tx, cy + 154, { size: 13, color: COLORS.purple, bold: true });
      } else {
        text(ctx, `${st.metal} はイオン化傾向が Al より小さい`, tx, cy + 130, { size: 13, color: COLORS.purple, bold: true });
      }
    }

    function drawRefine() {
      const p = st.p;
      const tx = 60,
        ty = 110,
        tw = 360,
        th = 260;
      ctx.fillStyle = "#cfe6f5";
      ctx.fillRect(tx, ty + 30, tw, th - 30);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(tx, ty, tw, th);
      text(ctx, "CuSO₄ 水溶液", tx + tw / 2, ty + th + 20, { size: 12, align: "center", color: COLORS.muted });
      // 陽極（粗銅）：やせていく
      const aw = 50 * (1 - 0.6 * p);
      const ax = tx + 60;
      ctx.fillStyle = "#c27a4a";
      ctx.fillRect(ax, ty - 20, aw, 200);
      text(ctx, "陽極（粗銅）", ax + 20, ty - 28, { size: 13, bold: true, align: "center" });
      // 陰極（純銅）：太る
      const cw = 14 + 36 * p;
      const kx = tx + tw - 80;
      ctx.fillStyle = "#d9824f";
      ctx.fillRect(kx, ty - 20, cw, 200);
      text(ctx, "陰極（純銅）", kx + 20, ty - 28, { size: 13, bold: true, align: "center" });
      // 電源
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ax + aw / 2, ty - 40);
      ctx.lineTo(ax + aw / 2, ty - 56);
      ctx.lineTo(kx + 10, ty - 56);
      ctx.lineTo(kx + 10, ty - 40);
      ctx.stroke();
      // 粗銅中の不純物の点
      const R = rng(5);
      st.imp.forEach((k, i) => {
        const im = IMP[k];
        for (let j = 0; j < 3; j++) {
          ctx.fillStyle = im.color;
          ctx.beginPath();
          ctx.arc(ax + 8 + R() * Math.max(aw - 16, 4), ty + 10 + R() * 150, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      // Cu²⁺ の移動
      if (p > 0) {
        arrow(ctx, ax + aw + 14, ty + 70, kx - 14, ty + 70, { color: COLORS.orange, width: 2 });
        text(ctx, "Cu²⁺", (ax + aw + kx) / 2, ty + 62, { size: 13, bold: true, align: "center", color: COLORS.orange });
      }
      // 溶けた不純物（イオン）と陽極泥
      const bigs = st.imp.filter((k) => IMP[k].big);
      const smalls = st.imp.filter((k) => !IMP[k].big);
      bigs.forEach((k, i) => {
        if (p <= 0) return;
        const x = ax + aw + 30 + i * 52,
          y = ty + 130 + (i % 2) * 26;
        ctx.fillStyle = "#fff";
        roundRect(ctx, x - 22, y - 13, 46, 22, 10);
        ctx.fill();
        ctx.strokeStyle = IMP[k].color;
        ctx.lineWidth = 2;
        ctx.stroke();
        text(ctx, IMP[k].ion, x + 1, y + 3, { size: 12, bold: true, align: "center" });
      });
      if (p > 0 && smalls.length) {
        const mud = 6 + 12 * p;
        ctx.fillStyle = "#8d8a7e";
        ctx.fillRect(ax - 20, ty + th - mud, 90, mud);
        text(ctx, `陽極泥（${smalls.join("・")}）`, ax + 25, ty + th - mud - 8, { size: 12, bold: true, align: "center" });
      }
      // 表
      const x0 = 470;
      text(ctx, "粗銅の不純物の行き先", x0, 72, { size: 13, bold: true, color: COLORS.purple });
      text(ctx, "不純物", x0, 98, { size: 12, bold: true, color: COLORS.muted });
      text(ctx, "Cu と比べたイオン化傾向", x0 + 80, 98, { size: 12, bold: true, color: COLORS.muted });
      st.imp.forEach((k, i) => {
        const y = 124 + i * 50;
        const im = IMP[k];
        text(ctx, im.name, x0, y, { size: 13, bold: true });
        text(ctx, im.big ? "大きい" : "小さい", x0 + 80, y, { size: 13 });
        text(ctx, im.big ? `→ ${im.ion} として溶液に残る` : "→ イオンにならず陽極泥に", x0 + 20, y + 22, {
          size: 13,
          color: im.big ? COLORS.blue : COLORS.muted,
          bold: true,
        });
      });
      const y = 124 + st.imp.length * 50;
      text(ctx, "陰極に析出するのは Cu だけ", x0, y, { size: 14, bold: true, color: COLORS.orange });
      text(ctx, "（Cu²⁺ が最も還元されやすい）", x0, y + 22, { size: 12, color: COLORS.muted });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (pd.tag) text(ctx, pd.tag, 14, 22, { size: 13, bold: true, color: COLORS.purple });
      if (st.scene === "blast") drawBlast();
      else if (st.scene === "series") drawSeries();
      else drawRefine();
    }
  },
};

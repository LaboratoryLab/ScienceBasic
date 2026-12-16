// 結晶の種類と性質・イオン：融点と電気の通し方から結晶を見分ける／同じ電子配置のイオンの大きさ／組成式
import { createCanvas, controls, select, button, note, loop, text, roundRect, arrow, COLORS } from "./lib.js";

export const KINDS = {
  metal: { name: "金属結晶", bond: "金属結合（自由電子）" },
  ionic: { name: "イオン結晶", bond: "イオン結合" },
  molecular: { name: "分子結晶", bond: "分子間力" },
  covalent: { name: "共有結合の結晶", bond: "共有結合" },
};

// 物質：mp 融点、solid／melt 電気伝導性、sol 水への溶けやすさ
export const SUBSTANCES = {
  Cu: { name: "銅 Cu", kind: "metal", mp: "1085", solid: true, melt: true, sol: "溶けない" },
  NaCl: { name: "塩化ナトリウム NaCl", kind: "ionic", mp: "801", solid: false, melt: true, sol: "よく溶ける" },
  I2: { name: "ヨウ素 I₂", kind: "molecular", mp: "114", solid: false, melt: false, sol: "わずかに溶ける" },
  C: { name: "ダイヤモンド C", kind: "covalent", mp: "約3500", solid: false, melt: null, sol: "溶けない" },
  Al: { name: "アルミニウム Al", kind: "metal", mp: "660", solid: true, melt: true, sol: "溶けない" },
  KCl: { name: "塩化カリウム KCl", kind: "ionic", mp: "770", solid: false, melt: true, sol: "よく溶ける" },
  C10H8: { name: "ナフタレン C₁₀H₈", kind: "molecular", mp: "81", solid: false, melt: false, sol: "溶けない" },
  SiO2: { name: "二酸化ケイ素 SiO₂", kind: "covalent", mp: "約1700", solid: false, melt: null, sol: "溶けない" },
};

// 同じ電子配置のイオン。r はイオン半径の目安（pm）、p は陽子の数
export const SERIES = {
  Ne: {
    label: "Ne と同じ電子配置（電子 10 個）",
    ions: [
      { s: "O²⁻", p: 8, r: 140 },
      { s: "F⁻", p: 9, r: 136 },
      { s: "Na⁺", p: 11, r: 95 },
      { s: "Mg²⁺", p: 12, r: 65 },
      { s: "Al³⁺", p: 13, r: 50 },
    ],
  },
  Ar: {
    label: "Ar と同じ電子配置（電子 18 個）",
    ions: [
      { s: "S²⁻", p: 16, r: 184 },
      { s: "Cl⁻", p: 17, r: 181 },
      { s: "K⁺", p: 19, r: 133 },
      { s: "Ca²⁺", p: 20, r: 99 },
    ],
  },
};

// 組成式をつくるイオン。f は式の中での書き方、poly は多原子イオン
export const CATIONS = {
  Na: { s: "Na⁺", f: "Na", z: 1 },
  K: { s: "K⁺", f: "K", z: 1 },
  NH4: { s: "NH₄⁺", f: "NH₄", z: 1, poly: true },
  Mg: { s: "Mg²⁺", f: "Mg", z: 2 },
  Ca: { s: "Ca²⁺", f: "Ca", z: 2 },
  Al: { s: "Al³⁺", f: "Al", z: 3 },
  Fe3: { s: "Fe³⁺", f: "Fe", z: 3 },
};
export const ANIONS = {
  Cl: { s: "Cl⁻", f: "Cl", z: 1 },
  OH: { s: "OH⁻", f: "OH", z: 1, poly: true },
  NO3: { s: "NO₃⁻", f: "NO₃", z: 1, poly: true },
  O: { s: "O²⁻", f: "O", z: 2 },
  SO4: { s: "SO₄²⁻", f: "SO₄", z: 2, poly: true },
  CO3: { s: "CO₃²⁻", f: "CO₃", z: 2, poly: true },
  PO4: { s: "PO₄³⁻", f: "PO₄", z: 3, poly: true },
};
const SUB = "₀₁₂₃₄₅₆₇₈₉";
const sub = (n) => String(n).replace(/\d/g, (d) => SUB[d]);
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export function formula(c, a) {
  const C = CATIONS[c],
    A = ANIONS[a];
  const g = gcd(C.z, A.z);
  const nc = A.z / g,
    na = C.z / g;
  const part = (ion, n) => (n === 1 ? ion.f : ion.poly ? `(${ion.f})${sub(n)}` : `${ion.f}${sub(n)}`);
  return { nc, na, text: part(C, nc) + part(A, na) };
}

const LESSON_SET = { A: "Cu", B: "NaCl", C: "I2", D: "C" };
const PRESET_DATA = {
  "bond-01": { scene: "kinds", set: LESSON_SET, pick: "A", tag: "授業用の問題の条件（固体 A〜D の性質の表）" },
  "bond-01-p": {
    scene: "kinds",
    set: { A: "C10H8", B: "SiO2", C: "Al", D: "KCl" },
    pick: "A",
    tag: "問題演習の条件（固体 A〜D の性質の表）",
  },
  "ion-formula-01": {
    scene: "formula",
    c: "Al",
    a: "SO4",
    series: "Ne",
    set: LESSON_SET,
    pick: "B",
    tag: "授業用の問題：問1 硫酸アルミニウム、問2 Ne と同じ電子配置のイオン、問3 NaCl",
  },
  "ion-formula-01-p": {
    scene: "formula",
    c: "Ca",
    a: "PO4",
    series: "Ar",
    set: LESSON_SET,
    pick: "B",
    tag: "問題演習：問1 リン酸カルシウム、問2 Ar と同じ電子配置のイオン、問3 イオン結晶",
  },
};
export const PRESETS = Object.keys(PRESET_DATA);

export default {
  mount(root, { preset } = {}) {
    const pd = PRESET_DATA[preset] || {};
    const { ctx, W, H } = createCanvas(root, 760, 460, "結晶の種類と性質、イオンの大きさ、組成式");
    const set = pd.set || LESSON_SET;
    const st = {
      scene: pd.scene || "kinds",
      pick: pd.pick || "A",
      act: "solid",
      reveal: false,
      series: pd.series || "Ne",
      c: pd.c || "Al",
      a: pd.a || "SO4",
    };
    const ui = controls(root);
    select(ui, {
      label: "場面",
      value: st.scene,
      options: [
        { value: "kinds", label: "結晶の種類を見分ける" },
        { value: "ions", label: "同じ電子配置のイオンの大きさ" },
        { value: "formula", label: "組成式（電荷のつり合い）" },
      ],
      onChange: (v) => ((st.scene = v), refresh()),
    });
    const parts = {};
    const box = (k) => ((parts[k] = controls(root)), parts[k]);
    const bk = box("kinds");
    select(bk, {
      label: "固体",
      value: st.pick,
      options: Object.keys(set).map((k) => ({ value: k, label: `固体 ${k}` })),
      onChange: (v) => (st.pick = v),
    });
    select(bk, {
      label: "調べること",
      value: st.act,
      options: [
        { value: "solid", label: "固体に電圧をかける" },
        { value: "melt", label: "融解して電圧をかける" },
        { value: "hit", label: "強い力を加える（たたく）" },
      ],
      onChange: (v) => (st.act = v),
    });
    const rb = button(bk, "物質名を見る", () => {
      st.reveal = !st.reveal;
      rb.textContent = st.reveal ? "物質名を隠す" : "物質名を見る";
    });
    select(box("ions"), {
      label: "電子配置",
      value: st.series,
      options: Object.entries(SERIES).map(([value, s]) => ({ value, label: s.label })),
      onChange: (v) => (st.series = v),
    });
    const bf = box("formula");
    select(bf, {
      label: "陽イオン",
      value: st.c,
      options: Object.entries(CATIONS).map(([value, c]) => ({ value, label: c.s })),
      onChange: (v) => (st.c = v),
    });
    select(bf, {
      label: "陰イオン",
      value: st.a,
      options: Object.entries(ANIONS).map(([value, a]) => ({ value, label: a.s })),
      onChange: (v) => (st.a = v),
    });
    function refresh() {
      for (const [k, el] of Object.entries(parts)) el.style.display = k === st.scene ? "" : "none";
    }
    refresh();
    note(
      root,
      "<strong>金属結晶</strong>：金属原子の価電子が<strong>自由電子</strong>となって全体を動きまわる。固体でも電気を通し、たたくと広がる（展性・延性）。<strong>イオン結晶</strong>：陽イオンと陰イオンが強く結びつき融点が高い。固体ではイオンが動けず電気を通さないが、融解液や水溶液ではイオンが動けるので通す。力を加えると同じ符号のイオンが向き合って反発し、割れる。<strong>分子結晶</strong>：分子が弱い分子間力で集まり、融点が低く電気を通さない。<strong>共有結合の結晶</strong>：原子が共有結合で網目状につながり、融点がきわめて高い（黒鉛は例外的に電気を通す）。電子の数が同じイオンどうしでは、陽子が多いほど電子を強く引きつけ、イオンは小さい。組成式は、正負の電荷の合計が 0 になる最も簡単な整数比で書く。図は模式図、イオン半径は目安。",
    );
    const anim = loop(root, () => draw());

    // 粒子の図（x0, y0 から 6×5 個）
    function particles(kind, act, x0, y0) {
      const n = 6,
        m = 5,
        g = 38;
      const melt = act === "melt" && kind !== "covalent";
      const hit = act === "hit";
      const volt = act !== "hit";
      const shift = (j) => (hit && j >= 2 ? g * (kind === "ionic" ? 1 : 1) : 0);
      const jit = (i, j, k) => (melt ? Math.sin(i * 7.1 + j * 3.3 + k) * 12 : 0);
      if (kind === "covalent") {
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 3;
        for (let j = 0; j < m; j++)
          for (let i = 0; i < n; i++) {
            const x = x0 + i * g,
              y = y0 + j * g;
            if (i + 1 < n) {
              ctx.beginPath();
              ctx.moveTo(x, y);
              ctx.lineTo(x + g, y);
              ctx.stroke();
            }
            if (j + 1 < m) {
              ctx.beginPath();
              ctx.moveTo(x, y);
              ctx.lineTo(x, y + g);
              ctx.stroke();
            }
          }
      }
      for (let j = 0; j < m; j++)
        for (let i = 0; i < n; i++) {
          const x = x0 + i * g + shift(j) + jit(i, j, 1),
            y = y0 + j * g + jit(i, j, 2);
          if (kind === "metal") {
            ctx.fillStyle = "#c9a27a";
            ctx.beginPath();
            ctx.arc(x, y, 14, 0, Math.PI * 2);
            ctx.fill();
            text(ctx, "＋", x, y + 5, { size: 13, align: "center", bold: true });
          } else if (kind === "ionic") {
            const pos = (i + j) % 2 === 0;
            ctx.fillStyle = pos ? "#f0b4ac" : "#a9c6ea";
            ctx.beginPath();
            ctx.arc(x, y, pos ? 11 : 15, 0, Math.PI * 2);
            ctx.fill();
            text(ctx, pos ? "＋" : "−", x, y + 5, { size: 13, align: "center", bold: true });
          } else if (kind === "molecular") {
            if ((i + j) % 2) continue;
            const a = melt ? (i * 1.3 + j) % 3 : 0;
            ctx.fillStyle = "#b9a5d6";
            for (const s of [-1, 1]) {
              ctx.beginPath();
              ctx.arc(x + s * 9 * Math.cos(a), y + s * 9 * Math.sin(a), 10, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            ctx.fillStyle = "#8e9aa3";
            ctx.beginPath();
            ctx.arc(x, y, 9, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      // 自由電子
      if (kind === "metal") {
        ctx.fillStyle = COLORS.blue;
        for (let k = 0; k < 22; k++) {
          const x = x0 - 10 + ((k * 53) % (n * g)),
            y = y0 + g / 2 + ((k * 29) % ((m - 1) * g));
          ctx.beginPath();
          ctx.arc(x + (hit && y > y0 + 1.5 * g ? g : 0), y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        if (volt) {
          arrow(ctx, x0 + 150, y0 + 5 * g + 4, x0 + 30, y0 + 5 * g + 4, { color: COLORS.blue });
          text(ctx, "自由電子が動く", x0 + 160, y0 + 5 * g + 8, { size: 12, color: COLORS.blue, bold: true });
        }
      }
      if (kind === "ionic" && melt) {
        arrow(ctx, x0 + 40, y0 + 5 * g + 4, x0 - 10, y0 + 5 * g + 4, { color: COLORS.red });
        arrow(ctx, x0 + 120, y0 + 5 * g + 4, x0 + 170, y0 + 5 * g + 4, { color: COLORS.blue });
        text(ctx, "陽イオンと陰イオンが動ける", x0 + 50, y0 + 5 * g + 24, { size: 12, color: COLORS.ink, bold: true });
      }
      if (kind === "ionic" && hit) {
        ctx.strokeStyle = COLORS.red;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(x0 - 20, y0 + 1.5 * g);
        ctx.lineTo(x0 + (n + 1) * g, y0 + 1.5 * g);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, "同じ符号のイオンが向き合い反発 → 割れる", x0 - 10, y0 + 5 * g + 8, { size: 12, color: COLORS.red, bold: true });
      }
      if (kind === "metal" && hit)
        text(ctx, "ずれても自由電子が結びつけたまま → 広がる", x0 - 10, y0 + 5 * g + 24, { size: 12, color: COLORS.green, bold: true });
      if ((kind === "molecular" || kind === "covalent") && hit)
        text(ctx, kind === "molecular" ? "分子間力は弱く、くずれやすい" : "共有結合の網目は強く、非常にかたい", x0 - 10, y0 + 5 * g + 8, {
          size: 12,
          color: COLORS.ink,
          bold: true,
        });
    }

    function bulb(x, y, on) {
      ctx.fillStyle = on ? "#ffd84a" : "#eeeeee";
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(ctx, on ? "電流が流れる" : "電流が流れない", x + 24, y + 5, { size: 13, bold: true, color: on ? COLORS.orange : COLORS.muted });
    }

    function drawKinds() {
      const key = set[st.pick];
      const sub = SUBSTANCES[key];
      const kind = sub.kind;
      text(ctx, `固体 ${st.pick}${st.reveal ? `（${sub.name}）` : ""}`, 20, 66, { size: 15, bold: true });
      const noMelt = st.act === "melt" && sub.melt === null;
      if (noMelt) text(ctx, "融点がきわめて高く、融解しにくい", 20, 110, { size: 14, bold: true, color: COLORS.red });
      else particles(kind, st.act, 60, 112);
      if (st.act !== "hit" && !noMelt) bulb(40, 390, st.act === "solid" ? sub.solid : sub.melt);
      // 表
      const x0 = 330,
        y0 = 60;
      const cols = ["固体", "融点(℃)", "固体の電気", "融解液の電気", "水への溶けやすさ"];
      const cx = [x0, x0 + 46, x0 + 120, x0 + 200, x0 + 300];
      cols.forEach((c, i) => text(ctx, c, cx[i], y0, { size: 12, bold: true, color: COLORS.muted }));
      Object.entries(set).forEach(([k, s], r) => {
        const d = SUBSTANCES[s];
        const y = y0 + 26 + r * 26;
        if (k === st.pick) {
          ctx.fillStyle = "#fff3d6";
          ctx.fillRect(x0 - 6, y - 17, 420, 24);
        }
        const yn = (b) => (b === null ? "―" : b ? "あり" : "なし");
        [k, d.mp, yn(d.solid), yn(d.melt), d.sol].forEach((v, i) => text(ctx, v, cx[i], y, { size: 13, bold: i === 0 }));
      });
      // 判定の道筋
      const ty = 210;
      text(ctx, "見分け方", x0, ty, { size: 13, bold: true, color: COLORS.purple });
      const steps = [
        ["固体で電気を通す？", sub.solid, "金属結晶"],
        ["融解すると電気を通す？", sub.melt === true, "イオン結晶"],
        ["融点が低い？（数百℃より低い）", kind === "molecular", "分子結晶"],
      ];
      let y = ty + 26;
      let decided = false;
      for (const [q, yes, ans] of steps) {
        if (decided) break;
        text(ctx, `${q}　→ ${yes ? "はい" : "いいえ"}`, x0 + 10, y, { size: 13, color: COLORS.ink });
        if (yes) {
          text(ctx, `→ ${ans}`, x0 + 280, y, { size: 14, bold: true, color: COLORS.green });
          decided = true;
        }
        y += 26;
      }
      if (!decided) {
        text(ctx, "融点がきわめて高く、電気を通さない", x0 + 10, y, { size: 13 });
        text(ctx, "→ 共有結合の結晶", x0 + 280, y, { size: 14, bold: true, color: COLORS.green });
        y += 26;
      }
      text(ctx, `${KINDS[kind].name}：粒子を結びつけているのは ${KINDS[kind].bond}`, x0, y + 16, { size: 13, bold: true });
    }

    function drawIons() {
      const s = SERIES[st.series];
      text(ctx, s.label, 20, 66, { size: 15, bold: true });
      const ions = s.ions;
      const k = 0.42;
      let x = 70;
      const maxR = Math.max(...ions.map((i) => i.r)),
        minR = Math.min(...ions.map((i) => i.r));
      ions.forEach((io) => {
        const r = io.r * k;
        const cx = x + r;
        const cy = 220;
        ctx.fillStyle = io.s.includes("⁻") ? "#a9c6ea" : "#f0b4ac";
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = io.r === maxR || io.r === minR ? COLORS.red : COLORS.ink;
        ctx.lineWidth = io.r === maxR || io.r === minR ? 3 : 1;
        ctx.stroke();
        text(ctx, io.s, cx, cy + 6, { size: 16, bold: true, align: "center" });
        text(ctx, `陽子 ${io.p}`, cx, 330, { size: 13, align: "center" });
        text(ctx, `電子 ${st.series === "Ne" ? 10 : 18}`, cx, 352, { size: 13, align: "center", color: COLORS.muted });
        text(ctx, `${io.r} pm`, cx, 374, { size: 12, align: "center", color: COLORS.muted });
        if (io.r === maxR) text(ctx, "最大", cx, cy - r - 10, { size: 13, align: "center", bold: true, color: COLORS.red });
        if (io.r === minR) text(ctx, "最小", cx, cy - r - 10, { size: 13, align: "center", bold: true, color: COLORS.red });
        x += 2 * r + 30;
      });
      arrow(ctx, 70, 404, 640, 404, { color: COLORS.purple });
      text(ctx, "陽子（原子核の正電荷）が多いほど電子を強く引きつけ、イオンは小さくなる", 70, 430, {
        size: 13,
        bold: true,
        color: COLORS.purple,
      });
    }

    function drawFormula() {
      const C = CATIONS[st.c],
        A = ANIONS[st.a];
      const f = formula(st.c, st.a);
      text(ctx, `${C.s} と ${A.s} からなる物質`, 20, 66, { size: 15, bold: true });
      const unit = 46;
      const total = C.z * f.nc;
      // 陽イオンの正電荷の列と陰イオンの負電荷の列
      const y1 = 120,
        y2 = 200;
      for (let i = 0; i < f.nc; i++) {
        const x = 80 + i * C.z * unit;
        ctx.fillStyle = "#f0b4ac";
        roundRect(ctx, x + 2, y1, C.z * unit - 4, 50, 8);
        ctx.fill();
        text(ctx, C.s, x + (C.z * unit) / 2, y1 + 32, { size: 15, bold: true, align: "center" });
      }
      for (let i = 0; i < f.na; i++) {
        const x = 80 + i * A.z * unit;
        ctx.fillStyle = "#a9c6ea";
        roundRect(ctx, x + 2, y2, A.z * unit - 4, 50, 8);
        ctx.fill();
        text(ctx, A.s, x + (A.z * unit) / 2, y2 + 32, { size: 15, bold: true, align: "center" });
      }
      text(ctx, `＋${total}`, 80 + total * unit + 14, y1 + 32, { size: 16, bold: true, color: COLORS.red });
      text(ctx, `−${total}`, 80 + total * unit + 14, y2 + 32, { size: 16, bold: true, color: COLORS.blue });
      text(ctx, "陽イオン", 14, y1 + 32, { size: 12, color: COLORS.muted });
      text(ctx, "陰イオン", 14, y2 + 32, { size: 12, color: COLORS.muted });
      text(ctx, "（箱の幅 ＝ 電荷の大きさ。上下の長さがそろうまで並べる）", 80, 284, { size: 12, color: COLORS.muted });
      text(
        ctx,
        `${C.s} ${f.nc}個（＋${C.z} × ${f.nc} ＝ ＋${total}）と ${A.s} ${f.na}個（−${A.z} × ${f.na} ＝ −${total}）で電荷の合計が 0`,
        20,
        330,
        { size: 14 },
      );
      text(ctx, `組成式：${f.text}`, 20, 372, { size: 22, bold: true, color: COLORS.green });
      if ((A.poly && f.na > 1) || (C.poly && f.nc > 1))
        text(ctx, "多原子イオンが2個以上のときは、かっこでくくって個数を右下に書く", 20, 404, { size: 13, color: COLORS.muted });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (pd.tag) text(ctx, pd.tag, 14, 22, { size: 13, bold: true, color: COLORS.purple });
      if (st.scene === "kinds") drawKinds();
      else if (st.scene === "ions") drawIons();
      else drawFormula();
    }
    return { destroy: () => anim.stop() };
  },
};

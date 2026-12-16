// 物質量の換算と、溶液の調製・希釈
import { createCanvas, controls, slider, select, button, note, loop, text, arrow, roundRect, COLORS } from "./lib.js";

const NA = 6.0e23;
export const SUBSTANCES = {
  h2o: { label: "水 H₂O", M: 18, gas: false },
  co2: { label: "二酸化炭素 CO₂", M: 44, gas: true },
  o2: { label: "酸素 O₂", M: 32, gas: true },
  nh3: { label: "アンモニア NH₃", M: 17, gas: true },
  nacl: { label: "塩化ナトリウム NaCl", M: 58.5, gas: false },
  glucose: { label: "グルコース C₆H₁₂O₆", M: 180, gas: false },
};
export const SOLUTES = {
  nacl: { label: "塩化ナトリウム NaCl（式量 58.5）", M: 58.5, hydrate: null },
  naoh: { label: "水酸化ナトリウム NaOH（式量 40）", M: 40, hydrate: null },
  oxalic: { label: "シュウ酸二水和物 (COOH)₂・2H₂O（式量 126）", M: 126, hydrate: "(COOH)₂" },
  cuso4: { label: "硫酸銅(Ⅱ)五水和物 CuSO₄・5H₂O（式量 250）", M: 250, hydrate: "CuSO₄" },
};
const STEPS = [
  "① 電子てんびんで溶質をはかり取る",
  "② ビーカーで少量の水に溶かす",
  "③ メスフラスコに移し、ビーカーとガラス棒を洗った水も入れる",
  "④ 標線まで水を加える（液面の底を標線に合わせる）",
  "⑤ 栓をしてよく振り混ぜる → 完成",
];

const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
const sup = (n) => [...String(n)].map((c) => SUP[c]).join("");

// 有効数字 digits 桁の「a.b×10ⁿ」
export function sci(v, digits = 2) {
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

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "物質量と質量・粒子の数・気体の体積の関係、溶液の調製と希釈");
    const ui = controls(root);
    const st = { mode: "mole", sub: "co2", n: 0.5, solute: "nacl", mass: 5.85, flask: 100, step: 0, c1: 0.1, v1: 10, v2: 100 };
    const holder = document.createElement("div");
    holder.className = "sim-controls-inner";
    select(ui, {
      label: "見るもの",
      options: [
        { value: "mole", label: "物質量の換算（質量・粒子の数・体積）" },
        { value: "prep", label: "溶液の調製（メスフラスコ）" },
        { value: "dilute", label: "溶液の希釈（ホールピペット）" },
      ],
      onChange: (v) => setup(v),
    });
    ui.appendChild(holder);
    const noteEl = note(root, "");

    function setup(mode) {
      st.mode = mode;
      holder.innerHTML = "";
      if (mode === "mole") {
        select(holder, {
          label: "物質",
          value: st.sub,
          options: Object.entries(SUBSTANCES).map(([value, s]) => ({ value, label: s.label })),
          onChange: (v) => (st.sub = v),
        });
        slider(holder, {
          label: "物質量",
          min: 0.1,
          max: 3,
          step: 0.1,
          value: st.n,
          format: (v) => `${v.toFixed(1)} mol`,
          onInput: (v) => (st.n = v),
        });
        noteEl.innerHTML =
          "物質量（mol）が中心。質量（g）＝物質量×モル質量（g/mol、分子量や式量に g/mol を付けたもの）、粒子の数＝物質量×アボガドロ定数 6.0×10²³/mol、気体の体積（0℃・1.013×10⁵ Pa）＝物質量×22.4 L/mol。気体の体積は気体の種類によらない。";
      } else if (mode === "prep") {
        select(holder, {
          label: "溶質",
          value: st.solute,
          options: Object.entries(SOLUTES).map(([value, s]) => ({ value, label: s.label })),
          onChange: (v) => ((st.solute = v), (st.step = 0)),
        });
        slider(holder, {
          label: "はかり取る質量",
          min: 0.5,
          max: 15,
          step: 0.05,
          value: st.mass,
          format: (v) => `${v.toFixed(2)} g`,
          onInput: (v) => ((st.mass = v), (st.step = 0)),
        });
        select(holder, {
          label: "メスフラスコ",
          value: String(st.flask),
          options: [100, 250, 500].map((v) => ({ value: String(v), label: `${v} mL` })),
          onChange: (v) => ((st.flask = Number(v)), (st.step = 0)),
        });
        button(holder, "次の操作", () => (st.step = Math.min(STEPS.length - 1, st.step + 1)), false);
        button(holder, "はじめから", () => (st.step = 0));
        noteEl.innerHTML =
          "モル濃度（mol/L）＝溶質の物質量（mol）÷溶液の体積（L）。溶媒の水の体積ではなく、できあがった<strong>溶液全体</strong>の体積で割るので、メスフラスコで体積を合わせる。水和水をもつ物質（シュウ酸二水和物など）は、水和物の式量で物質量を求める。水和物 1 mol から溶質（無水物）1 mol ができる。";
      } else {
        slider(holder, {
          label: "もとの濃度",
          min: 0.05,
          max: 1,
          step: 0.05,
          value: st.c1,
          format: (v) => `${v.toFixed(2)} mol/L`,
          onInput: (v) => (st.c1 = v),
        });
        select(holder, {
          label: "ホールピペット",
          value: String(st.v1),
          options: [5, 10, 20, 25].map((v) => ({ value: String(v), label: `${v} mL` })),
          onChange: (v) => (st.v1 = Number(v)),
        });
        select(holder, {
          label: "メスフラスコ",
          value: String(st.v2),
          options: [50, 100, 250, 500].map((v) => ({ value: String(v), label: `${v} mL` })),
          onChange: (v) => (st.v2 = Number(v)),
        });
        noteEl.innerHTML =
          "水でうすめても溶質の物質量は変わらない。c₁×V₁＝c₂×V₂（濃度×体積＝物質量）。10 mL を 100 mL にうすめると、濃度は 1/10 になる。ホールピペットやメスフラスコが水でぬれていてもよいのは、はかり取った溶質の量が変わらないため（ビュレットとホールピペットは、使う溶液で共洗いしてから使う）。";
      }
    }
    setup("mole");

    const anim = loop(root, () => draw());

    function box(x, y, w, h, title, value, color) {
      roundRect(ctx, x, y, w, h, 10);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, title, x + w / 2, y + 22, { size: 13, color: COLORS.muted, align: "center" });
      text(ctx, value, x + w / 2, y + 48, { size: 16, bold: true, color, align: "center" });
    }

    function drawMole() {
      const s = SUBSTANCES[st.sub];
      const cx = 360;
      const cy = 190;
      ctx.fillStyle = "#e4eef9";
      ctx.beginPath();
      ctx.arc(cx, cy, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.blue;
      ctx.lineWidth = 3;
      ctx.stroke();
      text(ctx, "物質量", cx, cy - 10, { size: 14, color: COLORS.muted, align: "center" });
      text(ctx, `${st.n.toFixed(1)} mol`, cx, cy + 18, { size: 20, bold: true, color: COLORS.blue, align: "center" });
      text(ctx, s.label, cx, 40, { size: 16, bold: true, align: "center" });
      text(ctx, `モル質量 ${s.M} g/mol`, cx, 62, { size: 13, color: COLORS.muted, align: "center" });
      // 質量
      box(40, 150, 170, 70, "質量", `${(st.n * s.M).toFixed(1)} g`, COLORS.orange);
      arrow(ctx, 296, 178, 214, 178, { color: COLORS.orange });
      arrow(ctx, 214, 200, 296, 200, { color: COLORS.orange });
      text(ctx, `× ${s.M}`, 255, 170, { size: 12, color: COLORS.orange, align: "center" });
      text(ctx, `÷ ${s.M}`, 255, 218, { size: 12, color: COLORS.orange, align: "center" });
      // 粒子の数
      box(510, 150, 180, 70, "粒子（分子など）の数", `${sci(st.n * NA)} 個`, COLORS.purple);
      arrow(ctx, 424, 178, 506, 178, { color: COLORS.purple });
      arrow(ctx, 506, 200, 424, 200, { color: COLORS.purple });
      text(ctx, "× 6.0×10²³", 465, 170, { size: 11, color: COLORS.purple, align: "center" });
      text(ctx, "÷ 6.0×10²³", 465, 218, { size: 11, color: COLORS.purple, align: "center" });
      // 気体の体積
      if (s.gas) {
        box(275, 290, 170, 70, "気体の体積（0℃・1気圧）", `${(st.n * 22.4).toFixed(1)} L`, COLORS.green);
        arrow(ctx, 350, 254, 350, 286, { color: COLORS.green });
        arrow(ctx, 370, 286, 370, 254, { color: COLORS.green });
        text(ctx, "× 22.4", 344, 274, { size: 12, color: COLORS.green, align: "right" });
        text(ctx, "÷ 22.4", 376, 274, { size: 12, color: COLORS.green });
      } else {
        text(ctx, "常温で気体ではないので、22.4 L/mol は使えない", cx, 320, { size: 13, color: COLORS.muted, align: "center" });
      }
    }

    function flaskShape(x, y, s) {
      ctx.beginPath();
      ctx.moveTo(x - 7 * s, y);
      ctx.lineTo(x - 7 * s, y + 70 * s);
      ctx.bezierCurveTo(x - 45 * s, y + 80 * s, x - 45 * s, y + 130 * s, x, y + 130 * s);
      ctx.bezierCurveTo(x + 45 * s, y + 130 * s, x + 45 * s, y + 80 * s, x + 7 * s, y + 70 * s);
      ctx.lineTo(x + 7 * s, y);
    }

    function drawFlask(x, y, s, level, color) {
      // level: 0〜1（1 で標線）
      ctx.save();
      flaskShape(x, y, s);
      ctx.closePath();
      ctx.clip();
      const yTop = y + 130 * s - level * 100 * s;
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
      const c = n / (st.flask / 1000);
      const blue = st.solute === "cuso4";
      const liquid = blue ? "rgba(70,140,220,0.55)" : "rgba(214,236,247,0.9)";
      STEPS.forEach((s, i) =>
        text(ctx, s, 24, 40 + i * 24, { size: 13, bold: i === st.step, color: i <= st.step ? COLORS.ink : COLORS.muted }),
      );
      // 器具
      const step = st.step;
      // てんびん
      ctx.fillStyle = "#e8ece9";
      ctx.fillRect(40, 300, 120, 30);
      ctx.strokeStyle = COLORS.muted;
      ctx.strokeRect(40, 300, 120, 30);
      text(ctx, step === 0 ? `${st.mass.toFixed(2)} g` : "0.00 g", 100, 320, { size: 14, bold: true, align: "center" });
      if (step === 0) {
        ctx.fillStyle = blue ? "#4a86c8" : "#f2f2f2";
        ctx.beginPath();
        ctx.moveTo(75, 300);
        ctx.lineTo(100, 280);
        ctx.lineTo(125, 300);
        ctx.fill();
        ctx.strokeStyle = COLORS.muted;
        ctx.stroke();
      }
      // ビーカー
      if (step >= 1) {
        const bx = 230;
        ctx.fillStyle = step === 1 ? liquid : "rgba(214,236,247,0.4)";
        ctx.fillRect(bx, 270, 70, step === 1 ? 60 : 8);
        ctx.strokeStyle = COLORS.muted;
        ctx.strokeRect(bx, 240, 70, 90);
        text(ctx, "ビーカー", bx + 35, 352, { size: 12, color: COLORS.muted, align: "center" });
        if (step === 1) {
          ctx.strokeStyle = "#9aa";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(bx + 45, 230);
          ctx.lineTo(bx + 35, 320);
          ctx.stroke();
        }
      }
      // メスフラスコ
      const level = step < 2 ? 0 : step === 2 ? 0.45 : 1;
      drawFlask(410, 170, 1.35, level, liquid);
      text(ctx, `${st.flask} mL メスフラスコ`, 410, 368, { size: 12, color: COLORS.muted, align: "center" });
      if (step === 2) arrow(ctx, 300, 250, 380, 190, { color: COLORS.blue });
      // 計算
      const x0 = 520;
      text(ctx, "計算", x0, 190, { size: 14, bold: true });
      text(ctx, `物質量 ${st.mass.toFixed(2)} ÷ ${so.M}`, x0, 214, { size: 13 });
      text(ctx, `＝ ${sci(n, 3)} mol`, x0, 234, { size: 13 });
      text(ctx, `濃度 ${sci(n, 3)} ÷ ${(st.flask / 1000).toFixed(3)} L`, x0, 260, { size: 13 });
      text(ctx, `＝ ${c.toFixed(3)} mol/L`, x0, 284, { size: 16, bold: true, color: step === 4 ? COLORS.green : COLORS.muted });
      if (so.hydrate) text(ctx, `水和物1 mol → ${so.hydrate} 1 mol`, x0, 310, { size: 12, color: COLORS.orange });
    }

    function drawDilute() {
      const n = (st.c1 * st.v1) / 1000;
      const c2 = n / (st.v2 / 1000);
      // もとの溶液
      ctx.fillStyle = "rgba(70,140,220,0.6)";
      ctx.fillRect(40, 200, 100, 120);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.strokeRect(40, 170, 100, 150);
      text(ctx, `${st.c1.toFixed(2)} mol/L`, 90, 345, { size: 13, bold: true, align: "center" });
      // ホールピペット
      ctx.strokeStyle = COLORS.muted;
      ctx.beginPath();
      ctx.moveTo(220, 60);
      ctx.lineTo(220, 140);
      ctx.moveTo(210, 140);
      ctx.lineTo(210, 190);
      ctx.lineTo(230, 190);
      ctx.lineTo(230, 140);
      ctx.moveTo(220, 190);
      ctx.lineTo(220, 260);
      ctx.stroke();
      ctx.fillStyle = "rgba(70,140,220,0.6)";
      ctx.fillRect(211, 142, 18, 47);
      ctx.strokeStyle = COLORS.red;
      ctx.beginPath();
      ctx.moveTo(214, 100);
      ctx.lineTo(226, 100);
      ctx.stroke();
      text(ctx, `ホールピペット ${st.v1} mL`, 220, 285, { size: 12, color: COLORS.muted, align: "center" });
      arrow(ctx, 250, 200, 330, 200, { color: COLORS.blue });
      // うすめたあと
      const shade = Math.max(0.08, 0.6 * (c2 / st.c1));
      drawFlask(420, 130, 1.4, 1, `rgba(70,140,220,${shade.toFixed(3)})`);
      text(ctx, `${st.v2} mL にする`, 420, 345, { size: 13, align: "center", color: COLORS.muted });
      // 計算
      const x0 = 530;
      text(ctx, "溶質の物質量は同じ", x0, 120, { size: 14, bold: true });
      text(ctx, `${st.c1.toFixed(2)} × ${st.v1}/1000`, x0, 146, { size: 13 });
      text(ctx, `＝ ${sci(n, 2)} mol`, x0, 166, { size: 13 });
      text(ctx, `濃度 ＝ ${sci(n, 2)} ÷ ${(st.v2 / 1000).toFixed(3)}`, x0, 196, { size: 13 });
      text(ctx, `＝ ${sci(c2, 2)} mol/L`, x0, 222, { size: 16, bold: true, color: COLORS.green });
      text(ctx, `（${(st.v2 / st.v1).toFixed(st.v2 % st.v1 ? 1 : 0)} 倍にうすめた）`, x0, 246, { size: 12, color: COLORS.muted });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "mole") drawMole();
      else if (st.mode === "prep") drawPrep();
      else drawDilute();
    }

    return { destroy: () => anim.stop() };
  },
};

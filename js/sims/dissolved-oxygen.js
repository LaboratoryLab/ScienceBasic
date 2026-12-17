// 溶存酸素の定量：O₂ を MnO(OH)₂ に固定し、I₂ に変えて、チオ硫酸ナトリウムで滴定する
import { createCanvas, controls, slider, select, button, note, loop, text, wrapLines, roundRect, arrow, COLORS, clamp } from "./lib.js";

const TIP = 0.3; // ビュレット先端の泡の体積（mL、説明用）
const WET = 0.95; // 共洗いしないとき、ビュレットの中の水でうすまる割合（説明用）
const AIR = 1.1; // びんに泡が残ったとき、泡の中の O₂ のぶん（説明用）

const ERRORS = {
  none: { label: "正しく操作する" },
  bottle: {
    label: "びんに空気の泡が残ったまま",
    comment: "泡の中の O₂ も Mn(OH)₂ と反応するので、MnO(OH)₂ → I₂ が多くでき、滴下量が多くなる。",
  },
  tip: {
    label: "ビュレットの先端に泡（途中で抜ける）",
    comment: `泡の体積（ここでは ${TIP.toFixed(2)} mL）のぶん、目盛りで読んだ滴下量が実際に加えた量より大きくなる。`,
  },
  wet: { label: "ビュレットを共洗いせず、水でぬれたまま", comment: "Na₂S₂O₃ 水溶液が中の水でうすまり、終点までの滴下量が多くなる。" },
};

const STEPS = ["① 試料を満たす", "② O₂ を固定する", "③ I₂ に変える", "④ 滴定する", "⑤ 計算する"];

const DEFAULT = { vS: 100, mgL: 8.0, show: "hide", c: 0.0125, err: "none" };
const SCENES = {
  "do-01": [
    { label: "問1〜問4：川の水 100 mL、0.0125 mol/L Na₂S₂O₃", cfg: { vS: 100, mgL: 8.0, c: 0.0125 } },
    { label: "問5：びんに空気の泡が残ったまま", cfg: { vS: 100, mgL: 8.0, c: 0.0125, err: "bottle" } },
  ],
  "do-01-p": [
    { label: "問1〜問3：湖の水 200 mL、0.0100 mol/L Na₂S₂O₃", cfg: { vS: 200, mgL: 4.8, c: 0.01 } },
    { label: "問4：ビュレットを共洗いしないと", cfg: { vS: 200, mgL: 4.8, c: 0.01, err: "wet" } },
    { label: "問5：ビュレットの先端に泡が入ったまま", cfg: { vS: 200, mgL: 4.8, c: 0.01, err: "tip" } },
  ],
};
export const PRESETS = Object.keys(SCENES);

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
function sci(x, d = 3) {
  if (x <= 0) return "0";
  let e = Math.floor(Math.log10(x));
  let m = x / 10 ** e;
  if (Number(m.toFixed(d - 1)) >= 10) {
    m /= 10;
    e += 1;
  }
  return `${m.toFixed(d - 1)}×10${e < 0 ? "⁻" : ""}${[...String(Math.abs(e))].map((ch) => SUP[ch]).join("")}`;
}
const fin = (x) => x.toPrecision(3);

// 試料に溶けている O₂（mol）と、それに対応する S₂O₃²⁻（mol）。O₂ 1 → MnO(OH)₂ 2 → I₂ 2 → S₂O₃²⁻ 4
export const o2mol = (mgL, vS) => (mgL * vS) / 1000 / 32 / 1000;
// 終点で目盛りから読む滴下量（mL）
export function endpoint({ mgL, vS, c, err = "none" }) {
  const nS = 4 * o2mol(mgL, vS) * (err === "bottle" ? AIR : 1);
  if (err === "wet") return (nS / (c * WET)) * 1000;
  if (err === "tip") return (nS / c) * 1000 + TIP;
  return (nS / c) * 1000;
}

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 720, 520, "溶存酸素を固定してヨウ素に変え、チオ硫酸ナトリウムで滴定するようす");
    const scenes = SCENES[preset] || null;
    const st = { ...DEFAULT, scene: 0, step: 0, v: 0, starch: false, running: false, drops: [] };
    if (!scenes) st.show = "show";
    const wrap = (el) => el.parentNode;

    const ui = controls(root);
    if (scenes)
      select(ui, {
        label: "問題の場面",
        value: "0",
        options: scenes.map((s, i) => ({ value: String(i), label: s.label })),
        onChange: (v) => apply(Number(v)),
      });
    const prev = button(ui, "← 前へ", () => go(st.step - 1));
    const next = button(ui, "次へ →", () => go(st.step + 1), false);
    button(ui, "はじめから", () => go(0));

    const ui2 = controls(root);
    const vSSel = select(ui2, {
      label: "試料の水",
      value: String(st.vS),
      options: [100, 200].map((v) => ({ value: String(v), label: `${v} mL` })),
      onChange: (v) => ((st.vS = Number(v)), reset()),
    });
    const mgSl = slider(ui2, {
      label: "溶けている O₂（1 L あたり）",
      min: 2,
      max: 12,
      step: 0.1,
      value: st.mgL,
      format: (v) => (st.show === "hide" ? "？（滴定で求める）" : `${v.toFixed(1)} mg`),
      onInput: (v) => ((st.mgL = v), reset()),
    });
    const showSel = select(ui2, {
      label: "O₂ の量を",
      value: st.show,
      options: [
        { value: "hide", label: "伏せる" },
        { value: "show", label: "表示する" },
      ],
      onChange: (v) => ((st.show = v), (mgSl.value = st.mgL)),
    });
    const cSl = slider(ui2, {
      label: "Na₂S₂O₃ の濃度",
      min: 0.005,
      max: 0.02,
      step: 0.0005,
      value: st.c,
      format: (v) => `${fin(v)} mol/L`,
      onInput: (v) => ((st.c = v), reset()),
    });
    const errSel = select(ui2, {
      label: "操作",
      value: st.err,
      options: Object.entries(ERRORS).map(([value, e]) => ({ value, label: e.label })),
      onChange: (v) => ((st.err = v), reset()),
    });

    const ui3 = controls(root);
    const vol = slider(ui3, {
      label: "滴下量（目盛り）",
      min: 0,
      max: 20,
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
    const starchBtn = button(ui3, "デンプン水溶液を加える", () => (st.starch = true));
    note(
      root,
      "水に溶けている O₂ は、そのままでは滴定できない。まず Mn(OH)₂ と反応させて褐色の MnO(OH)₂ として固定し（O₂ が酸化剤）、硫酸を加えると MnO(OH)₂ が I⁻ を酸化して I₂ ができる。この I₂ をチオ硫酸ナトリウムで滴定する。I₂ の色がうすい黄色になったらデンプン水溶液を加え、青紫色が消えたところが終点。反応式をたどると O₂ 1 mol → MnO(OH)₂ 2 mol → I₂ 2 mol → S₂O₃²⁻ 4 mol。操作の誤りによるずれ（泡の体積など）は、説明のために大きさを決めたモデル。",
    );

    const ve = () => endpoint(st);
    const vmax = () => Math.max(10, Math.ceil((ve() * 1.4) / 5) * 5);
    // 目盛りの読み → 実際に加えた S₂O₃²⁻（mol）
    function delivered(read) {
      if (st.err === "tip") return (st.c * Math.max(0, read - TIP * clamp(read / 2, 0, 1))) / 1000;
      if (st.err === "wet") return (st.c * WET * read) / 1000;
      return (st.c * read) / 1000;
    }
    const nI2 = () => 2 * o2mol(st.mgL, st.vS) * (st.err === "bottle" ? AIR : 1);

    function reset() {
      st.v = 0;
      st.starch = false;
      st.running = false;
      st.drops = [];
      vol.input.max = vmax();
      vol.value = 0;
      play.textContent = "滴下する";
    }
    function go(i) {
      st.step = clamp(i, 0, STEPS.length - 1);
      if (st.step === 4 && st.v < ve()) st.v = ve();
      if (st.step < 3) reset();
      sync();
    }
    function sync() {
      vSSel.value = String(st.vS);
      showSel.value = st.show;
      mgSl.value = st.mgL;
      cSl.value = st.c;
      errSel.value = st.err;
      vol.input.max = vmax();
      vol.value = st.v;
      prev.disabled = st.step === 0;
      next.disabled = st.step === STEPS.length - 1;
      const titr = st.step === 3;
      wrap(vol.input).hidden = !titr;
      play.hidden = !titr;
      starchBtn.hidden = !titr;
    }
    function apply(i) {
      st.scene = i;
      Object.assign(st, DEFAULT, scenes[i].cfg);
      reset();
      go(0);
    }
    if (scenes) apply(0);
    else go(0);

    const anim = loop(
      root,
      (dt) => {
        if (st.running) {
          const speed = Math.abs(st.v - ve()) < 0.8 ? 0.3 : 1.5;
          st.v = Math.min(vmax(), st.v + speed * dt);
          vol.value = st.v;
          if (Math.random() < dt * 5) st.drops.push({ y: 196 });
          if (st.v >= vmax()) {
            st.running = false;
            play.textContent = "滴下する";
          }
        }
        st.drops.forEach((d) => (d.y += 220 * dt));
        st.drops = st.drops.filter((d) => d.y < 262);
        starchBtn.disabled = st.starch;
        draw();
      },
      { player: false },
    );

    // ---------- 描画 ----------
    function stepBar() {
      const w = 128;
      STEPS.forEach((s, i) => {
        const x = 16 + i * (w + 10);
        roundRect(ctx, x, 12, w, 28, 8);
        ctx.fillStyle = i === st.step ? COLORS.green : i < st.step ? "#dcebe3" : "#eef1ef";
        ctx.fill();
        text(ctx, s, x + w / 2, 31, { size: 13, align: "center", bold: i === st.step, color: i === st.step ? "#fff" : COLORS.ink });
      });
    }
    function bottle(fill, { ppt = null, bubble = false } = {}) {
      const x = 60;
      const y = 80;
      const w = 110;
      const h = 210;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + 38, y);
      ctx.lineTo(x + 38, y + 30);
      ctx.lineTo(x, y + 60);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w, y + 60);
      ctx.lineTo(x + w - 38, y + 30);
      ctx.lineTo(x + w - 38, y);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.clip();
      if (ppt) {
        for (let i = 0; i < 70; i++) {
          const px = x + 8 + ((i * 37) % (w - 16));
          const py = y + h - 8 - ((i * 23) % 60);
          ctx.fillStyle = ppt;
          ctx.beginPath();
          ctx.arc(px, py, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (bubble) {
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + 40, 14, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.stroke();
      // 栓
      ctx.fillStyle = "#b9a88a";
      ctx.fillRect(x + 34, y - 16, w - 68, 18);
      text(ctx, `試料の水 ${st.vS} mL`, x + w / 2, y + h + 22, { size: 13, align: "center", bold: true });
      if (bubble) text(ctx, "空気の泡", x + w / 2 + 22, y + 44, { size: 12, color: COLORS.red, bold: true });
    }
    let y = 0;
    let lx = 250;
    const line = (s, o = {}) => {
      const oo = { size: 13, ...o };
      for (const part of wrapLines(ctx, s, W - lx - 12, oo)) {
        text(ctx, part, lx, y, oo);
        y += oo.size + 6;
      }
      y += 24 - oo.size - 6;
    };
    // O₂ → MnO(OH)₂ → I₂ → S₂O₃²⁻ の量の関係
    function chain(nO = null) {
      const items = [
        ["O₂", 1],
        ["MnO(OH)₂", 2],
        ["I₂", 2],
        ["S₂O₃²⁻", 4],
      ];
      const top = 392;
      text(ctx, "反応式をたどった物質量の関係", 16, top - 10, { size: 13, bold: true, color: COLORS.green });
      items.forEach(([f, k], i) => {
        const x = 16 + i * 176;
        roundRect(ctx, x, top, 140, 56, 8);
        ctx.fillStyle = i <= Math.max(0, st.step - 1) || st.step >= 3 ? "#eef4fb" : "#f3f3f3";
        ctx.fill();
        text(ctx, f, x + 70, top + 22, { size: 14, bold: true, align: "center" });
        text(ctx, nO ? `${k} mol → ${sci(nO * k, 2)} mol` : `${k} mol`, x + 70, top + 44, {
          size: 12,
          align: "center",
          color: COLORS.muted,
        });
        if (i < 3) arrow(ctx, x + 144, top + 28, x + 172, top + 28, { color: COLORS.muted, width: 2, head: 7 });
      });
    }

    function drawFill() {
      bottle("rgba(214,236,247,0.9)", { bubble: st.err === "bottle" });
      y = 82;
      line("試料の水をびんに、空気の泡が入らないように口までいっぱいに満たす", { bold: true });
      line("空気（O₂ をふくむ）が入ると、水に溶けていた O₂ 以外の O₂ まで");
      line("反応してしまう。");
      if (st.err === "bottle") {
        y += 8;
        line("この場面：びんに空気の泡が残っている", { bold: true, color: COLORS.red });
        line("泡の中の O₂ も ②で Mn(OH)₂ と反応する → 溶存酸素を大きく求める", { color: COLORS.red, size: 12 });
      }
      chain();
    }
    function drawFix() {
      bottle("rgba(214,236,247,0.9)", { ppt: "rgb(140,90,40)", bubble: st.err === "bottle" });
      y = 82;
      line("MnSO₄ 水溶液と、KI をふくむ NaOH 水溶液を加えて栓をし、よく振る", { bold: true });
      line("Mn²⁺ ＋ 2OH⁻ → Mn(OH)₂（白色の沈殿）");
      line("2Mn(OH)₂ ＋ O₂ → 2MnO(OH)₂（褐色の沈殿）", { bold: true, color: COLORS.purple });
      line("まとめると　2Mn²⁺ ＋ 4OH⁻ ＋ O₂ → 2MnO(OH)₂", { size: 12, color: COLORS.muted });
      y += 6;
      line("Mn の酸化数：Mn(OH)₂ ＋2 → MnO(OH)₂ ＋4（酸化された）");
      line("　MnO(OH)₂：x ＋ (−2) ＋ (−1)×2 ＝ 0 → x ＝ ＋4", { size: 12, color: COLORS.muted });
      line("O の酸化数：O₂ 0 → −2（減った）→ O₂ は酸化剤", { bold: true, color: COLORS.red });
      line("O₂ 1 mol から MnO(OH)₂ 2 mol ができる");
      chain();
    }
    function drawIodine() {
      bottle("rgba(150,80,20,0.75)", { bubble: false });
      y = 82;
      line("硫酸を加えて沈殿を溶かすと、I₂ ができて褐色の溶液になる", { bold: true });
      line("MnO(OH)₂ ＋ 2I⁻ ＋ 4H⁺ → Mn²⁺ ＋ I₂ ＋ 3H₂O", { bold: true, color: COLORS.purple });
      y += 6;
      line("Mn の酸化数：＋4 → ＋2（減った）→ MnO(OH)₂ は酸化剤");
      line("I の酸化数：−1 → 0（増えた）→ I⁻ は還元剤");
      line("MnO(OH)₂ 1 mol から I₂ 1 mol → O₂ 1 mol から I₂ 2 mol");
      line("O₂ の量が、同じ割合で I₂ の量に置きかわった", { size: 12, color: COLORS.muted });
      chain();
    }
    function drawTitration() {
      const nS = delivered(st.v);
      const left = Math.max(0, nI2() - nS / 2);
      const r = left / nI2();
      // ビュレット
      const bx = 110;
      const top = 70;
      const bot = 178;
      const full = Math.max(vmax(), 25);
      ctx.fillStyle = "#fff";
      ctx.fillRect(bx - 9, top, 18, bot - top);
      const level = top + ((bot - top) * Math.min(st.v, full)) / full;
      ctx.fillStyle = "rgba(200,220,235,0.95)";
      ctx.fillRect(bx - 9, level, 18, bot - level);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx - 9, top, 18, bot - top);
      ctx.fillStyle = COLORS.muted;
      ctx.fillRect(bx - 3, bot, 6, 18);
      ctx.fillRect(bx - 12, bot + 6, 24, 6);
      if (st.err === "tip" && st.v < 2) {
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(bx, bot + 14, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = COLORS.red;
        ctx.stroke();
      }
      text(ctx, "Na₂S₂O₃", bx - 14, top + 20, { size: 12, bold: true, color: COLORS.blue, align: "right" });
      text(ctx, `${fin(st.c)} mol/L`, bx - 14, top + 38, { size: 12, color: COLORS.muted, align: "right" });
      ctx.fillStyle = "rgba(200,220,235,0.95)";
      st.drops.forEach((d) => {
        ctx.beginPath();
        ctx.arc(bx, d.y, 3, 0, Math.PI * 2);
        ctx.fill();
      });
      // コニカルビーカー
      const fy = 228;
      const shape = () => {
        ctx.beginPath();
        ctx.moveTo(bx - 12, fy);
        ctx.lineTo(bx - 12, fy + 25);
        ctx.lineTo(bx - 55, fy + 80);
        ctx.lineTo(bx + 55, fy + 80);
        ctx.lineTo(bx + 12, fy + 25);
        ctx.lineTo(bx + 12, fy);
      };
      let fill;
      let color;
      if (st.starch && r > 0) {
        fill = `rgba(50,40,150,${(0.25 + 0.6 * Math.min(1, r * 4)).toFixed(3)})`;
        color = "青紫色（I₂ が残っている）";
      } else if (r > 0) {
        fill = `rgba(150,80,20,${(0.08 + 0.7 * r).toFixed(3)})`;
        color = r > 0.25 ? "褐色（I₂）" : "うすい黄色（I₂ が少し）";
      } else {
        fill = "rgba(214,236,247,0.85)";
        color = "無色（I₂ がなくなった）";
      }
      ctx.save();
      shape();
      ctx.clip();
      ctx.fillStyle = fill;
      ctx.fillRect(bx - 60, fy + 35, 120, 50);
      ctx.restore();
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      shape();
      ctx.stroke();
      text(ctx, "③の溶液（I₂）", bx, fy + 100, { size: 12, bold: true, align: "center" });

      y = 82;
      line("I₂ ＋ 2S₂O₃²⁻ → 2I⁻ ＋ S₄O₆²⁻", { bold: true, color: COLORS.purple });
      line(`滴下量（目盛り）${st.v.toFixed(2)} mL`);
      line(`色：${color}`, { bold: true });
      const done = r <= 0;
      const ok = done && st.starch;
      if (!st.starch && r > 0 && r <= 0.25)
        line("うすい黄色になった → ここでデンプン水溶液を加える", { color: COLORS.red, size: 12, bold: true });
      else if (!st.starch && r > 0) line("I₂ の褐色がうすくなるまで滴下する", { color: COLORS.muted, size: 12 });
      else if (st.starch && r > 0) line("青紫色が消えるところが終点（ヨウ素デンプン反応）", { color: COLORS.muted, size: 12 });
      else if (!st.starch) line("デンプンを加えていないので、色の消える点が見分けにくい", { color: COLORS.red, size: 12 });
      if (done) line(`終点：${ve().toFixed(2)} mL ${ok ? "（青紫色 → 無色）" : ""}`, { bold: true, color: COLORS.red });
      if (st.err !== "none") line(ERRORS[st.err].comment, { size: 12, color: COLORS.red });
      chain();
    }
    function drawCalc() {
      const read = ve();
      const nS = (st.c * read) / 1000;
      const nO = nS / 4;
      const mg = nO * 32 * 1000;
      const per = mg * (1000 / st.vS);
      chain(nO);
      y = 82;
      lx = 30;
      line(`終点の滴下量 ${read.toFixed(2)} mL（目盛りで読んだ値）`, { bold: true });
      line(`S₂O₃²⁻：${fin(st.c)} mol/L × ${(read / 1000).toFixed(5)} L ＝ ${sci(nS)} mol`);
      line("O₂：S₂O₃²⁻ ＝ 1：4（O₂ 1 → MnO(OH)₂ 2 → I₂ 2 → S₂O₃²⁻ 4）", { bold: true });
      line(`O₂：${sci(nS)} ÷ 4 ＝ ${sci(nO, 2)} mol`, { bold: true, color: COLORS.red });
      line(`質量：${sci(nO, 2)} mol × 32 g/mol ＝ ${sci(nO * 32, 2)} g ＝ ${mg.toPrecision(2)} mg`);
      line(`1 L あたり：1 L は ${st.vS} mL の ${1000 / st.vS} 倍 → ${mg.toPrecision(2)} × ${1000 / st.vS} ＝ ${per.toPrecision(2)} mg`, {
        bold: true,
        color: COLORS.red,
      });
      if (st.err !== "none") {
        line(`実際に溶けていた O₂：1 L あたり ${st.mgL.toFixed(1)} mg → 実際より大きく求めてしまう`, {
          bold: true,
          color: COLORS.red,
          size: 12,
        });
        line(ERRORS[st.err].comment, { size: 12, color: COLORS.muted });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      lx = 250;
      stepBar();
      [drawFill, drawFix, drawIodine, drawTitration, drawCalc][st.step]();
      if (scenes)
        text(ctx, `問題の条件　${scenes[st.scene].label}`, W - 14, H - 12, { size: 12, bold: true, color: COLORS.green, align: "right" });
    }

    return { destroy: () => anim.stop() };
  },
};

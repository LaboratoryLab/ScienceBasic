// 中和滴定（滴定曲線と指示薬）
import { createCanvas, controls, slider, select, button, note, loop, text, axes, plotLine, roundRect, COLORS, clamp, lerp } from "./lib.js";

const KW = 1.0e-14;
export const ACIDS = {
  hcl: { label: "塩酸 HCl（強酸・1価）", short: "塩酸", valence: 1, Ka: Infinity },
  acetic: { label: "酢酸 CH₃COOH（弱酸・1価）", short: "酢酸", valence: 1, Ka: 2.7e-5 },
  sulfuric: { label: "硫酸 H₂SO₄（強酸・2価）", short: "硫酸", valence: 2, Ka: Infinity },
};
export const BASES = {
  naoh: { label: "水酸化ナトリウム NaOH（強塩基）", short: "NaOH水溶液", Kb: Infinity },
  nh3: { label: "アンモニア NH₃（弱塩基）", short: "アンモニア水", Kb: 2.3e-5 },
};
export const INDICATORS = {
  pp: { label: "フェノールフタレイン（変色域 pH 8.0〜9.8）", short: "フェノールフタレイン", lo: 8.0, hi: 9.8 },
  mo: { label: "メチルオレンジ（変色域 pH 3.1〜4.4）", short: "メチルオレンジ", lo: 3.1, hi: 4.4 },
};
const VA = 10; // 酸の体積（mL）。ホールピペットではかり取る
const VMAX = 50; // ビュレットの目盛り（mL）

// 電荷のつり合い [H⁺] + [陽イオン] = [OH⁻] + [陰イオン] を、[H⁺] について二分法で解く
export function pH(acidKey, baseKey, ca, cb, v) {
  const acid = ACIDS[acidKey];
  const base = BASES[baseKey];
  const vt = VA + v;
  const CA = (ca * VA) / vt;
  const CB = (cb * v) / vt;
  const f = (h) => {
    const an = acid.Ka === Infinity ? acid.valence * CA : (CA * acid.Ka) / (acid.Ka + h);
    const kaN = KW / base.Kb;
    const cat = base.Kb === Infinity ? CB : (CB * h) / (h + kaN);
    return h + cat - KW / h - an;
  };
  let lo = -15;
  let hi = 1;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (f(10 ** mid) > 0) hi = mid;
    else lo = mid;
  }
  return -(lo + hi) / 2;
}

export const equivalence = (acidKey, ca, cb) => (ACIDS[acidKey].valence * ca * VA) / cb;

// 中和点の前後（中和点の滴下量の ±1%、2滴ほど）での pH。指示薬の変色域がこの範囲に入っていれば使える
export function jump(acidKey, baseKey, ca, cb) {
  const ve = equivalence(acidKey, ca, cb);
  return [pH(acidKey, baseKey, ca, cb, ve * 0.99), pH(acidKey, baseKey, ca, cb, ve * 1.01)];
}
export const usable = (ind, [a, b]) => ind.lo >= a - 0.4 && ind.hi <= b + 0.4;

function indicatorColor(key, p) {
  const mix = (c1, c2, t) => `rgb(${c1.map((c, i) => Math.round(lerp(c, c2[i], clamp(t, 0, 1)))).join(",")})`;
  if (key === "pp") return p < 8 ? "rgba(214,236,247,0.85)" : mix([230, 215, 235], [222, 50, 150], (p - 8) / 1.8);
  return p < 3.1 ? "rgb(220,60,45)" : p > 4.4 ? "rgb(240,200,50)" : mix([220, 60, 45], [240, 200, 50], (p - 3.1) / 1.3);
}

function colorName(key, p) {
  if (key === "pp") return p < 8 ? "無色" : p < 9.8 ? "うすい赤" : "赤";
  return p < 3.1 ? "赤" : p <= 4.4 ? "橙" : "黄";
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "ビュレットから塩基を滴下したときのフラスコの色と滴定曲線");
    const ui = controls(root);
    const st = { acid: "hcl", base: "naoh", ind: "pp", ca: 0.1, cb: 0.1, v: 0, running: false, drops: [] };
    let curve = [];
    let xMax = 25; // グラフの横軸。中和点が見える長さにする
    const rebuild = () => {
      const ve = equivalence(st.acid, st.ca, st.cb);
      xMax = ve * 1.6 <= 25 ? 25 : VMAX;
      if (vol) vol.input.max = xMax;
      curve = [];
      for (let v = 0; v <= xMax + 1e-9; v += xMax / 500) curve.push([v, pH(st.acid, st.base, st.ca, st.cb, v)]);
    };
    let vol = null;
    rebuild();

    select(ui, {
      label: "酸（10 mL）",
      options: Object.entries(ACIDS).map(([value, a]) => ({ value, label: a.label })),
      onChange: (v) => ((st.acid = v), rebuild(), reset()),
    });
    select(ui, {
      label: "滴下する塩基",
      options: Object.entries(BASES).map(([value, b]) => ({ value, label: b.label })),
      onChange: (v) => ((st.base = v), rebuild(), reset()),
    });
    select(ui, {
      label: "指示薬",
      options: Object.entries(INDICATORS).map(([value, i]) => ({ value, label: i.label })),
      onChange: (v) => (st.ind = v),
    });
    slider(ui, {
      label: "酸の濃度",
      min: 0.05,
      max: 0.2,
      step: 0.01,
      value: st.ca,
      format: (v) => `${v.toFixed(2)} mol/L`,
      onInput: (v) => ((st.ca = v), rebuild(), reset()),
    });
    slider(ui, {
      label: "塩基の濃度",
      min: 0.05,
      max: 0.2,
      step: 0.01,
      value: st.cb,
      format: (v) => `${v.toFixed(2)} mol/L`,
      onInput: (v) => ((st.cb = v), rebuild(), reset()),
    });
    vol = slider(ui, {
      label: "滴下量",
      min: 0,
      max: xMax,
      step: 0.05,
      value: 0,
      format: (v) => `${v.toFixed(2)} mL`,
      onInput: (v) => ((st.v = v), (st.running = false), (playBtn.textContent = "滴下する")),
    });
    const playBtn = button(
      ui,
      "滴下する",
      () => {
        if (st.v >= xMax) st.v = 0;
        st.running = !st.running;
        playBtn.textContent = st.running ? "止める" : "滴下する";
      },
      false,
    );
    button(ui, "はじめから", () => reset());
    function reset() {
      st.v = 0;
      st.running = false;
      st.drops = [];
      vol.value = 0;
      playBtn.textContent = "滴下する";
    }
    note(
      root,
      "コニカルビーカーに酸 10 mL をはかり取り、ビュレットから塩基を滴下する。中和点（酸の H⁺ と塩基の OH⁻ の物質量が等しくなる点）の前後で pH が急に変わる。指示薬は、変色域がこの急な変化の範囲に入るものを選ぶ。弱酸と強塩基ではフェノールフタレイン、強酸と弱塩基ではメチルオレンジを使う。弱酸と弱塩基の組合せは変化がゆるやかで、指示薬では中和点がわからない。中和点の滴下量は、酸の価数×酸の物質量＝塩基の価数×塩基の物質量 から求まる（グラフは25℃の計算値）。",
    );

    const anim = loop(
      root,
      (dt) => {
      if (st.running) {
        const ve = equivalence(st.acid, st.ca, st.cb);
        const speed = Math.abs(st.v - ve) < 1 ? 0.35 : 1.6; // 中和点の近くでは1滴ずつゆっくり
        st.v = Math.min(xMax, st.v + speed * (xMax / 25) * dt);
        vol.value = st.v;
        if (Math.random() < dt * 6) st.drops.push({ y: 190 });
        if (st.v >= xMax) {
          st.running = false;
          playBtn.textContent = "滴下する";
        }
      }
      st.drops.forEach((d) => (d.y += 220 * dt));
      st.drops = st.drops.filter((d) => d.y < 285);
      draw();
      },
      { player: false },
    );

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const p = pH(st.acid, st.base, st.ca, st.cb, st.v);
      const ve = equivalence(st.acid, st.ca, st.cb);
      // ビュレット
      const bx = 120;
      const top = 30;
      const bot = 170;
      ctx.fillStyle = "#fff";
      ctx.fillRect(bx - 9, top, 18, bot - top);
      const level = top + ((bot - top) * st.v) / VMAX;
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(bx - 9, level, 18, bot - level);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx - 9, top, 18, bot - top);
      for (let m = 0; m <= VMAX; m += 10) {
        const y = top + ((bot - top) * m) / VMAX;
        ctx.beginPath();
        ctx.moveTo(bx + 9, y);
        ctx.lineTo(bx + 15, y);
        ctx.stroke();
        text(ctx, String(m), bx + 18, y + 4, { size: 11, color: COLORS.muted });
      }
      text(ctx, "ビュレット", bx - 14, top + 30, { size: 12, color: COLORS.muted, align: "right" });
      text(ctx, BASES[st.base].short, bx - 14, top + 48, { size: 12, color: COLORS.blue, align: "right" });
      // コック
      ctx.fillStyle = COLORS.muted;
      ctx.fillRect(bx - 3, bot, 6, 18);
      ctx.fillRect(bx - 12, bot + 6, 24, 6);
      // しずく
      ctx.fillStyle = "rgba(120,170,220,0.9)";
      st.drops.forEach((d) => {
        ctx.beginPath();
        ctx.arc(bx, d.y, 3, 0, Math.PI * 2);
        ctx.fill();
      });
      // コニカルビーカー
      const fy = 250;
      const fill = 0.3 + (0.4 * st.v) / VMAX;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bx - 12, fy);
      ctx.lineTo(bx - 12, fy + 25);
      ctx.lineTo(bx - 55, fy + 110);
      ctx.lineTo(bx + 55, fy + 110);
      ctx.lineTo(bx + 12, fy + 25);
      ctx.lineTo(bx + 12, fy);
      ctx.clip();
      ctx.fillStyle = indicatorColor(st.ind, p);
      ctx.fillRect(bx - 60, fy + 110 - 85 * fill, 120, 120);
      ctx.restore();
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx - 12, fy);
      ctx.lineTo(bx - 12, fy + 25);
      ctx.lineTo(bx - 55, fy + 110);
      ctx.lineTo(bx + 55, fy + 110);
      ctx.lineTo(bx + 12, fy + 25);
      ctx.lineTo(bx + 12, fy);
      ctx.stroke();
      text(ctx, `${ACIDS[st.acid].short} 10 mL`, bx, fy + 128, { size: 12, color: COLORS.muted, align: "center" });

      // 読み取り
      const ind = INDICATORS[st.ind];
      roundRect(ctx, 200, 236, 150, 92, 8);
      ctx.fillStyle = "#f6f8f7";
      ctx.fill();
      text(ctx, `滴下量 ${st.v.toFixed(2)} mL`, 210, 258, { size: 13 });
      text(ctx, `pH ${p.toFixed(2)}`, 210, 280, { size: 13, bold: true });
      text(ctx, `色：${colorName(st.ind, p)}`, 210, 302, { size: 13 });
      text(ctx, ve > VMAX ? `中和点 ${ve.toFixed(1)} mL（目盛りを超える）` : `中和点 ${ve.toFixed(2)} mL`, 210, 322, {
        size: 12,
        color: COLORS.red,
      });

      // 滴定曲線
      const box = { x: 410, y: 40, w: 280, h: 270 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax,
        yMin: 0,
        yMax: 14,
        xLabel: "滴下量（mL）",
        yLabel: "pH",
        xTicks: xMax === 25 ? [0, 5, 10, 15, 20, 25] : [0, 10, 20, 30, 40, 50],
        yTicks: [0, 2, 4, 6, 7, 8, 10, 12, 14],
      });
      // 指示薬の変色域
      ctx.fillStyle = st.ind === "pp" ? "rgba(222,50,150,0.15)" : "rgba(240,160,40,0.2)";
      ctx.fillRect(box.x, py(ind.hi), box.w, py(ind.lo) - py(ind.hi));
      text(ctx, "変色域", box.x + box.w - 4, py(ind.hi) - 4, { size: 11, color: COLORS.muted, align: "right" });
      // 中和点
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px(ve), box.y);
      ctx.lineTo(px(ve), box.y + box.h);
      ctx.stroke();
      ctx.setLineDash([]);
      plotLine(ctx, curve, px, py, { color: COLORS.line, width: 2 });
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

      // 指示薬の判定
      const j = jump(st.acid, st.base, st.ca, st.cb);
      const ok = Object.values(INDICATORS).filter((i) => usable(i, j));
      text(ctx, `中和点の前後の pH：${j[0].toFixed(1)} → ${j[1].toFixed(1)}`, 380, 362, { size: 12, color: COLORS.muted });
      text(ctx, ok.length ? `使える指示薬：${ok.map((i) => i.short).join("、")}` : "使える指示薬：なし（pH の変化がゆるやか）", 380, 382, {
        size: 13,
        bold: true,
        color: usable(ind, j) ? COLORS.green : COLORS.red,
      });
    }

    return { destroy: () => anim.stop() };
  },
};

// 物質の状態変化と熱運動、加熱曲線、純物質と混合物
import {
  createCanvas,
  controls,
  select,
  slider,
  button,
  note,
  loop,
  text,
  arrow,
  roundRect,
  axes,
  plotLine,
  rng,
  clamp,
  COLORS,
} from "./lib.js";

// 身近な例：from → to
export const EXAMPLES = {
  none: { label: "（選ばない）" },
  cup: { label: "冷たいコップの外側に水滴がつく", from: "gas", to: "liquid", why: "空気中の水蒸気（気体）が冷やされて水（液体）になる" },
  pond: { label: "池の水面に氷が張る", from: "liquid", to: "solid", why: "水（液体）が冷やされて氷（固体）になる" },
  ice: { label: "氷がとけて水になる", from: "solid", to: "liquid", why: "氷（固体）があたためられて水（液体）になる" },
  dry: { label: "洗濯物が乾く", from: "liquid", to: "gas", why: "水（液体）が表面から水蒸気（気体）になる" },
  dryice: { label: "ドライアイスが小さくなって消える", from: "solid", to: "gas", why: "CO₂ の固体が液体を経ずに気体になる" },
  iodine: { label: "ヨウ素の結晶を置いておくと減る", from: "solid", to: "gas", why: "ヨウ素の固体が液体を経ずに気体になる" },
};
export const CHANGE = {
  "solid>liquid": "融解",
  "liquid>solid": "凝固",
  "liquid>gas": "蒸発",
  "gas>liquid": "凝縮",
  "solid>gas": "昇華",
  "gas>solid": "凝華（昇華ともいう）",
};
const STATE_NAME = { solid: "固体", liquid: "液体", gas: "気体" };
// 1 気圧の水の状態
export const waterState = (t) => (t < 0 ? "solid" : t < 100 ? "liquid" : "gas");

// 純物質・混合物のカード：parts は [名前, 色]、phase は粒子の並び方
const C = {
  w: "#7fb3e0",
  co2: "#9aa4ab",
  hc: "#d9a35b",
  hcl: "#8fc28a",
  na: "#c9a2e0",
  cl: "#9a6fc0",
  n2: "#7fb3e0",
  o2: "#e08a7f",
  ar: "#c9c9c9",
  fat: "#f1e3a8",
  pr: "#e0b9a2",
  c: "#6b6b6b",
  ac: "#e0a2c4",
};
export const CARDS = {
  water: { name: "水", parts: [["H₂O", C.w]], phase: "liquid" },
  dryice: { name: "ドライアイス", parts: [["CO₂", C.co2]], phase: "solid" },
  oil: {
    name: "石油",
    parts: [
      ["いろいろな炭化水素", C.hc],
      ["", "#b98a3b"],
      ["", "#e8c48a"],
    ],
    phase: "liquid",
  },
  hcl: {
    name: "塩酸",
    parts: [
      ["H₂O", C.w],
      ["HCl（H⁺ と Cl⁻）", C.hcl],
    ],
    phase: "liquid",
  },
  nacl: { name: "塩化ナトリウム", parts: [["NaCl（Na⁺ と Cl⁻ が 1:1）", C.na]], phase: "ionic" },
  air: {
    name: "空気",
    parts: [
      ["N₂", C.n2],
      ["O₂", C.o2],
      ["Ar など", C.ar],
    ],
    phase: "gas",
  },
  icewater: { name: "氷水", parts: [["H₂O（固体と液体）", C.w]], phase: "icewater" },
  milk: {
    name: "牛乳",
    parts: [
      ["H₂O", C.w],
      ["脂肪", C.fat],
      ["たんぱく質など", C.pr],
    ],
    phase: "liquid",
  },
  diamond: { name: "ダイヤモンド", parts: [["C", C.c]], phase: "solid" },
  vinegar: {
    name: "食酢",
    parts: [
      ["H₂O", C.w],
      ["酢酸など", C.ac],
    ],
    phase: "liquid",
  },
  sea: {
    name: "海水",
    parts: [
      ["H₂O", C.w],
      ["NaCl", C.cl],
      ["MgCl₂ など", "#e0d08a"],
    ],
    phase: "liquid",
  },
};
// 色の数＝物質の種類の数
export const isPure = (k) => CARDS[k].parts.length === 1;

const PRESET_DATA = {
  "state-01": {
    scene: "states",
    ex: "cup",
    t: 25,
    cards: ["water", "dryice", "oil", "hcl", "nacl", "air"],
    tag: "授業用の問題：問1 の 6 つの物質、問2 コップの水滴、問3 熱運動、問4 昇華",
  },
  "state-01-p": {
    scene: "states",
    ex: "pond",
    t: -100,
    cards: ["icewater", "milk", "diamond", "vinegar", "sea", "dryice"],
    tag: "問題演習：問1 の 6 つの物質、問2 池の氷、問3 熱運動（−100 ℃ など）",
  },
};
export const PRESETS = Object.keys(PRESET_DATA);

export default {
  mount(root, { preset } = {}) {
    const pd = PRESET_DATA[preset] || {};
    const { ctx, W, H } = createCanvas(root, 760, 500, "状態変化と熱運動、加熱曲線、純物質と混合物");
    const st = {
      scene: pd.scene || "states",
      ex: pd.ex || "none",
      t: pd.t ?? 25,
      time: 4,
      cards: pd.cards || ["water", "air", "nacl", "sea", "diamond", "milk"],
      show: false,
    };
    const ui = controls(root);
    select(ui, {
      label: "場面",
      value: st.scene,
      options: [
        { value: "states", label: "三態と熱運動" },
        { value: "curve", label: "水の加熱曲線" },
        { value: "mix", label: "純物質と混合物" },
      ],
      onChange: (v) => ((st.scene = v), refresh()),
    });
    const parts = {};
    const box = (k) => ((parts[k] = controls(root)), parts[k]);
    const bs = box("states");
    slider(bs, { label: "水の温度", min: -273, max: 150, step: 1, value: st.t, format: (v) => `${v} ℃`, onInput: (v) => (st.t = v) });
    select(bs, {
      label: "身近な例",
      value: st.ex,
      options: Object.entries(EXAMPLES).map(([value, e]) => ({ value, label: e.label })),
      onChange: (v) => (st.ex = v),
    });
    slider(box("curve"), {
      label: "加熱した時間",
      min: 0,
      max: 10,
      step: 0.1,
      value: st.time,
      format: (v) => `${v.toFixed(1)} 分`,
      onInput: (v) => (st.time = v),
    });
    const sb = button(box("mix"), "分類を表示", () => {
      st.show = !st.show;
      sb.textContent = st.show ? "分類を隠す" : "分類を表示";
    });
    function refresh() {
      for (const [k, el] of Object.entries(parts)) el.style.display = k === st.scene ? "" : "none";
    }
    refresh();
    note(
      root,
      "粒子はたえず<strong>熱運動</strong>をしていて、温度が高いほど激しい。固体の粒子も決まった位置で振動している。温度を下げると熱運動はおだやかになり、<strong>−273 ℃（絶対零度、0 K）</strong>で止まる（これより低い温度はない）。状態変化の名称：固体→液体 融解、液体→固体 凝固、液体→気体 蒸発、気体→液体 凝縮、固体→気体 昇華（気体→固体は凝華、または昇華という）。常温・常圧で昇華しやすい物質には、ヨウ素、ドライアイス（CO₂）、ナフタレンなどがある。純物質が融解・沸騰している間は、加えた熱が粒子どうしの結びつきを切るのに使われ、温度は一定になる。1 種類の物質からなるものが<strong>純物質</strong>、2 種類以上が混じったものが<strong>混合物</strong>（NaCl は Na⁺ と Cl⁻ からなるが 1 種類の物質）。加熱曲線は 1 気圧の水を一定の強さで加熱したときの模式図で、時間の長さは目安。",
    );

    // 粒子（単位正方形の中の位置）
    const N = 36;
    const R = rng(11);
    const P = Array.from({ length: N }, (_, i) => {
      const gx = (i % 6) / 5,
        gy = Math.floor(i / 6) / 5;
      const qx = 0.06 + R() * 0.88,
        qy = 0.42 + R() * 0.52;
      return {
        lx: 0.12 + gx * 0.76,
        ly: 0.42 + gy * 0.5,
        qx,
        qy,
        gx: 0.06 + R() * 0.88,
        gy: 0.06 + R() * 0.88,
        x: qx,
        y: qy,
        vx: R() - 0.5,
        vy: R() - 0.5,
        ph: R() * 6.28,
      };
    });
    let clock = 0;
    function step(dt, t) {
      clock += dt;
      const s = waterState(t);
      const TK = t + 273;
      const v = Math.sqrt(Math.max(TK, 0) / 273);
      for (const p of P) {
        // 止まっている間（スタート前）は、その状態らしい並びで見せる
        if (dt === 0) {
          [p.x, p.y] = s === "solid" ? [p.lx, p.ly] : s === "liquid" ? [p.qx, p.qy] : [p.gx, p.gy];
          continue;
        }
        if (TK <= 0) continue;
        if (s === "solid") {
          p.x += (p.lx - p.x) * Math.min(1, dt * 4);
          p.y += (p.ly - p.y) * Math.min(1, dt * 4);
        } else if (s === "liquid") {
          p.vx += (R() - 0.5) * 3 * dt;
          p.vy += (R() - 0.5) * 3 * dt;
          const sp = Math.hypot(p.vx, p.vy) || 1;
          p.vx = (p.vx / sp) * 0.15 * v;
          p.vy = (p.vy / sp) * 0.15 * v;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y < 0.36) ((p.y += (0.36 - p.y) * Math.min(1, dt * 3)), (p.vy = Math.abs(p.vy)));
        } else {
          const sp = Math.hypot(p.vx, p.vy) || 1;
          p.vx = (p.vx / sp) * 0.7 * v;
          p.vy = (p.vy / sp) * 0.7 * v;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
        if (p.x < 0.04 || p.x > 0.96) p.vx = -p.vx;
        if (p.y < 0.04 || p.y > 0.96) p.vy = -p.vy;
        p.x = clamp(p.x, 0.04, 0.96);
        p.y = clamp(p.y, 0.04, 0.96);
      }
    }
    function particleBox(x, y, w, h, t) {
      const s = waterState(t);
      const TK = t + 273;
      ctx.fillStyle = "#f7fafc";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      const amp = s === "solid" ? (Math.max(TK, 0) / 273) * 5 : 0;
      for (const p of P) {
        const ox = amp * Math.sin(p.ph + clock * 14),
          oy = amp * Math.cos(p.ph * 1.7 + clock * 12);
        ctx.fillStyle = COLORS.blue;
        ctx.beginPath();
        ctx.arc(x + p.x * w + ox, y + p.y * h + oy, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      // 熱運動の激しさ
      const by = y + h + 22;
      text(ctx, "熱運動の激しさ", x, by + 4, { size: 12, color: COLORS.muted });
      ctx.fillStyle = COLORS.grid;
      ctx.fillRect(x + 96, by - 8, w - 96, 14);
      ctx.fillStyle = COLORS.orange;
      ctx.fillRect(x + 96, by - 8, (w - 96) * clamp(TK / 423, 0, 1), 14);
      return s;
    }

    function drawStates() {
      const t = st.t;
      const s = particleBox(40, 70, 260, 230, t);
      const TK = t + 273;
      text(ctx, `水 ${t} ℃（${TK} K）：${STATE_NAME[s]}`, 40, 56, { size: 15, bold: true });
      let y = 360;
      if (TK <= 0) text(ctx, "絶対零度：熱運動が止まる", 40, y, { size: 14, bold: true, color: COLORS.red });
      else if (s === "solid") text(ctx, "決まった位置で振動している（止まってはいない）", 40, y, { size: 13, color: COLORS.ink });
      else if (s === "liquid") text(ctx, "位置を入れかえながら動きまわる", 40, y, { size: 13 });
      else text(ctx, "空間を自由に飛びまわる", 40, y, { size: 13 });
      y += 22;
      text(ctx, "温度が高いほど熱運動は激しい", 40, y, { size: 13, color: COLORS.orange, bold: true });
      // 三態の図
      const pos = { gas: [560, 110], solid: [420, 330], liquid: [700, 330] };
      const ex = EXAMPLES[st.ex];
      const hl = ex && ex.from ? `${ex.from}>${ex.to}` : "";
      const link = (a, b, off, lab, lx, ly) => {
        const [x1, y1] = pos[a],
          [x2, y2] = pos[b];
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const nx = -Math.sin(ang) * off,
          ny = Math.cos(ang) * off;
        const on = hl === `${a}>${b}`;
        arrow(ctx, x1 + Math.cos(ang) * 42 + nx, y1 + Math.sin(ang) * 26 + ny, x2 - Math.cos(ang) * 42 + nx, y2 - Math.sin(ang) * 26 + ny, {
          color: on ? COLORS.red : COLORS.muted,
          width: on ? 3.5 : 1.8,
        });
        text(ctx, lab, lx, ly, { size: on ? 14 : 13, bold: on, color: on ? COLORS.red : COLORS.ink, align: "center" });
      };
      link("solid", "liquid", -8, "融解", 560, 314);
      link("liquid", "solid", -8, "凝固", 560, 364);
      link("liquid", "gas", -8, "蒸発", 594, 238);
      link("gas", "liquid", -8, "凝縮", 676, 210);
      link("solid", "gas", 8, "昇華", 524, 238);
      link("gas", "solid", 8, "凝華", 444, 210);
      for (const [k, [x, y0]] of Object.entries(pos)) {
        ctx.fillStyle = k === (ex && ex.to) ? "#fde3c9" : "#eef3f0";
        roundRect(ctx, x - 40, y0 - 22, 80, 44, 10);
        ctx.fill();
        text(ctx, STATE_NAME[k], x, y0 + 6, { size: 16, bold: true, align: "center" });
      }
      text(ctx, "（凝華は「昇華」ともいう）", 420, 400, { size: 12, color: COLORS.muted });
      if (ex && ex.from) {
        text(ctx, `${ex.label}`, 340, 436, { size: 14, bold: true });
        text(ctx, `${ex.why} → ${CHANGE[hl]}`, 340, 460, { size: 13, color: COLORS.red, bold: true });
        if (ex.to === "gas" && ex.from === "solid")
          text(ctx, "常温・常圧で昇華：ヨウ素、ドライアイス、ナフタレンなど", 340, 484, { size: 12, color: COLORS.muted });
      }
    }

    // 加熱曲線（時間 分 → 温度 ℃）
    const CURVE = [
      [0, -20],
      [1, 0],
      [3, 0],
      [6, 100],
      [9, 100],
      [10, 120],
    ];
    const tempAt = (m) => {
      for (let i = 1; i < CURVE.length; i++) {
        const [a, ta] = CURVE[i - 1],
          [b, tb] = CURVE[i];
        if (m <= b) return ta + ((tb - ta) * (m - a)) / (b - a);
      }
      return 120;
    };
    function drawCurve() {
      text(ctx, "1 気圧の水（氷 −20 ℃）を一定の強さで加熱", 20, 56, { size: 15, bold: true });
      const box = { x: 70, y: 90, w: 400, h: 300 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: 10,
        yMin: -30,
        yMax: 130,
        xLabel: "加熱した時間（分）",
        yLabel: "温度（℃）",
        xTicks: [0, 2, 4, 6, 8, 10],
        yTicks: [-20, 0, 20, 40, 60, 80, 100, 120],
      });
      plotLine(ctx, CURVE, px, py, { color: COLORS.muted, width: 2.5 });
      const m = st.time,
        t = tempAt(m);
      plotLine(ctx, CURVE.filter((p) => p[0] <= m).concat([[m, t]]), px, py, { color: COLORS.red, width: 3.5 });
      ctx.fillStyle = COLORS.red;
      ctx.beginPath();
      ctx.arc(px(m), py(t), 6, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, "融解（0 ℃ で一定）", px(2), py(0) + 22, { size: 12, align: "center", color: COLORS.blue, bold: true });
      text(ctx, "沸騰（100 ℃ で一定）", px(7.5), py(100) - 12, { size: 12, align: "center", color: COLORS.blue, bold: true });
      // 状態
      let state = m < 1 ? "固体" : m < 3 ? "固体と液体（融解中）" : m < 6 ? "液体" : m < 9 ? "液体と気体（沸騰中）" : "気体";
      const x0 = 500;
      text(ctx, `${m.toFixed(1)} 分：${Math.round(t)} ℃`, x0, 100, { size: 16, bold: true });
      text(ctx, state, x0, 126, { size: 14, bold: true, color: COLORS.purple });
      const flat = (m > 1 && m < 3) || (m > 6 && m < 9);
      if (flat) {
        text(ctx, "加熱を続けても温度は一定", x0, 156, { size: 13, color: COLORS.red, bold: true });
        text(ctx, "加えた熱は粒子どうしの結びつきを", x0, 178, { size: 13 });
        text(ctx, "切るのに使われる", x0, 198, { size: 13 });
      } else {
        text(ctx, "温度が上がり、熱運動が激しくなる", x0, 156, { size: 13, color: COLORS.orange, bold: true });
      }
      particleBox(x0, 230, 220, 170, t);
    }

    function drawMix() {
      text(ctx, "粒子のモデルで見る（同じ色＝同じ物質）", 20, 56, { size: 15, bold: true });
      st.cards.forEach((k, i) => {
        const c = CARDS[k];
        const x = 20 + (i % 3) * 246,
          y = 72 + Math.floor(i / 3) * 210;
        ctx.fillStyle = "#f7fafc";
        roundRect(ctx, x, y, 232, 196, 10);
        ctx.fill();
        ctx.strokeStyle = st.show ? (isPure(k) ? COLORS.green : COLORS.orange) : COLORS.line;
        ctx.lineWidth = st.show ? 2.5 : 1.5;
        ctx.stroke();
        text(ctx, c.name, x + 10, y + 22, { size: 14, bold: true });
        if (st.show)
          text(ctx, isPure(k) ? "純物質" : "混合物", x + 222, y + 22, {
            size: 13,
            bold: true,
            align: "right",
            color: isPure(k) ? COLORS.green : COLORS.orange,
          });
        // 粒子
        const Rk = rng(3 + i * 7);
        const ax = x + 14,
          ay = y + 34,
          aw = 204,
          ah = 100;
        const ps = c.parts;
        const n = c.phase === "gas" ? 14 : c.phase === "liquid" ? 30 : 40;
        for (let j = 0; j < n; j++) {
          let px, py;
          if (c.phase === "solid" || c.phase === "ionic") {
            px = ax + 10 + (j % 10) * 20;
            py = ay + 12 + Math.floor(j / 10) * 24;
          } else if (c.phase === "icewater" && j < 15) {
            px = ax + 14 + (j % 5) * 18;
            py = ay + 20 + Math.floor(j / 5) * 20;
          } else if (c.phase === "icewater") {
            px = ax + 112 + Rk() * (aw - 120);
            py = ay + 8 + Rk() * (ah - 16);
          } else {
            px = ax + 8 + Rk() * (aw - 16);
            py = ay + 8 + Rk() * (ah - 16);
          }
          let col;
          if (c.phase === "ionic") col = (j + Math.floor(j / 10)) % 2 ? C.na : C.cl;
          else {
            // 最初の成分を多めに
            const r = Rk();
            const idx = ps.length === 1 ? 0 : r < 0.65 ? 0 : 1 + Math.floor(Rk() * (ps.length - 1));
            col = ps[idx][1];
          }
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(px, py, c.phase === "ionic" && (j + Math.floor(j / 10)) % 2 === 0 ? 6 : 7, 0, Math.PI * 2);
          ctx.fill();
        }
        if (c.phase === "icewater") {
          ctx.strokeStyle = COLORS.muted;
          ctx.setLineDash([3, 3]);
          ctx.strokeRect(ax + 2, ay + 8, 96, 66);
          ctx.setLineDash([]);
        }
        // 成分
        const names = ps.filter((p) => p[0]);
        names.forEach((p, j) => {
          const ty = y + 152 + j * 16;
          ctx.fillStyle = p[1];
          ctx.beginPath();
          ctx.arc(x + 18, ty - 4, 5, 0, Math.PI * 2);
          ctx.fill();
          text(ctx, p[0], x + 28, ty, { size: 12 });
        });
      });
    }

    loop(root, (dt) => {
      if (st.scene === "states") step(dt, st.t);
      if (st.scene === "curve") step(dt, tempAt(st.time));
      ctx.clearRect(0, 0, W, H);
      if (pd.tag) text(ctx, pd.tag, 14, 22, { size: 13, bold: true, color: COLORS.purple });
      if (st.scene === "states") drawStates();
      else if (st.scene === "curve") drawCurve();
      else drawMix();
    });
  },
};

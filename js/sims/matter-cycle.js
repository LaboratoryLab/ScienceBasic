// 生態系の物質循環とエネルギーの流れ・落ち葉の分解・生物濃縮
import { createCanvas, controls, select, slider, note, loop, text, arrow, roundRect, axes, plotLine, rng, COLORS } from "./lib.js";

export const NODES = {
  air: { label: "大気中の CO₂", x: 300, y: 24 },
  sun: { label: "太陽の光", x: 40, y: 24 },
  fossil: { label: "化石燃料", x: 40, y: 24 },
  prod: { label: "生産者（植物）", x: 60, y: 136 },
  c1: { label: "一次消費者", x: 300, y: 136 },
  c2: { label: "二次消費者", x: 540, y: 136 },
  dead: { label: "遺体・排出物", x: 300, y: 248 },
  dec: { label: "分解者（菌類・細菌）", x: 540, y: 248 },
  heat: { label: "熱として宇宙へ", x: 540, y: 24 },
};
// [から, へ, 説明]
export const FLOWS = {
  carbon: [
    ["air", "prod", "光合成"],
    ["prod", "air", "呼吸"],
    ["prod", "c1", "食べる"],
    ["c1", "c2", "食べる"],
    ["c1", "air", "呼吸"],
    ["c2", "air", "呼吸"],
    ["prod", "dead", ""],
    ["c1", "dead", ""],
    ["c2", "dead", ""],
    ["dead", "dec", ""],
    ["dec", "air", "呼吸"],
    ["fossil", "air", "燃焼"],
  ],
  energy: [
    ["sun", "prod", "光エネルギー"],
    ["prod", "c1", ""],
    ["c1", "c2", ""],
    ["prod", "dead", ""],
    ["c1", "dead", ""],
    ["c2", "dead", ""],
    ["dead", "dec", ""],
    ["prod", "heat", ""],
    ["c1", "heat", ""],
    ["c2", "heat", ""],
    ["dec", "heat", ""],
  ],
};
// 各栄養段階が取りこんだエネルギーの行き先（相対値のモデル）
export const LEVELS = [
  { label: "生産者", v: 1000, next: 100, resp: 450, dead: 450 },
  { label: "一次消費者", v: 100, next: 10, resp: 55, dead: 35 },
  { label: "二次消費者", v: 10, next: 0, resp: 6, dead: 4 },
];

// ---------- 落ち葉の分解（網袋の実験） ----------
// 残りの量 m(t) = m0 × e^(−kt)。k は表の値（期間の終わりの残り）から決めた。
export const LITTER = {
  "matter-cycle-01": {
    label: "授業用の問題",
    m0: 20,
    months: 12,
    period: "1年",
    sites: [
      { name: "暖かい地域", fine: 9, coarse: 5, color: COLORS.orange, litter: 6, humus: 12 },
      { name: "寒い地域", fine: 16, coarse: 14, color: COLORS.blue, litter: 20, humus: 30 },
    ],
  },
  "matter-cycle-01-p": {
    label: "問題演習",
    m0: 25,
    months: 6,
    period: "半年",
    sites: [
      { name: "熱帯多雨林", fine: 10, coarse: 4, color: COLORS.orange, litter: 4, humus: 6 },
      { name: "針葉樹林", fine: 21, coarse: 19, color: COLORS.blue, litter: 24, humus: 32 },
    ],
  },
};
export const rateOf = (m0, mEnd, months) => Math.log(m0 / mEnd) / months;
export const remain = (m0, mEnd, months, t) => m0 * Math.exp(-rateOf(m0, mEnd, months) * t);

// ---------- 生物濃縮 ----------
export const CHAINS = {
  "bioaccumulation-01": {
    label: "授業用の問題",
    sub: "X",
    place: "湖",
    levels: [
      ["湖水", 0.00004],
      ["植物プランクトン", 0.02],
      ["動物プランクトン", 0.05],
      ["小型の魚", 0.4],
      ["大型の魚", 2],
      ["魚を食べる鳥", 20],
    ],
  },
  "bioaccumulation-01-p": {
    label: "問題演習",
    sub: "Y",
    place: "海",
    levels: [
      ["海水", 0.00003],
      ["植物プランクトン", 0.012],
      ["動物プランクトン", 0.04],
      ["イワシ", 0.3],
      ["マグロ", 0.3 * 8],
    ],
    calc: { at: 4, text: "イワシ × 8" },
  },
};
// 分解・排出されやすい物質ならたまらない（比べるためのモデル）
export function degradable(levels) {
  const w = levels[0][1];
  return levels.map(([n], i) => [n, i === 0 ? w : w * 20 * Math.pow(0.5, i - 1)]);
}
export const fmtPPM = (v) => {
  if (v >= 1) return String(Number(v.toPrecision(3)));
  const d = Math.ceil(-Math.log10(v)) + 1;
  return v.toFixed(d).replace(/0+$/, "").replace(/\.$/, "");
};
export const fmtRatio = (r) => {
  const n = Math.round(r);
  if (Math.abs(r - n) < 1e-6 * Math.max(1, r)) return String(n);
  if (r >= 100) return `約${Number(r.toPrecision(2))}`;
  return String(Math.round(r * 10) / 10);
};

export const PRESETS = [...Object.keys(LITTER), ...Object.keys(CHAINS)];

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 440, "物質の循環とエネルギーの流れ、落ち葉の分解の実験、生物濃縮の図");
    const ui = controls(root);
    const first = preset && (LITTER[preset] || CHAINS[preset]) ? preset : null;
    const st = {
      mode: LITTER[first] ? "decomp" : CHAINS[first] ? "bio" : "carbon",
      litter: LITTER[first] ? first : "matter-cycle-01",
      chain: CHAINS[first] ? first : "bioaccumulation-01",
      persistent: true,
      t: LITTER[first] ? 0 : 12,
    };
    select(ui, {
      label: "見るもの",
      value: st.mode,
      options: [
        { value: "carbon", label: "炭素の循環" },
        { value: "energy", label: "エネルギーの流れ" },
        { value: "decomp", label: "落ち葉の分解（網袋の実験）" },
        { value: "bio", label: "生物濃縮" },
      ],
      onChange: (v) => {
        st.mode = v;
        show();
      },
    });
    const decompBox = document.createElement("span");
    ui.appendChild(decompBox);
    select(decompBox, {
      label: "データ",
      value: st.litter,
      options: Object.entries(LITTER).map(([value, d]) => ({ value, label: `${d.label}の表（${d.sites[0].name}・${d.sites[1].name}）` })),
      onChange: (v) => {
        st.litter = v;
        month.input.max = LITTER[v].months;
        st.t = Math.min(st.t, LITTER[v].months);
        month.value = st.t;
      },
    });
    const month = slider(decompBox, {
      label: "置いてからの月数",
      min: 0,
      max: LITTER[st.litter].months,
      step: 1,
      value: st.t,
      format: (v) => `${v} か月`,
      onInput: (v) => (st.t = v),
    });
    const bioBox = document.createElement("span");
    ui.appendChild(bioBox);
    select(bioBox, {
      label: "データ",
      value: st.chain,
      options: Object.entries(CHAINS).map(([value, c]) => ({ value, label: `${c.label}の表（${c.place}）` })),
      onChange: (v) => (st.chain = v),
    });
    select(bioBox, {
      label: "物質の性質",
      value: "p",
      options: [
        { value: "p", label: "分解・排出されにくく、脂肪に溶けやすい" },
        { value: "d", label: "分解・排出されやすく、水に溶けやすい" },
      ],
      onChange: (v) => (st.persistent = v === "p"),
    });
    function show() {
      decompBox.hidden = st.mode !== "decomp";
      bioBox.hidden = st.mode !== "bio";
    }
    show();
    note(
      root,
      "炭素は、光合成で生産者に取りこまれ、食物連鎖で消費者に移り、遺体や排出物は分解者に利用される。それぞれの呼吸で CO₂ として大気にもどるので、<strong>物質は循環する</strong>。エネルギーは光エネルギーとして生産者に入り、有機物の化学エネルギーとして移っていくが、各段階の呼吸で<strong>熱</strong>として出ていき、再び利用されることはない（<strong>循環しない</strong>）。「落ち葉の分解」：目の細かい袋では細菌・菌類だけが、目の粗い袋では土壌動物も分解にはたらく。分解が遅い地域ほど、地表の<strong>落葉層</strong>や、その下の有機物を多く含む黒っぽい<strong>腐植層</strong>が厚くなる。○は問題の表の値で、途中の月の値と土の断面はモデル。「生物濃縮」：分解・排出されにくく脂肪に溶けやすい物質は、体内にたまり、食物連鎖の上位ほど高い濃度になる。",
    );
    const anim = loop(root, () => draw());

    // ---------- 炭素の循環・エネルギーの流れ ----------
    const center = (k) => [NODES[k].x + 70, NODES[k].y + 22];
    function drawFlow() {
      const flows = FLOWS[st.mode];
      const used = new Set(flows.flat().filter((k) => NODES[k]));
      for (const [k, n] of Object.entries(NODES)) {
        if (!used.has(k)) continue;
        ctx.fillStyle =
          k === "heat" ? "#fde3e0" : k === "sun" ? "#fff2c2" : k === "air" ? "#e3ecf7" : k === "fossil" ? "#e6e1da" : "#eef6f1";
        roundRect(ctx, n.x, n.y, 140, 44, 8);
        ctx.fill();
        text(ctx, n.label, n.x + 70, n.y + 27, { size: 13, align: "center", bold: true });
      }
      flows.forEach(([a, b, lab]) => {
        if (a === "dec" && b === "heat") {
          // 二次消費者の箱を通らないよう、右側を回る
          ctx.strokeStyle = COLORS.red;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(NODES.dec.x + 140, NODES.dec.y + 22);
          ctx.lineTo(704, NODES.dec.y + 22);
          ctx.lineTo(704, NODES.heat.y + 22);
          ctx.stroke();
          arrow(ctx, 704, NODES.heat.y + 22, NODES.heat.x + 142, NODES.heat.y + 22, { color: COLORS.red, width: 2.2, head: 10 });
          return;
        }
        let [x1, y1] = center(a);
        let [x2, y2] = center(b);
        // 行きと帰りの矢印があるときは、それぞれ進む向きの右側にずらす（2本が重ならない）
        const back = flows.some(([c, d]) => c === b && d === a);
        const off = back ? 9 : 0;
        const len = Math.hypot(x2 - x1, y2 - y1);
        const ux = (x2 - x1) / len,
          uy = (y2 - y1) / len;
        const nx = -uy,
          ny = ux;
        // 箱のふちから箱のふちまで
        const e = Math.min(Math.abs(ux) > 1e-6 ? 74 / Math.abs(ux) : Infinity, Math.abs(uy) > 1e-6 ? 26 / Math.abs(uy) : Infinity);
        x1 += ux * e + nx * off;
        y1 += uy * e + ny * off;
        x2 -= ux * e - nx * off;
        y2 -= uy * e - ny * off;
        const color = b === "heat" ? COLORS.red : st.mode === "carbon" ? (b === "air" ? COLORS.blue : COLORS.green) : COLORS.orange;
        arrow(ctx, x1, y1, x2, y2, { color, width: 2.2, head: 10 });
        if (!lab) return;
        // 説明の位置：ふつうは矢印の中ほど。分解者の呼吸は「食べる」と重ならないよう分解者の近くに置く
        const f = a === "dec" ? 0.22 : 0.5;
        const mx = x1 + (x2 - x1) * f;
        const my = y1 + (y2 - y1) * f;
        if (back) text(ctx, lab, mx + nx * 22, my + ny * 22 + 4, { size: 12, color, align: "center" });
        else if (Math.abs(uy) > 0.9) text(ctx, lab, mx + 8, my + 4, { size: 12, color });
        else text(ctx, lab, mx + 6, my - 6, { size: 12, color });
      });
      if (st.mode === "energy") {
        text(ctx, "各栄養段階が取りこんだエネルギーの行き先（相対値のモデル）", 20, 320, { size: 13, bold: true });
        const bx = 150,
          bw = 420;
        LEVELS.forEach((l, i) => {
          const y = 334 + i * 30;
          text(ctx, `${l.label} ${l.v}`, 20, y + 15, { size: 13, bold: true });
          let x = bx;
          [
            [l.next, COLORS.green],
            [l.resp, COLORS.red],
            [l.dead, "#9b7a52"],
          ].forEach(([v, col]) => {
            if (!v) return;
            const w = (bw * v) / l.v;
            ctx.fillStyle = col;
            ctx.fillRect(x, y, w, 20);
            if (w > 26) text(ctx, String(v), x + w / 2, y + 15, { size: 12, color: "#fff", align: "center", bold: true });
            x += w;
          });
        });
        const ly = 434;
        [
          ["次の段階に食べられる", COLORS.green],
          ["呼吸で熱として出ていく", COLORS.red],
          ["遺体・排出物として分解者へ", "#9b7a52"],
        ].forEach(([s, col], i) => {
          const x = 150 + i * 190;
          ctx.fillStyle = col;
          ctx.fillRect(x, ly - 10, 12, 12);
          text(ctx, s, x + 16, ly, { size: 12 });
        });
      } else {
        text(ctx, "青：CO₂ として大気へもどる　緑：有機物として移る", 20, 330, { size: 12, color: COLORS.muted });
        text(ctx, "化石燃料：大昔の生物の遺体の炭素が地中にたくわえられたもの", 20, 352, { size: 12, color: COLORS.muted });
      }
    }

    // ---------- 落ち葉の分解 ----------
    const R = rng(4);
    const leafPos = Array.from({ length: 20 }, () => ({ x: R(), y: R(), a: R() * Math.PI }));
    const bugPos = Array.from({ length: 8 }, () => ({ x: R(), y: R() }));
    function bag(x, y, w, h, coarse, m, m0, activity) {
      ctx.fillStyle = "#f4efe4";
      ctx.fillRect(x, y, w, h);
      const n = Math.round((16 * m) / m0);
      for (let i = 0; i < n; i++) {
        const p = leafPos[i];
        ctx.fillStyle = i % 3 ? "#b8863b" : "#8f6a2e";
        ctx.beginPath();
        ctx.ellipse(x + 10 + p.x * (w - 20), y + 10 + p.y * (h - 20), 9, 4, p.a, 0, Math.PI * 2);
        ctx.fill();
      }
      if (coarse) {
        const nb = Math.round(activity);
        for (let i = 0; i < nb; i++) {
          const p = bugPos[i];
          const bx = x + 8 + p.x * (w - 16);
          const by = y + 8 + p.y * (h - 16);
          if (i === 0) {
            ctx.strokeStyle = "#c97a8a";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(bx - 10, by);
            ctx.quadraticCurveTo(bx - 3, by - 6, bx + 2, by);
            ctx.quadraticCurveTo(bx + 7, by + 6, bx + 12, by);
            ctx.stroke();
          } else {
            ctx.fillStyle = "#3a3a3a";
            ctx.beginPath();
            ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      // 網目
      ctx.strokeStyle = "rgba(90,90,90,0.55)";
      ctx.lineWidth = 1;
      const s = coarse ? 12 : 4;
      ctx.beginPath();
      for (let gx = x; gx <= x + w + 0.1; gx += s) {
        ctx.moveTo(gx, y);
        ctx.lineTo(gx, y + h);
      }
      for (let gy = y; gy <= y + h + 0.1; gy += s) {
        ctx.moveTo(x, gy);
        ctx.lineTo(x + w, gy);
      }
      ctx.stroke();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, w, h);
    }

    function drawDecomp() {
      const d = LITTER[st.litter];
      const t = st.t;
      const end = t === d.months;
      if (first && st.litter === first) {
        text(ctx, `${first.endsWith("-p") ? "問題演習" : "授業用の問題"}の条件（○は表の値）`, 14, 20, {
          size: 12,
          color: COLORS.blue,
          bold: true,
        });
      }
      text(ctx, `落ち葉 ${d.m0} g を置いてから ${t} か月${end ? `（${d.period}後）` : ""}`, 14, 44, { size: 16, bold: true });
      const cx = [112, 282];
      text(ctx, "目の細かい袋", cx[0], 68, { size: 13, bold: true });
      text(ctx, "細菌・菌類だけ", cx[0], 84, { size: 12, color: COLORS.muted });
      text(ctx, "目の粗い袋", cx[1], 68, { size: 13, bold: true });
      text(ctx, "土壌動物も入れる", cx[1], 84, { size: 12, color: COLORS.muted });
      d.sites.forEach((s, r) => {
        const y = 96 + r * 82;
        text(ctx, s.name, 14, y + 34, { size: 13, bold: true, color: s.color });
        ["fine", "coarse"].forEach((kind, c) => {
          const m = remain(d.m0, s[kind], d.months, t);
          const act = c ? ((s.fine - s.coarse) / d.m0) * 30 : 0;
          bag(cx[c], y, 92, 64, c === 1, m, d.m0, Math.min(8, 1 + act));
          text(ctx, `${end ? s[kind] : m.toFixed(1)} g`, cx[c] + 100, y + 28, { size: 14, bold: true });
          text(ctx, "残り", cx[c] + 100, y + 46, { size: 12, color: COLORS.muted });
        });
      });

      // 土の断面
      text(ctx, "土の断面（モデル）", 14, 276, { size: 13, bold: true });
      d.sites.forEach((s, i) => {
        const x = 14 + i * 214;
        const top = 302;
        const colW = 58;
        const layers = [
          ["落葉層", s.litter, "#c9a46a"],
          ["腐植層", s.humus, "#4b3a2a"],
          ["岩石が風化した土", 120 - s.litter - s.humus, "#cdb89a"],
        ];
        text(ctx, s.name, x, top - 2, { size: 12, color: s.color, bold: true });
        let y = top + 4;
        const slots = [top + 16, top + 40, top + 96];
        layers.forEach(([lab, h, col], k) => {
          ctx.fillStyle = col;
          ctx.fillRect(x, y, colW, h);
          // 層の真ん中から名前へ線を引く（薄い層でも名前が重ならない）
          ctx.strokeStyle = COLORS.muted;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + colW, y + h / 2);
          ctx.lineTo(x + colW + 12, slots[k] - 4);
          ctx.stroke();
          text(ctx, lab, x + colW + 14, slots[k], { size: 12 });
          y += h;
        });
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1;
        ctx.strokeRect(x, top + 4, colW, 120);
      });

      // グラフ
      const X = 486;
      const b = { x: X, y: 52, w: 250, h: 150 };
      const g = axes(ctx, b, {
        xMin: 0,
        xMax: d.months,
        yMin: 0,
        yMax: d.m0,
        xLabel: "月",
        yLabel: "袋の中に残った落ち葉（g）",
        xTicks: d.months === 12 ? [0, 3, 6, 9, 12] : [0, 2, 4, 6],
        yTicks: d.m0 === 20 ? [0, 5, 10, 15, 20] : [0, 5, 10, 15, 20, 25],
      });
      d.sites.forEach((s) => {
        ["fine", "coarse"].forEach((kind) => {
          const pts = [];
          for (let m = 0; m <= t + 1e-9; m += 0.25) pts.push([m, remain(d.m0, s[kind], d.months, m)]);
          plotLine(ctx, pts, g.px, g.py, { color: s.color, dash: kind === "fine" ? [6, 4] : [] });
          const x = g.px(d.months);
          const y = g.py(s[kind]);
          ctx.fillStyle = "#fff";
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      });
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(X, 238);
      ctx.lineTo(X + 24, 238);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, "細かい袋", X + 28, 242, { size: 12, color: COLORS.muted });
      ctx.beginPath();
      ctx.moveTo(X + 100, 238);
      ctx.lineTo(X + 124, 238);
      ctx.stroke();
      text(ctx, "粗い袋", X + 128, 242, { size: 12, color: COLORS.muted });

      // 計算の表
      const ty = 272;
      text(ctx, `分解された量 ＝ ${d.m0} g − 残り`, X - 10, ty, { size: 13, bold: true });
      const cols = [X - 10, X + 72, X + 160, X + 236];
      ["", "細かい袋", "粗い袋", "差"].forEach((h, i) => text(ctx, h, cols[i], ty + 24, { size: 12, color: COLORS.muted }));
      d.sites.forEach((s, r) => {
        const y = ty + 48 + r * 44;
        const mf = end ? s.fine : remain(d.m0, s.fine, d.months, t);
        const mc = end ? s.coarse : remain(d.m0, s.coarse, d.months, t);
        const f = (v) => (end ? String(v) : v.toFixed(1));
        text(ctx, s.name, cols[0], y, { size: 12, bold: true, color: s.color });
        [mf, mc].forEach((m, i) => {
          const dec = d.m0 - m;
          text(ctx, `${f(dec)} g`, cols[i + 1], y, { size: 13, bold: true });
          text(ctx, `${Math.round((100 * dec) / d.m0)}％`, cols[i + 1], y + 18, { size: 12, color: COLORS.muted });
        });
        text(ctx, `${f(mf - mc)} g`, cols[3], y, { size: 13, bold: true, color: COLORS.green });
      });
      text(ctx, "差：土壌動物によって速まった分", X + 250, 428, { size: 12, color: COLORS.green, align: "right" });
    }

    // ---------- 生物濃縮 ----------
    function drawBio() {
      const c = CHAINS[st.chain];
      const levels = st.persistent ? c.levels : degradable(c.levels);
      const n = levels.length;
      if (first && st.chain === first && st.persistent) {
        text(ctx, `${first.endsWith("-p") ? "問題演習" : "授業用の問題"}の条件`, 14, 20, { size: 12, color: COLORS.blue, bold: true });
      }
      text(ctx, `物質 ${c.sub} の濃度（ppm）：${c.place}の食物連鎖`, 14, 44, { size: 16, bold: true });
      const x0 = 110,
        x1 = 744;
      const cw = (x1 - x0) / n;
      const cxOf = (i) => x0 + cw * (i + 0.5);
      levels.forEach(([name], i) => {
        ctx.fillStyle = i === 0 ? "#e3ecf7" : "#eef6f1";
        roundRect(ctx, cxOf(i) - cw / 2 + 6, 54, cw - 12, 40, 6);
        ctx.fill();
        const two = name.length * 12 > cw - 16 && name.endsWith("プランクトン");
        if (two) {
          text(ctx, name.replace("プランクトン", ""), cxOf(i), 70, { size: 12, align: "center", bold: true });
          text(ctx, "プランクトン", cxOf(i), 86, { size: 12, align: "center", bold: true });
        } else text(ctx, name, cxOf(i), 79, { size: 12, align: "center", bold: true });
        if (i > 1) arrow(ctx, cxOf(i - 1) + cw / 2 - 8, 74, cxOf(i) - cw / 2 + 8, 74, { color: COLORS.green, width: 1.5, head: 6 });
      });
      text(ctx, "→ 食べられる", x1, 110, { size: 12, color: COLORS.green, align: "right" });
      // 対数の棒グラフ
      const b = { x: x0, y: 128, w: x1 - x0, h: 190 };
      const lo = -5,
        hi = 2;
      const py = (v) => b.y + b.h - ((Math.log10(v) - lo) / (hi - lo)) * b.h;
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      for (let e = lo; e <= hi; e++) {
        ctx.beginPath();
        ctx.moveTo(b.x, py(10 ** e));
        ctx.lineTo(b.x + b.w, py(10 ** e));
        ctx.stroke();
        text(ctx, fmtPPM(10 ** e), b.x - 6, py(10 ** e), { size: 12, color: COLORS.muted, align: "right", base: "middle" });
      }
      text(ctx, "濃度（ppm・1目盛りで10倍）", b.x - 96, b.y - 12, { size: 12, color: COLORS.muted });
      ctx.strokeStyle = COLORS.ink;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x, b.y + b.h);
      ctx.lineTo(b.x + b.w, b.y + b.h);
      ctx.stroke();
      levels.forEach(([, v], i) => {
        const x = cxOf(i);
        const top = py(Math.max(v, 10 ** lo));
        ctx.fillStyle = i === 0 ? COLORS.blue : st.persistent ? COLORS.red : COLORS.muted;
        ctx.fillRect(x - 18, top, 36, b.y + b.h - top);
        const calc = st.persistent && c.calc && c.calc.at === i;
        text(ctx, fmtPPM(v), x, top - (calc ? 22 : 6), { size: 13, align: "center", bold: true });
        if (calc) text(ctx, `（${c.calc.text}）`, x, top - 6, { size: 12, align: "center", color: COLORS.muted });
      });
      // 倍率
      const w0 = levels[0][1];
      const ry = 344;
      text(ctx, "前の段階の何倍", 14, ry, { size: 12, color: COLORS.muted });
      text(ctx, `${levels[0][0]}の何倍`, 14, ry + 24, { size: 12, color: COLORS.muted });
      levels.forEach(([, v], i) => {
        if (i === 0) return;
        const x = cxOf(i);
        text(ctx, `×${fmtRatio(v / levels[i - 1][1])}`, x, ry, { size: 13, align: "center" });
        text(ctx, `×${fmtRatio(v / w0)}`, x, ry + 24, {
          size: 13,
          align: "center",
          bold: true,
          color: st.persistent ? COLORS.red : COLORS.ink,
        });
      });
      const last = levels[n - 1];
      if (st.persistent) {
        text(ctx, `${last[0]}：${fmtPPM(last[1])} ÷ ${fmtPPM(w0)} ＝ ${fmtRatio(last[1] / w0)} 倍`, 14, 402, {
          size: 14,
          bold: true,
          color: COLORS.red,
        });
        text(ctx, "体内で分解・排出されにくく脂肪にたまる → 食べるたびに上の段階へ移り、濃度が高くなる（生物濃縮）", 14, 426, { size: 12 });
      } else {
        text(ctx, "分解・排出されやすい物質は、体内にたまらないので、上の段階ほど高くはならない（比べるためのモデル）", 14, 414, {
          size: 12,
        });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "decomp") drawDecomp();
      else if (st.mode === "bio") drawBio();
      else drawFlow();
    }
    return { destroy: () => anim.stop() };
  },
};

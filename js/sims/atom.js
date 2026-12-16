// 原子の構造と電子配置：原子番号1〜20の電子殻・価電子・質量数と中性子、イオンの電子配置、
// 同位体と原子量、周期表の傾向（イオン化エネルギー・電気陰性度）
import { createCanvas, controls, slider, select, note, loop, text, roundRect, COLORS } from "./lib.js";

export const ELEMENTS = [
  null,
  ["H", "水素"],
  ["He", "ヘリウム"],
  ["Li", "リチウム"],
  ["Be", "ベリリウム"],
  ["B", "ホウ素"],
  ["C", "炭素"],
  ["N", "窒素"],
  ["O", "酸素"],
  ["F", "フッ素"],
  ["Ne", "ネオン"],
  ["Na", "ナトリウム"],
  ["Mg", "マグネシウム"],
  ["Al", "アルミニウム"],
  ["Si", "ケイ素"],
  ["P", "リン"],
  ["S", "硫黄"],
  ["Cl", "塩素"],
  ["Ar", "アルゴン"],
  ["K", "カリウム"],
  ["Ca", "カルシウム"],
];
const NOBLE = [2, 10, 18];
const SHELLS = ["K", "L", "M", "N"];
// 主な同位体の質量数（先頭が最も多いもの）
const MASS_NUMBERS = {
  1: [1, 2, 3],
  2: [4, 3],
  3: [7, 6],
  4: [9],
  5: [11, 10],
  6: [12, 13, 14],
  7: [14, 15],
  8: [16, 17, 18],
  9: [19],
  10: [20, 22],
  11: [23],
  12: [24, 25, 26],
  13: [27],
  14: [28],
  15: [31],
  16: [32],
  17: [35, 37],
  18: [40],
  19: [39, 40, 41],
  20: [40],
};
// 同位体と原子量（相対質量は質量数で近似。存在比は％）
const ISOTOPES = {
  3: [
    [6, 7.6],
    [7, 92.4],
  ],
  5: [
    [10, 20.0],
    [11, 80.0],
  ],
  6: [
    [12, 98.9],
    [13, 1.1],
  ],
  12: [
    [24, 79.0],
    [25, 10.0],
    [26, 11.0],
  ],
  17: [
    [35, 75.8],
    [37, 24.2],
  ],
  19: [
    [39, 93.3],
    [41, 6.7],
  ],
};
// 第一イオン化エネルギー（kJ/mol）と電気陰性度。第2・第3周期は問題の表の値
const IE = [0, 1312, 2372, 520, 900, 801, 1086, 1402, 1314, 1681, 2081, 496, 738, 578, 787, 1012, 1000, 1251, 1521, 419, 590];
const EN = [0, 2.2, null, 1.0, 1.6, 2.0, 2.6, 3.0, 3.4, 4.0, null, 0.9, 1.3, 1.6, 1.9, 2.2, 2.6, 3.2, null, 0.8, 1.0];

const SUPS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const supNum = (n) => [...String(n)].map((c) => SUPS[Number(c)]).join("");

// 電子の数 n を K・L・M・N 殻に入れる（原子番号20までの順）
export function config(n) {
  const out = [];
  const cap = [2, 8, 8, 2];
  let rest = n;
  for (const c of cap) {
    if (rest <= 0) break;
    out.push(Math.min(c, rest));
    rest -= c;
  }
  return out;
}

export function valence(z) {
  if (NOBLE.includes(z)) return 0;
  const c = config(z);
  return c[c.length - 1];
}

// 典型的なイオンの電荷（なりにくいものは 0）
export function ionCharge(z) {
  const v = valence(z);
  if (!v || z === 1 || [4, 5, 6, 14].includes(z)) return z === 1 ? 1 : 0;
  if (v <= 3) return v;
  if (v >= 5) return -(8 - v);
  return 0;
}

export function period(z) {
  return config(z).length;
}

const ionName = (z) => {
  const q = ionCharge(z);
  if (!q) return null;
  return `${ELEMENTS[z][0]}${Math.abs(q) === 1 ? "" : Math.abs(q)}${q > 0 ? "⁺" : "⁻"}`.replace(/(\d)([⁺⁻])/, (_, d, s) => supNum(d) + s);
};

// 問題の数値で開く場面
const SCENES = {
  "atom-01": [
    { label: "問1 ³⁷Cl の中性子の数", mode: "atom", z: 17, a: 37 },
    { label: "問2 塩素の同位体と原子量", mode: "iso", iz: 17, ab: [75.8] },
    { label: "問3 同じ電子配置のイオン（Na⁺ と F⁻）", mode: "ion", z: 11 },
    { label: "問4 価電子（Mg 原子）", mode: "atom", z: 12, a: 24 },
  ],
  "atom-01-p": [
    { label: "問1 ²⁶Mg の中性子の数", mode: "atom", z: 12, a: 26 },
    { label: "問2 マグネシウムの同位体と原子量", mode: "iso", iz: 12, ab: [79.0, 10.0] },
    { label: "問3 Ar と同じ電子配置のイオン（Ca²⁺ と S²⁻）", mode: "ion", z: 20 },
    { label: "問4 イオン化エネルギー（1族と貴ガス）", mode: "trend", prop: "ie", za: 11, zb: 18 },
    { label: "問4 Mg²⁺ の最外殻", mode: "ion", z: 12 },
    { label: "問4 K 原子の価電子", mode: "atom", z: 19, a: 39 },
  ],
  "periodic-01": [
    { label: "問1・2 第2・第3周期のイオン化エネルギー", mode: "trend", prop: "ie", za: 11, zb: 18 },
    { label: "問3 電気陰性度が最も大きい元素", mode: "trend", prop: "en", za: 9, zb: 11 },
  ],
  "periodic-01-p": [
    { label: "問1 第2・第3周期の電気陰性度", mode: "trend", prop: "en", za: 3, zb: 9 },
    { label: "問2 電気陰性度の差（Na と Cl）", mode: "trend", prop: "en", za: 11, zb: 17 },
    { label: "問3 水素結合（F・O・N と H）", mode: "trend", prop: "en", za: 7, zb: 1 },
  ],
};
export const PRESETS = Object.keys(SCENES);

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 420, "原子の電子殻と電子配置、同位体と原子量、イオン化エネルギーと電気陰性度");
    const scenes = SCENES[preset] || null;
    const ui = controls(root);
    const st = { mode: "atom", z: 11, a: 23, iz: 17, ab: [75.8], prop: "ie", za: 11, zb: 17, scene: 0 };
    if (scenes)
      select(ui, {
        label: "問題の場面",
        value: "0",
        options: scenes.map((s, i) => ({ value: String(i), label: s.label })),
        onChange: (v) => applyScene(Number(v)),
      });
    const modeSel = select(ui, {
      label: "表示",
      value: st.mode,
      options: [
        { value: "atom", label: "原子（電子配置・質量数）" },
        { value: "ion", label: "イオンにする" },
        { value: "iso", label: "同位体と原子量" },
        { value: "trend", label: "イオン化エネルギー・電気陰性度" },
      ],
      onChange: (v) => setup(v),
    });
    const holder = document.createElement("div");
    holder.className = "sim-controls-inner";
    ui.appendChild(holder);
    const noteEl = note(root, "");

    function applyScene(i) {
      st.scene = i;
      const s = scenes[i];
      for (const [k, v] of Object.entries(s)) if (k !== "label") st[k] = Array.isArray(v) ? [...v] : v;
      modeSel.value = s.mode;
      setup(s.mode);
    }

    const elOpts = (zs) => zs.map((z) => ({ value: String(z), label: `${z} ${ELEMENTS[z][0]}（${ELEMENTS[z][1]}）` }));

    function setup(mode) {
      st.mode = mode;
      holder.innerHTML = "";
      if (mode === "atom" || mode === "ion") {
        if (!MASS_NUMBERS[st.z].includes(st.a)) st.a = MASS_NUMBERS[st.z][0];
        let aSel = null;
        const fillA = () => {
          if (!aSel) return;
          aSel.innerHTML = "";
          for (const a of MASS_NUMBERS[st.z]) {
            const o = document.createElement("option");
            o.value = String(a);
            o.textContent = `${a}（${supNum(a)}${ELEMENTS[st.z][0]}）`;
            aSel.appendChild(o);
          }
          aSel.value = String(st.a);
        };
        slider(holder, {
          label: "原子番号",
          min: 1,
          max: 20,
          value: st.z,
          format: (v) => `${Math.round(v)}（${ELEMENTS[Math.round(v)][0]}）`,
          onInput: (v) => {
            st.z = Math.round(v);
            st.a = MASS_NUMBERS[st.z][0];
            fillA();
          },
        });
        if (mode === "atom") {
          aSel = select(holder, { label: "質量数", options: [], onChange: (v) => (st.a = Number(v)) });
          fillA();
        }
        noteEl.innerHTML =
          "原子は、中心の原子核（<strong>陽子</strong>と<strong>中性子</strong>）と、そのまわりの電子殻にある<strong>電子</strong>からなる。原子番号＝陽子の数＝（原子の）電子の数、<strong>質量数＝陽子の数＋中性子の数</strong>。電子は内側の K 殻（最大2個）から順に入る。最も外側の殻の電子（価電子）の数が同じ元素は性質が似る（貴ガスの価電子は 0 とする）。イオンになるときは、電子を失ったり受け取ったりして、近い貴ガス（He・Ne・Ar）と同じ電子配置になる。";
      } else if (mode === "iso") {
        select(holder, {
          label: "元素",
          value: String(st.iz),
          options: elOpts(Object.keys(ISOTOPES).map(Number)),
          onChange: (v) => {
            st.iz = Number(v);
            st.ab = ISOTOPES[st.iz].slice(0, -1).map(([, p]) => p);
            setup("iso");
          },
        });
        const iso = ISOTOPES[st.iz];
        iso.slice(0, -1).forEach(([a], i) =>
          slider(holder, {
            label: `${supNum(a)}${ELEMENTS[st.iz][0]} の存在比`,
            min: 0,
            max: 100,
            step: 0.1,
            value: st.ab[i] ?? iso[i][1],
            format: (v) => `${v.toFixed(1)} ％`,
            onInput: (v) => (st.ab[i] = v),
          }),
        );
        noteEl.innerHTML =
          "陽子の数が同じで中性子の数がちがう原子どうしを<strong>同位体</strong>という。同位体は電子の数が同じなので、化学的な性質はほぼ同じ。元素の<strong>原子量</strong>は、同位体の相対質量を存在比で平均した値（相対質量×存在比 の和）。ここでは相対質量を質量数で近似し、最後の同位体の存在比は「100％ − ほかの合計」にしている。";
      } else {
        select(holder, {
          label: "グラフ",
          value: st.prop,
          options: [
            { value: "ie", label: "第一イオン化エネルギー" },
            { value: "en", label: "電気陰性度" },
          ],
          onChange: (v) => (st.prop = v),
        });
        const zs = Array.from({ length: 20 }, (_, i) => i + 1);
        select(holder, { label: "原子A", value: String(st.za), options: elOpts(zs), onChange: (v) => (st.za = Number(v)) });
        select(holder, { label: "原子B", value: String(st.zb), options: elOpts(zs), onChange: (v) => (st.zb = Number(v)) });
        noteEl.innerHTML =
          "<strong>イオン化エネルギー</strong>：原子から電子1個を取り去るのに必要なエネルギー。小さいほど陽イオンになりやすい。同じ周期では1族（アルカリ金属）が最小、18族（貴ガス）が最大。<strong>電気陰性度</strong>：共有結合している原子が共有電子対を引きつける強さ。周期表の右上ほど大きく（F が最大）、貴ガスは値を示さない。2原子の電気陰性度の差が大きいほど、結合はイオン結合の性質が強くなる。電気陰性度の大きい F・O・N に結合した H は、となりの分子の F・O・N と<strong>水素結合</strong>をつくる。第2・第3周期の値は問題の表の値（H・He・K・Ca は参考値）。";
      }
    }
    if (scenes) applyScene(0);
    else setup("atom");

    const anim = loop(root, () => draw());

    function drawAtom(ion) {
      const z = st.z;
      const [sym, name] = ELEMENTS[z];
      const q = ion ? ionCharge(z) : 0;
      const ne = z - q;
      const c = config(ne);
      const cx = 200,
        cy = 220;
      // 原子核
      ctx.fillStyle = COLORS.red;
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `+${z}`, cx, ion ? cy : cy - 4, { size: 13, color: "#fff", align: "center", base: "middle", bold: true });
      if (!ion) text(ctx, `中${st.a - z}`, cx, cy + 11, { size: 12, color: "#fff", align: "center", base: "middle" });
      const radii = [48, 80, 112, 144];
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = i < c.length ? COLORS.line : COLORS.grid;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, radii[i], 0, Math.PI * 2);
        ctx.stroke();
        text(ctx, SHELLS[i], cx + radii[i] + 4, cy - 6, { size: 12, color: COLORS.muted });
      }
      c.forEach((n, i) => {
        const outer = i === c.length - 1 && !NOBLE.includes(ne) && q === 0;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 - Math.PI / 2;
          ctx.fillStyle = outer ? COLORS.orange : COLORS.blue;
          ctx.beginPath();
          ctx.arc(cx + radii[i] * Math.cos(a), cy + radii[i] * Math.sin(a), 6, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      text(ctx, ion ? "原子核の中は陽子の数（+）" : "原子核：陽子（+）と中性子（中）", cx, 400, {
        size: 12,
        color: COLORS.muted,
        align: "center",
      });
      const x0 = 400;
      roundRect(ctx, x0, 44, 340, 340, 10);
      ctx.fillStyle = "#f6faf8";
      ctx.fill();
      const qs = q === 0 ? "" : `${Math.abs(q) === 1 ? "" : supNum(Math.abs(q))}${q > 0 ? "⁺" : "⁻"}`;
      const head = ion ? `${sym}${qs}` : `${supNum(st.a)}${sym}`;
      text(ctx, head, x0 + 20, 90, { size: 30, bold: true });
      text(ctx, name + (q ? "のイオン" : "原子"), x0 + 40 + head.length * 18, 88, { size: 14, color: COLORS.muted });
      const rows = ion
        ? [
            ["陽子の数", `${z}`],
            ["電子の数", `${ne}${q ? `（${z} ${q > 0 ? "−" : "＋"} ${Math.abs(q)}）` : ""}`],
            ["電子配置", c.map((n, i) => `${SHELLS[i]}${n}`).join(" ")],
            ["最外殻", `${SHELLS[c.length - 1]} 殻（${c[c.length - 1]} 個）`],
          ]
        : [
            ["陽子の数", `${z}（＝原子番号）`],
            ["質量数", `${st.a}`],
            ["中性子の数", `${st.a} − ${z} ＝ ${st.a - z}`],
            ["電子の数", `${ne}`],
            ["電子配置", c.map((n, i) => `${SHELLS[i]}${n}`).join(" ")],
            ["価電子の数", `${valence(z)}${NOBLE.includes(z) ? "（貴ガス）" : `（${SHELLS[c.length - 1]} 殻）`}`],
          ];
      rows.forEach(([k, v], i) => {
        text(ctx, k, x0 + 20, 130 + i * 30, { size: 13, color: COLORS.muted });
        text(ctx, v, x0 + 120, 130 + i * 30, { size: 14, bold: true });
      });
      let msg;
      if (!ion) {
        msg = NOBLE.includes(z)
          ? "貴ガス：電子配置が安定で、ほかの原子と結びつきにくい。価電子は 0 とする"
          : z === 1
            ? "価電子1個。電子を1個失うと H⁺ になる"
            : `価電子 ${valence(z)} 個（橙色）。周期表の ${valence(z) <= 2 ? valence(z) : valence(z) + 10} 族`;
      } else if (q === 0) {
        msg = NOBLE.includes(z) ? "貴ガスはイオンになりにくい" : "この原子は単原子イオンになりにくい";
      } else {
        const ref = { 2: "He", 10: "Ne", 18: "Ar", 0: "（電子なし）" }[ne] || "";
        msg =
          q > 0 ? `電子を ${q} 個失って陽イオンに。${ref} と同じ電子配置` : `電子を ${-q} 個受け取って陰イオンに。${ref} と同じ電子配置`;
        const same = [];
        for (let k = 1; k <= 20; k++) {
          const n2 = ionName(k);
          if (n2 && k - ionCharge(k) === ne) same.push(n2);
        }
        if (ref && ref !== "（電子なし）") {
          text(ctx, `${ref} と同じ電子配置：`, x0 + 20, 300, { size: 13, bold: true, color: COLORS.purple });
          text(ctx, `${ref} 原子、${same.join("、")}`, x0 + 20, 322, { size: 14, bold: true, color: COLORS.purple });
        }
      }
      const lines = msg.match(/.{1,22}/g);
      const y0 = ion ? 352 : 320;
      lines.forEach((l, i) =>
        text(ctx, l, x0 + 20, y0 + i * 20, { size: 13, color: q > 0 ? COLORS.red : q < 0 ? COLORS.blue : COLORS.green, bold: true }),
      );
    }

    function drawIso() {
      const z = st.iz;
      const [sym, name] = ELEMENTS[z];
      const iso = ISOTOPES[z];
      const ab = iso.map(([, p], i) => (i < iso.length - 1 ? (st.ab[i] ?? p) : 0));
      const sumOther = ab.reduce((s, v) => s + v, 0);
      ab[iso.length - 1] = Math.max(0, 100 - sumOther);
      const total = ab.reduce((s, v) => s + v, 0) || 1;
      const avg = iso.reduce((s, [a], i) => s + (a * ab[i]) / total, 0);
      text(ctx, `${name}（原子番号 ${z}）の同位体`, 14, 52, { size: 15, bold: true });
      const colors = [COLORS.blue, COLORS.orange, COLORS.purple];
      iso.forEach(([a], i) => {
        const y = 80 + i * 72;
        const cx = 50;
        // 原子核（陽子と中性子の数）
        ctx.fillStyle = colors[i];
        ctx.beginPath();
        ctx.arc(cx, y + 26, 24, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, `${supNum(a)}${sym}`, cx, y + 31, { size: 15, bold: true, color: "#fff", align: "center" });
        text(ctx, `陽子 ${z}　中性子 ${a} − ${z} ＝ ${a - z}　電子 ${z}`, 90, y + 18, { size: 13 });
        text(ctx, `相対質量 ${a.toFixed(1)}　存在比 ${ab[i].toFixed(1)} ％`, 90, y + 40, { size: 13, bold: true, color: colors[i] });
      });
      if (sumOther > 100)
        text(ctx, "存在比の合計が 100 ％ をこえている", 14, 80 + iso.length * 72, { size: 13, color: COLORS.red, bold: true });
      // 計算
      const x0 = 420;
      text(ctx, "原子量 ＝ 相対質量×存在比 の和", x0, 52, { size: 14, bold: true });
      iso.forEach(([a], i) => {
        text(
          ctx,
          `${i ? "＋ " : "　 "}${a.toFixed(1)} × ${(ab[i] / 100).toFixed(3)} ＝ ${((a * ab[i]) / 100).toFixed(2)}`,
          x0,
          82 + i * 24,
          {
            size: 14,
            color: colors[i],
          },
        );
      });
      const yA = 82 + iso.length * 24 + 10;
      text(ctx, `＝ ${avg.toFixed(2)} ≒ ${avg.toFixed(1)}`, x0, yA + 6, { size: 20, bold: true, color: COLORS.green });
      // 帯グラフ（存在比）と数直線
      const bx = 40,
        bw = 680,
        by = 330;
      let xx = bx;
      iso.forEach(([a], i) => {
        const w = (bw * ab[i]) / total;
        ctx.fillStyle = colors[i];
        ctx.fillRect(xx, by - 60, w, 22);
        if (w > 60)
          text(ctx, `${supNum(a)}${sym} ${ab[i].toFixed(1)}％`, xx + w / 2, by - 44, {
            size: 12,
            color: "#fff",
            align: "center",
            bold: true,
          });
        xx += w;
      });
      text(ctx, "存在比", bx, by - 66, { size: 12, color: COLORS.muted });
      const a0 = iso[0][0] - 1,
        a1 = iso[iso.length - 1][0] + 1;
      const mx = (m) => bx + ((m - a0) / (a1 - a0)) * bw;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(bx, by + 20);
      ctx.lineTo(bx + bw, by + 20);
      ctx.stroke();
      iso.forEach(([a], i) => {
        ctx.fillStyle = colors[i];
        ctx.fillRect(mx(a) - 2, by + 8, 4, 24);
        text(ctx, a.toFixed(1), mx(a), by + 50, { size: 13, color: colors[i], align: "center", bold: true });
      });
      ctx.fillStyle = COLORS.green;
      ctx.beginPath();
      ctx.moveTo(mx(avg), by + 18);
      ctx.lineTo(mx(avg) - 8, by + 4);
      ctx.lineTo(mx(avg) + 8, by + 4);
      ctx.fill();
      text(ctx, `原子量 ${avg.toFixed(1)}（多い同位体の側に寄る）`, mx(avg), by - 2, {
        size: 13,
        color: COLORS.green,
        align: mx(avg) > bx + bw - 150 ? "right" : "center",
        bold: true,
      });
    }

    function drawTrend() {
      const ie = st.prop === "ie";
      const data = ie ? IE : EN;
      const vmax = ie ? 2500 : 4.0;
      const bx = 40,
        bw = 700,
        by = 300,
        bh = 210;
      const cw = bw / 20;
      text(ctx, ie ? "第一イオン化エネルギー（kJ/mol）" : "電気陰性度", 14, 50, { size: 15, bold: true });
      // 周期の区切り
      const per = [
        [1, 2, "第1周期"],
        [3, 10, "第2周期"],
        [11, 18, "第3周期"],
        [19, 20, "第4周期"],
      ];
      per.forEach(([a, b, l], i) => {
        ctx.fillStyle = i % 2 ? "#f3f7f5" : "#fff";
        ctx.fillRect(bx + (a - 1) * cw, by - bh, (b - a + 1) * cw, bh);
        text(ctx, l, bx + ((a + b - 1) / 2) * cw, by + 40, { size: 12, color: COLORS.muted, align: "center" });
      });
      // 周期ごとの最大・最小
      const marks = {};
      for (const [a, b] of per.slice(1, 3)) {
        const zs = [];
        for (let z = a; z <= b; z++) if (data[z] != null) zs.push(z);
        const mxz = zs.reduce((p, z) => (data[z] > data[p] ? z : p));
        const mnz = zs.reduce((p, z) => (data[z] < data[p] ? z : p));
        marks[mxz] = "最大";
        marks[mnz] = "最小";
      }
      const hb = ie ? [] : [7, 8, 9];
      for (let z = 1; z <= 20; z++) {
        const x = bx + (z - 1) * cw + 4;
        const v = data[z];
        const sel = z === st.za || z === st.zb;
        if (v != null) {
          const h = (v / vmax) * bh;
          ctx.fillStyle = sel
            ? z === st.za
              ? COLORS.orange
              : COLORS.purple
            : NOBLE.includes(z)
              ? "#9fb9d6"
              : hb.includes(z)
                ? "#8cc7a5"
                : "#b9c7c0";
          ctx.fillRect(x, by - h, cw - 8, h);
          text(ctx, ie ? String(v) : v.toFixed(1), x + (cw - 8) / 2, by - h - 4, {
            size: 12,
            align: "center",
            color: sel ? COLORS.ink : COLORS.muted,
            bold: sel,
          });
          if (marks[z] && z >= 3 && z <= 18)
            text(ctx, marks[z], x + (cw - 8) / 2, by - h - 20, {
              size: 12,
              align: "center",
              color: marks[z] === "最大" ? COLORS.red : COLORS.blue,
              bold: true,
            });
        } else text(ctx, "—", x + (cw - 8) / 2, by - 6, { size: 12, align: "center", color: COLORS.muted });
        text(ctx, ELEMENTS[z][0], x + (cw - 8) / 2, by + 18, {
          size: 13,
          align: "center",
          bold: sel,
          color: sel ? COLORS.ink : COLORS.muted,
        });
      }
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + bw, by);
      ctx.stroke();
      // 2原子の比べ
      const A = data[st.za],
        B = data[st.zb];
      const sa = ELEMENTS[st.za][0],
        sb = ELEMENTS[st.zb][0];
      const fmt = (v) => (v == null ? "値なし" : ie ? `${v} kJ/mol` : v.toFixed(1));
      text(ctx, `原子A ${sa}：${fmt(A)}　　原子B ${sb}：${fmt(B)}`, 14, 376, { size: 14, bold: true });
      let msg = "";
      if (A != null && B != null) {
        if (ie) msg = `${A < B ? sa : sb} のほうがイオン化エネルギーが小さく、陽イオンになりやすい`;
        else {
          const d = Math.abs(A - B);
          msg = `電気陰性度の差 ${d.toFixed(1)}：差が大きいほどイオン結合の性質が強い。共有電子対は ${A > B ? sa : sb} に引き寄せられる`;
        }
      } else if (!ie) msg = "貴ガスは結合をつくりにくいので、電気陰性度の値を示さない";
      text(ctx, msg, 14, 400, { size: 13, color: COLORS.red, bold: true });
      if (!ie) text(ctx, "緑：水素結合をつくる F・O・N", bx + bw, 50, { size: 12, align: "right", color: COLORS.green, bold: true });
      else text(ctx, "青：貴ガス", bx + bw, 50, { size: 12, align: "right", color: COLORS.blue, bold: true });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (scenes) {
        const tag = preset.endsWith("-p") ? "問題演習の条件" : "授業用の条件";
        text(ctx, `${tag}：${scenes[st.scene].label}`, 14, 22, { size: 13, bold: true, color: COLORS.green });
      }
      if (st.mode === "atom") drawAtom(false);
      else if (st.mode === "ion") drawAtom(true);
      else if (st.mode === "iso") drawIso();
      else drawTrend();
    }
    return { destroy: () => anim.stop() };
  },
};

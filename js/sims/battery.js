// 金属のイオン化傾向と電池：2種類の金属を電解液に入れて導線でつなぐ／金属を別の金属イオンの水溶液やうすい塩酸に入れる
// 金属の名前を伏せて（X・Y・Z など）、実験の結果からイオン化傾向の順を推理することもできる。
import { createCanvas, controls, select, slider, button, note, loop, text, arrow, roundRect, COLORS } from "./lib.js";

// イオン化傾向の大きい順。e は標準電極電位（V）の目安、M は原子量、z はイオンの価数。
export const METALS = {
  Mg: { name: "マグネシウム", ion: "Mg²⁺", e: -2.37, M: 24, z: 2, color: "#b9c0c4" },
  Zn: { name: "亜鉛", ion: "Zn²⁺", e: -0.76, M: 65, z: 2, color: "#9aa7b0" },
  Fe: { name: "鉄", ion: "Fe²⁺", e: -0.44, M: 56, z: 2, color: "#7d7f86" },
  Pb: { name: "鉛", ion: "Pb²⁺", e: -0.13, M: 207, z: 2, color: "#6e7480" },
  Cu: { name: "銅", ion: "Cu²⁺", e: 0.34, M: 64, z: 2, color: "#c46a3a" },
  Ag: { name: "銀", ion: "Ag⁺", e: 0.8, M: 108, z: 1, color: "#d7dade" },
};
export const ORDER = Object.keys(METALS);
// 水素（H₂）よりイオン化傾向が大きいか（うすい塩酸と反応して H₂ を出すか）
export const aboveH = (m) => METALS[m].e < 0;

// 電池：イオン化傾向の大きい金属が負極。電圧はおよその差。
export function cell(a, b) {
  if (a === b) return { neg: null, pos: null, volt: 0 };
  const [neg, pos] = METALS[a].e < METALS[b].e ? [a, b] : [b, a];
  return { neg, pos, volt: +(METALS[pos].e - METALS[neg].e).toFixed(2) };
}

// 金属 m を、金属 n のイオンを含む水溶液に入れたとき、n が析出するか
export function displaces(m, n) {
  return m !== n && METALS[m].e < METALS[n].e;
}

// 金属 m を、n のイオン c mol/L・v mL の水溶液に十分な量入れ、イオンがすべて反応したときの量（電子の数が等しい）
export function dipAmounts(m, n, c, v) {
  const nIon = (c * v) / 1000;
  const nDis = (nIon * METALS[n].z) / METALS[m].z;
  const gain = nIon * METALS[n].M;
  const loss = nDis * METALS[m].M;
  return { nIon, nDis, gain, loss, diff: gain - loss };
}

// 問題の条件。hidden：名前を伏せた金属（記号 → 本当の金属）
const PRESET_DATA = {
  "battery-01": {
    tag: "授業用の問題の条件（金属 X・Y・Z の名前を伏せてある）",
    hidden: { X: "Fe", Y: "Cu", Z: "Zn" },
    mode: "dip",
    a: "X",
    b: "Y",
  },
  "battery-01-p": {
    tag: "問題演習の条件（金属 A・B・C の名前を伏せてある）",
    hidden: { A: "Ag", B: "Zn", C: "Cu" },
    mode: "dip",
    a: "A",
    b: "B",
  },
  "copper-silver-01": {
    tag: "授業用の問題の条件（銅線を 0.10 mol/L の AgNO₃ 水溶液 200 mL に入れる）",
    mode: "dip",
    a: "Cu",
    b: "Ag",
    c: 0.1,
    v: 200,
  },
  "copper-silver-01-p": {
    tag: "問題演習の条件（鉄くぎを CuSO₄ 水溶液 200 mL に入れる。濃度を変えて増加 0.64 g を探す）",
    mode: "dip",
    a: "Fe",
    b: "Cu",
    c: 0.1,
    v: 200,
  },
};
export const PRESETS = Object.keys(PRESET_DATA);

const DEFAULT_HIDDEN = { X: "Fe", Y: "Cu", Z: "Zn" };
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

export default {
  mount(root, { preset } = {}) {
    const pd = PRESET_DATA[preset] || {};
    const { ctx, W, H } = createCanvas(root, 760, 480, "金属のイオン化傾向と電池");
    const hiddenSet = pd.hidden || DEFAULT_HIDDEN;
    const st = {
      mode: pd.mode || "cell",
      names: pd.hidden ? "hide" : "show",
      a: pd.a || "Zn",
      b: pd.b || "Cu",
      c: pd.c || 0.1,
      v: pd.v || 200,
      t: 0,
      log: [],
      showReal: false,
    };
    const hide = () => st.names === "hide";
    const real = (k) => (hide() ? hiddenSet[k] : k);
    const keys = () => (hide() ? Object.keys(hiddenSet) : ORDER);

    const ui = controls(root);
    select(ui, {
      label: "実験",
      value: st.mode,
      options: [
        { value: "cell", label: "電池をつくる（うすい硫酸）" },
        { value: "dip", label: "金属をイオンの水溶液に入れる" },
        { value: "acid", label: "金属をうすい塩酸に入れる" },
      ],
      onChange: (v) => {
        st.mode = v;
        restart();
        refresh();
      },
    });
    select(ui, {
      label: "金属の名前",
      value: st.names,
      options: [
        { value: "show", label: "見せる" },
        { value: "hide", label: `伏せる（${Object.keys(hiddenSet).join("・")}）` },
      ],
      onChange: (v) => {
        st.names = v;
        st.log = [];
        [st.a, st.b] = keys();
        fillMetals();
        restart();
      },
    });
    const ui2 = controls(root);
    const selA = select(ui2, { label: "金属A", value: st.a, options: [], onChange: (v) => ((st.a = v), restart()) });
    const selB = select(ui2, { label: "金属B（またはそのイオン）", value: st.b, options: [], onChange: (v) => ((st.b = v), restart()) });
    const ui3 = controls(root);
    const sc = slider(ui3, {
      label: "イオンの水溶液の濃度",
      min: 0.01,
      max: 1,
      step: 0.01,
      value: st.c,
      format: (v) => `${v.toFixed(2)} mol/L`,
      onInput: (v) => (st.c = v),
    });
    const sv = slider(ui3, {
      label: "体積",
      min: 10,
      max: 500,
      step: 10,
      value: st.v,
      format: (v) => `${v} mL`,
      onInput: (v) => (st.v = v),
    });
    const reveal = button(ui3, "正体を見る", () => {
      st.showReal = !st.showReal;
      reveal.textContent = st.showReal ? "正体を隠す" : "正体を見る";
    });
    button(ui3, "はじめから", () => restart());

    function fillMetals() {
      for (const [sel, key] of [
        [selA, "a"],
        [selB, "b"],
      ]) {
        sel.innerHTML = "";
        for (const k of keys()) {
          const o = document.createElement("option");
          o.value = k;
          o.textContent = hide() ? `金属 ${k}` : `${k}（${METALS[k].name}）`;
          sel.appendChild(o);
        }
        sel.value = st[key];
      }
      refresh();
    }
    function refresh() {
      const amt = st.mode === "dip" && !hide();
      selB.parentNode.style.display = st.mode === "acid" ? "none" : "";
      sc.input.parentNode.style.display = amt ? "" : "none";
      sv.input.parentNode.style.display = amt ? "" : "none";
      reveal.style.display = hide() ? "" : "none";
    }
    function restart() {
      st.t = 0;
      record();
    }
    // 伏せたときの実験の記録（同じ実験は1回だけ）
    function record() {
      if (!hide()) return;
      if (st.mode !== "acid" && st.a === st.b) return;
      const key = st.mode === "cell" ? `cell:${[st.a, st.b].sort().join(":")}` : st.mode === "dip" ? `dip:${st.a}:${st.b}` : `acid:${st.a}`;
      if (!st.log.includes(key)) st.log.push(key);
    }
    fillMetals();
    record();

    note(
      root,
      "イオン化傾向：Mg ＞ Zn ＞ Fe ＞ Pb ＞（H₂）＞ Cu ＞ Ag。金属をイオン化傾向の小さい金属のイオンの水溶液に入れると、そちらの金属が析出する（<b>析出させたほうがイオン化傾向が大きい</b>）。水素よりイオン化傾向の大きい金属は、うすい塩酸と反応して H₂ を発生する。電池では、イオン化傾向の大きい金属が電子を放出して陽イオンとなって溶け出し（酸化）、<b>負極</b>になる。電子は導線を通って負極から正極へ流れ、電流の向きはその逆。2つの金属のイオン化傾向の差が大きいほど電圧は大きい。電圧は目安の値。析出量は、イオンがすべて反応するまで金属が十分にあるものとして計算している（原子量 Mg 24、Fe 56、Cu 64、Zn 65、Ag 108、Pb 207）。",
    );
    const anim = loop(root, (dt) => {
      st.t += dt;
      draw();
    });

    const nameOf = (k) => (hide() ? `金属 ${k}` : `${k}（${METALS[k].name}）`);
    const ionOf = (k) => (hide() ? `${k} のイオン` : METALS[k].ion);
    const metalColor = (k) => (hide() && !st.showReal ? "#a9b0b6" : METALS[real(k)].color);

    function plate(x, y, h, k, lab, worn = 0) {
      ctx.fillStyle = metalColor(k);
      ctx.fillRect(x + worn * 4, y, 28 - worn * 8, h);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + worn * 4, y, 28 - worn * 8, h);
      text(ctx, lab, x + 14, y - 8, { size: 14, align: "center", bold: true });
    }

    function bubbles(x, y0, n) {
      ctx.strokeStyle = COLORS.blue;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < n; i++) {
        const f = (st.t * 0.5 + i / n) % 1;
        ctx.beginPath();
        ctx.arc(x + ((i * 7) % 14) - 7, y0 - f * 130, 3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    function beaker(x, top, w, fill = COLORS.water) {
      ctx.fillStyle = fill;
      ctx.fillRect(x, top + 150, w, 170);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, top + 120, w, 200);
    }

    function drawCell(top) {
      const a = real(st.a),
        b = real(st.b);
      const { neg, volt } = cell(a, b);
      beaker(60, top, 300);
      text(ctx, "うすい硫酸", 210, top + 340, { size: 12, color: COLORS.muted, align: "center" });
      const xa = 100,
        xb = 290;
      plate(xa, top + 100, 190, st.a, "", neg === a ? Math.min(1, st.t / 20) : 0);
      plate(xb, top + 100, 190, st.b, "", neg === b && a !== b ? Math.min(1, st.t / 20) : 0);
      text(ctx, st.a, xa - 8, top + 116, { size: 15, align: "right", bold: true });
      text(ctx, st.b, xb + 36, top + 116, { size: 15, bold: true });
      const wy = top + 50;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(114, top + 100);
      ctx.lineTo(114, wy);
      ctx.lineTo(304, wy);
      ctx.lineTo(304, top + 100);
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(209, wy, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      text(ctx, "V", 209, wy, { size: 16, align: "center", base: "middle", bold: true });
      if (!neg) {
        text(ctx, "同じ金属どうしでは電流が流れない（電圧 0 V）", 390, top + 130, { size: 14, color: COLORS.red, bold: true });
        return;
      }
      const negK = neg === a ? st.a : st.b,
        posK = neg === a ? st.b : st.a;
      const fromX = neg === a ? 114 : 304,
        toX = neg === a ? 304 : 114;
      const span = Math.abs(toX - fromX);
      for (let i = 0; i < 6; i++) {
        const d = ((st.t * 0.4 + i / 6) % 1) * (100 + span);
        let x, y;
        if (d < 50) ((x = fromX), (y = top + 100 - d));
        else if (d < 50 + span) ((x = fromX + Math.sign(toX - fromX) * (d - 50)), (y = wy));
        else ((x = toX), (y = wy + (d - 50 - span)));
        if (Math.abs(x - 209) < 22 && y === wy) continue;
        ctx.fillStyle = COLORS.blue;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      arrow(ctx, fromX === 114 ? 150 : 268, wy - 16, fromX === 114 ? 268 : 150, wy - 16, { color: COLORS.blue });
      text(ctx, `電子 e⁻ の流れ：${negK} → ${posK}`, 209, wy - 28, { size: 12, color: COLORS.blue, align: "center", bold: true });
      const nx = neg === a ? xa : xb;
      for (let i = 0; i < 4; i++) {
        const f = (st.t * 0.3 + i / 4) % 1;
        text(ctx, hide() ? `${negK} のイオン` : METALS[neg].ion, nx + 34 + f * 40 * (neg === a ? 1 : -3.2), top + 190 + i * 24, {
          size: 12,
          color: COLORS.red,
        });
      }
      bubbles(neg === a ? xb + 14 - 26 : xa + 14 + 26, top + 300, 5);
      const x0 = 390;
      text(ctx, `負極：${nameOf(negK)}`, x0, top + 110, { size: 15, bold: true, color: COLORS.blue });
      text(ctx, `${negK} が電子を放出して溶け出す（酸化）`, x0, top + 134, { size: 13 });
      text(ctx, `正極：${nameOf(posK)}`, x0, top + 170, { size: 15, bold: true, color: COLORS.red });
      text(ctx, "2H⁺ ＋ 2e⁻ → H₂（電子を受け取る：還元）", x0, top + 194, { size: 13 });
      text(ctx, `電流の向き：導線の中を ${posK} → ${negK}（電子と逆）`, x0, top + 220, { size: 13 });
      text(ctx, `電圧の目安：約 ${volt.toFixed(2)} V`, x0, top + 258, { size: 15, bold: true });
      roundRect(ctx, x0, top + 270, 300, 14, 7);
      ctx.fillStyle = COLORS.grid;
      ctx.fill();
      roundRect(ctx, x0, top + 270, Math.min(300, volt * 100), 14, 7);
      ctx.fillStyle = COLORS.orange;
      ctx.fill();
      text(ctx, "イオン化傾向の差が大きいほど電圧が大きい", x0, top + 304, { size: 12, color: COLORS.muted });
    }

    function drawDip(top) {
      const m = real(st.a),
        n = real(st.b);
      const yes = displaces(m, n);
      const f = Math.min(1, st.t / 6);
      // Cu²⁺ の青色：Cu²⁺ が析出すればうすくなり、Cu が溶け出せば濃くなる
      let blue = 0;
      if (n === "Cu") blue = yes ? 0.5 - 0.42 * f : 0.5;
      else if (m === "Cu" && yes) blue = 0.45 * f;
      beaker(120, top, 180);
      if (blue > 0) {
        ctx.fillStyle = `rgba(60,130,220,${blue})`;
        ctx.fillRect(121, top + 150, 178, 169);
      }
      plate(196, top + 90, 200, st.a, `${st.a} 板`, yes ? 0.6 * f : 0);
      text(ctx, `${ionOf(st.b)} を含む水溶液`, 210, top + 342, { size: 12, color: COLORS.muted, align: "center" });
      if (yes) {
        ctx.fillStyle = hide() && !st.showReal ? "#5d6b63" : METALS[n].color;
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 1;
        for (let i = 0; i < Math.round(f * 30); i++) {
          const side = i % 2 ? -1 : 1;
          ctx.beginPath();
          ctx.arc(210 + side * (16 + ((i * 13) % 8)), top + 160 + ((i * 37) % 140), 3 + (i % 3), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      const x0 = 340;
      if (st.a === st.b) {
        text(ctx, "同じ金属のイオンなので変化しない", x0, top + 112, { size: 15, bold: true });
        return;
      }
      text(ctx, yes ? `${st.a} の表面に ${st.b} が析出する` : "変化しない", x0, top + 112, {
        size: 16,
        bold: true,
        color: yes ? COLORS.red : COLORS.muted,
      });
      if (yes) {
        if (hide()) text(ctx, `${st.a} が電子を放出して溶け出し、${st.b} のイオンが電子を受け取る`, x0, top + 140, { size: 13 });
        else {
          const g = gcd(METALS[m].z, METALS[n].z);
          const cm = METALS[n].z / g,
            cn = METALS[m].z / g;
          const k = (c) => (c > 1 ? String(c) : "");
          text(ctx, `${k(cm)}${m} ＋ ${k(cn)}${METALS[n].ion} → ${k(cm)}${METALS[m].ion} ＋ ${k(cn)}${n}`, x0, top + 140, { size: 14 });
          text(ctx, `${m}：電子を失う（酸化）　${METALS[n].ion}：電子を受け取る（還元）`, x0, top + 162, { size: 12, color: COLORS.muted });
        }
        text(ctx, `→ ${st.a} のほうがイオン化傾向が大きい（${st.a} ＞ ${st.b}）`, x0, top + 188, {
          size: 13,
          color: COLORS.green,
          bold: true,
        });
        if (!hide()) drawAmounts(m, n, x0, top + 220);
      } else {
        text(ctx, `${st.a} は ${st.b} のイオンに電子を与えず、溶け出さない`, x0, top + 140, { size: 13 });
        text(ctx, `→ ${st.b} のほうがイオン化傾向が大きい（${st.b} ＞ ${st.a}）`, x0, top + 166, {
          size: 13,
          color: COLORS.green,
          bold: true,
        });
      }
    }

    // 析出した量・溶けた量・板の質量の変化
    function drawAmounts(m, n, x0, y) {
      const r = dipAmounts(m, n, st.c, st.v);
      const fx = (x) => (x < 0.01 ? x.toFixed(4) : x.toFixed(3));
      text(ctx, `${METALS[n].ion}：${st.c.toFixed(2)} mol/L × ${(st.v / 1000).toFixed(3)} L ＝ ${fx(r.nIon)} mol`, x0, y, { size: 13 });
      text(ctx, `析出した ${n}：${fx(r.nIon)} mol × ${METALS[n].M} g/mol ＝ ${r.gain.toFixed(2)} g（増える）`, x0, y + 24, {
        size: 13,
        color: COLORS.red,
      });
      text(ctx, `溶けた ${m}：${fx(r.nDis)} mol × ${METALS[m].M} g/mol ＝ ${r.loss.toFixed(2)} g（減る）`, x0, y + 48, {
        size: 13,
        color: COLORS.blue,
      });
      const sign = r.diff >= 0 ? "＋" : "−";
      text(ctx, `板の質量の変化：${r.gain.toFixed(2)} − ${r.loss.toFixed(2)} ＝ ${sign}${Math.abs(r.diff).toFixed(2)} g`, x0, y + 80, {
        size: 15,
        bold: true,
      });
      const per = (METALS[n].M * METALS[m].z) / METALS[n].z - METALS[m].M;
      text(
        ctx,
        `${m} 1 mol が溶けると ${n} ${METALS[m].z / METALS[n].z} mol が析出：1 mol あたり ${per >= 0 ? "＋" : "−"}${Math.abs(per)} g`,
        x0,
        y + 104,
        {
          size: 12,
          color: COLORS.muted,
        },
      );
    }

    function drawAcid(top) {
      const m = real(st.a);
      const yes = aboveH(m);
      beaker(120, top, 180);
      plate(196, top + 90, 200, st.a, `${st.a} 板`);
      text(ctx, "うすい塩酸（H⁺ を含む）", 210, top + 342, { size: 12, color: COLORS.muted, align: "center" });
      if (yes) {
        bubbles(186, top + 310, 6);
        bubbles(236, top + 300, 6);
      }
      const x0 = 340;
      text(ctx, yes ? "気体（H₂）が発生する" : "変化しない", x0, top + 112, {
        size: 16,
        bold: true,
        color: yes ? COLORS.red : COLORS.muted,
      });
      if (yes) {
        text(ctx, hide() ? `${st.a} が溶け出し、2H⁺ ＋ 2e⁻ → H₂` : `${m} ＋ 2H⁺ → ${METALS[m].ion} ＋ H₂`, x0, top + 140, { size: 14 });
        text(ctx, `→ ${st.a} は水素よりイオン化傾向が大きい（${st.a} ＞ H₂）`, x0, top + 168, {
          size: 13,
          color: COLORS.green,
          bold: true,
        });
      } else {
        text(ctx, `${st.a} は H⁺ に電子を与えない`, x0, top + 140, { size: 13 });
        text(ctx, `→ ${st.a} は水素よりイオン化傾向が小さい（H₂ ＞ ${st.a}）`, x0, top + 168, {
          size: 13,
          color: COLORS.green,
          bold: true,
        });
      }
    }

    // 伏せたときの記録と、そこから決まる順
    function drawLog(y0) {
      const x0 = 14;
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - 18);
      ctx.lineTo(W - 14, y0 - 18);
      ctx.stroke();
      text(ctx, "これまでの実験からわかったこと", x0, y0, { size: 13, bold: true, color: COLORS.purple });
      const rel = [];
      const volts = [];
      for (const key of st.log) {
        const [mode, p, q] = key.split(":");
        if (mode === "dip") rel.push(displaces(hiddenSet[p], hiddenSet[q]) ? [p, q] : [q, p]);
        else if (mode === "acid") rel.push(aboveH(hiddenSet[p]) ? [p, "H₂"] : ["H₂", p]);
        else {
          const c = cell(hiddenSet[p], hiddenSet[q]);
          volts.push(`${p}と${q} 約${c.volt.toFixed(2)} V（負極 ${c.neg === hiddenSet[p] ? p : q}）`);
          rel.push(c.neg === hiddenSet[p] ? [p, q] : [q, p]);
        }
      }
      const facts = [...new Set(rel.map(([g, s]) => `${g} ＞ ${s}`))];
      text(ctx, facts.length ? `イオン化傾向：${facts.join("、")}` : "（実験を選ぶと、ここに記録される）", x0 + 230, y0, { size: 13 });
      if (volts.length) text(ctx, `電池の電圧：${volts.join("、")}`, x0, y0 + 24, { size: 12, color: COLORS.muted });
      // すべての金属の順が決まるか（関係をたどる）
      const greater = (g, s, seen = new Set([g])) =>
        rel.some(([x, y]) => x === g && (y === s || (!seen.has(y) && (seen.add(y), greater(y, s, seen)))));
      const items = [...new Set(rel.flat())];
      const sorted = [...items].sort((p, q) => (greater(p, q) ? -1 : greater(q, p) ? 1 : 0));
      let full = Object.keys(hiddenSet).every((k) => items.includes(k));
      for (let i = 0; i + 1 < sorted.length; i++) if (!greater(sorted[i], sorted[i + 1])) full = false;
      text(ctx, full ? `→ 順が決まる：${sorted.join(" ＞ ")}` : "→ まだすべての順は決まらない", x0, y0 + 50, {
        size: 15,
        bold: true,
        color: full ? COLORS.green : COLORS.muted,
      });
      if (st.showReal)
        text(
          ctx,
          `正体：${Object.entries(hiddenSet)
            .map(([k, v]) => `${k} ＝ ${v}（${METALS[v].name}）`)
            .join("、")}`,
          x0 + 360,
          y0 + 50,
          {
            size: 13,
            color: COLORS.red,
            bold: true,
          },
        );
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (pd.tag) text(ctx, pd.tag, 14, 22, { size: 13, bold: true, color: COLORS.purple });
      const top = 30;
      if (st.mode === "cell") drawCell(top);
      else if (st.mode === "dip") drawDip(top);
      else drawAcid(top);
      if (hide()) drawLog(402);
    }
    return { destroy: () => anim.stop() };
  },
};

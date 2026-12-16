// 溶解度曲線と再結晶：水に溶かした KNO₃（と少量の NaCl）を冷やすと、溶けきれない分が結晶になる
// 水の質量・溶かす量・はじめの温度・冷やした温度を変え、析出量とろ液に残る量を計算の道筋とともに見る。
import { createCanvas, controls, slider, note, loop, text, axes, plotLine, arrow, rng, COLORS } from "./lib.js";

// 水 100 g に溶ける質量（g）の目安。0〜80℃、10℃ ごと。
export const CURVES = {
  kno3: { label: "硝酸カリウム KNO₃", short: "KNO₃", color: COLORS.red, data: [13, 22, 32, 46, 64, 85, 109, 138, 169] },
  nacl: { label: "塩化ナトリウム NaCl", short: "NaCl", color: COLORS.blue, data: [35.7, 35.8, 35.9, 36.1, 36.3, 36.7, 37.1, 37.5, 38.0] },
};

// table：問題の表の値（{ kno3: { 60: 110 } } のように温度→溶解度）。あればその点を置きかえる
export function curveData(key, table) {
  const d = [...CURVES[key].data];
  for (const [T, v] of Object.entries((table && table[key]) || {})) d[Number(T) / 10] = v;
  return d;
}

export function solub(key, T, table) {
  const d = curveData(key, table);
  const i = Math.max(0, Math.min(7, Math.floor(T / 10)));
  return d[i] + ((d[i + 1] - d[i]) * (T - i * 10)) / 10;
}

// 水 w g に m g 溶かして T℃ にしたときに出てくる結晶（g）
export const crystals = (key, m, T, w = 100, table) => Math.max(0, m - (solub(key, T, table) * w) / 100);

const PRESET_DATA = {
  "separation-01": {
    tag: "授業用の問題の条件（60℃ の KNO₃ の飽和溶液 105 g ＝ 水 50 g ＋ KNO₃ 55 g、少量の NaCl。20℃ に冷やす）",
    w: 50,
    mK: 55,
    mN: 2,
    T1: 60,
    T2: 20,
    table: { kno3: { 60: 110, 20: 32 }, nacl: { 60: 37, 20: 36 } },
  },
  "separation-01-p": {
    tag: "問題演習の条件（水 50 g に KNO₃ 60 g と NaCl 5.0 g を 80℃ で溶かし、10℃ に冷やす）",
    w: 50,
    mK: 60,
    mN: 5,
    T1: 80,
    T2: 10,
    table: { kno3: { 80: 169, 10: 22 }, nacl: { 80: 38, 10: 36 } },
  },
};
export const PRESETS = Object.keys(PRESET_DATA);

const fmt = (x) => (Math.abs(x - Math.round(x)) < 0.05 ? x.toFixed(0) : x.toFixed(1));

export default {
  mount(root, { preset } = {}) {
    const pd = PRESET_DATA[preset] || {};
    const { ctx, W, H } = createCanvas(root, 760, 500, "溶解度曲線と再結晶");
    const st = { w: pd.w || 100, mK: pd.mK ?? 60, mN: pd.mN ?? 0, T1: pd.T1 ?? 60, T2: pd.T2 ?? 20 };
    const table = pd.table;
    const R = rng(3);
    const xs = Array.from({ length: 60 }, () => [R(), R()]);
    const ui = controls(root);
    slider(ui, { label: "水の質量", min: 10, max: 200, step: 5, value: st.w, format: (v) => `${v} g`, onInput: (v) => (st.w = v) });
    slider(ui, { label: "KNO₃ の質量", min: 0, max: 200, step: 1, value: st.mK, format: (v) => `${v} g`, onInput: (v) => (st.mK = v) });
    slider(ui, {
      label: "NaCl の質量",
      min: 0,
      max: 40,
      step: 0.5,
      value: st.mN,
      format: (v) => `${v.toFixed(1)} g`,
      onInput: (v) => (st.mN = v),
    });
    const ui2 = controls(root);
    slider(ui2, { label: "溶かした温度", min: 0, max: 80, value: st.T1, format: (v) => `${v} ℃`, onInput: (v) => (st.T1 = v) });
    slider(ui2, { label: "冷やした温度", min: 0, max: 80, value: st.T2, format: (v) => `${v} ℃`, onInput: (v) => (st.T2 = v) });
    note(
      root,
      "溶解度は、水 100 g に溶ける溶質の最大の質量（g）。水が 100 g でないときは、溶解度を<strong>水の質量に比例させて</strong>直す（水 50 g なら半分）。冷やしても水の質量は変わらないので、<strong>出てくる結晶 ＝ 溶けていた量 − 冷やした温度で溶けていられる量</strong>。グラフの点は、水 100 g あたりに直した量。KNO₃ は温度による溶解度の差が大きいので冷やすと多く出てくるが、NaCl は差が小さく、少量なら飽和に達しないので溶けたまま<strong>ろ液</strong>に残る（再結晶）。2つの物質は、互いの溶解度に影響しないものとしている。数値は目安（問題の条件で開いたときは、問題の表の値を使う）。",
    );
    const anim = loop(root, () => draw());

    function beaker(x, y, w, h, T, label, kC, nC) {
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(x, y + h * 0.2, w, h * 0.8);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      text(ctx, `${label}（${T} ℃）`, x + w / 2, y - 8, { size: 14, bold: true, align: "center" });
      // KNO₃ の結晶（白いひし形）と NaCl（灰色の四角）
      ctx.lineWidth = 1;
      const nK = Math.min(40, Math.round(kC / 1.5));
      for (let i = 0; i < nK; i++) {
        const [a, b] = xs[i];
        const px = x + 10 + a * (w - 20),
          py = y + h - 8 - b * 22;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = COLORS.red;
        ctx.beginPath();
        ctx.moveTo(px, py - 5);
        ctx.lineTo(px + 5, py);
        ctx.lineTo(px, py + 5);
        ctx.lineTo(px - 5, py);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      const nN = Math.min(20, Math.round(nC / 1.5));
      for (let i = 0; i < nN; i++) {
        const [a, b] = xs[40 + i];
        ctx.fillStyle = "#eef2f5";
        ctx.strokeStyle = COLORS.blue;
        ctx.fillRect(x + 10 + a * (w - 20) - 4, y + h - 10 - b * 18, 8, 8);
        ctx.strokeRect(x + 10 + a * (w - 20) - 4, y + h - 10 - b * 18, 8, 8);
      }
      const msgs = [];
      if (kC > 0) msgs.push(`結晶 KNO₃ ${fmt(kC)} g`);
      if (nC > 0) msgs.push(`結晶 NaCl ${nC.toFixed(1)} g`);
      if (!msgs.length) msgs.push("すべて溶けている");
      msgs.forEach((m, i) =>
        text(ctx, m, x + w / 2, y + h + 20 + i * 18, {
          size: 13,
          bold: true,
          align: "center",
          color: kC > 0 || nC > 0 ? COLORS.red : COLORS.green,
        }),
      );
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const { w, mK, mN, T1, T2 } = st;
      if (pd.tag) text(ctx, pd.tag, 14, 20, { size: 13, bold: true, color: COLORS.purple });
      const S1K = solub("kno3", T1, table),
        S2K = solub("kno3", T2, table),
        S1N = solub("nacl", T1, table),
        S2N = solub("nacl", T2, table);
      const c1K = crystals("kno3", mK, T1, w, table),
        c1N = crystals("nacl", mN, T1, w, table),
        c2K = crystals("kno3", mK, T2, w, table),
        c2N = crystals("nacl", mN, T2, w, table);
      // ビーカー
      beaker(30, 64, 140, 130, T1, "溶かしたとき", c1K, c1N);
      arrow(ctx, 186, 130, 226, 130, { color: COLORS.blue });
      text(ctx, "冷やす", 206, 120, { size: 12, align: "center", color: COLORS.blue });
      beaker(240, 64, 140, 130, T2, "冷やしたとき", c2K, c2N);

      // グラフ（水 100 g あたり）
      const box = { x: 460, y: 56, w: 270, h: 190 };
      const a = axes(ctx, box, {
        xMin: 0,
        xMax: 80,
        yMin: 0,
        yMax: 180,
        xLabel: "温度（℃）",
        yLabel: "水100gに溶ける質量（g）",
        xTicks: [0, 20, 40, 60, 80],
        yTicks: [0, 60, 120, 180],
      });
      for (const k of Object.keys(CURVES)) {
        const d = curveData(k, table);
        plotLine(
          ctx,
          d.map((v, i) => [i * 10, v]),
          a.px,
          a.py,
          { color: CURVES[k].color, width: 2.5 },
        );
        if (table && table[k])
          for (const [T, v] of Object.entries(table[k])) {
            ctx.strokeStyle = CURVES[k].color;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(a.px(Number(T)), a.py(v), 5, 0, Math.PI * 2);
            ctx.stroke();
          }
      }
      text(ctx, "KNO₃", a.px(62), a.py(150), { size: 12, color: COLORS.red, bold: true });
      text(ctx, "NaCl", a.px(66), a.py(50), { size: 12, color: COLORS.blue, bold: true });
      // 点：水 100 g あたりに直した量
      const yK = Math.min(180, (mK * 100) / w),
        yN = Math.min(180, (mN * 100) / w);
      for (const [y, col, S] of [
        [yK, COLORS.red, S2K],
        [yN, COLORS.blue, S2N],
      ]) {
        if (y <= 0) continue;
        ctx.strokeStyle = col;
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(a.px(T1), a.py(y));
        ctx.lineTo(a.px(T2), a.py(y));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = col;
        for (const T of [T1, T2]) {
          ctx.beginPath();
          ctx.arc(a.px(T), a.py(y), T === T2 ? 6 : 4, 0, Math.PI * 2);
          ctx.fill();
        }
        if (y > S) {
          ctx.strokeStyle = col;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(a.px(T2) + 8, a.py(y));
          ctx.lineTo(a.px(T2) + 8, a.py(S));
          ctx.stroke();
        }
      }
      text(ctx, `点：水 100 g あたりに直した量（× 100/${w}）`, box.x, box.y + box.h + 44, { size: 12, color: COLORS.muted });

      // 計算の道筋
      const x0 = 20;
      let y = 324;
      const line = (s, o = {}) => {
        text(ctx, s, x0, y, { size: 13, ...o });
        y += 22;
      };
      text(ctx, "計算の道筋", x0, y - 24, { size: 14, bold: true, color: COLORS.purple });
      const r = w / 100;
      const sat = Math.abs(mK - S1K * r) < 0.6 && mK > 0;
      line(
        `① ${T1}℃：水 ${w} g に溶ける KNO₃ ＝ ${fmt(S1K)} × ${w}/100 ＝ ${fmt(S1K * r)} g　→ KNO₃ ${mK} g は${c1K > 0 ? `溶けきれない（${fmt(c1K)} g 残る）` : sat ? "ちょうど溶ける（飽和）" : "すべて溶ける"}`,
      );
      if (sat)
        line(
          `　飽和溶液は 水 100 g ＋ KNO₃ ${fmt(S1K)} g ＝ ${fmt(100 + S1K)} g の割合 → ここでは 水 ${w} g ＋ KNO₃ ${mK} g ＝ ${fmt(w + mK)} g`,
          { color: COLORS.muted },
        );
      line(`② ${T2}℃：水 ${w} g に溶ける KNO₃ ＝ ${fmt(S2K)} × ${w}/100 ＝ ${fmt(S2K * r)} g`);
      line(`③ 出てくる KNO₃ の結晶 ＝ ${mK} − ${fmt(Math.min(mK, S2K * r))} ＝ ${fmt(c2K)} g`, { bold: true, color: COLORS.red });
      if (mN > 0) {
        line(
          `④ NaCl：${T2}℃ の水 ${w} g に ${fmt(S2N)} × ${w}/100 ＝ ${fmt(S2N * r)} g まで溶ける　→ ${mN.toFixed(1)} g は${c2N > 0 ? `${c2N.toFixed(1)} g が結晶になる` : "すべて溶けたまま"}`,
          { color: COLORS.blue },
        );
        line(`⑤ ろ過したろ液（${T2}℃）に溶けている量：KNO₃ ${fmt(Math.min(mK, S2K * r))} g、NaCl ${Math.min(mN, S2N * r).toFixed(1)} g`, {
          bold: true,
        });
      } else line("（NaCl の質量を増やすと、少量の不純物がどうなるかを確かめられる）", { color: COLORS.muted });
      text(
        ctx,
        `溶かしたときの溶液の質量：水 ${w} ＋ KNO₃ ${fmt(Math.min(mK, S1K * r))}${mN > 0 ? ` ＋ NaCl ${Math.min(mN, S1N * r).toFixed(1)}` : ""} ＝ ${fmt(w + Math.min(mK, S1K * r) + Math.min(mN, S1N * r))} g`,
        30,
        262,
        {
          size: 12,
          color: COLORS.muted,
        },
      );
    }
    return { destroy: () => anim.stop() };
  },
};

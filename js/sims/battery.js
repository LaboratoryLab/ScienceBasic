// 金属のイオン化傾向と電池：2種類の金属を電解液に入れて導線でつなぐ／金属を別の金属イオンの水溶液に入れる
import { createCanvas, controls, select, note, loop, text, arrow, roundRect, COLORS } from "./lib.js";

// イオン化傾向の大きい順。e は標準電極電位（V）の目安。
export const METALS = {
  Mg: { name: "マグネシウム", ion: "Mg²⁺", e: -2.37, color: "#b9c0c4" },
  Zn: { name: "亜鉛", ion: "Zn²⁺", e: -0.76, color: "#9aa7b0" },
  Fe: { name: "鉄", ion: "Fe²⁺", e: -0.44, color: "#7d7f86" },
  Pb: { name: "鉛", ion: "Pb²⁺", e: -0.13, color: "#6e7480" },
  Cu: { name: "銅", ion: "Cu²⁺", e: 0.34, color: "#c46a3a" },
  Ag: { name: "銀", ion: "Ag⁺", e: 0.8, color: "#d7dade" },
};
export const ORDER = Object.keys(METALS);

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

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "金属のイオン化傾向と電池");
    const ui = controls(root);
    const st = { mode: "cell", a: "Zn", b: "Cu", t: 0 };
    const opts = ORDER.map((k) => ({ value: k, label: `${k}（${METALS[k].name}）` }));
    select(ui, {
      label: "実験",
      value: st.mode,
      options: [
        { value: "cell", label: "電池をつくる" },
        { value: "dip", label: "金属をイオンの水溶液に入れる" },
      ],
      onChange: (v) => {
        st.mode = v;
        st.t = 0;
      },
    });
    select(ui, { label: "金属A", value: st.a, options: opts, onChange: (v) => ((st.a = v), (st.t = 0)) });
    select(ui, { label: "金属B（またはそのイオン）", value: st.b, options: opts, onChange: (v) => ((st.b = v), (st.t = 0)) });
    note(
      root,
      "イオン化傾向：Mg ＞ Zn ＞ Fe ＞ Pb ＞（H₂）＞ Cu ＞ Ag。電池では、イオン化傾向の大きい金属が電子を放出して陽イオンとなって溶け出し（酸化）、<b>負極</b>になる。電子は導線を通って正極へ流れる。2つの金属のイオン化傾向の差が大きいほど電圧は大きい。金属をイオン化傾向の小さい金属のイオンの水溶液に入れると、そちらの金属が析出する。電圧は目安の値。",
    );
    const anim = loop(root, (dt) => {
      st.t += dt;
      draw();
    });

    function plate(x, y, h, m, label, worn = 0) {
      ctx.fillStyle = METALS[m].color;
      ctx.fillRect(x + worn * 4, y, 28 - worn * 8, h);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + worn * 4, y, 28 - worn * 8, h);
      text(ctx, label, x + 14, y - 8, { size: 14, align: "center", bold: true });
    }

    function drawCell() {
      const { neg, pos, volt } = cell(st.a, st.b);
      // ビーカー
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(60, 150, 300, 170);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(60, 120, 300, 200);
      text(ctx, "電解液（うすい硫酸など）", 210, 345, { size: 12, color: COLORS.muted, align: "center" });
      const xa = 100,
        xb = 290;
      plate(xa, 100, 190, st.a, st.a, neg === st.a ? Math.min(1, st.t / 20) : 0);
      plate(xb, 100, 190, st.b, st.b, neg === st.b ? Math.min(1, st.t / 20) : 0);
      // 導線と電圧計
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(114, 100);
      ctx.lineTo(114, 50);
      ctx.lineTo(304, 50);
      ctx.lineTo(304, 100);
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(209, 50, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      text(ctx, "V", 209, 50, { size: 16, align: "center", base: "middle", bold: true });
      if (!neg) {
        text(ctx, "同じ金属どうしでは電流が流れない（電圧 0 V）", 380, 80, { size: 14, color: COLORS.red, bold: true });
        return;
      }
      // 電子の流れ
      const fromX = neg === st.a ? 114 : 304,
        toX = neg === st.a ? 304 : 114;
      for (let i = 0; i < 6; i++) {
        const f = (st.t * 0.4 + i / 6) % 1;
        let x, y;
        const path = 50 * 2 + Math.abs(toX - fromX);
        const d = f * path;
        if (d < 50) (x = fromX), (y = 100 - d);
        else if (d < 50 + Math.abs(toX - fromX)) (x = fromX + Math.sign(toX - fromX) * (d - 50)), (y = 50);
        else (x = toX), (y = 50 + (d - 50 - Math.abs(toX - fromX)));
        if (Math.abs(x - 209) < 22 && y === 50) continue;
        ctx.fillStyle = COLORS.blue;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      arrow(ctx, fromX === 114 ? 150 : 268, 32, fromX === 114 ? 268 : 150, 32, { color: COLORS.blue });
      text(ctx, "電子 e⁻ の流れ", 209, 22, { size: 12, color: COLORS.blue, align: "center" });
      // 溶け出すイオン
      const nx = neg === st.a ? xa : xb;
      for (let i = 0; i < 5; i++) {
        const f = (st.t * 0.3 + i / 5) % 1;
        text(ctx, METALS[neg].ion, nx + 34 + f * 50 * (neg === st.a ? 1 : -2.6), 200 + i * 20, { size: 12, color: COLORS.red });
      }
      // 結果
      const x0 = 400;
      text(ctx, `負極：${neg}（${METALS[neg].name}）`, x0, 140, { size: 15, bold: true, color: COLORS.blue });
      text(ctx, `${neg} → ${METALS[neg].ion} ＋ 電子（酸化）`, x0, 165, { size: 13 });
      text(ctx, `正極：${pos}（${METALS[pos].name}）`, x0, 205, { size: 15, bold: true, color: COLORS.red });
      text(ctx, "正極では電子を受け取る反応（還元）", x0, 230, { size: 13 });
      text(ctx, `電圧の目安：約 ${volt.toFixed(2)} V`, x0, 275, { size: 15, bold: true });
      const w = Math.min(280, volt * 90);
      roundRect(ctx, x0, 290, 280, 14, 7);
      ctx.fillStyle = COLORS.grid;
      ctx.fill();
      roundRect(ctx, x0, 290, w, 14, 7);
      ctx.fillStyle = COLORS.orange;
      ctx.fill();
    }

    function drawDip() {
      const m = st.a,
        n = st.b;
      const yes = displaces(m, n);
      const f = Math.min(1, st.t / 6);
      ctx.fillStyle = n === "Cu" ? `rgba(80,150,230,${0.5 - (yes ? 0.4 * f : 0)})` : COLORS.water;
      ctx.fillRect(120, 150, 180, 170);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(120, 120, 180, 200);
      plate(196, 90, 200, m, `${m} 板`);
      text(ctx, `${METALS[n].ion} を含む水溶液`, 210, 345, { size: 12, color: COLORS.muted, align: "center" });
      if (yes) {
        ctx.fillStyle = METALS[n].color;
        for (let i = 0; i < Math.round(f * 30); i++) {
          const y = 160 + ((i * 37) % 140);
          const side = i % 2 ? -1 : 1;
          ctx.beginPath();
          ctx.arc(210 + side * (16 + ((i * 13) % 8)), y, 3 + (i % 3), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const x0 = 380;
      if (m === n) {
        text(ctx, "同じ金属のイオンなので変化しない", x0, 150, { size: 15, bold: true });
        return;
      }
      text(ctx, yes ? `${n}（${METALS[n].name}）が析出する` : "変化しない", x0, 140, { size: 16, bold: true, color: yes ? COLORS.red : COLORS.muted });
      if (yes) {
        text(ctx, `${m} → ${METALS[m].ion} ＋ 電子`, x0, 180, { size: 13 });
        text(ctx, `${METALS[n].ion} ＋ 電子 → ${n}`, x0, 205, { size: 13 });
        text(ctx, `${m} のほうがイオン化傾向が大きい`, x0, 245, { size: 13, color: COLORS.green, bold: true });
      } else {
        text(ctx, `${m} のほうがイオン化傾向が小さいので、`, x0, 180, { size: 13 });
        text(ctx, `${m} は電子を放出せず溶け出さない`, x0, 205, { size: 13 });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      st.mode === "cell" ? drawCell() : drawDip();
    }
    return { destroy: () => anim.stop() };
  },
};

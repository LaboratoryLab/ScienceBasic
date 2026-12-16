// 生態系の物質循環とエネルギーの流れ
import { createCanvas, controls, select, note, loop, text, arrow, roundRect, COLORS } from "./lib.js";

export const NODES = {
  air: { label: "大気中の CO₂", x: 300, y: 30 },
  sun: { label: "太陽の光", x: 40, y: 30 },
  prod: { label: "生産者（植物）", x: 60, y: 160 },
  c1: { label: "一次消費者", x: 300, y: 160 },
  c2: { label: "二次消費者", x: 540, y: 160 },
  dead: { label: "遺体・排出物", x: 300, y: 290 },
  dec: { label: "分解者（菌類・細菌）", x: 540, y: 290 },
  heat: { label: "熱として宇宙へ", x: 540, y: 30 },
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
  ],
  energy: [
    ["sun", "prod", "光エネルギー → 化学エネルギー"],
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
// 各栄養段階に移るエネルギーの割合（モデル）
export const LEVELS = [
  { label: "生産者", v: 1000 },
  { label: "一次消費者", v: 100 },
  { label: "二次消費者", v: 10 },
];

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "生態系の中での炭素の循環とエネルギーの流れ");
    const ui = controls(root);
    const st = { mode: "carbon", t: 0 };
    select(ui, { label: "見るもの", value: st.mode, options: [{ value: "carbon", label: "炭素の循環" }, { value: "energy", label: "エネルギーの流れ" }], onChange: (v) => (st.mode = v) });
    note(
      root,
      "炭素は、光合成で生産者に取りこまれ、食物連鎖で消費者に移り、遺体や排出物は分解者に利用される。それぞれの呼吸で CO₂ として大気にもどるので、<strong>物質は循環する</strong>。エネルギーは光エネルギーとして生産者に入り、有機物の化学エネルギーとして移っていくが、各段階の呼吸で<strong>熱</strong>として出ていき、再び利用されることはない（<strong>循環しない</strong>）。右下の数値は、上の栄養段階ほどエネルギー量が少なくなることを示すモデル。",
    );
    const anim = loop(root, () => draw());

    const center = (k) => [NODES[k].x + 70, NODES[k].y + 22];

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const flows = FLOWS[st.mode];
      const used = new Set(flows.flat().filter((k) => NODES[k]));
      for (const [k, n] of Object.entries(NODES)) {
        if (!used.has(k)) continue;
        ctx.fillStyle = k === "heat" ? "#fde3e0" : k === "sun" ? "#fff2c2" : k === "air" ? "#e3ecf7" : "#eef6f1";
        roundRect(ctx, n.x, n.y, 140, 44, 8);
        ctx.fill();
        text(ctx, n.label, n.x + 70, n.y + 27, { size: 13, align: "center", bold: true });
      }
      flows.forEach(([a, b, lab], i) => {
        let [x1, y1] = center(a);
        let [x2, y2] = center(b);
        const back = flows.some(([c, d]) => c === b && d === a);
        const off = back ? (a < b ? -10 : 10) : 0;
        const len = Math.hypot(x2 - x1, y2 - y1);
        const ux = (x2 - x1) / len,
          uy = (y2 - y1) / len;
        x1 += ux * 40 - uy * off;
        y1 += uy * 26 + ux * off;
        x2 -= ux * 40 + uy * off;
        y2 -= uy * 26 - ux * off;
        const color = b === "heat" ? COLORS.red : st.mode === "carbon" ? (b === "air" ? COLORS.blue : COLORS.green) : COLORS.orange;
        arrow(ctx, x1, y1, x2, y2, { color, width: 2.2, head: 10 });
        if (lab) text(ctx, lab, (x1 + x2) / 2 + 6, (y1 + y2) / 2 - 4, { size: 12, color });
      });
      if (st.mode === "energy") {
        text(ctx, "各段階のエネルギー量（相対値）", 20, 360, { size: 12, color: COLORS.muted });
        LEVELS.forEach((l, i) => text(ctx, `${l.label} ${l.v}`, 20 + i * 140, 382, { size: 13, bold: true }));
      } else {
        text(ctx, "青：呼吸で大気へもどる　緑：有機物として移る", 20, 382, { size: 12, color: COLORS.muted });
      }
    }
    return { destroy: () => anim.stop() };
  },
};

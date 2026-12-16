// 細胞分画で取り出した細胞小器官と ATP の合成（呼吸・光合成）
import { createCanvas, controls, select, button, note, loop, text, axes, plotLine, roundRect, rng, COLORS } from "./lib.js";

export const SAMPLES = {
  cyto: { label: "細胞質基質（上澄み）だけ" },
  mito: { label: "ミトコンドリアだけ" },
  both: { label: "細胞質基質＋ミトコンドリア" },
  chloro: { label: "葉緑体だけ" },
};
export const SUBSTRATES = {
  glucose: { label: "グルコース" },
  pyruvate: { label: "ピルビン酸（グルコースが分解されてできる物質）" },
  none: { label: "何も加えない" },
};

// 1分あたりの ATP 合成量（相対値）と、気体の出入り（＋は放出、−は吸収）
export function rates(sample, sub, o2, light) {
  const r = { atp: 0, o2: 0, co2: 0, why: "" };
  if (sample === "chloro") {
    if (light) Object.assign(r, { atp: 8, o2: 6, co2: -6, why: "光のエネルギーで ATP がつくられ、水が分解されて O₂ が出る" });
    else r.why = "光がないので、光のエネルギーを使う反応が進まない";
    return r;
  }
  const glyco = (sample === "cyto" || sample === "both") && sub === "glucose";
  const mitoFuel = (sample === "mito" && sub === "pyruvate") || (sample === "both" && sub !== "none");
  if (glyco) Object.assign(r, { atp: 2, co2: o2 ? 0 : 1, why: "細胞質基質でグルコースが分解され、ATP が少しできる" });
  if (mitoFuel && o2) {
    Object.assign(r, { atp: r.atp + 12, o2: -6, co2: 6, why: "ミトコンドリアで有機物が O₂ を使って分解され、ATP が多くできる" });
  } else if (mitoFuel && !o2) {
    if (!glyco) r.why = "O₂ がないので、ミトコンドリアでの分解が進まない";
    else r.why += "（O₂ がないので、ミトコンドリアでは進まない）";
  } else if (sample === "mito" && sub === "glucose") {
    r.why = "グルコースは、細胞質基質で分解されてからでないとミトコンドリアで使われにくい";
  } else if (!glyco && !r.why) {
    r.why = sample === "cyto" ? "細胞質基質だけでは、ピルビン酸からほとんど ATP をつくれない" : "分解する有機物がない";
  }
  return r;
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "取り出した細胞小器官に物質を加えたときの、ATPと気体の変化");
    const ui = controls(root);
    const st = { sample: "both", sub: "glucose", o2: "yes", light: "dark", t: 0, prev: null };
    const R = rng(4);
    const dots = Array.from({ length: 40 }, () => ({ x: R(), y: R(), p: R() }));
    const keep = () => {
      st.prev = { pts: curve(), label: SAMPLES[st.sample].label };
      st.t = 0;
    };
    const cur = () => rates(st.sample, st.sub, st.o2 === "yes", st.light === "light");
    const curve = () => {
      const r = cur();
      return Array.from({ length: 21 }, (_, i) => [i / 2, Math.min(100, r.atp * (i / 2))]);
    };
    select(ui, { label: "試料", value: st.sample, options: Object.entries(SAMPLES).map(([value, s]) => ({ value, label: s.label })), onChange: (v) => (keep(), (st.sample = v)) });
    select(ui, { label: "加える物質", value: st.sub, options: Object.entries(SUBSTRATES).map(([value, s]) => ({ value, label: s.label })), onChange: (v) => (keep(), (st.sub = v)) });
    select(ui, { label: "酸素", value: st.o2, options: [{ value: "yes", label: "あり" }, { value: "no", label: "なし" }], onChange: (v) => (keep(), (st.o2 = v)) });
    select(ui, { label: "光", value: st.light, options: [{ value: "dark", label: "暗所" }, { value: "light", label: "光を当てる" }], onChange: (v) => (keep(), (st.light = v)) });
    button(ui, "はじめから", () => (st.t = 0), false);
    note(
      root,
      "細胞をすりつぶして遠心分離すると、核・葉緑体・ミトコンドリア・細胞質基質（上澄み）を分けて取り出せる（<strong>細胞分画法</strong>）。ミトコンドリアでは O₂ を使って有機物を分解し、多くの ATP をつくる（<strong>呼吸</strong>）。葉緑体では光のエネルギーで ATP をつくり、それを使って CO₂ から有機物を合成する（<strong>光合成</strong>）。グルコースはまず細胞質基質で分解される（くわしくは「生物」で学ぶ）。灰色の線は直前の条件。数値はしくみを示すためのモデル。",
    );

    const anim = loop(root, (dt) => {
      st.t = Math.min(10, st.t + dt * 1.2);
      dots.forEach((d) => (d.p = (d.p + dt * 0.25) % 1));
      draw();
    });

    function drawOrganelle(r) {
      const cx = 170,
        cy = 175;
      ctx.fillStyle = "#f3f7f5";
      roundRect(ctx, 20, 40, 300, 270, 12);
      ctx.fill();
      text(ctx, "試験管の中のようす", 30, 62, { size: 13, bold: true });
      if (st.sample === "chloro") {
        ctx.fillStyle = "#7fbf7a";
        ctx.beginPath();
        ctx.ellipse(cx, cy, 110, 60, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#3f8f4a";
        for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) ctx.fillRect(cx - 80 + i * 28, cy - 30 + j * 22, 18, 10);
        text(ctx, "葉緑体", cx, cy + 82, { size: 13, align: "center" });
        if (st.light === "light") {
          ctx.strokeStyle = COLORS.orange;
          ctx.lineWidth = 2;
          for (let i = 0; i < 5; i++) {
            ctx.beginPath();
            ctx.moveTo(cx - 90 + i * 45, 72);
            ctx.lineTo(cx - 80 + i * 45, 104);
            ctx.stroke();
          }
        }
      } else {
        if (st.sample !== "mito") {
          ctx.fillStyle = "rgba(240, 200, 120, 0.35)";
          roundRect(ctx, 40, 80, 260, 200, 10);
          ctx.fill();
          text(ctx, "細胞質基質", 50, 100, { size: 12, color: COLORS.muted });
        }
        if (st.sample !== "cyto") {
          ctx.fillStyle = "#e8a28a";
          ctx.beginPath();
          ctx.ellipse(cx, cy + 10, 95, 50, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#a8523b";
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = 0; i <= 8; i++) {
            const x = cx - 75 + i * 19;
            ctx.lineTo(x, cy + 10 + (i % 2 ? 30 : -30));
          }
          ctx.stroke();
          text(ctx, "ミトコンドリア", cx, cy + 82, { size: 13, align: "center" });
        }
      }
      // ATP の粒
      const n = Math.round((r.atp / 14) * dots.length);
      ctx.fillStyle = "#e0b416";
      dots.slice(0, n).forEach((d) => {
        ctx.beginPath();
        ctx.arc(40 + d.x * 260, 290 - d.p * 200, 4, 0, Math.PI * 2);
        ctx.fill();
      });
      text(ctx, "● ATP", 250, 300, { size: 12, color: "#9a7b0c" });
      // 気体
      const gas = (v, label, y) => {
        const s = v > 0 ? `${label} 放出` : v < 0 ? `${label} 吸収` : `${label} 変化なし`;
        text(ctx, s, 30, y, { size: 13, color: v > 0 ? COLORS.blue : v < 0 ? COLORS.red : COLORS.muted });
      };
      gas(r.o2, "O₂", 335);
      gas(r.co2, "CO₂", 355);
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const r = cur();
      drawOrganelle(r);
      const box = { x: 390, y: 60, w: 300, h: 220 };
      const { px, py } = axes(ctx, box, { xMin: 0, xMax: 10, yMin: 0, yMax: 100, xLabel: "時間（分）", yLabel: "できたATPの量（相対値）", xTicks: [0, 2, 4, 6, 8, 10], yTicks: [0, 50, 100] });
      if (st.prev) plotLine(ctx, st.prev.pts, px, py, { color: "#b5c0ba", width: 2 });
      plotLine(ctx, curve().filter(([x]) => x <= st.t), px, py, { color: COLORS.orange });
      text(ctx, r.why, 20, 385, { size: 12, color: COLORS.ink });
    }
    return { destroy: () => anim.stop() };
  },
};

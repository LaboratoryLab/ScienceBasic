// 酵素がつくる代謝の経路：どの酵素がはたらかないと、何がたまり、何を加えると育つか
import { createCanvas, controls, select, button, note, loop, text, arrow, roundRect, COLORS } from "./lib.js";

export const STEPS = ["物質A", "物質B", "物質C", "物質D（生育に必要）"];
export const STRAINS = {
  wild: { label: "野生株（酵素1〜3がすべてはたらく）", broken: 0 },
  m1: { label: "変異株1（酵素1がはたらかない）", broken: 1 },
  m2: { label: "変異株2（酵素2がはたらかない）", broken: 2 },
  m3: { label: "変異株3（酵素3がはたらかない）", broken: 3 },
};
export const ADDS = { none: "何も加えない", B: "物質Bを加える", C: "物質Cを加える", D: "物質Dを加える" };

// 物質を加えた位置（A=0, B=1, C=2, D=3）から先に進めるか
export function result(strain, add) {
  const broken = STRAINS[strain].broken;
  const start = { none: 0, B: 1, C: 2, D: 3 }[add];
  const grows = broken === 0 || start >= broken;
  const piles = !grows || (broken && start < broken) ? STEPS[broken - 1] : null;
  return { grows, piles: broken ? piles : null, start };
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 340, "代謝の経路と、変異株に物質を加えたときの生育");
    const ui = controls(root);
    const st = { strain: "m2", add: "none", t: 0 };
    select(ui, { label: "菌株", value: st.strain, options: Object.entries(STRAINS).map(([value, s]) => ({ value, label: s.label })), onChange: (v) => ((st.strain = v), (st.t = 0)) });
    select(ui, { label: "最少培地に", value: st.add, options: Object.entries(ADDS).map(([value, label]) => ({ value, label })), onChange: (v) => ((st.add = v), (st.t = 0)) });
    button(ui, "はじめから", () => (st.t = 0), false);
    note(
      root,
      "細胞内の化学反応（<strong>代謝</strong>）は、それぞれ別の酵素が順に進める。ある酵素の遺伝子がはたらかないと、その酵素の反応の手前の物質がたまり、先の物質がつくれなくなる。経路の途中の物質を外から加えると、こわれた酵素より<strong>後ろ</strong>の物質であれば、そこから先は進むので生育できる。どの物質を加えたら育つかを調べると、こわれた酵素の位置がわかる。",
    );
    const anim = loop(root, (dt) => {
      st.t = Math.min(6, st.t + dt);
      draw();
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const r = result(st.strain, st.add);
      const broken = STRAINS[st.strain].broken;
      const xs = [20, 190, 360, 530];
      const y = 80;
      const reach = Math.min(3, Math.floor(st.t)); // 時間とともに進む段階
      STEPS.forEach((s, i) => {
        const made = i >= r.start && (broken === 0 || i < broken || r.start >= broken) && i - r.start <= reach;
        ctx.fillStyle = made ? (i === 3 ? "#cdeccf" : "#fff4d6") : "#eef1ef";
        roundRect(ctx, xs[i], y, 150, 50, 8);
        ctx.fill();
        ctx.strokeStyle = made ? COLORS.ink : COLORS.line;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        text(ctx, s, xs[i] + 75, y + 30, { size: 13, align: "center", color: made ? COLORS.ink : COLORS.muted, bold: i === r.start });
        if (i < 3) {
          const bad = broken === i + 1;
          arrow(ctx, xs[i] + 150, y + 25, xs[i + 1], y + 25, { color: bad ? COLORS.red : COLORS.green });
          text(ctx, `酵素${i + 1}`, xs[i] + 160, y - 6, { size: 12, color: bad ? COLORS.red : COLORS.green });
          if (bad) text(ctx, "×", xs[i] + 158, y + 34, { size: 22, color: COLORS.red, bold: true });
        }
      });
      if (r.start > 0) text(ctx, "↑ 加えた物質", xs[r.start] + 75, y + 76, { size: 12, color: COLORS.purple, align: "center" });
      if (st.t > 4) {
        text(ctx, r.grows ? "物質Dができるので生育できる" : "物質Dができないので生育できない", 20, 230, { size: 16, bold: true, color: r.grows ? COLORS.green : COLORS.red });
        if (r.piles && !r.grows) text(ctx, `${r.piles}がたまる（酵素${broken}の反応が進まない）`, 20, 262, { size: 14 });
        if (r.grows && broken && r.start >= broken) text(ctx, `加えた物質は酵素${broken}より後ろなので、そこから先へ進める`, 20, 262, { size: 14 });
      }
    }
    return { destroy: () => anim.stop() };
  },
};

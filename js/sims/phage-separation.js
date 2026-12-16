// ハーシーとチェイスの実験のうち、撹拌と遠心分離の場面を続けて見せる
import { createCanvas, controls, select, button, note, loop, text, COLORS } from "./lib.js";
import { RESULT, SEPARATION_STEPS, phageArt } from "./phage.js";

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "撹拌で殻が大腸菌から外れ、遠心分離で大腸菌が沈殿し殻が上澄みに残る様子");
    const ui = controls(root);
    const st = { label: "N", t: 0, time: 0 };
    select(ui, {
      label: "標識",
      options: Object.entries(RESULT).map(([value, o]) => ({ value, label: o.label })),
      onChange: (v) => (st.label = v),
    });
    button(ui, "はじめから", () => (st.time = 0), false);
    note(
      root,
      "撹拌は、大腸菌の表面に付いたファージの殻を外すための操作。遠心分離では、重い大腸菌（中に入ったDNAを含む）が沈殿し、軽い殻（タンパク質）が上澄みに残る。標識を切り替えると、赤い部分（放射能）が上澄みと沈殿のどちらに行くかがわかる。",
    );

    const art = phageArt(ctx, st);
    const [STIR, SPIN] = SEPARATION_STEPS;
    const GAP = 0.6; // 撹拌のあとの間（秒）

    const anim = loop(root, (dt) => {
      st.time += dt;
      draw();
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const stirEnd = STIR.dur + GAP;
      const inSpin = st.time >= stirEnd;
      const stp = inSpin ? SPIN : STIR;
      if (!inSpin) {
        st.t = Math.min(1, st.time / STIR.dur);
        art.stirScene(st.t);
      } else {
        st.t = Math.min(1, (st.time - stirEnd) / SPIN.dur);
        art.centrifugeScene(st.t);
      }
      const x = 450;
      text(ctx, stp.title, x, 44, { size: 16, bold: true, color: COLORS.green });
      stp.lines.forEach((l, k) => text(ctx, l, x, 76 + k * 22, { size: 13 }));
      // 進み具合
      ["1 撹拌", "2 遠心分離"].forEach((s, k) => {
        const on = (k === 1) === inSpin;
        text(ctx, s, x + k * 90, 300, { size: 13, bold: on, color: on ? COLORS.green : COLORS.muted });
      });
      text(ctx, "→", x + 62, 300, { size: 13, color: COLORS.muted });
    }
    draw();
    return { destroy: () => anim.stop() };
  },
};

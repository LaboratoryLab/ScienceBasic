// ハーシーとチェイスの実験のうち、撹拌と遠心分離の場面を続けて見せる
import { createCanvas, controls, select, button, note, loop, text, COLORS } from "./lib.js";
import { RESULT, SEPARATION_STEPS, NOSTIR_STEPS, NOSTIR_RESULT, resultFor, phageArt } from "./phage.js";

// 問題データの simPresets で選べる名前（問題演習の表の割合で開く）
export const PRESETS = ["phage-01-p"];

export default {
  mount(root, { preset } = {}) {
    const RES = resultFor(preset);
    const { ctx, W, H } = createCanvas(
      root,
      720,
      380,
      "撹拌で殻が大腸菌から外れ、遠心分離で大腸菌が沈殿し殻が上澄みに残る様子。撹拌しないと殻も沈む",
    );
    const ui = controls(root);
    const st = { label: "N", t: 0, time: 0, stir: true };
    select(ui, {
      label: "標識",
      options: Object.entries(RESULT).map(([value, o]) => ({ value, label: o.label })),
      onChange: (v) => ((st.label = v), (st.time = 0)),
    });
    select(ui, {
      label: "撹拌",
      options: [
        { value: "yes", label: "する" },
        { value: "no", label: "しない" },
      ],
      onChange: (v) => ((st.stir = v === "yes"), (st.time = 0)),
    });
    button(ui, "はじめから", () => (st.time = 0), false);
    note(
      root,
      "撹拌は、大腸菌の表面に付いたファージの殻を外すための操作。遠心分離では、重い大腸菌（中に入ったDNAを含む）が沈殿し、軽い殻（タンパク質）が上澄みに残る。標識を切り替えると、赤い部分（放射能）が上澄みと沈殿のどちらに行くかがわかる。「撹拌：しない」にすると、殻が大腸菌に付いたまま沈むので、³⁵S も沈殿から検出される。放射能の割合は説明用の目安。",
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
      const stirDur = st.stir ? STIR.dur : 2;
      const stirEnd = stirDur + GAP;
      const inSpin = st.time >= stirEnd;
      const steps = st.stir ? [STIR, SPIN] : NOSTIR_STEPS;
      const stp = inSpin ? steps[1] : steps[0];
      if (!inSpin) {
        st.t = Math.min(1, st.time / stirDur);
        art.stirScene(st.t);
      } else {
        st.t = Math.min(1, (st.time - stirEnd) / SPIN.dur);
        art.centrifugeScene(st.t);
      }
      const x = 450;
      text(ctx, stp.title, x, 44, { size: 16, bold: true, color: COLORS.green });
      stp.lines.forEach((l, k) => text(ctx, l, x, 76 + k * 22, { size: 13 }));
      // 進み具合
      [st.stir ? "1 撹拌" : "1 撹拌しない", "2 遠心分離"].forEach((s, k) => {
        const on = (k === 1) === inSpin;
        text(ctx, s, x + k * (st.stir ? 90 : 122), 300, { size: 13, bold: on, color: on ? COLORS.green : COLORS.muted });
      });
      text(ctx, "→", x + (st.stir ? 62 : 98), 300, { size: 13, color: COLORS.muted });
      if (RES !== RESULT) text(ctx, "問題演習の表の割合", 710, 20, { size: 12, align: "right", bold: true, color: COLORS.blue });
      // 測定の結果（遠心分離が終わったら）
      if (inSpin && st.t > 0.85 && st.label !== "N") {
        const r = st.stir ? RES[st.label] : NOSTIR_RESULT[st.label];
        const name = st.label === "P" ? "³²P" : "³⁵S";
        text(ctx, `放射能（${name}）：上澄み ${r.sup}％・沈殿 ${r.pellet}％`, x, 334, { size: 14, bold: true, color: COLORS.red });
        text(ctx, r.pellet > r.sup ? "→ 大部分が沈殿から検出される" : "→ 大部分が上澄みから検出される", x, 356, { size: 13 });
      } else if (inSpin && st.t > 0.85) text(ctx, "標識なし：放射能は検出されない", x, 334, { size: 13, color: COLORS.muted });
    }
    draw();
    return { destroy: () => anim.stop() };
  },
};

// 肺炎球菌の形質転換：S型菌の抽出液を酵素で処理してから R型菌に加える
import { createCanvas, controls, select, button, note, loop, text, arrow, roundRect, rng, COLORS } from "./lib.js";

export const TREATS = {
  none: { label: "処理しない", left: ["DNA", "RNA", "タンパク質"] },
  protease: { label: "タンパク質分解酵素", left: ["DNA", "RNA"] },
  rnase: { label: "RNA分解酵素", left: ["DNA", "タンパク質"] },
  dnase: { label: "DNA分解酵素", left: ["RNA", "タンパク質"] },
  heatR: { label: "（対照）抽出液を加えない", left: [] },
};
export const transforms = (treat) => TREATS[treat].left.includes("DNA");

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "S型菌の抽出液を処理してR型菌と混ぜ、培養したときのコロニー");
    const ui = controls(root);
    const st = { treat: "none", t: 0 };
    select(ui, { label: "抽出液の処理", value: st.treat, options: Object.entries(TREATS).map(([value, t]) => ({ value, label: t.label })), onChange: (v) => ((st.treat = v), (st.t = 0)) });
    button(ui, "はじめから", () => (st.t = 0), false);
    note(
      root,
      "加熱して殺したS型菌（病原性あり、さやあり）をすりつぶした抽出液を、生きたR型菌（病原性なし、さやなし）に加えて培養すると、一部のR型菌がS型菌に変わる（<strong>形質転換</strong>）。抽出液をDNA分解酵素で処理したときだけ形質転換が起こらないので、形質転換を起こす物質はDNAだとわかる。S型菌に変わった菌が増えるとき、その性質は子孫に受け継がれる。",
    );
    const anim = loop(root, (dt) => {
      st.t = Math.min(8, st.t + dt);
      draw();
    });

    function tube(x, label, fill, contents) {
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      roundRect(ctx, x, 70, 44, 120, 14);
      ctx.stroke();
      ctx.fillStyle = fill;
      roundRect(ctx, x + 3, 120, 38, 67, 12);
      ctx.fill();
      text(ctx, label, x + 22, 214, { size: 12, align: "center" });
      contents.forEach((c, i) => text(ctx, c, x + 22, 234 + i * 16, { size: 12, align: "center", color: COLORS.muted }));
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const tr = TREATS[st.treat];
      const show = (s) => st.t >= s;
      text(ctx, "実験の流れ", 20, 30, { size: 13, bold: true });
      if (st.treat !== "heatR") {
        tube(30, "加熱殺菌した", "#d9c7a5", ["S型菌の抽出液"]);
        if (show(1)) {
          arrow(ctx, 82, 130, 140, 130, { color: COLORS.muted });
          text(ctx, tr.label, 111, 112, { size: 12, align: "center", color: COLORS.purple });
          tube(150, "処理後に残る物質", "#e9dcc0", tr.left.length ? tr.left : ["なし"]);
        }
        if (show(2)) arrow(ctx, 202, 130, 260, 130, { color: COLORS.muted });
      }
      if (show(2)) tube(270, "生きたR型菌と混ぜる", "#cfe3f1", ["培養する"]);
      if (show(3)) arrow(ctx, 322, 130, 380, 130, { color: COLORS.muted });
      // 培地
      if (show(3.5)) {
        const cx = 530,
          cy = 170;
        ctx.fillStyle = "#f4ecd8";
        ctx.beginPath();
        ctx.arc(cx, cy, 120, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = COLORS.ink;
        ctx.stroke();
        const R = rng(7);
        const grow = Math.min(1, (st.t - 3.5) / 2);
        const sOk = transforms(st.treat);
        for (let i = 0; i < 46; i++) {
          const a = R() * Math.PI * 2,
            r = Math.sqrt(R()) * 100;
          const isS = sOk && i % 9 === 0;
          const x = cx + Math.cos(a) * r,
            y = cy + Math.sin(a) * r;
          ctx.fillStyle = isS ? "#f6f6f6" : "#c9b98f";
          ctx.strokeStyle = isS ? "#8a8a8a" : "#9c8a5c";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x, y, (isS ? 9 : 5) * grow, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        text(ctx, "培養後の寒天培地", cx, 318, { size: 13, align: "center" });
      }
      if (show(6)) {
        const ok = transforms(st.treat);
        text(ctx, ok ? "R型菌のコロニーに混じって、S型菌の大きくなめらかなコロニーが現れた" : "R型菌のコロニー（小さくざらざら）だけで、S型菌は現れなかった", 20, 360, {
          size: 13,
          bold: true,
          color: ok ? COLORS.red : COLORS.blue,
        });
        text(ctx, ok ? "→ 残っていた物質の中にDNAがあり、R型菌がS型菌に形質転換した" : "→ DNAがない（分解された）ので形質転換が起こらなかった", 20, 384, { size: 13 });
      }
    }
    return { destroy: () => anim.stop() };
  },
};

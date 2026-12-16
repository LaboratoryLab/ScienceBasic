// 血液凝固：傷口で血小板とフィブリンが血ぺいをつくる／試験管に取った血液の変化
import { createCanvas, controls, select, button, note, loop, text, roundRect, rng, COLORS } from "./lib.js";

export const TUBES = {
  normal: { label: "そのまま静かに置く", clot: true, speed: 1, top: "血清", why: "フィブリンが血球をからめて血ぺいができ、上に淡黄色の血清が分かれる" },
  citrate: { label: "クエン酸ナトリウムを加える", clot: false, speed: 0, top: "血しょう", why: "血液凝固に必要な Ca²⁺ が取り除かれるので固まらない。血球が沈み、上は血しょう" },
  cold: { label: "氷水で冷やしておく", clot: true, speed: 0.35, top: "血清", why: "凝固にかかわる酵素のはたらきが低温で弱まり、固まるのが遅くなる" },
  stir: { label: "ガラス棒でかき混ぜる", clot: false, speed: 0, top: "血清", why: "できたフィブリンが棒に巻きついて取り除かれるので、血ぺいはできない" },
};
export const WOUND_STEPS = ["血管が傷つき、血液が流れ出る", "血小板が傷口に集まって、すき間をふさぐ", "血しょう中の凝固因子がはたらき、繊維状のフィブリンができる", "フィブリンが赤血球などをからめて血ぺいができ、出血が止まる", "血管が修復されると、血ぺいは溶かされて取り除かれる（線溶）"];

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "傷口で血液が固まる過程と、試験管に取った血液の変化");
    const ui = controls(root);
    const st = { mode: "wound", tube: "normal", t: 0 };
    select(ui, { label: "見るもの", value: st.mode, options: [{ value: "wound", label: "傷口で血液が固まるまで" }, { value: "tube", label: "試験管に取った血液" }], onChange: (v) => ((st.mode = v), (st.t = 0)) });
    select(ui, { label: "試験管の血液を", value: st.tube, options: Object.entries(TUBES).map(([value, t]) => ({ value, label: t.label })), onChange: (v) => ((st.tube = v), (st.t = 0)) });
    button(ui, "はじめから", () => (st.t = 0), false);
    note(
      root,
      "出血すると、まず<strong>血小板</strong>が傷口に集まり、続いて血しょう中の凝固因子（Ca²⁺ も必要）のはたらきでタンパク質の<strong>フィブリン</strong>ができる。フィブリンは血球をからめて<strong>血ぺい</strong>になる。採血した血液を静かに置くと、血ぺいと淡黄色の<strong>血清</strong>に分かれる。「試験管の血液を」の選択は、「見るもの」で試験管を選んだときに使う。",
    );
    const R = rng(11);
    const cells = Array.from({ length: 70 }, () => ({ x: R(), y: R(), plt: R() < 0.25, ph: R() * 6 }));
    const anim = loop(root, (dt) => {
      st.t = Math.min(12, st.t + dt);
      draw();
    });

    function wound() {
      const step = Math.min(4, Math.floor(st.t / 2.2));
      ctx.fillStyle = "#f6d5cf";
      ctx.fillRect(40, 70, 640, 70);
      ctx.fillRect(40, 220, 640, 70);
      ctx.fillStyle = "#fbeeee";
      ctx.fillRect(40, 140, 640, 80);
      // 傷口
      const healed = step >= 4;
      if (!healed) {
        ctx.fillStyle = "#fff";
        ctx.fillRect(330, 220, 60, 70);
      }
      text(ctx, "血管の壁", 50, 92, { size: 12, color: COLORS.muted });
      text(ctx, "血管の中", 50, 160, { size: 12, color: COLORS.muted });
      cells.forEach((c, i) => {
        let x = 40 + ((c.x + st.t * 0.03) % 1) * 640;
        let y = 150 + c.y * 60;
        if (step >= 1 && c.plt) {
          const k = Math.min(1, (st.t - 2.2) / 1.5);
          x += (360 - x) * k * 0.9;
          y += (225 - y) * k * 0.9;
        }
        if (step >= 3 && !c.plt && i % 3 === 0 && !healed) {
          const k = Math.min(1, (st.t - 6.6) / 1.5);
          x += (360 - x) * k * 0.85;
          y += (240 - y) * k * 0.85;
        }
        if (step === 0 && !c.plt && i % 5 === 0) y += Math.min(1, st.t / 2) * 60;
        ctx.fillStyle = c.plt ? "#e8c35a" : COLORS.red;
        ctx.beginPath();
        if (c.plt) ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        else ctx.ellipse(x, y, 7, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      if (step >= 2 && !healed) {
        ctx.strokeStyle = "#8a6d3b";
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 9; i++) {
          ctx.beginPath();
          ctx.moveTo(325 + i * 8, 212);
          ctx.lineTo(395 - i * 6, 280);
          ctx.stroke();
        }
      }
      text(ctx, `段階${step + 1}：${WOUND_STEPS[step]}`, 40, 330, { size: 14, bold: true });
      text(ctx, "● 赤血球　● 血小板（黄）　／ 茶色の線：フィブリン", 40, 356, { size: 12, color: COLORS.muted });
    }

    function tube() {
      const tb = TUBES[st.tube];
      const x = 150,
        y = 60,
        w = 90,
        h = 260;
      const k = tb.clot ? Math.min(1, (st.t * tb.speed) / 8) : Math.min(1, st.t / 10);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      roundRect(ctx, x, y, w, h, 20);
      ctx.stroke();
      const level = y + 40;
      if (tb.clot) {
        const clotTop = level + k * 110;
        ctx.fillStyle = "#f2e2a6";
        ctx.fillRect(x + 3, level, w - 6, clotTop - level);
        ctx.fillStyle = "#8c1f1f";
        roundRect(ctx, x + 6 + k * 6, clotTop, w - 12 - k * 12, y + h - clotTop - 6, 16);
        ctx.fill();
        if (k > 0.3) text(ctx, "血清", x + w + 16, level + 30, { size: 14 });
        text(ctx, k > 0.3 ? "血ぺい" : "血液", x + w + 16, y + h - 60, { size: 14 });
      } else {
        const sink = level + 60 + (1 - k) * 0;
        ctx.fillStyle = "#f2e2a6";
        ctx.fillRect(x + 3, level, w - 6, (y + h - level) * 0.45 * k);
        ctx.fillStyle = "#b02a2a";
        const top = level + (y + h - level) * 0.45 * k;
        roundRect(ctx, x + 3, top, w - 6, y + h - top - 4, 16);
        ctx.fill();
        if (k > 0.3) text(ctx, tb.top, x + w + 16, sink, { size: 14 });
        text(ctx, k > 0.3 ? "沈んだ血球" : "血液", x + w + 16, y + h - 40, { size: 14 });
        if (st.tube === "stir") {
          ctx.strokeStyle = COLORS.muted;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(x + w / 2 + Math.sin(st.t * 3) * 20, y - 30);
          ctx.lineTo(x + w / 2 + Math.sin(st.t * 3) * 10, y + h - 40);
          ctx.stroke();
        }
      }
      text(ctx, tb.label, 380, 120, { size: 15, bold: true });
      const words = tb.why.match(/.{1,22}/g);
      words.forEach((s, i) => text(ctx, s, 380, 160 + i * 24, { size: 14 }));
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "wound") wound();
      else tube();
    }
    return { destroy: () => anim.stop() };
  },
};

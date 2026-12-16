// 血液凝固：傷口で血小板とフィブリンが血ぺいをつくる／試験管に取った血液の変化
import { createCanvas, controls, select, button, note, loop, text, roundRect, rng, COLORS } from "./lib.js";

// kind：clot 固まる／settle 固まらず血球が沈む／centri 遠心分離で3層／gel 液全体がゼリー状に固まる／liquid 液のまま
// 中身：血球・フィブリノーゲン（フィブリンのもと）・Ca²⁺ がどうなっているか
export const TUBES = {
  normal: {
    label: "そのまま静かに置く",
    kind: "clot",
    speed: 1,
    top: "血清",
    why: "フィブリンが血球をからめて血ぺいができ、上に淡黄色の血清が分かれる",
    has: ["あり → 血ぺいに", "フィブリンに変わる", "はたらく"],
  },
  citrate: {
    label: "クエン酸ナトリウムを加える",
    kind: "settle",
    top: "血しょう",
    why: "血液凝固に必要な Ca²⁺ がはたらかなくなるので固まらない。血球が沈み、上は血しょう",
    has: ["沈む", "残っている", "はたらかない"],
  },
  stir: {
    label: "ガラス棒でかき混ぜる",
    kind: "settle",
    rod: true,
    top: "血清",
    why: "できたフィブリンが棒に巻きついて取り除かれるので、血ぺいはできない。血球が沈み、上は血清",
    has: ["沈む", "棒に巻きついて除かれた", "はたらく"],
  },
  cold: {
    label: "氷水で冷やしておく",
    kind: "clot",
    speed: 0.35,
    top: "血清",
    why: "凝固にかかわる酵素のはたらきが低温で弱まり、固まるのが遅くなる",
    has: ["あり → 血ぺいに", "ゆっくりフィブリンに", "はたらく"],
  },
  centri: {
    label: "クエン酸ナトリウムを加えて遠心分離",
    kind: "centri",
    why: "重い有形成分が沈む。いちばん下は赤血球（有形成分の大部分）、その上に白血球と血小板のごく薄い層、上は血しょう",
    has: ["下に沈む", "残っている", "はたらかない"],
  },
  plasmaCa: {
    label: "遠心分離した上の血しょう ＋ CaCl₂（37℃）",
    kind: "gel",
    why: "血しょうにはフィブリノーゲンが残っているので、Ca²⁺ を加えなおすとフィブリンができ、液全体が半透明のゼリー状に固まる。血球はないので赤くない",
    has: ["なし（除いた）", "フィブリンに変わる", "加えなおした"],
  },
  serumCa: {
    label: "固まったあとの上澄み（血清）＋ CaCl₂（37℃）",
    kind: "liquid",
    why: "血清では、フィブリノーゲンがすでに使われてなくなっているので、Ca²⁺ を加えても固まらない",
    has: ["なし", "ほとんどない（使われた）", "加えた"],
  },
};
export const WOUND_STEPS = [
  "血管が傷つき、血液が流れ出る",
  "血小板が傷口に集まって、すき間をふさぐ",
  "血しょう中のフィブリノーゲンが、凝固因子と Ca²⁺ のはたらきで繊維状のフィブリンになる",
  "フィブリンが赤血球などをからめて血ぺいができ、出血が止まる",
  "血管が修復されると、血ぺいは溶かされて取り除かれる（線溶）",
];

// 問題の試験管・操作の名前
const SETS = {
  "blood-clot-01": { title: "授業用の問題", names: { normal: "試験管A", citrate: "試験管B", stir: "試験管C" } },
  "blood-clot-01-p": { title: "問題演習", names: { centri: "操作1", plasmaCa: "操作2", serumCa: "操作3" } },
};
export const PRESETS = Object.keys(SETS);

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "傷口で血液が固まる過程と、試験管に取った血液の変化");
    const ui = controls(root);
    const set = SETS[preset];
    const names = set ? set.names : {};
    const order = [...Object.keys(names), ...Object.keys(TUBES).filter((k) => !names[k])];
    const st = { mode: set ? "tube" : "wound", tube: order[0], t: 0 };
    select(ui, {
      label: "見るもの",
      value: st.mode,
      options: [
        { value: "wound", label: "傷口で血液が固まるまで" },
        { value: "tube", label: "試験管に取った血液" },
      ],
      onChange: (v) => ((st.mode = v), (st.t = 0)),
    });
    select(ui, {
      label: "試験管の血液を",
      value: st.tube,
      options: order.map((value) => ({ value, label: `${names[value] ? names[value] + "：" : ""}${TUBES[value].label}` })),
      onChange: (v) => ((st.tube = v), (st.t = 0)),
    });
    button(ui, "はじめから", () => (st.t = 0), false);
    note(
      root,
      "出血すると、まず<strong>血小板</strong>が傷口に集まり、続いて凝固因子と Ca²⁺ のはたらきで、血しょう中のタンパク質<strong>フィブリノーゲン</strong>が繊維状の<strong>フィブリン</strong>になる。フィブリンは血球をからめて<strong>血ぺい</strong>になる。採血した血液を静かに置くと、血ぺいと淡黄色の<strong>血清</strong>に分かれる。凝固していない液体成分が<strong>血しょう</strong>で、血清は血しょうからフィブリノーゲンなどが除かれたもの。「試験管の血液を」の選択は、「見るもの」で試験管を選んだときに使う。",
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
      if (step === 2) text(ctx, "フィブリノーゲン → フィブリン（Ca²⁺ が必要）", 410, 262, { size: 13, color: "#8a6d3b", bold: true });
      text(ctx, `段階${step + 1}：${WOUND_STEPS[step]}`, 40, 330, { size: 14, bold: true });
      text(ctx, "● 赤血球　● 血小板（黄）　／ 茶色の線：フィブリン", 40, 356, { size: 12, color: COLORS.muted });
    }

    function tube() {
      const tb = TUBES[st.tube];
      const x = 96,
        y = 60,
        w = 90,
        h = 260;
      const k = tb.kind === "clot" ? Math.min(1, (st.t * tb.speed) / 8) : Math.min(1, st.t / 8);
      const level = y + 40;
      const lab = (s, yy, col = COLORS.ink) => text(ctx, s, x + w + 14, yy, { size: 13, color: col });
      if (tb.kind === "clot") {
        const clotTop = level + k * 110;
        ctx.fillStyle = "#f2e2a6";
        ctx.fillRect(x + 3, level, w - 6, clotTop - level);
        ctx.fillStyle = "#8c1f1f";
        roundRect(ctx, x + 6 + k * 6, clotTop, w - 12 - k * 12, y + h - clotTop - 6, 16);
        ctx.fill();
        if (k > 0.3) lab("血清（淡黄色）", level + 30);
        lab(k > 0.3 ? "血ぺい（暗赤色）" : "血液", y + h - 60);
      } else if (tb.kind === "settle") {
        const top = level + (y + h - level) * 0.45 * k;
        ctx.fillStyle = "#f2e2a6";
        ctx.fillRect(x + 3, level, w - 6, top - level);
        ctx.fillStyle = "#b02a2a";
        roundRect(ctx, x + 3, top, w - 6, y + h - top - 4, 16);
        ctx.fill();
        if (k > 0.3) lab(`${tb.top}（淡黄色）`, level + 30);
        lab(k > 0.3 ? "沈んだ血球（赤）" : "血液", y + h - 40);
        if (tb.rod) {
          // かき混ぜたあとのガラス棒と、巻きついたフィブリン
          const rx = x - 52;
          ctx.strokeStyle = COLORS.muted;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(rx, y - 10);
          ctx.lineTo(rx, y + 170);
          ctx.stroke();
          ctx.strokeStyle = "#f4f1e6";
          ctx.lineWidth = 2;
          for (let i = 0; i < 7; i++) {
            ctx.beginPath();
            ctx.ellipse(rx, y + 110 + i * 8, 9, 4, 0.2, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.strokeStyle = "#b9ae8f";
          ctx.lineWidth = 0.8;
          for (let i = 0; i < 7; i++) {
            ctx.beginPath();
            ctx.ellipse(rx, y + 110 + i * 8, 9, 4, 0.2, 0, Math.PI * 2);
            ctx.stroke();
          }
          text(ctx, "ガラス棒に", rx, y + 196, { size: 12, align: "center", color: COLORS.muted });
          text(ctx, "フィブリン", rx, y + 212, { size: 12, align: "center", color: COLORS.muted });
        }
      } else if (tb.kind === "centri") {
        const bottom = y + h - 4;
        const full = bottom - level;
        const rbcTop = bottom - full * (1 - 0.55 * k);
        const buffy = 4 * k;
        ctx.fillStyle = "#f2e2a6";
        ctx.fillRect(x + 3, level, w - 6, rbcTop - buffy - level);
        ctx.fillStyle = "#f7f5ee";
        ctx.fillRect(x + 3, rbcTop - buffy, w - 6, buffy);
        ctx.fillStyle = "#b02a2a";
        roundRect(ctx, x + 3, rbcTop, w - 6, bottom - rbcTop, 16);
        ctx.fill();
        if (k > 0.6) {
          lab("血しょう（淡黄色）", level + 40);
          lab("白血球・血小板（ごく薄い層）", rbcTop - 2, COLORS.muted);
          lab("赤血球（有形成分の大部分）", bottom - 50);
        } else lab("遠心分離しているところ", level + 40, COLORS.muted);
      } else {
        // 血しょう・血清だけが入った試験管に CaCl₂ を加える
        ctx.fillStyle = "#f2e2a6";
        ctx.fillRect(x + 3, level + 60, w - 6, y + h - level - 64);
        if (tb.kind === "gel") {
          ctx.strokeStyle = `rgba(150,130,90,${0.7 * k})`;
          ctx.lineWidth = 1;
          for (let i = 0; i < 14; i++) {
            ctx.beginPath();
            ctx.moveTo(x + 6 + ((i * 23) % 80), level + 64 + ((i * 37) % 150));
            ctx.lineTo(x + 6 + ((i * 41 + 30) % 80), level + 64 + ((i * 19 + 60) % 150));
            ctx.stroke();
          }
          lab(k > 0.6 ? "半透明のゼリー状に固まった" : "固まりはじめている", level + 100, k > 0.6 ? COLORS.red : COLORS.muted);
          lab("（フィブリンの網）", level + 120, COLORS.muted);
        } else {
          lab("液のまま。固まらない", level + 100, COLORS.blue);
        }
        text(ctx, "＋CaCl₂", x + w / 2, level + 30, { size: 12, align: "center", color: COLORS.orange, bold: true });
        text(ctx, "37℃に置く", x + w / 2, level + 48, { size: 12, align: "center", color: COLORS.orange });
      }
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      roundRect(ctx, x, y, w, h, 20);
      ctx.stroke();

      // 右：操作と理由、中身
      const x0 = 400;
      const name = names[st.tube];
      if (name) text(ctx, `${set.title}の${name}`, x0, 40, { size: 13, bold: true, color: COLORS.green });
      text(ctx, tb.label, x0, 66, { size: 14, bold: true });
      const lines = tb.why.match(/.{1,21}/g);
      lines.forEach((s, i) => text(ctx, s, x0, 96 + i * 22, { size: 14 }));
      const ty = 96 + lines.length * 22 + 22;
      text(ctx, "試験管の中身", x0, ty, { size: 13, bold: true, color: COLORS.muted });
      ["血球", "フィブリノーゲン", "Ca²⁺"].forEach((s, i) => {
        text(ctx, s, x0, ty + 24 + i * 22, { size: 13 });
        text(ctx, tb.has[i], x0 + 130, ty + 24 + i * 22, { size: 13, bold: true });
      });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "wound") wound();
      else tube();
    }
    return { destroy: () => anim.stop() };
  },
};

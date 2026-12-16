// 肺炎球菌の形質転換：グリフィスの実験（ネズミに注射）と、S型菌の抽出液を酵素で処理してから R型菌に加える実験
import { createCanvas, controls, select, button, note, loop, text, arrow, roundRect, rng, COLORS } from "./lib.js";

export const TREATS = {
  none: { label: "処理しない", left: ["DNA", "RNA", "タンパク質"] },
  protease: { label: "タンパク質分解酵素", left: ["DNA", "RNA"] },
  rnase: { label: "RNA分解酵素", left: ["DNA", "タンパク質"] },
  dnase: { label: "DNA分解酵素", left: ["RNA", "タンパク質"] },
  heatR: { label: "（対照）抽出液を加えない", left: [] },
};
export const transforms = (treat) => TREATS[treat].left.includes("DNA");

// グリフィスの実験：ネズミに注射するもの
export const INJECTS = {
  R: { label: "生きたR型菌", dies: false, sFound: false },
  heatS: { label: "加熱して殺したS型菌", dies: false, sFound: false },
  mix: { label: "加熱して殺したS型菌＋生きたR型菌", dies: true, sFound: true },
  S: { label: "生きたS型菌", dies: true, sFound: true },
};

// 問題の記号（ア・処理1 など）。preset で切り替える
const NAMES = {
  default: { treat: {}, inject: {} },
  "transformation-01": {
    tag: "授業用の問題の条件",
    treat: { none: "処理1", protease: "処理2", rnase: "処理3", dnase: "処理4", heatR: "処理5" },
    inject: {},
  },
  "transformation-01-p": {
    tag: "問題演習の条件",
    treat: { protease: "処理P", dnase: "処理Q" },
    inject: { R: "ア", heatS: "イ", mix: "ウ" },
  },
};
// 問題データの simPresets で選べる名前
export const PRESETS = ["transformation-01", "transformation-01-p"];

const treatName = (names, k) => (names.treat[k] ? `${names.treat[k]}：${TREATS[k].label.replace("（対照）", "")}` : TREATS[k].label);
const injectName = (names, k) => (names.inject[k] ? `${names.inject[k]}：${INJECTS[k].label}` : INJECTS[k].label);

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(
      root,
      720,
      470,
      "肺炎球菌をネズミに注射したときの結果と、S型菌の抽出液を処理してR型菌と混ぜて培養したときのコロニー",
    );
    const ui = controls(root);
    const names = NAMES[preset] || NAMES.default;
    const st = { mode: preset === "transformation-01-p" ? "griffith" : "avery", treat: "none", inject: "R", t: 0 };
    if (preset === "transformation-01-p") st.treat = "protease";
    const seen = { avery: new Set(), griffith: new Set() }; // 結果を見た条件（表に出す）

    select(ui, {
      label: "実験",
      value: st.mode,
      options: [
        { value: "griffith", label: "グリフィスの実験（ネズミに注射）" },
        { value: "avery", label: "抽出液を酵素で処理してR型菌と培養" },
      ],
      onChange: (v) => {
        st.mode = v;
        st.t = 0;
        treatSel.parentNode.hidden = v !== "avery";
        injectSel.parentNode.hidden = v !== "griffith";
      },
    });
    const treatSel = select(ui, {
      label: "抽出液の処理",
      value: st.treat,
      options: Object.keys(TREATS).map((value) => ({ value, label: treatName(names, value) })),
      onChange: (v) => ((st.treat = v), (st.t = 0)),
    });
    const injectSel = select(ui, {
      label: "注射するもの",
      value: st.inject,
      options: Object.keys(INJECTS).map((value) => ({ value, label: injectName(names, value) })),
      onChange: (v) => ((st.inject = v), (st.t = 0)),
    });
    treatSel.parentNode.hidden = st.mode !== "avery";
    injectSel.parentNode.hidden = st.mode !== "griffith";
    button(ui, "はじめから", () => (st.t = 0), false);
    note(
      root,
      "肺炎球菌には、さやをもち病原性のあるS型菌と、さやをもたず病原性のないR型菌がある。<strong>グリフィス</strong>は、加熱して殺したS型菌と生きたR型菌を混ぜてネズミに注射すると、ネズミが死に、血液から生きたS型菌が見つかることを示した（加熱したS型菌だけ・R型菌だけでは死なない）。死んだS型菌の物質がR型菌をS型菌に変えた（<strong>形質転換</strong>）。<strong>エイブリーら</strong>は、S型菌の抽出液を酵素で処理してからR型菌に加えて培養し、DNA分解酵素で処理したときだけ形質転換が起こらないことから、形質転換を起こす物質はDNAだと示した。変わった性質は子孫に受け継がれる。",
    );
    const anim = loop(root, (dt) => {
      st.t = Math.min(8, st.t + dt);
      if (st.t >= 6) seen[st.mode].add(st.mode === "avery" ? st.treat : st.inject);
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

    // 肺炎球菌（2つつながった球菌）。type：R（さやなし）・S（さやあり）・dead（加熱して殺したS型菌）
    function coccus(x, y, type, s = 1) {
      for (const d of [-1, 1]) {
        const cx = x + d * 5 * s;
        if (type !== "R") {
          ctx.fillStyle = type === "dead" ? "rgba(180,180,180,0.35)" : "rgba(246,226,160,0.8)";
          ctx.beginPath();
          ctx.arc(cx, y, 8 * s, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = type === "dead" ? "#bdbdbd" : type === "S" ? "#d39a3a" : "#5f8fc0";
        ctx.beginPath();
        ctx.arc(cx, y, 4.5 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      if (type === "dead") {
        ctx.strokeStyle = "#8a8a8a";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x - 6 * s, y - 6 * s);
        ctx.lineTo(x + 6 * s, y + 6 * s);
        ctx.stroke();
      }
    }

    function mouse(cx, cy, dead) {
      ctx.save();
      ctx.translate(cx, cy);
      if (dead) ctx.scale(1, -1);
      ctx.strokeStyle = "#8c7f78";
      ctx.lineWidth = 3;
      // 脚
      for (const lx of [-40, -15, 20, 42]) {
        ctx.beginPath();
        ctx.moveTo(lx, 26);
        ctx.lineTo(lx + 2, 44);
        ctx.stroke();
      }
      // しっぽ
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-68, 6);
      ctx.bezierCurveTo(-110, 0, -100, -40, -130, -30);
      ctx.stroke();
      ctx.fillStyle = "#e8e2dc";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 72, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(74, -14, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f2c9c3";
      ctx.beginPath();
      ctx.arc(64, -40, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.ink;
      if (dead) {
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(78, -22);
        ctx.lineTo(88, -12);
        ctx.moveTo(88, -22);
        ctx.lineTo(78, -12);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(84, -18, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawGriffith() {
      const inj = INJECTS[st.inject];
      const show = (s) => st.t >= s;
      text(ctx, "実験の流れ", 20, 30, { size: 13, bold: true });
      // 注射器
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.fillStyle = "#eef5fa";
      ctx.fillRect(30, 110, 130, 44);
      ctx.strokeRect(30, 110, 130, 44);
      ctx.beginPath();
      ctx.moveTo(160, 132);
      ctx.lineTo(196, 132);
      ctx.moveTo(10, 132);
      ctx.lineTo(30, 132);
      ctx.moveTo(10, 116);
      ctx.lineTo(10, 148);
      ctx.stroke();
      const parts = st.inject === "mix" ? ["dead", "R"] : st.inject === "heatS" ? ["dead"] : [st.inject];
      for (let i = 0; i < 6; i++) coccus(48 + i * 19, 132 + (i % 2 ? 7 : -7), parts[i % parts.length], 0.9);
      text(ctx, injectName(names, st.inject), 20, 186, { size: 13, bold: true, color: COLORS.purple });
      if (show(1)) arrow(ctx, 200, 132, 250, 150, { color: COLORS.muted });
      // ネズミ
      const dead = show(5) && inj.dies;
      if (show(1.5)) {
        mouse(390, 160, dead);
        text(ctx, "ネズミに注射", 390, 250, { size: 12, align: "center", color: COLORS.muted });
      }
      // 血液の拡大
      if (show(3)) {
        const cx = 610,
          cy = 150,
          R = 78;
        ctx.fillStyle = "#fbecec";
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        text(ctx, "血液（拡大）", cx, cy - R - 8, { size: 12, align: "center", color: COLORS.muted });
        const r = rng(5);
        const grow = Math.min(1, (st.t - 3) / 2.5);
        for (let i = 0; i < 16; i++) {
          const a = r() * Math.PI * 2,
            d = Math.sqrt(r()) * (R - 14);
          const x = cx + Math.cos(a) * d,
            y = cy + Math.sin(a) * d;
          let type = null;
          if (st.inject === "S") type = i < 4 + 12 * grow ? "S" : null;
          else if (st.inject === "mix") type = i < 3 ? "dead" : i < 6 ? "R" : i < 6 + 10 * grow ? "S" : null;
          else if (st.inject === "heatS") type = i < 5 ? "dead" : null;
          else type = i < 5 - 4 * grow ? "R" : null;
          if (type) coccus(x, y, type, 0.9);
        }
      }
      // 凡例
      const ly = 278;
      coccus(36, ly - 4, "S", 0.9);
      text(ctx, "S型菌（さやあり）", 52, ly, { size: 12 });
      coccus(186, ly - 4, "R", 0.9);
      text(ctx, "R型菌（さやなし）", 202, ly, { size: 12 });
      coccus(336, ly - 4, "dead", 0.9);
      text(ctx, "加熱して殺したS型菌", 352, ly, { size: 12 });
      if (show(6)) {
        text(ctx, inj.dies ? "ネズミは死んだ" : "ネズミは生存した", 20, 318, {
          size: 14,
          bold: true,
          color: inj.dies ? COLORS.red : COLORS.blue,
        });
        text(ctx, inj.sFound ? "血液から生きたS型菌が見つかった" : "血液から生きたS型菌は見つからない", 170, 318, { size: 13 });
        const why = {
          R: "→ R型菌には病原性がない",
          heatS: "→ 加熱したS型菌は生き返らず、それだけでは病気にならない",
          mix: "→ 死んだS型菌の物質で、R型菌の一部がS型菌に変わった（形質転換）",
          S: "→ S型菌には病原性がある",
        }[st.inject];
        text(ctx, why, 20, 344, { size: 13, bold: true, color: COLORS.purple });
      }
      // 結果の表
      table(
        Object.keys(INJECTS).map((k) => [
          names.inject[k] || "",
          INJECTS[k].label.replace(/加熱して殺した/g, "加熱した"),
          seen.griffith.has(k) ? (INJECTS[k].dies ? "死ぬ・S型菌あり" : "生存") : "？",
          k === st.inject,
          INJECTS[k].dies,
        ]),
        "注射したもの",
      );
    }

    function drawAvery() {
      const tr = TREATS[st.treat];
      const show = (s) => st.t >= s;
      text(ctx, "実験の流れ", 20, 30, { size: 13, bold: true });
      if (st.treat !== "heatR") {
        tube(30, "加熱殺菌した", "#d9c7a5", ["S型菌の抽出液"]);
        if (show(1)) {
          arrow(ctx, 82, 130, 140, 130, { color: COLORS.muted });
          text(ctx, tr.label, 111, 58, { size: 12, align: "center", color: COLORS.purple, bold: true });
          tube(150, "処理後に残る物質", "#e9dcc0", tr.left.length ? tr.left : ["なし"]);
        }
        if (show(2)) arrow(ctx, 202, 130, 260, 130, { color: COLORS.muted });
      }
      if (show(2)) tube(270, "生きたR型菌と混ぜる", "#cfe3f1", ["培養する"]);
      if (show(3)) arrow(ctx, 322, 130, 380, 130, { color: COLORS.muted });
      // 培地
      if (show(3.5)) {
        const cx = 540,
          cy = 160,
          R = 110;
        ctx.fillStyle = "#f4ecd8";
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = COLORS.ink;
        ctx.stroke();
        const r = rng(7);
        const grow = Math.min(1, (st.t - 3.5) / 2);
        const sOk = transforms(st.treat);
        for (let i = 0; i < 46; i++) {
          const a = r() * Math.PI * 2,
            rr = Math.sqrt(r()) * 92;
          const isS = sOk && i % 9 === 0;
          const x = cx + Math.cos(a) * rr,
            y = cy + Math.sin(a) * rr;
          ctx.fillStyle = isS ? "#f6f6f6" : "#c9b98f";
          ctx.strokeStyle = isS ? "#8a8a8a" : "#9c8a5c";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x, y, (isS ? 9 : 5) * grow, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        text(ctx, "培養後の寒天培地", cx, 292, { size: 13, align: "center" });
      }
      if (show(6)) {
        const ok = transforms(st.treat);
        text(
          ctx,
          ok
            ? "R型菌のコロニーに混じって、S型菌の大きくなめらかなコロニーが現れた"
            : "R型菌のコロニー（小さくざらざら）だけで、S型菌は現れなかった",
          20,
          322,
          {
            size: 13,
            bold: true,
            color: ok ? COLORS.red : COLORS.blue,
          },
        );
        text(
          ctx,
          ok
            ? "→ 残っていた物質の中にDNAがあり、R型菌がS型菌に形質転換した"
            : "→ DNAがない（分解された・加えていない）ので形質転換が起こらなかった",
          20,
          346,
          {
            size: 13,
          },
        );
      }
      table(
        Object.keys(TREATS).map((k) => [
          names.treat[k] || "",
          k === "heatR" ? "抽出液なし（対照）" : TREATS[k].label,
          seen.avery.has(k) ? (transforms(k) ? "S型菌が現れる" : "現れない") : "？",
          k === st.treat,
          transforms(k),
        ]),
        "抽出液の処理",
      );
    }

    // 結果の表（結果を見た条件だけ埋まる）。rows：[記号, 条件, 結果, 選択中, 強調]
    function table(rows, head) {
      const x0 = 20,
        y0 = 372,
        w = 680 / rows.length;
      ctx.fillStyle = "#f3f7f5";
      roundRect(ctx, x0 - 6, y0 - 4, 692, 98, 8);
      ctx.fill();
      text(ctx, `結果の比較（${head}ごと。結果を見ると表に入る）`, x0, y0 + 12, { size: 12, color: COLORS.muted });
      rows.forEach(([mark, cond, res, on, hi], i) => {
        const x = x0 + i * w;
        if (on) {
          ctx.strokeStyle = COLORS.orange;
          ctx.lineWidth = 2;
          roundRect(ctx, x - 2, y0 + 20, w - 6, 76, 6);
          ctx.stroke();
        }
        const lines = [...(mark ? [mark] : []), ...cond.replace("＋", "＋\n").split("\n")];
        lines.forEach((l, k) => text(ctx, l, x + 4, y0 + 36 + k * 15, { size: 12, bold: !!mark && k === 0 }));
        text(ctx, res, x + 4, y0 + 88, { size: 13, bold: true, color: res === "？" ? COLORS.muted : hi ? COLORS.red : COLORS.blue });
      });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (names.tag) text(ctx, names.tag, 700, 24, { size: 13, align: "right", bold: true, color: COLORS.blue });
      if (st.mode === "griffith") drawGriffith();
      else drawAvery();
    }
    return { destroy: () => anim.stop() };
  },
};

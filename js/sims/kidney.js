// 腎臓（ネフロン）のろ過と再吸収、イヌリンを使った原尿量の計算
import { createCanvas, controls, slider, select, note, loop, text, clamp, lerp, COLORS } from "./lib.js";

// 濃度は mg/mL（教科書でよく使われる値の例）
const SUBSTANCES = {
  protein: { label: "タンパク質", color: "#8a5a2b", r: 6, filtered: false, reabsorb: 0, plasma: 72, primary: 0, urine: 0 },
  glucose: {
    label: "グルコース",
    color: "#e08a1e",
    r: 3.5,
    filtered: true,
    reabsorb: 1,
    zone: [0.05, 0.3],
    plasma: 1,
    primary: 1,
    urine: 0,
  },
  na: { label: "Na⁺", color: "#7b4bb3", r: 3, filtered: true, reabsorb: 0.99, zone: [0.05, 0.85], plasma: 3.2, primary: 3.2, urine: 3.5 },
  urea: { label: "尿素", color: "#2f7d5b", r: 3.5, filtered: true, reabsorb: 0.44, zone: [0.1, 0.9], plasma: 0.3, primary: 0.3, urine: 20 },
  inulin: { label: "イヌリン", color: "#d0473a", r: 4, filtered: true, reabsorb: 0, plasma: 0.1, primary: 0.1, urine: 12 },
};
// 問題の表の値（血しょう・原尿・尿、mg/mL）と1日の尿量（L）
const TABLES = {
  "kidney-01": {
    label: "授業用の問題の表（尿量 1.5 L）",
    urine: 1.5,
    values: {
      protein: [72, 0, 0],
      glucose: [1, 1, 0],
      na: [3.2, 3.2, 3.5],
      urea: [0.3, 0.3, 20],
      inulin: [0.1, 0.1, 12],
    },
  },
  "kidney-01-p": {
    label: "問題演習の表（尿量 1.2 L）",
    urine: 1.2,
    values: {
      protein: [70, 0, 0],
      glucose: [1, 1, 0],
      na: [3.2, 3.2, 3.5],
      urea: [0.3, 0.3, 18],
      inulin: [0.2, 0.2, 25],
    },
  },
};
export const PRESETS = ["kidney-01-p"];
function applyTable(key) {
  for (const [k, [p, q, u]] of Object.entries(TABLES[key].values)) Object.assign(SUBSTANCES[k], { plasma: p, primary: q, urine: u });
}
const fmt = (v) => String(Math.round(v * 10) / 10);

// 細尿管（腎細管）〜集合管の道すじ
const TUBULE = [
  [150, 120],
  [300, 120],
  [300, 150],
  [200, 150],
  [200, 300],
  [240, 300],
  [240, 180],
  [330, 180],
  [330, 90],
  [390, 90],
  [390, 340],
];

function makePath(pts) {
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    segs.push({ a: pts[i - 1], b: pts[i], l, s0: total });
    total += l;
  }
  return {
    at(s) {
      const d = clamp(s, 0, 1) * total;
      const seg = segs.find((g) => d <= g.s0 + g.l) || segs[segs.length - 1];
      const u = (d - seg.s0) / seg.l;
      return [lerp(seg.a[0], seg.b[0], u), lerp(seg.a[1], seg.b[1], u), seg];
    },
  };
}

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "ネフロンでのろ過と再吸収の様子と、物質の濃度の表");
    const ui = controls(root);
    const tkey = TABLES[preset] ? preset : "kidney-01";
    applyTable(tkey);
    const st = { show: "all", urine: TABLES[tkey].urine, parts: [], spawn: 0, table: tkey };
    const ratio = () => SUBSTANCES.inulin.urine / SUBSTANCES.inulin.plasma;
    select(ui, {
      label: "濃度の表",
      value: tkey,
      options: Object.entries(TABLES).map(([value, t]) => ({ value, label: t.label })),
      onChange: (v) => {
        st.table = v;
        applyTable(v);
        st.urine = TABLES[v].urine;
        urineSl.value = st.urine;
      },
    });
    const path = makePath(TUBULE);

    select(ui, {
      label: "注目する物質",
      options: [{ value: "all", label: "すべて" }, ...Object.entries(SUBSTANCES).map(([value, s]) => ({ value, label: s.label }))],
      onChange: (v) => (st.show = v),
    });
    const urineSl = slider(ui, {
      label: "1日の尿量",
      min: 0.5,
      max: 3,
      step: 0.1,
      value: st.urine,
      format: (v) => `${v.toFixed(1)} L`,
      onInput: (v) => (st.urine = v),
    });
    note(
      root,
      "糸球体からボーマンのうへ、血球やタンパク質以外の成分が<strong>ろ過</strong>されて原尿になる。原尿が細尿管を通る間に、グルコースはふつう<strong>すべて</strong>、水やNa⁺は大部分が毛細血管へ<strong>再吸収</strong>される。イヌリンはろ過されるが再吸収されないので、<strong>原尿量＝尿量×イヌリンの濃縮率</strong>で求められる。",
    );

    function spawn() {
      const keys = Object.keys(SUBSTANCES);
      const key = keys[Math.floor(Math.random() * keys.length)];
      const s = SUBSTANCES[key];
      const p = { key, phase: "artery", t: 0, x: 20, y: 120 + (Math.random() - 0.5) * 10, alpha: 1 };
      if (s.filtered && Math.random() < s.reabsorb) {
        p.reabsorbAt = lerp(s.zone[0], s.zone[1], Math.random());
      }
      st.parts.push(p);
    }

    const anim = loop(root, (dt) => {
      st.spawn += dt;
      while (st.spawn > 0.12) {
        st.spawn -= 0.12;
        spawn();
      }
      for (const p of st.parts) {
        const s = SUBSTANCES[p.key];
        if (p.phase === "artery") {
          p.x += 90 * dt;
          if (p.x >= 80) p.phase = s.filtered ? "glom" : "pass";
        } else if (p.phase === "glom" || p.phase === "pass") {
          p.t += dt;
          const a = p.t * 6;
          p.x = 95 + Math.cos(a) * 18;
          p.y = 120 + Math.sin(a) * 14;
          if (p.t > 0.8) {
            if (p.phase === "glom") {
              p.phase = "tubule";
              p.t = 0;
            } else {
              p.phase = "out";
              p.t = 0;
            }
          }
        } else if (p.phase === "out") {
          p.t += dt;
          p.x = lerp(95, 60, p.t);
          p.y = lerp(140, 200, p.t);
          if (p.t > 1) p.dead = true;
        } else if (p.phase === "tubule") {
          p.t += dt / 7;
          const [x, y] = path.at(p.t);
          p.x = x;
          p.y = y;
          if (p.reabsorbAt !== undefined && p.t >= p.reabsorbAt) {
            p.phase = "re";
            p.rt = 0;
            p.ox = x;
            p.oy = y;
          }
          if (p.t >= 1) p.dead = true;
        } else if (p.phase === "re") {
          p.rt += dt * 1.5;
          p.x = p.ox + 22 * p.rt;
          p.y = p.oy - 22 * p.rt;
          p.alpha = 1 - p.rt;
          if (p.rt >= 1) p.dead = true;
        }
      }
      st.parts = st.parts.filter((p) => !p.dead);
      draw();
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      // 毛細血管（細尿管のまわり）
      ctx.strokeStyle = "rgba(208,71,58,0.25)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      TUBULE.forEach(([x, y], i) => (i ? ctx.lineTo(x + 16, y - 16) : ctx.moveTo(x + 16, y - 16)));
      ctx.stroke();
      // 細尿管・集合管
      ctx.strokeStyle = "#e9d9b8";
      ctx.lineWidth = 16;
      ctx.lineJoin = "round";
      ctx.beginPath();
      TUBULE.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      // 輸入細動脈・輸出細動脈
      ctx.strokeStyle = "rgba(208,71,58,0.35)";
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(10, 120);
      ctx.lineTo(80, 120);
      ctx.moveTo(95, 140);
      ctx.lineTo(55, 205);
      ctx.stroke();
      // ボーマンのうと糸球体
      ctx.fillStyle = "#f7efe0";
      ctx.strokeStyle = "#b89a6a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(100, 120, 45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(208,71,58,0.6)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(95 + Math.cos(i) * 8, 120 + Math.sin(i * 1.7) * 6, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
      text(ctx, "糸球体", 100, 62, { align: "center", size: 12, bold: true });
      text(ctx, "ボーマンのう", 100, 182, { align: "center", size: 12 });
      text(ctx, "細尿管", 250, 110, { align: "center", size: 12 });
      text(ctx, "集合管", 404, 220, { size: 12 });
      text(ctx, "尿 → ぼうこうへ", 390, 366, { align: "center", size: 12, bold: true });
      text(ctx, "毛細血管へ再吸収", 300, 70, { align: "center", size: 11, color: COLORS.red });

      for (const p of st.parts) {
        if (st.show !== "all" && st.show !== p.key) continue;
        const s = SUBSTANCES[p.key];
        ctx.globalAlpha = clamp(p.alpha, 0, 1);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      text(ctx, st.table === "kidney-01-p" ? "問題演習の条件の表" : "授業用の問題の表", 10, 22, {
        size: 13,
        bold: true,
        color: COLORS.purple,
      });
      // 凡例と表
      const x0 = 460;
      text(ctx, "濃度（mg/mL）", x0, 30, { size: 13, bold: true });
      const cols = [x0 + 120, x0 + 170, x0 + 215, x0 + 258];
      ["血しょう", "原尿", "尿", "濃縮率"].forEach((h, i) => text(ctx, h, cols[i], 52, { size: 11, align: "right", color: COLORS.muted }));
      Object.entries(SUBSTANCES).forEach(([key, s], i) => {
        const y = 76 + i * 22;
        const dim = st.show !== "all" && st.show !== key;
        ctx.globalAlpha = dim ? 0.35 : 1;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(x0 + 6, y - 4, 5, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, s.label, x0 + 16, y, { size: 13 });
        const ratio = s.plasma ? s.urine / s.plasma : 0;
        [s.plasma, s.primary, s.urine].forEach((v, k) => text(ctx, String(v), cols[k], y, { size: 13, align: "right" }));
        text(ctx, s.primary ? (ratio ? (ratio >= 10 ? ratio.toFixed(0) : ratio.toFixed(1)) : "0") : "−", cols[3], y, {
          size: 13,
          align: "right",
          bold: key === "inulin",
        });
        ctx.globalAlpha = 1;
      });

      // 計算
      const y0 = 210;
      const R = ratio();
      const primaryL = st.urine * R;
      const ins = SUBSTANCES.inulin;
      text(ctx, `イヌリンの濃縮率 ＝ ${ins.urine} ÷ ${ins.plasma} ＝ ${fmt(R)}`, x0, y0 - 22, { size: 12, color: COLORS.red });
      text(ctx, `原尿量 ＝ ${st.urine.toFixed(1)} L × ${fmt(R)} ＝ ${fmt(primaryL)} L（1日）`, x0, y0, {
        size: 12,
        bold: true,
        color: COLORS.red,
      });
      const key = st.show === "all" ? "urea" : st.show;
      const s = SUBSTANCES[key];
      if (!s.filtered) {
        text(ctx, `${s.label}は分子が大きく、ろ過されない。`, x0, y0 + 30, { size: 13 });
      } else {
        const inPrimary = primaryL * s.primary; // g（L × mg/mL ＝ g）
        const inUrine = st.urine * s.urine;
        const re = inPrimary - inUrine;
        text(ctx, `${s.label}（1日あたり）`, x0, y0 + 30, { size: 13, bold: true });
        text(ctx, `原尿中 ${fmt(primaryL)} L × ${s.primary} ＝ ${inPrimary.toFixed(1)} g`, x0, y0 + 52, { size: 13 });
        text(ctx, `尿中　 ${st.urine.toFixed(1)} L × ${s.urine} ＝ ${inUrine.toFixed(1)} g`, x0, y0 + 74, { size: 13 });
        text(ctx, `再吸収量 ${re.toFixed(1)} g（${inPrimary ? ((re / inPrimary) * 100).toFixed(1) : 0} %）`, x0, y0 + 96, {
          size: 13,
          bold: true,
          color: COLORS.green,
        });
      }
      text(
        ctx,
        `水の再吸収：${(primaryL - st.urine).toFixed(1)} L（${(((primaryL - st.urine) / primaryL) * 100).toFixed(1)} %）`,
        x0,
        y0 + 128,
        { size: 12, color: COLORS.blue },
      );
      text(ctx, "※「すべて」のときは尿素で計算", x0, y0 + 150, { size: 11, color: COLORS.muted });
    }

    return { destroy: () => anim.stop() };
  },
};

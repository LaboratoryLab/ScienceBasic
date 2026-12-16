// 自律神経系と体温調節：器官ごとの交感神経・副交感神経のはたらき、運動と心拍数、体温調節のしくみ
import { createCanvas, controls, select, note, loop, text, axes, plotLine, roundRect, arrow, COLORS } from "./lib.js";

// 器官。both：交感神経と副交感神経の両方が分布、sym：交感神経だけが分布
export const ORGANS = [
  { name: "瞳孔", nerves: "both" },
  { name: "気管支", nerves: "both" },
  { name: "心臓の拍動", nerves: "both" },
  { name: "胃・腸のぜん動", nerves: "both" },
  { name: "ぼうこう（排尿）", nerves: "both" },
  { name: "皮膚の血管", nerves: "sym" },
  { name: "汗腺（発汗）", nerves: "sym" },
  { name: "立毛筋", nerves: "sym" },
  { name: "副腎髄質", nerves: "sym" },
];
// 場面ごとの器官の状態：[はたらく神経, 状態, 熱の出入り]。weak：交感神経の働きが弱まる
const S = "sym",
  P = "para",
  WEAK = "weak";
export const SITUATIONS = {
  rest: { label: "安静にしている", states: {} },
  exercise: {
    label: "運動する",
    states: {
      瞳孔: [S, "拡大"],
      気管支: [S, "拡張"],
      心臓の拍動: [S, "促進"],
      "胃・腸のぜん動": [S, "抑制"],
      "ぼうこう（排尿）": [S, "排尿を抑制"],
      皮膚の血管: [WEAK, "拡張（交感神経が弱まる）"],
      "汗腺（発汗）": [S, "促進"],
      副腎髄質: [S, "アドレナリン↑"],
    },
  },
  tense: {
    label: "緊張する（人前で発表）",
    states: {
      瞳孔: [S, "拡大"],
      気管支: [S, "拡張"],
      心臓の拍動: [S, "促進（どきどき）"],
      "胃・腸のぜん動": [S, "抑制"],
      "ぼうこう（排尿）": [S, "排尿を抑制"],
      皮膚の血管: [S, "収縮"],
      "汗腺（発汗）": [S, "促進（手のひら）"],
      副腎髄質: [S, "アドレナリン↑"],
    },
  },
  cold: {
    label: "寒い所に行く",
    states: {
      心臓の拍動: [S, "促進（熱の産生↑）"],
      皮膚の血管: [S, "収縮（熱の放散↓）"],
      "汗腺（発汗）": ["", "止まる"],
      立毛筋: [S, "収縮・鳥肌（放散↓）"],
      副腎髄質: [S, "アドレナリン↑（産生↑）"],
    },
  },
  hot: {
    label: "暑い所に行く",
    states: {
      皮膚の血管: [WEAK, "拡張（熱の放散↑）"],
      "汗腺（発汗）": [S, "促進（熱の放散↑）"],
    },
  },
  meal: {
    label: "食後にくつろぐ",
    states: {
      瞳孔: [P, "縮小"],
      気管支: [P, "収縮"],
      心臓の拍動: [P, "抑制"],
      "胃・腸のぜん動": [P, "促進"],
      "ぼうこう（排尿）": [P, "排尿を促進"],
    },
  },
  light: { label: "暗い所から明るい所に移る", states: { 瞳孔: [P, "縮小"] } },
};

// 運動と心拍数のモデル：安静 rest、上がり幅 A、上がる速さ tau（分）、気温による上昇 drift（回/分ごと）、戻る速さ off（分）
export function heartRate(c, t) {
  if (t <= 0) return c.rest;
  const up = (x) => c.rest + c.A * (1 - Math.exp(-x / c.tau)) + (c.drift || 0) * x;
  if (t <= c.dur) return up(t);
  const end = up(c.dur);
  return c.rest + (end - c.rest) * Math.exp(-(t - c.dur) / c.off);
}
const HR_SETS = {
  load: {
    title: "自転車こぎ15分間：負荷の大きさを変える",
    times: [0, 5, 10, 15, 20],
    timeLabels: ["安静時", "5分後", "10分後", "15分後", "終了+5分"],
    tmax: 24,
    rows: [
      { label: "負荷 小さい", rest: 65, A: 25, tau: 1.8, off: 2.36, dur: 15, table: [65, 88, 90, 90, 68], color: COLORS.green },
      { label: "負荷 中程度", rest: 65, A: 50, tau: 2.0, off: 2.36, dur: 15, table: [65, 110, 115, 115, 71], color: COLORS.orange },
      { label: "負荷 大きい", rest: 65, A: 75, tau: 2.2, off: 2.85, dur: 15, table: [65, 132, 140, 140, 78], color: COLORS.red },
    ],
  },
  temp: {
    title: "踏み台昇降9分間：部屋の気温を変える（同じ強さ）",
    times: [0, 3, 6, 9, 12, 15],
    timeLabels: ["安静時", "3分後", "6分後", "9分後", "終了+3分", "終了+6分"],
    tmax: 17,
    rows: [
      { label: "気温 20 ℃", rest: 70, A: 43.75, tau: 1.86, off: 3.2, dur: 9, table: [70, 105, 112, 114, 88, 76], color: COLORS.blue },
      {
        label: "気温 32 ℃",
        rest: 72,
        A: 43.75,
        tau: 1.86,
        drift: 1.667,
        off: 3.8,
        dur: 9,
        table: [72, 112, 124, 131, 99, 84],
        color: COLORS.red,
      },
    ],
  },
};

// 体温調節の条件。flow：皮膚の血流量（22 ℃ 安静＝1）
export const THERMO = {
  base: { label: "22 ℃・安静（基準）", air: 22, temp: 37.0, flow: 1.0, sweat: "ほとんどない", shiver: false, kind: "base" },
  hot35: { label: "35 ℃・安静", air: 35, temp: 37.0, flow: 2.8, sweat: "多い", dry: true, shiver: false, kind: "hot" },
  cold10: { label: "10 ℃・安静", air: 10, temp: 36.9, flow: 0.4, sweat: "ほとんどない", shiver: false, kind: "cold" },
  ex22: {
    label: "22 ℃・自転車こぎ運動",
    air: 22,
    temp: 37.6,
    flow: 2.2,
    sweat: "多い",
    dry: true,
    shiver: false,
    kind: "exercise",
    extra: "運動終了30分後に 37.0 ℃ へ",
  },
  dry33: { label: "33 ℃・湿度 40％", air: 33, temp: 37.0, flow: 2.5, sweat: "多い（すぐ乾く）", dry: true, shiver: false, kind: "hot" },
  humid33: {
    label: "33 ℃・湿度 90％",
    air: 33,
    temp: 37.5,
    flow: 3.0,
    sweat: "多い（流れ落ちる）",
    dry: false,
    shiver: false,
    kind: "hot",
  },
  cold5: { label: "5 ℃・うす着", air: 5, temp: 36.8, flow: 0.3, sweat: "ほとんどない", shiver: true, kind: "cold" },
};
const THERMO_SETS = {
  all: ["base", "hot35", "cold10", "ex22", "dry33", "humid33", "cold5"],
  "thermo-01": ["hot35", "cold10", "ex22", "base"],
  "thermo-01-p": ["dry33", "humid33", "cold5", "base"],
};

export const PRESETS = [
  "autonomic-01",
  "autonomic-01-p",
  "autonomic-02",
  "autonomic-02-p",
  "thermo-01",
  "thermo-01-p",
  "heat-balance-01",
  "heat-balance-01-p",
];
const PRESET_INFO = {
  "autonomic-01": { mode: "exercise", hr: "load", title: "授業用の問題の条件：負荷を変えた15分間の運動と心拍数" },
  "autonomic-01-p": { mode: "exercise", hr: "temp", title: "問題演習の条件：気温 20 ℃ と 32 ℃ での9分間の運動と心拍数" },
  "autonomic-02": { mode: "exercise", hr: "load", title: "授業用の問題の条件：運動を始めると心拍数と呼吸数が増えるしくみ" },
  "autonomic-02-p": { mode: "organs", left: "tense", right: "meal", title: "問題演習の条件：発表の直前（緊張）と食後にくつろいでいるとき" },
  "thermo-01": { mode: "thermo", set: "thermo-01", cond: "hot35", title: "授業用の問題の条件：条件1〜3（35 ℃安静・10 ℃安静・22 ℃運動）" },
  "thermo-01-p": {
    mode: "thermo",
    set: "thermo-01-p",
    cond: "dry33",
    title: "問題演習の条件：条件1〜3（33 ℃湿度40％・33 ℃湿度90％・5 ℃）",
  },
  "heat-balance-01": { mode: "organs", left: "cold", right: "exercise", title: "寒いときと運動するとき：交感神経のはたらき" },
  "heat-balance-01-p": { mode: "thermo", set: "all", cond: "cold5", title: "寒いとき・暑いときの体温調節のしくみ" },
};

const NERVE = { sym: COLORS.red, para: COLORS.blue, weak: "#d98a82" };

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 500, "自律神経と器官のはたらき、運動と心拍数のグラフ、体温調節のしくみの図");
    const info = PRESET_INFO[preset] || {};
    const st = {
      mode: info.mode || "organs",
      left: info.left || "exercise",
      right: info.right || "meal",
      hr: info.hr || "load",
      set: info.set || "all",
      cond: info.cond || "cold5",
      title: info.title || "",
    };
    const ui = controls(root);
    select(ui, {
      label: "見るもの",
      value: st.mode,
      options: [
        { value: "organs", label: "器官と自律神経（2つの場面を比べる）" },
        { value: "exercise", label: "運動と心拍数" },
        { value: "thermo", label: "体温調節のしくみ" },
      ],
      onChange: (v) => ((st.mode = v), layout()),
    });
    const sitOpts = Object.entries(SITUATIONS).map(([value, s]) => ({ value, label: s.label }));
    const leftSel = select(ui, { label: "左の場面", value: st.left, options: sitOpts, onChange: (v) => ((st.left = v), draw()) });
    const rightSel = select(ui, { label: "右の場面", value: st.right, options: sitOpts, onChange: (v) => ((st.right = v), draw()) });
    const hrSel = select(ui, {
      label: "実験",
      value: st.hr,
      options: Object.entries(HR_SETS).map(([value, s]) => ({ value, label: s.title })),
      onChange: (v) => ((st.hr = v), draw()),
    });
    const condSel = select(ui, { label: "条件", value: st.cond, options: [], onChange: (v) => ((st.cond = v), draw()) });
    const fillConds = () => {
      condSel.innerHTML = "";
      for (const k of THERMO_SETS[st.set]) {
        const o = document.createElement("option");
        o.value = k;
        o.textContent = THERMO[k].label;
        condSel.appendChild(o);
      }
      condSel.value = st.cond;
    };
    fillConds();
    note(
      root,
      "<strong>交感神経</strong>（赤）は活動するとき・緊張するときに、<strong>副交感神経</strong>（青）は休むときに働き、多くの器官で反対の（拮抗的な）働きをする。<strong>皮膚の血管・汗腺・立毛筋・副腎髄質には交感神経だけが分布する</strong>。暑いときや運動するときに皮膚の血管が広がるのは、血管を収縮させる交感神経の働きが<strong>弱まる</strong>ため（うすい赤）。自律神経系と体温調節の中枢は<strong>間脳の視床下部</strong>、心臓の拍動と呼吸運動の中枢は<strong>延髄</strong>。グラフや表の数値は問題の傾向に合わせたモデル。",
    );

    function show(el, on) {
      el.parentNode.hidden = !on;
    }
    function layout() {
      show(leftSel, st.mode === "organs");
      show(rightSel, st.mode === "organs");
      show(hrSel, st.mode === "exercise");
      show(condSel, st.mode === "thermo");
      draw();
    }
    const anim = loop(root, () => draw());

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.title) text(ctx, st.title, 14, 20, { size: 13, bold: true, color: COLORS.purple });
      if (st.mode === "organs") drawOrgans();
      else if (st.mode === "exercise") drawExercise();
      else drawThermo();
    }

    // ---------- 器官と自律神経 ----------
    function drawOrgans() {
      const top = 70;
      const rowH = 40;
      // 凡例
      ctx.fillStyle = NERVE.sym;
      ctx.fillRect(470, 30, 14, 4);
      text(ctx, "交感神経", 488, 36, { size: 12 });
      ctx.fillStyle = NERVE.para;
      ctx.fillRect(560, 30, 14, 4);
      text(ctx, "副交感神経", 578, 36, { size: 12 });
      // 脳と脊髄
      ctx.fillStyle = "#f3eef8";
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 2;
      roundRect(ctx, 6, top - 30, 128, 46, 10);
      ctx.fill();
      ctx.stroke();
      text(ctx, "間脳（視床下部）", 70, top - 11, { size: 12, bold: true, align: "center" });
      text(ctx, "中脳・延髄", 70, top + 8, { size: 12, align: "center" });
      ctx.strokeStyle = "#b9a6cf";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(60, top + 16);
      ctx.lineTo(60, top + ORGANS.length * rowH);
      ctx.stroke();
      text(ctx, "脊髄", 70, top + ORGANS.length * rowH + 4, { size: 12, color: COLORS.muted });
      // 列の見出し
      const cx = [380, 590];
      const sits = [SITUATIONS[st.left], SITUATIONS[st.right]];
      sits.forEach((s, i) => {
        roundRect(ctx, cx[i] - 100, top - 30, 200, 30, 8);
        ctx.fillStyle = "#f1f4f2";
        ctx.fill();
        text(ctx, s.label, cx[i], top - 10, { size: 13, bold: true, align: "center" });
      });
      ORGANS.forEach((o, i) => {
        const y = top + 22 + i * rowH;
        if (i % 2 === 0) {
          ctx.fillStyle = "rgba(230,238,234,0.5)";
          ctx.fillRect(66, y - 18, 630, rowH);
        }
        // 神経の線（分布しているものだけ）
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = NERVE.sym;
        ctx.beginPath();
        ctx.moveTo(64, y - 6);
        ctx.lineTo(150, y - 6);
        ctx.stroke();
        if (o.nerves === "both") {
          ctx.strokeStyle = NERVE.para;
          ctx.beginPath();
          ctx.moveTo(64, y + 2);
          ctx.lineTo(150, y + 2);
          ctx.stroke();
        }
        text(ctx, o.name, 158, y + 1, { size: 13, bold: true });
        sits.forEach((s, k) => {
          const stt = s.states[o.name];
          const nerve = stt ? stt[0] : "";
          const label = stt ? stt[1] : "ふつう";
          text(ctx, label, cx[k], y + 1, {
            size: 13,
            bold: !!stt,
            align: "center",
            color: nerve ? NERVE[nerve] : COLORS.muted,
          });
        });
      });
      // 交感神経だけの器官をくくる
      const y5 = top + 22 + 5 * rowH - 20;
      const y8 = top + 22 + 8 * rowH + 14;
      ctx.strokeStyle = NERVE.sym;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      roundRect(ctx, 154, y5, 120, y8 - y5, 6);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, "交感神経だけが分布", 158, y8 + 16, { size: 12, color: NERVE.sym, bold: true });
      text(ctx, "うすい赤：交感神経の働きが弱まって起こる変化", 300, y8 + 16, { size: 12, color: NERVE.weak });
    }

    // ---------- 運動と心拍数 ----------
    function drawExercise() {
      const set = HR_SETS[st.hr];
      const box = { x: 58, y: 52, w: 380, h: 220 };
      const dur = set.rows[0].dur;
      const { px, py } = axes(ctx, box, {
        xMin: -2,
        xMax: set.tmax,
        yMin: 40,
        yMax: 160,
        xLabel: "運動を始めてからの時間（分）",
        yLabel: "心拍数（回/分）",
        xTicks: set.times,
        yTicks: [40, 60, 80, 100, 120, 140, 160],
      });
      ctx.fillStyle = "rgba(224,138,30,0.10)";
      ctx.fillRect(px(0), box.y, px(dur) - px(0), box.h);
      text(ctx, "運動中", (px(0) + px(dur)) / 2, box.y + 14, { size: 12, align: "center", color: COLORS.orange, bold: true });
      for (const r of set.rows) {
        const pts = [];
        for (let t = -2; t <= set.tmax; t += 0.1) pts.push([t, heartRate(r, t)]);
        plotLine(ctx, pts, px, py, { color: r.color, width: 2.5 });
        set.times.forEach((t, i) => {
          ctx.fillStyle = r.color;
          ctx.beginPath();
          ctx.arc(px(t), py(r.table[i]), 4.5, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      text(ctx, "線：モデル　●：表の値", box.x + box.w, box.y - 8, { size: 12, align: "right", color: COLORS.muted });
      // 表（モデルの値）
      const tx = 14,
        ty = 318;
      const colW = (440 - 96) / set.times.length;
      text(ctx, "心拍数", tx, ty, { size: 12, bold: true, color: COLORS.muted });
      set.timeLabels.forEach((l, i) => text(ctx, l, tx + 96 + colW * (i + 0.5), ty, { size: 12, align: "center", color: COLORS.muted }));
      set.rows.forEach((r, j) => {
        const y = ty + 22 + j * 22;
        text(ctx, r.label, tx, y, { size: 13, bold: true, color: r.color });
        r.table.forEach((v, i) => text(ctx, String(v), tx + 96 + colW * (i + 0.5), y, { size: 13, align: "center" }));
      });
      const yy = ty + 26 + set.rows.length * 22;
      const last = set.times.length - 1;
      set.rows.forEach((r, j) => {
        const rise1 = r.table[1] - r.table[0];
        const rise2 = r.table[set.times.indexOf(dur)] - r.table[1];
        text(
          ctx,
          `${r.label}：はじめ${set.times[1]}分 +${rise1}／その後 +${rise2}／最後も安静時より +${r.table[last] - r.table[0]}`,
          tx,
          yy + j * 18,
          { size: 12, color: r.color },
        );
      });

      // 右：しくみ
      const x0 = 470;
      const steps = [
        ["筋肉の呼吸がさかんになる", COLORS.ink],
        ["血液中の二酸化炭素の濃度が上がる", COLORS.ink],
        ["延髄が感じとる（心臓の拍動・呼吸運動の中枢）", COLORS.purple],
        ["交感神経がはたらく（副交感神経は弱まる）", COLORS.red],
        ["心臓の拍動が促進・呼吸数が増える", COLORS.red],
      ];
      text(ctx, "運動を始めると", x0, 52, { size: 13, bold: true });
      steps.forEach(([s, c], i) => {
        const y = 66 + i * 46;
        roundRect(ctx, x0, y, 276, 30, 8);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = c === COLORS.ink ? COLORS.line : c;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        text(ctx, s, x0 + 10, y + 20, { size: 12, bold: true, color: c });
        if (i < steps.length - 1) arrow(ctx, x0 + 138, y + 31, x0 + 138, y + 45, { color: COLORS.muted, width: 1.5, head: 7 });
      });
      text(ctx, "運動をやめると", x0, 312, { size: 13, bold: true });
      text(ctx, "二酸化炭素が減る → 副交感神経がはたらき", x0, 332, { size: 12, color: COLORS.blue });
      text(ctx, "心拍数は数分かけて安静時にもどっていく", x0, 350, { size: 12, color: COLORS.blue });
      if (st.hr === "temp") {
        text(ctx, "暑い部屋では、皮膚へも多くの血液を送って", x0, 380, { size: 12, color: COLORS.orange });
        text(ctx, "熱を逃がすため、心拍数が上がり続けやすい", x0, 398, { size: 12, color: COLORS.orange });
      } else {
        text(ctx, "負荷が大きいほど運動中の心拍数が高く、", x0, 380, { size: 12, color: COLORS.orange });
        text(ctx, "終了後ももどるのに時間がかかる", x0, 398, { size: 12, color: COLORS.orange });
      }
    }

    // ---------- 体温調節 ----------
    function drawThermo() {
      const c = THERMO[st.cond];
      const top = st.title ? 36 : 14;
      // 人の図
      const fx = 120,
        fy = top + 130;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(0.75, 0.75);
      ctx.translate(-fx, -fy);
      const skin = c.flow >= 1.5 ? "#f2a99a" : c.flow <= 0.5 ? "#e8dcd5" : "#f3cdb8";
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(fx, fy - 98, 24, 0, Math.PI * 2);
      ctx.fill();
      roundRect(ctx, fx - 38, fy - 70, 76, 120, 18);
      ctx.fill();
      roundRect(ctx, fx - 62, fy - 64, 22, 96, 10);
      ctx.fill();
      roundRect(ctx, fx + 40, fy - 64, 22, 96, 10);
      ctx.fill();
      roundRect(ctx, fx - 32, fy + 48, 26, 96, 10);
      ctx.fill();
      roundRect(ctx, fx + 6, fy + 48, 26, 96, 10);
      ctx.fill();
      // 皮膚の血管（太さ＝血流量）
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 0.8 + c.flow * 1.6;
      ctx.beginPath();
      ctx.moveTo(fx - 51, fy - 50);
      ctx.lineTo(fx - 51, fy + 24);
      ctx.moveTo(fx + 51, fy - 50);
      ctx.lineTo(fx + 51, fy + 24);
      ctx.stroke();
      // 汗
      if (c.sweat.startsWith("多い")) {
        ctx.fillStyle = COLORS.blue;
        for (const [x, y] of [
          [fx - 70, fy - 40],
          [fx + 70, fy - 20],
          [fx - 20, fy - 82],
          [fx + 46, fy + 60],
        ]) {
          ctx.beginPath();
          ctx.arc(x, y, 3.5, 0, Math.PI * 2);
          ctx.fill();
          if (c.dry) arrow(ctx, x, y - 6, x + (x < fx ? -10 : 10), y - 26, { color: COLORS.blue, width: 1.5, head: 6 });
          else {
            ctx.strokeStyle = COLORS.blue;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x, y + 4);
            ctx.lineTo(x, y + 22);
            ctx.stroke();
          }
        }
      }
      if (c.shiver) {
        ctx.strokeStyle = COLORS.orange;
        ctx.lineWidth = 2;
        for (const x of [fx - 74, fx + 74]) {
          ctx.beginPath();
          for (let k = 0; k < 8; k++) ctx.lineTo(x + (k % 2 ? 5 : -5), fy - 30 + k * 8);
          ctx.stroke();
        }
      }
      if (c.kind === "cold") {
        ctx.fillStyle = COLORS.muted;
        for (let k = 0; k < 10; k++) {
          ctx.beginPath();
          ctx.arc(fx - 30 + (k % 5) * 15, fy - 50 + Math.floor(k / 5) * 40, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      if (c.sweat.startsWith("多い"))
        text(ctx, c.dry ? "汗が蒸発して熱をうばう" : "汗が蒸発しにくく流れ落ちる", fx, fy + 128, {
          size: 12,
          align: "center",
          color: COLORS.blue,
          bold: true,
        });
      if (c.shiver) text(ctx, "筋肉のふるえ", fx, fy + 128, { size: 12, align: "center", color: COLORS.orange, bold: true });
      text(ctx, `気温 ${c.air} ℃`, fx, top + 12, { size: 14, bold: true, align: "center" });

      // 数値
      const x1 = 230;
      text(ctx, c.label, x1, top + 12, { size: 15, bold: true });
      const vals = [
        ["深部体温", `${c.temp.toFixed(1)} ℃`],
        ["皮膚の血流量", `${c.flow.toFixed(1)}（基準＝1）`],
        ["発汗", c.sweat],
        ["筋肉のふるえ", c.shiver ? "あり" : "なし"],
      ];
      if (c.extra) text(ctx, c.extra, x1, top + 40 + 4 * 22, { size: 12, color: COLORS.orange });
      text(ctx, "基準：22 ℃で安静にしているとき", x1, top + 40 + 5 * 22, { size: 12, color: COLORS.muted });
      vals.forEach(([k, v], i) => {
        text(ctx, k, x1, top + 40 + i * 22, { size: 13, color: COLORS.muted });
        text(ctx, v, x1 + 100, top + 40 + i * 22, { size: 13, bold: true });
      });

      // しくみ（右）
      const x2 = 480;
      const box = (x, y, w, h, label, color, on = true) => {
        roundRect(ctx, x, y, w, h, 8);
        ctx.fillStyle = on ? "#ffffff" : "#f4f6f5";
        ctx.fill();
        ctx.strokeStyle = on ? color : COLORS.line;
        ctx.lineWidth = on ? 2 : 1;
        ctx.stroke();
        text(ctx, label, x + w / 2, y + h / 2 + 5, { size: 12, bold: on, align: "center", color: on ? COLORS.ink : COLORS.muted });
      };
      text(ctx, "皮膚の温度・血液の温度", x2 + 110, top + 6, { size: 12, align: "center", color: COLORS.muted });
      arrow(ctx, x2 + 110, top + 10, x2 + 110, top + 24, { color: COLORS.muted, width: 1.5, head: 7 });
      box(x2, top + 26, 220, 28, "間脳の視床下部（体温調節の中枢）", COLORS.purple);

      const cold = c.kind === "cold";
      const heat = c.kind === "hot" || c.kind === "exercise";
      const resp = [];
      if (cold) {
        resp.push(["交感神経 → 皮膚の血管の収縮", "放散↓", COLORS.red]);
        resp.push(["交感神経 → 立毛筋の収縮", "放散↓", COLORS.red]);
        resp.push(["交感神経 → 副腎髄質：アドレナリン", "産生↑", COLORS.red]);
        resp.push(["交感神経 → 心臓の拍動の促進", "産生↑", COLORS.red]);
        resp.push(["TRH → 脳下垂体前葉：TSH", "", COLORS.purple]);
        resp.push(["→ 甲状腺：チロキシン（代謝↑）", "産生↑", COLORS.purple]);
        if (c.shiver) resp.push(["骨格筋のふるえ", "産生↑", COLORS.orange]);
      } else if (heat) {
        resp.push(["交感神経が弱まる → 皮膚の血管の拡張", "放散↑", NERVE.weak]);
        resp.push(["交感神経 → 汗腺：発汗の促進", "放散↑", COLORS.red]);
        if (c.kind === "exercise") resp.push(["運動で筋肉の熱の産生が増える", "産生↑", COLORS.orange]);
        else resp.push(["代謝をおさえる（チロキシンなど）", "産生↓", COLORS.purple]);
        if (!c.dry) resp.push(["湿度が高い：汗が蒸発しにくい", "放散が不足", COLORS.blue]);
      } else resp.push(["特別な反応はない", "", COLORS.muted]);
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x2 - 50, top + 40);
      ctx.lineTo(x2, top + 40);
      ctx.moveTo(x2 - 50, top + 40);
      ctx.lineTo(x2 - 50, top + 76 + 30 * (resp.length - 1));
      ctx.stroke();
      resp.forEach(([s, tag, col], i) => {
        const y = top + 76 + i * 30;
        ctx.strokeStyle = COLORS.purple;
        ctx.beginPath();
        ctx.moveTo(x2 - 50, y - 3);
        ctx.lineTo(x2 - 40, y - 3);
        ctx.stroke();
        roundRect(ctx, x2 - 40, y - 15, 238, 24, 6);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        text(ctx, s, x2 - 32, y + 2, { size: 12, color: col, bold: true });
        if (tag)
          text(ctx, tag, 752, y + 2, { size: 12, color: tag.includes("放散") ? COLORS.blue : COLORS.orange, bold: true, align: "right" });
      });
      if (cold || heat) {
        text(ctx, "放散：熱を逃がす　産生：熱をつくる", x2 - 40, top + 76 + resp.length * 30, { size: 12, color: COLORS.muted });
      }

      // 条件の一覧（表）
      const ty = 352;
      const keys = THERMO_SETS[st.set];
      const cols = [14, 200, 290, 400, 560];
      ["条件", "深部体温", "皮膚の血流量", "発汗", "筋肉のふるえ"].forEach((h, i) =>
        text(ctx, h, cols[i], ty, { size: 12, bold: true, color: COLORS.muted }),
      );
      keys.forEach((k, j) => {
        const r = THERMO[k];
        const y = ty + 20 + j * 19;
        if (k === st.cond) {
          ctx.fillStyle = "rgba(123,75,179,0.12)";
          ctx.fillRect(8, y - 14, 744, 19);
        }
        [r.label, `${r.temp.toFixed(1)} ℃`, r.flow.toFixed(1), r.sweat, r.shiver ? "あり" : "なし"].forEach((v, i) =>
          text(ctx, v, cols[i], y, { size: 12, bold: k === st.cond }),
        );
      });
    }

    layout();
    return { destroy: () => anim.stop() };
  },
};

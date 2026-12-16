// 土壌動物の調査：ツルグレン装置で集める・仮説を確かめる区画の計画
import { createCanvas, controls, select, slider, note, loop, text, rng, clamp, COLORS } from "./lib.js";

export const GROUPS = [
  { key: "tobi", color: "#9aa3ad" },
  { key: "dani", color: "#5b3a29" },
  { key: "mukade", color: "#c46a2a" },
  { key: "worm", color: "#d48a9a" },
];

// count：集まった数（表の値）。left：大きく動きの遅いミミズのうち、土に残った数（例）。
export const SETS = {
  "soil-animal-01": {
    label: "授業用の問題",
    names: ["トビムシ類", "ダニ類", "ムカデ類", "ミミズ類"],
    sites: [
      { name: "地点A", desc: "落ち葉が多い", litter: 1, count: [58, 71, 4, 6], kinds: 14, left: 4 },
      { name: "地点B", desc: "落ち葉が少なく踏み固められた", litter: 0.2, count: [9, 15, 0, 1], kinds: 5, left: 1 },
    ],
    hypo: "落ち葉の量が多いほど、土壌動物の数と種類が多くなる",
    hypoVar: "amount",
  },
  "soil-animal-01-p": {
    label: "問題演習",
    names: ["トビムシ類", "ダニ類", "ムカデ類", "ヒメミミズ類"],
    sites: [
      { name: "地点C", desc: "広葉樹林", litter: 1, count: [64, 88, 5, 12], kinds: 16, left: 6 },
      { name: "地点D", desc: "スギの人工林", litter: 0.8, count: [31, 40, 2, 3], kinds: 9, left: 2, needle: true },
    ],
    hypo: "落ち葉の種類が違うと、すむ土壌動物の種類の数が変わる",
    hypoVar: "kind",
  },
};
export const PRESETS = Object.keys(SETS);
export const HOURS = 48;

// 照らしはじめてから t 時間で集まる割合。小さい動物は早く、ミミズは遅い（形は例、48時間で表の数）
export const caught = (gi, t) => {
  const f = clamp(t / HOURS, 0, 1);
  return gi === 3 ? f * f : (1 - Math.exp(-4 * f)) / (1 - Math.exp(-4));
};

// 計画：変える条件
export const PLANS = {
  amount: {
    label: "落ち葉の量（同じ場所に、取り除く・そのまま・加える区画）",
    plots: ["取り除く", "そのまま", "加える"],
    same: true,
  },
  kind: {
    label: "落ち葉の種類（同じ林で落ち葉を取り除き、広葉樹・スギを同じ量ずつ）",
    plots: ["広葉樹の落ち葉", "スギの落ち葉"],
    same: true,
  },
  time: { label: "照らす時間（同じ地点の土で、時間だけ変える）", plots: ["24時間", "48時間"], same: true },
  site: { label: "調べる地点（ちがう2つの地点の土を比べる）", plots: ["地点1", "地点2"], same: false },
};

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 440, "ツルグレン装置で土壌動物を集める様子と、集まった数の表");
    const ui = controls(root);
    const first = SETS[preset] ? preset : null;
    const st = { set: first || "soil-animal-01", mode: "device", t: 0, plan: SETS[first || "soil-animal-01"].hypoVar };
    select(ui, {
      label: "見るもの",
      value: st.mode,
      options: [
        { value: "device", label: "ツルグレン装置で集める" },
        { value: "plan", label: "仮説を確かめる計画" },
      ],
      onChange: (v) => {
        st.mode = v;
        show();
      },
    });
    select(ui, {
      label: "データ",
      value: st.set,
      options: Object.entries(SETS).map(([value, s]) => ({ value, label: `${s.label}の表（${s.sites[0].name}・${s.sites[1].name}）` })),
      onChange: (v) => (st.set = v),
    });
    const devBox = document.createElement("span");
    ui.appendChild(devBox);
    slider(devBox, {
      label: "照らした時間",
      min: 0,
      max: HOURS,
      step: 6,
      value: 0,
      format: (v) => `${v} 時間`,
      onInput: (v) => (st.t = v),
    });
    const planBox = document.createElement("span");
    ui.appendChild(planBox);
    select(planBox, {
      label: "変える条件",
      value: st.plan,
      options: Object.entries(PLANS).map(([value, p]) => ({ value, label: p.label })),
      onChange: (v) => (st.plan = v),
    });
    function show() {
      devBox.hidden = st.mode !== "device";
      planBox.hidden = st.mode !== "plan";
    }
    show();
    note(
      root,
      "ツルグレン装置は、ろうとに入れた土を上から電球で照らし、<strong>光・熱・乾燥をきらって下へ移動した動物</strong>を、下のエタノール（動物を殺して保存する）の入った容器に集める。土は上から乾いていく。大きく動きの遅いミミズなどは土に残りやすく、すべてを集めることはできない。地点どうしを比べるときは、<strong>土の量や照らす時間をそろえる</strong>。土壌動物は落ち葉などを食べてくだき、細菌や菌類による分解を助ける。集まった数と種類の数は問題の表の値。照らした時間ごとの集まり方と、土に残ったミミズの数は例。",
    );
    const anim = loop(root, () => draw());

    const R = rng(21);
    const pos = Array.from({ length: 60 }, () => ({ x: R(), y: R(), a: R() * 6.28 }));

    function animal(gi, x, y, a = 0) {
      const g = GROUPS[gi];
      ctx.fillStyle = g.color;
      ctx.strokeStyle = g.color;
      if (gi === 0) {
        ctx.beginPath();
        ctx.ellipse(x, y, 4, 2, a, 0, Math.PI * 2);
        ctx.fill();
      } else if (gi === 1) {
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (gi === 2) {
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x - 7, y);
        ctx.lineTo(x + 7, y);
        ctx.stroke();
      } else {
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - 9, y);
        ctx.quadraticCurveTo(x - 3, y - 5, x, y);
        ctx.quadraticCurveTo(x + 4, y + 5, x + 9, y);
        ctx.stroke();
      }
    }

    // 絵の1つ：トビムシ・ダニは約5匹、ムカデ・ミミズは1匹
    const per = [5, 5, 1, 1];

    function device(s, site, cx) {
      const t = st.t;
      // 電球
      ctx.fillStyle = "#555";
      ctx.beginPath();
      ctx.moveTo(cx - 40, 74);
      ctx.lineTo(cx + 40, 74);
      ctx.lineTo(cx + 22, 58);
      ctx.lineTo(cx - 22, 58);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = t > 0 ? "#ffd24a" : "#ddd";
      ctx.beginPath();
      ctx.arc(cx, 80, 9, 0, Math.PI * 2);
      ctx.fill();
      if (t > 0) {
        ctx.strokeStyle = "rgba(255,190,40,0.7)";
        ctx.lineWidth = 1.5;
        [-30, -12, 12, 30].forEach((dx) => {
          ctx.beginPath();
          ctx.moveTo(cx + dx * 0.4, 92);
          ctx.lineTo(cx + dx, 102);
          ctx.stroke();
        });
      }
      // ろうとと土
      const top = 108,
        hw = 80,
        mesh = 160,
        neck = 196;
      const dry = (mesh - top) * clamp(t / HOURS, 0, 1);
      const halfW = (y) => hw - ((hw - 10) * (y - top)) / (neck - top);
      ctx.fillStyle = "#6b4f2a";
      ctx.beginPath();
      ctx.moveTo(cx - halfW(top), top);
      ctx.lineTo(cx + halfW(top), top);
      ctx.lineTo(cx + halfW(mesh), mesh);
      ctx.lineTo(cx - halfW(mesh), mesh);
      ctx.closePath();
      ctx.fill();
      // 乾いた部分
      ctx.fillStyle = "#c9ae80";
      ctx.beginPath();
      ctx.moveTo(cx - halfW(top), top);
      ctx.lineTo(cx + halfW(top), top);
      ctx.lineTo(cx + halfW(top + dry), top + dry);
      ctx.lineTo(cx - halfW(top + dry), top + dry);
      ctx.closePath();
      ctx.fill();
      // 落ち葉
      const nl = Math.round(10 * site.litter);
      for (let i = 0; i < nl; i++) {
        ctx.fillStyle = site.needle ? "#7a6a2a" : "#b8863b";
        ctx.beginPath();
        if (site.needle) ctx.fillRect(cx - 60 + pos[i].x * 120, top - 3, 10, 2);
        else ctx.ellipse(cx - 60 + pos[i].x * 120, top - 3, 7, 3, pos[i].a, 0, Math.PI * 2);
        ctx.fill();
      }
      // 網
      ctx.strokeStyle = "#333";
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(cx - halfW(mesh), mesh);
      ctx.lineTo(cx + halfW(mesh), mesh);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - hw, top);
      ctx.lineTo(cx - 10, neck);
      ctx.lineTo(cx - 10, neck + 18);
      ctx.moveTo(cx + hw, top);
      ctx.lineTo(cx + 10, neck);
      ctx.lineTo(cx + 10, neck + 18);
      ctx.stroke();
      // 容器（エタノール）
      const by = 222;
      ctx.fillStyle = "rgba(180,210,235,0.6)";
      ctx.fillRect(cx - 34, by + 14, 68, 36);
      ctx.strokeStyle = COLORS.ink;
      ctx.strokeRect(cx - 34, by, 68, 50);
      text(ctx, "エタノール", cx, by + 66, { size: 12, align: "center", color: COLORS.muted });
      // 動物：まだ土にいるもの（乾いていない下の方へ）と、集まったもの
      let k = 0;
      site.count.forEach((n, gi) => {
        const total = n + (gi === 3 ? site.left : 0);
        const got = Math.round(n * caught(gi, t));
        const inSoil = total - got;
        const iconsSoil = Math.ceil(inSoil / per[gi]);
        const iconsGot = Math.ceil(got / per[gi]);
        for (let i = 0; i < iconsSoil; i++) {
          const p = pos[(k++ * 7) % pos.length];
          const avail = mesh - top - dry - 8;
          const y = avail >= 10 ? top + dry + 4 + p.y * avail : top + 10 + p.y * (mesh - top - 20);
          animal(gi, cx + (p.x - 0.5) * 1.6 * halfW(y), y, p.a);
        }
        for (let i = 0; i < iconsGot; i++) {
          const p = pos[(k++ * 11) % pos.length];
          animal(gi, cx - 26 + p.x * 52, by + 20 + p.y * 26, p.a);
        }
      });
      text(ctx, `${site.name}（${site.desc}）`, cx, 48, { size: 13, bold: true, align: "center" });
    }

    function drawDevice() {
      const s = SETS[st.set];
      if (first && st.set === first)
        text(ctx, `${first.endsWith("-p") ? "問題演習" : "授業用の問題"}の条件`, 14, 18, { size: 12, color: COLORS.blue, bold: true });
      const end = st.t >= HOURS;
      text(ctx, `照らした時間 ${Math.floor(st.t)} 時間${end ? "（終了）" : ""}　土の量はそろえた`, 300, 18, { size: 13, bold: true });
      device(s, s.sites[0], 130);
      device(s, s.sites[1], 360);
      // 表
      const X = 500;
      text(ctx, "集まった土壌動物の数", X, 50, { size: 13, bold: true });
      const cols = [X, X + 104, X + 176];
      text(ctx, s.sites[0].name, cols[1], 72, { size: 12, color: COLORS.muted });
      text(ctx, s.sites[1].name, cols[2], 72, { size: 12, color: COLORS.muted });
      s.names.forEach((nm, gi) => {
        const y = 96 + gi * 24;
        animal(gi, X + 6, y - 4);
        text(ctx, nm, X + 18, y, { size: 12 });
        s.sites.forEach((site, j) => {
          const got = Math.round(site.count[gi] * caught(gi, st.t));
          text(ctx, String(got), cols[j + 1] + 30, y, { size: 13, bold: true, align: "right" });
        });
      });
      const ky = 96 + 4 * 24;
      text(ctx, "種類の数", X + 18, ky, { size: 12 });
      s.sites.forEach((site, j) =>
        text(ctx, end ? String(site.kinds) : "…", cols[j + 1] + 30, ky, { size: 13, bold: true, align: "right" }),
      );
      text(ctx, "種類の数は表の4つ以外もふくむ", X, ky + 22, { size: 12, color: COLORS.muted });
      text(ctx, "絵の1つ：トビムシ・ダニは約5匹", X, ky + 44, { size: 12, color: COLORS.muted });
      // 説明
      const y = 318;
      text(ctx, "上から照らす → 土が上から乾く → 光・熱・乾燥をきらう動物が下へ逃げて容器に落ちる", 14, y, { size: 13 });
      const lw = s.sites.map((x) => x.left).join("・");
      text(ctx, `${s.names[3]}のように大きく動きの遅い動物は土に残りやすい（図では ${lw} 匹が残った例）`, 14, y + 24, { size: 13 });
      if (end) {
        text(
          ctx,
          `${s.sites[0].name}のほうが数も種類も多い。ただし2つの地点は落ち葉${s.hypoVar === "kind" ? "の種類" : "の量"}のほかにも`,
          14,
          y + 56,
          { size: 13, color: COLORS.red },
        );
        text(ctx, "ちがう条件がある（「仮説を確かめる計画」で考える）", 14, y + 78, { size: 13, color: COLORS.red });
      }
    }

    function plot(x, y, w, h, kind) {
      ctx.fillStyle = "#6b4f2a";
      ctx.fillRect(x, y, w, h);
      const n = kind === "取り除く" ? 0 : kind === "加える" ? 26 : 13;
      const needle = kind === "スギの落ち葉";
      const nn = kind.includes("落ち葉") ? 16 : n;
      for (let i = 0; i < nn; i++) {
        const p = pos[i];
        ctx.fillStyle = needle ? "#7a6a2a" : "#b8863b";
        if (needle) ctx.fillRect(x + 6 + p.x * (w - 18), y + 6 + p.y * (h - 12), 12, 2);
        else {
          ctx.beginPath();
          ctx.ellipse(x + 8 + p.x * (w - 16), y + 6 + p.y * (h - 12), 7, 3, p.a, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function drawPlan() {
      const s = SETS[st.set];
      const P = PLANS[st.plan];
      if (first && st.set === first)
        text(ctx, `${first.endsWith("-p") ? "問題演習" : "授業用の問題"}の条件`, 14, 18, { size: 12, color: COLORS.blue, bold: true });
      text(ctx, "仮説：", 14, 44, { size: 14, bold: true });
      text(ctx, s.hypo, 60, 44, { size: 14, bold: true, color: COLORS.blue });
      // 区画の絵
      const n = P.plots.length;
      const w = 150,
        gap = 30;
      const x0 = 14;
      if (P.same) {
        ctx.fillStyle = "#e6efe0";
        ctx.fillRect(x0, 64, n * (w + gap) + 10, 150);
        text(ctx, st.plan === "time" ? "同じ地点から取った土" : "同じ林の中（日当たり・土・踏み固めなどは同じ）", x0 + 8, 82, {
          size: 12,
          color: COLORS.green,
        });
      }
      P.plots.forEach((k, i) => {
        const x = x0 + 10 + i * (w + gap);
        if (!P.same) {
          ctx.fillStyle = i ? "#e9e2d0" : "#e6efe0";
          ctx.fillRect(x - 6, 64, w + 12, 150);
          text(ctx, i ? "日当たり・土の固さもちがう" : "", x, 82, { size: 12, color: COLORS.muted });
        }
        if (st.plan === "time" || st.plan === "site") {
          plot(x, 96, w, 70, i === 1 && st.plan === "site" ? "取り除く" : "そのまま");
        } else plot(x, 96, w, 70, k);
        text(ctx, k, x + w / 2, 190, { size: 13, bold: true, align: "center" });
        if (st.plan === "amount" || st.plan === "kind")
          text(ctx, "区画を複数つくる", x + w / 2, 206, { size: 12, align: "center", color: COLORS.muted });
      });
      // 判定
      const y = 250;
      const good = st.plan === s.hypoVar;
      const lines = good
        ? [
            [
              "変える条件が仮説の条件（" + (s.hypoVar === "kind" ? "落ち葉の種類" : "落ち葉の量") + "）だけで、ほかの条件はそろっている。",
              COLORS.green,
            ],
            ["→ 一定期間後に同じ量の土をツルグレン装置で調べて比べれば、仮説を確かめられる。", COLORS.green],
            ["そろえる：場所・期間・取る土の量・照らす時間" + (s.hypoVar === "kind" ? "・置く落ち葉の量" : ""), COLORS.ink],
          ]
        : st.plan === "site"
          ? [
              ["2つの地点では、落ち葉のほかに、日当たり・土の固さ・水分などもちがう。", COLORS.red],
              ["→ 差が出ても、どの条件の影響か区別できない。", COLORS.red],
            ]
          : st.plan === "time"
            ? [
                ["照らす時間は、装置で集める方法の条件で、仮説の条件（落ち葉）を変えていない。", COLORS.red],
                ["→ 仮説は確かめられない。比べるときは、照らす時間はそろえる。", COLORS.red],
              ]
            : [
                [
                  "この計画は、いまの仮説とは別の条件（" + (st.plan === "kind" ? "落ち葉の種類" : "落ち葉の量") + "）を変えている。",
                  COLORS.red,
                ],
                ["→ 「データ」の仮説を確かめるには、仮説の条件だけを変える。", COLORS.red],
              ];
      lines.forEach(([l, col], i) => text(ctx, l, 14, y + i * 24, { size: 13, color: col, bold: i === 0 }));
      text(ctx, "仮説を確かめる実験では、調べたい条件だけを変え、ほかの条件はすべてそろえる（対照実験）。", 14, 360, { size: 13 });
      text(ctx, "区画を複数つくると、たまたまのちがいの影響を小さくできる。結果の数値はこの図にはない。", 14, 384, {
        size: 12,
        color: COLORS.muted,
      });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "plan") drawPlan();
      else drawDevice();
    }
    return { destroy: () => anim.stop() };
  },
};

// 寒天ゲルの中の抗原抗体反応：2つの穴から広がった抗原と抗体が、ちょうどよい比で出会ったところに沈降線ができる
import { createCanvas, controls, slider, select, button, note, loop, text, axes, plotLine, roundRect, COLORS, clamp } from "./lib.js";

// 抗原の穴からの距離（0〜1）。両方の濃度 A·e^(−x/λ) と B·e^(−(1−x)/λ) が等しくなる位置
// λ は濃度が 1/e になる距離（穴の間の長さに対する割合）
export const linePos = (A, B, lambda = 0.35) => clamp(0.5 + (lambda / 2) * Math.log(A / B), 0.08, 0.92);

// 問題ごとの条件。抗原・血清の名前と、何に結合するか
const SETS = {
  "precipitin-01": {
    title: "授業用の問題の条件",
    lambda: 0.35,
    A: 1,
    B: 1,
    antigens: [
      { value: "P", label: "タンパク質 P（抗体 P のもとになった抗原）", short: "抗原 P", has: ["P"] },
      { value: "Q", label: "タンパク質 Q（P と構造がまったく異なる）", short: "抗原 Q", has: ["Q"] },
      { value: "PQ", label: "P と Q を混ぜたもの", short: "P ＋ Q", has: ["P", "Q"] },
    ],
    sera: [{ value: "aP", label: "抗体 P を含む血清", short: "抗体 P（血清）", binds: ["P"] }],
    radial: {
      center: { label: "抗体 P（血清）", serum: "aP" },
      wells: [
        { name: "ア", label: "P", antigen: "P" },
        { name: "イ", label: "Q", antigen: "Q" },
        { name: "ウ", label: "P＋Q", antigen: "PQ" },
      ],
    },
  },
  "precipitin-01-p": {
    title: "問題演習の条件",
    lambda: 0.433,
    mm: 20,
    A: 2,
    B: 2,
    table: [
      [1, 7],
      [2, 10],
      [4, 13],
    ],
    probe: { mm: 9, label: "溶液X" },
    antigens: [
      { value: "A", label: "タンパク質 A", short: "抗原 A", has: ["A"] },
      { value: "B", label: "タンパク質 B", short: "抗原 B", has: ["B"] },
      { value: "AB", label: "A と B を混ぜたもの", short: "A ＋ B", has: ["A", "B"] },
    ],
    sera: [
      { value: "aA", label: "A を注射したウサギの血清", short: "抗A（血清）", binds: ["A"] },
      { value: "aB", label: "B を注射したウサギの血清", short: "抗B（血清）", binds: ["B"] },
      { value: "none", label: "何も注射していないウサギの血清", short: "注射なし（血清）", binds: [] },
    ],
    radial: {
      center: { label: "A＋B", antigen: "AB" },
      wells: [
        { name: "ア", label: "抗A血清", serum: "aA" },
        { name: "イ", label: "抗B血清", serum: "aB" },
        { name: "ウ", label: "注射なし", serum: "none" },
      ],
    },
  },
};
export const PRESETS = Object.keys(SETS);

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 720, 440, "寒天ゲルの穴から抗原と抗体が広がり、沈降線ができるようす");
    const P = SETS[preset];
    const set = P || SETS["precipitin-01"];
    const ui = controls(root);
    const st = { A: set.A, B: set.B, kind: set.antigens[0].value, serum: set.sera[0].value, layout: "two", t: 0 };
    const reset = () => (st.t = 0);
    select(ui, {
      label: "穴の配置",
      value: st.layout,
      options: [
        { value: "two", label: "2つの穴（抗原と血清）" },
        { value: "radial", label: "中央の穴とまわりの穴ア〜ウ" },
      ],
      onChange: (v) => ((st.layout = v), reset(), show()),
    });
    button(ui, "はじめから", reset, false);
    const two = controls(root);
    slider(two, {
      label: "抗原の濃度",
      min: 0.5,
      max: 8,
      step: 0.5,
      value: st.A,
      format: (v) => `${v}（相対値）`,
      onInput: (v) => ((st.A = v), reset()),
    });
    slider(two, {
      label: "血清（抗体）の濃度",
      min: 0.5,
      max: 8,
      step: 0.5,
      value: st.B,
      format: (v) => `${v}（相対値）`,
      onInput: (v) => ((st.B = v), reset()),
    });
    select(two, {
      label: "抗原の穴に入れるもの",
      value: st.kind,
      options: set.antigens.map(({ value, label }) => ({ value, label })),
      onChange: (v) => ((st.kind = v), reset()),
    });
    if (set.sera.length > 1)
      select(two, {
        label: "血清の穴に入れるもの",
        value: st.serum,
        options: set.sera.map(({ value, label }) => ({ value, label })),
        onChange: (v) => ((st.serum = v), reset()),
      });
    const show = () => (two.hidden = st.layout !== "two");
    show();
    note(
      root,
      "抗原と抗体は穴から寒天の中へ広がり、穴に近いほど濃い。両者が<strong>ちょうどよい量の比</strong>で出会ったところだけで大きなかたまりになって沈殿し、白い線（沈降線）になる。抗原の穴の近くは抗原が多すぎ、抗体の穴の近くは抗体が多すぎて、かたまりにならない。抗原を濃くするか抗体をうすくすると、線は抗体の穴の側へ移る。抗体は結合する抗原が決まっている（<strong>特異性</strong>）ので、対応する抗原がないと線はできない。広がり方はモデル。",
    );
    const anim = loop(root, (dt) => {
      st.t = Math.min(1, st.t + dt * 0.12);
      draw();
    });

    const antigenOf = (v) => set.antigens.find((a) => a.value === v);
    const serumOf = (v) => set.sera.find((s) => s.value === v);
    const binds = (ag, se) => antigenOf(ag).has.some((x) => serumOf(se).binds.includes(x));
    const dist = (x) => (set.mm ? `${Math.round(x * set.mm * 10) / 10} mm` : `${Math.round(x * 100)}％`);

    function well(x, y, col, lab, sub) {
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (lab) text(ctx, lab, x, y + 5, { size: 13, align: "center", bold: true, color: col });
      if (sub) text(ctx, sub, x, y + 34, { size: 12, align: "center", bold: true, color: col });
    }
    function halo(clipBox, x, y, R, col, a) {
      if (R < 2) return;
      const g = ctx.createRadialGradient(x, y, 10, x, y, R);
      g.addColorStop(0, `rgba(${col},${0.35 * a})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.save();
      roundRect(ctx, ...clipBox, 20);
      ctx.clip();
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // 2つの穴を結ぶ線の xl（0〜1）の位置に沈降線を描く
    function precip(x1, y1, x2, y2, xl, op) {
      if (op <= 0) return;
      const mx = x1 + (x2 - x1) * xl,
        my = y1 + (y2 - y1) * xl;
      const nx = -(y2 - y1),
        ny = x2 - x1;
      const n = Math.hypot(nx, ny);
      const L = 48;
      ctx.strokeStyle = `rgba(255,255,255,${op})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(mx + (nx / n) * L, my + (ny / n) * L);
      ctx.lineTo(mx - (nx / n) * L, my - (ny / n) * L);
      ctx.stroke();
      ctx.strokeStyle = `rgba(120,120,120,${op * 0.6})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (P) text(ctx, P.title, W - 10, 16, { size: 12, align: "right", color: COLORS.muted });
      if (st.layout === "two") drawTwo();
      else drawRadial();
      text(ctx, st.t < 1 ? `経過：${Math.round(st.t * 24)} 時間` : "経過：24 時間（一晩）", 30, 22, { size: 12, color: COLORS.muted });
    }

    function drawTwo() {
      const gx = 30,
        gy = 30,
        gw = 440,
        gh = 170;
      const xa = gx + 60,
        xb = gx + gw - 60,
        yc = gy + gh / 2,
        L = xb - xa;
      ctx.fillStyle = "#f3efe0";
      roundRect(ctx, gx, gy, gw, gh, 20);
      ctx.fill();
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const R = L * 1.15 * Math.sqrt(st.t);
      halo([gx, gy, gw, gh], xa, yc, R, "224,138,30", Math.min(1, 0.4 + st.A / 8));
      halo([gx, gy, gw, gh], xb, yc, R, "47,111,179", Math.min(1, 0.4 + st.B / 8));
      const ok = binds(st.kind, st.serum);
      const xl = linePos(st.A, st.B, set.lambda);
      const reach = Math.max(xl, 1 - xl) * L;
      const op = ok ? clamp((R - reach) / (L * 0.35), 0, 1) : 0;
      precip(xa, yc, xb, yc, xl, op);
      well(xa, yc, COLORS.orange, "", antigenOf(st.kind).short);
      well(xb, yc, COLORS.blue, "", serumOf(st.serum).short);
      if (set.mm) {
        // 穴の間の目盛（mm）
        ctx.strokeStyle = COLORS.muted;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(xa, gy + gh - 18);
        ctx.lineTo(xb, gy + gh - 18);
        ctx.stroke();
        for (let m = 0; m <= set.mm; m += 5) {
          const x = xa + (m / set.mm) * L;
          ctx.beginPath();
          ctx.moveTo(x, gy + gh - 22);
          ctx.lineTo(x, gy + gh - 14);
          ctx.stroke();
          text(ctx, `${m}`, x, gy + gh - 2, { size: 12, align: "center", color: COLORS.muted });
        }
        text(ctx, "mm", xb + 22, gy + gh - 2, { size: 12, color: COLORS.muted });
      }
      // 下：穴を結ぶ線にそった濃度
      const box = { x: gx, y: 250, w: gw, h: 120 };
      const { px, py } = axes(ctx, box, {
        xMin: 0,
        xMax: 1,
        yMin: 0,
        yMax: 8,
        xLabel: "抗原の穴 → 血清の穴",
        yLabel: "濃度（相対値）",
        yTicks: [0, 4, 8],
      });
      const k = Math.min(1, st.t * 1.6);
      const lam = set.lambda;
      const ptsA = Array.from({ length: 101 }, (_, i) => [i / 100, k * st.A * Math.exp(-i / 100 / lam)]);
      const ptsB = Array.from({ length: 101 }, (_, i) => [i / 100, k * st.B * Math.exp(-(1 - i / 100) / lam)]);
      plotLine(ctx, ptsA, px, py, { color: COLORS.orange });
      plotLine(ctx, ptsB, px, py, { color: COLORS.blue });
      if (ok) {
        ctx.strokeStyle = COLORS.muted;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(px(xl), box.y);
        ctx.lineTo(px(xl), box.y + box.h);
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, "ちょうどよい比", px(xl), box.y - 4, { size: 12, align: "center", color: COLORS.muted });
        if (xl > 0.25) text(ctx, "抗原が多すぎる", px(xl / 2), box.y + 36, { size: 12, align: "center", color: COLORS.orange });
        if (xl < 0.75) text(ctx, "抗体が多すぎる", px((1 + xl) / 2), box.y + 36, { size: 12, align: "center", color: COLORS.blue });
      }
      text(ctx, "抗原", box.x + 8, box.y + 16, { size: 12, color: COLORS.orange, bold: true });
      text(ctx, "抗体", box.x + box.w - 8, box.y + 16, { size: 12, color: COLORS.blue, bold: true, align: "right" });
      const msg = !ok
        ? "血清の抗体が結合する抗原がないので、沈降線はできない"
        : op < 1
          ? "抗原と抗体が広がっている途中"
          : `沈降線は抗原の穴から ${dist(xl)} の位置にできた`;
      text(ctx, msg, box.x, H - 14, { size: 14, bold: true, color: COLORS.purple });

      // 右：沈降線の位置と濃度（問題演習の表と比べる）
      const rx = 520;
      if (set.table) {
        const b2 = { x: rx + 30, y: 60, w: 150, h: 170 };
        const g = axes(ctx, b2, {
          xMin: 0,
          xMax: 5,
          yMin: 0,
          yMax: 20,
          xLabel: "抗原の濃度",
          yLabel: "抗原の穴からの距離（mm）",
          xTicks: [0, 1, 2, 3, 4, 5],
          yTicks: [0, 5, 10, 15, 20],
        });
        const curve = Array.from({ length: 91 }, (_, i) => 0.5 + i * 0.05).map((a) => [a, linePos(a, st.B, lam) * set.mm]);
        plotLine(ctx, curve, g.px, g.py, { color: COLORS.purple, width: 2 });
        for (const [a, m] of set.table) {
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(g.px(a), g.py(m), 5, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (set.probe) {
          ctx.strokeStyle = COLORS.red;
          ctx.setLineDash([3, 3]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(b2.x, g.py(set.probe.mm));
          ctx.lineTo(b2.x + b2.w, g.py(set.probe.mm));
          ctx.stroke();
          ctx.setLineDash([]);
          text(ctx, `${set.probe.label}：${set.probe.mm} mm`, b2.x + b2.w, g.py(set.probe.mm) + 16, {
            size: 12,
            color: COLORS.red,
            bold: true,
            align: "right",
          });
        }
        if (ok && st.A <= 5) {
          ctx.fillStyle = COLORS.purple;
          ctx.beginPath();
          ctx.arc(g.px(st.A), g.py(xl * set.mm), 5, 0, Math.PI * 2);
          ctx.fill();
        }
        text(ctx, "○ 問題の表の値（血清の濃度 2）", rx, 290, { size: 12, color: COLORS.muted });
        text(ctx, "● いまの条件", rx, 310, { size: 12, color: COLORS.purple });
        text(ctx, "線：いまの血清の濃度のときの位置", rx, 330, { size: 12, color: COLORS.purple });
      } else {
        const lines = [
          "沈降線の位置",
          "抗原を濃くする → 血清の穴の側へ",
          "血清を濃くする → 抗原の穴の側へ",
          "",
          "線より抗原の穴に近い所：",
          "抗原が多すぎて沈殿しない",
          "線より血清の穴に近い所：",
          "抗体が多すぎて沈殿しない",
        ];
        lines.forEach((s, i) =>
          text(ctx, s, rx - 20, 70 + i * 22, { size: 13, bold: i === 0, color: i === 0 ? COLORS.ink : COLORS.muted }),
        );
      }
    }

    function drawRadial() {
      const cx = 250,
        cy = 210,
        r = 130;
      const box = [cx - 210, cy - 180, 420, 360];
      ctx.fillStyle = "#f3efe0";
      roundRect(ctx, ...box, 20);
      ctx.fill();
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const rd = set.radial;
      const angles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
      const R = r * 1.2 * Math.sqrt(st.t);
      const isSerum = (o) => !!o.serum;
      halo(box, cx, cy, R, isSerum(rd.center) ? "47,111,179" : "224,138,30", 0.8);
      const results = [];
      rd.wells.forEach((w, i) => {
        const x = cx + Math.cos(angles[i]) * r,
          y = cy + Math.sin(angles[i]) * r;
        halo(box, x, y, R, isSerum(w) ? "47,111,179" : "224,138,30", 0.8);
        const ag = isSerum(w) ? rd.center.antigen : w.antigen;
        const se = isSerum(w) ? w.serum : rd.center.serum;
        const ok = binds(ag, se);
        results.push([w, ok]);
        // 中央の穴との間のちょうどよい位置（濃度が同じなので中間）
        const op = ok ? clamp((R - r * 0.5) / (r * 0.35), 0, 1) : 0;
        precip(cx, cy, x, y, 0.5, op);
        well(x, y, isSerum(w) ? COLORS.blue : COLORS.orange, w.name, w.label);
      });
      well(cx, cy, isSerum(rd.center) ? COLORS.blue : COLORS.orange, "", rd.center.label);
      const rx = 500;
      text(ctx, "まわりの穴と結果", rx, 60, { size: 14, bold: true });
      results.forEach(([w, ok], i) => {
        text(ctx, `${w.name}：${w.label}`, rx, 92 + i * 52, { size: 13 });
        text(ctx, st.t < 1 ? "広がっている途中" : ok ? "沈降線ができる" : "できない", rx + 12, 114 + i * 52, {
          size: 13,
          bold: true,
          color: st.t < 1 ? COLORS.muted : ok ? COLORS.purple : COLORS.muted,
        });
      });
      const tip = isSerum(rd.center)
        ? ["抗体は、つくられるきっかけに", "なった抗原とだけ結合する"]
        : ["血清に含まれる抗体が結合する", "抗原が中央にあれば線ができる"];
      tip.forEach((s, i) => text(ctx, s, rx, 280 + i * 20, { size: 12, color: COLORS.muted }));
    }
    return { destroy: () => anim.stop() };
  },
};

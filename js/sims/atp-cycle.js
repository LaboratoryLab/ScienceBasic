// ATP の消費と再合成：からだの中の ATP は少ないが、ADP とリン酸からくり返し合成し直される。
// 1日の消費量、再合成の回数、1分子が再合成される間隔を、ATP ⇄ ADP＋リン酸 の回転として見る。
import { createCanvas, controls, slider, select, button, note, loop, text, arrow, roundRect, COLORS } from "./lib.js";

const CONFIGS = {
  "atp-01": {
    head: "授業用の条件：細胞 3.0×10¹³ 個、細胞1個が1日に 2.0×10⁻⁹ g、からだの中の ATP 80 g",
    mode: "cell",
    cells: 3.0,
    perCell: 2.0,
    perMin: 30,
    total: 80,
  },
  "atp-01-p": {
    head: "問題演習の条件：安静時に1分間 30 g、からだの中の ATP 50 g、1日（24時間）",
    mode: "minute",
    cells: 3.0,
    perCell: 2.0,
    perMin: 30,
    total: 50,
  },
};
// 問題データの simPresets で選べる名前
export const PRESETS = Object.keys(CONFIGS);

const DAY_S = 24 * 60 * 60;
// 1日の消費量（g）
export const daily = (c) => (c.mode === "cell" ? c.cells * 1e13 * c.perCell * 1e-9 : c.perMin * 60 * 24);
const g = (v) => (v >= 1000 ? `${+(v / 1000).toFixed(2)} kg` : `${+v.toFixed(1)} g`);
const sup = (e) =>
  String(e)
    .split("")
    .map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹⁻"["0123456789-".indexOf(d)])
    .join("");
const sci = (n) => {
  const e = Math.floor(Math.log10(n));
  return `${+(n / Math.pow(10, e)).toFixed(2)}×10${sup(e)}`;
};

export default {
  mount(root, { preset } = {}) {
    const P = CONFIGS[preset];
    const c = { ...(P || CONFIGS["atp-01"]) };
    const st = { t: 0 }; // 経過時間（時間）
    const { ctx, W, H } = createCanvas(root, 760, 470, "ATPとADPの回転と、1日に消費されるATPの量、再合成の回数の計算");
    const ui = controls(root);
    select(ui, {
      label: "わかっている量",
      value: c.mode,
      options: [
        { value: "cell", label: "細胞の数と、細胞1個の1日の消費量" },
        { value: "minute", label: "からだ全体の1分間の消費量" },
      ],
      onChange: (v) => ((c.mode = v), show()),
    });
    const cellBox = controls(root);
    slider(cellBox, {
      label: "細胞の数",
      min: 1,
      max: 6,
      step: 0.5,
      value: c.cells,
      format: (v) => `${v.toFixed(1)}×10¹³ 個`,
      onInput: (v) => (c.cells = v),
    });
    slider(cellBox, {
      label: "細胞1個が1日に消費する ATP",
      min: 0.5,
      max: 5,
      step: 0.5,
      value: c.perCell,
      format: (v) => `${v.toFixed(1)}×10⁻⁹ g`,
      onInput: (v) => (c.perCell = v),
    });
    const minBox = controls(root);
    slider(minBox, {
      label: "1分間に消費する ATP",
      min: 5,
      max: 60,
      step: 1,
      value: c.perMin,
      format: (v) => `${v} g`,
      onInput: (v) => (c.perMin = v),
    });
    const ctl = controls(root);
    slider(ctl, {
      label: "からだの中にある ATP の総量",
      min: 20,
      max: 150,
      step: 5,
      value: c.total,
      format: (v) => `${v} g`,
      onInput: (v) => (c.total = v),
    });
    button(ctl, "はじめから", () => (st.t = 0));
    function show() {
      cellBox.hidden = c.mode !== "cell";
      minBox.hidden = c.mode !== "minute";
    }
    show();
    note(
      root,
      "<strong>ATP</strong>（アデノシン三リン酸）は、アデニン（塩基）とリボース（糖）に3個のリン酸が結合した物質。末端のリン酸が切り離されて <strong>ADP</strong> とリン酸になるときにエネルギーが放出され、生命活動に使われる。からだの中の ATP の量は少ないが、ADP とリン酸から、呼吸で取り出したエネルギーを使って<strong>くり返し再合成</strong>される。再合成の回数 ＝ 1日の消費量 ÷ からだの中の総量。「▶ スタート」で1日（24時間）を進める。",
    );

    const anim = loop(root, (dt) => {
      st.t = Math.min(24, st.t + dt * 2); // 1秒で2時間
      draw();
    });

    function molecule(x, y) {
      const box = (bx, w, label, fill) => {
        ctx.fillStyle = fill;
        roundRect(ctx, bx, y, w, 30, 6);
        ctx.fill();
        text(ctx, label, bx + w / 2, y + 20, { size: 12, align: "center", bold: true, color: "#fff" });
      };
      box(x, 66, "アデニン", "#4f84c8");
      box(x + 72, 62, "リボース", "#c99a0a");
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i === 2 ? COLORS.orange : "#d0473a";
        ctx.beginPath();
        ctx.arc(x + 156 + i * 34, y + 15, 13, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, "P", x + 156 + i * 34, y + 20, { size: 12, align: "center", bold: true, color: "#fff" });
        if (i) text(ctx, "〜", x + 139 + i * 34, y + 8, { size: 12, align: "center", color: COLORS.red });
      }
      text(ctx, "ATP（リン酸3個）　〜：エネルギーを多く含む結合", x, y + 48, { size: 12, color: COLORS.muted });
    }

    function cycle(turns) {
      const cx = 190,
        cy = 232,
        r = 70;
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      arrow(ctx, cx + r * Math.cos(-0.2), cy + r * Math.sin(-0.2), cx + r * Math.cos(0.25), cy + r * Math.sin(0.25), {
        color: COLORS.red,
        width: 3,
        head: 12,
      });
      arrow(ctx, cx - r * Math.cos(-0.2), cy - r * Math.sin(-0.2), cx - r * Math.cos(0.25), cy - r * Math.sin(0.25), {
        color: COLORS.green,
        width: 3,
        head: 12,
      });
      ctx.fillStyle = "#fff4d6";
      roundRect(ctx, cx - 34, cy - r - 16, 68, 32, 8);
      ctx.fill();
      text(ctx, "ATP", cx, cy - r + 6, { size: 15, bold: true, align: "center" });
      ctx.fillStyle = "#eef1ef";
      roundRect(ctx, cx - 64, cy + r - 16, 128, 32, 8);
      ctx.fill();
      text(ctx, "ADP ＋ リン酸", cx, cy + r + 6, { size: 14, bold: true, align: "center" });
      text(ctx, "分解", cx + r + 12, cy - 18, { size: 13, bold: true, color: COLORS.red });
      text(ctx, "エネルギーを放出", cx + r + 12, cy, { size: 12, color: COLORS.red });
      text(ctx, "→ 生命活動に使う", cx + r + 12, cy + 18, { size: 12, color: COLORS.red });
      text(ctx, "合成", cx - r - 12, cy - 18, { size: 13, bold: true, color: COLORS.green, align: "right" });
      text(ctx, "呼吸で取り出した", cx - r - 12, cy, { size: 12, color: COLORS.green, align: "right" });
      text(ctx, "エネルギーを使う", cx - r - 12, cy + 18, { size: 12, color: COLORS.green, align: "right" });
      text(ctx, `${Math.floor(turns)} 回`, cx, cy - 4, { size: 18, bold: true, align: "center", color: COLORS.orange });
      text(ctx, "再合成された回数", cx, cy + 16, { size: 12, align: "center", color: COLORS.orange });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      text(ctx, P ? P.head : "数値を変えて確かめる", 14, 22, { size: 13, bold: true, color: P ? COLORS.purple : COLORS.muted });
      molecule(20, 46);
      const day = daily(c);
      const used = (day * st.t) / 24;
      const turns = used / c.total;
      cycle(turns);

      // 右：量の比べ
      const x = 420;
      text(ctx, `経過時間：${st.t.toFixed(1)} 時間（24時間で1日）`, x, 62, { size: 14, bold: true });
      const bw = 320;
      const maxV = Math.max(day, c.total);
      text(ctx, `からだの中の ATP：${g(c.total)}（いつもほぼ一定）`, x, 94, { size: 13 });
      ctx.fillStyle = "#e0b416";
      ctx.fillRect(x, 102, Math.max(3, (bw * c.total) / maxV), 16);
      text(ctx, `これまでに消費した ATP：${g(used)}`, x, 146, { size: 13 });
      ctx.fillStyle = "#eef1ef";
      ctx.fillRect(x, 154, bw, 16);
      ctx.fillStyle = COLORS.red;
      ctx.fillRect(x, 154, (bw * used) / maxV, 16);
      text(ctx, "左の回数 ＝ これまでに消費した量 ÷ からだの中の総量", x, 200, { size: 12, color: COLORS.muted });
      text(ctx, "（からだの ATP がすべて何回ずつ再合成されたかにあたる）", x, 218, { size: 12, color: COLORS.muted });

      const L = [];
      if (c.mode === "cell")
        L.push(`1日の消費量 ＝ ${c.perCell.toFixed(1)}×10⁻⁹ g × ${c.cells.toFixed(1)}×10¹³ 個 ＝ ${sci(day)} g ＝ ${g(day)}`);
      else L.push(`1日の消費量 ＝ ${c.perMin} g × 1440 分（60 分 × 24 時間） ＝ ${day} g ＝ ${g(day)}`);
      const n = day / c.total;
      L.push(`再合成の回数 ＝ ${day >= 1e4 ? sci(day) : day} g ÷ ${c.total} g ＝ ${+n.toFixed(1)} 回／日`);
      L.push(`1分子が再合成される間隔 ＝ 86400 秒（1日） ÷ ${+n.toFixed(1)} 回 ≒ ${+(DAY_S / n).toFixed(1)} 秒`);
      L.forEach((l, i) => text(ctx, l, 20, 352 + i * 26, { size: 14, bold: i > 0, color: i === 1 ? COLORS.green : COLORS.ink }));
      text(ctx, `→ からだの ATP 総量の ${+n.toFixed(0)} 倍もの ATP を1日に使っている`, 20, 434, {
        size: 13,
        color: COLORS.orange,
        bold: true,
      });
      text(ctx, "呼吸：細胞質基質で始まり、O₂ を使って多くの ATP をつくる段階はミトコンドリアで進む", 20, 458, {
        size: 12,
        color: COLORS.muted,
      });
    }

    return { destroy: () => anim.stop() };
  },
};

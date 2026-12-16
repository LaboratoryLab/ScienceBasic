// DNAの複製：標識したヌクレオチドを含む培地で複製させ、標識のゆくえを系図で追う（半保存的複製と保存的複製の仮説を比べる）。
// 「複製起点と速さ」では、複製起点から両方向に進む複製にかかる時間・速さ・必要な起点の数を求める。
import { createCanvas, controls, slider, select, button, note, loop, text, arrow, roundRect, lerp, clamp, COLORS } from "./lib.js";

// 1本鎖を 0（標識なし）/1（標識あり）で表し、2本鎖を [a, b] とする。
export function replicate(mols, labeled, conservative = false) {
  const n = labeled ? 1 : 0;
  return mols.flatMap(([a, b]) =>
    conservative
      ? [
          [a, b],
          [n, n],
        ]
      : [
          [a, n],
          [b, n],
        ],
  );
}
export function history(withLabel, without, conservative = false) {
  const gens = [[[0, 0]]];
  for (let i = 0; i < withLabel; i++) gens.push(replicate(gens.at(-1), true, conservative));
  for (let i = 0; i < without; i++) gens.push(replicate(gens.at(-1), false, conservative));
  return gens;
}
export function count(mols) {
  const c = { both: 0, one: 0, none: 0 };
  for (const [a, b] of mols) c[a + b === 2 ? "both" : a + b === 1 ? "one" : "none"]++;
  return c;
}

// 複製起点と速さの条件（L：DNAの大きさ［塩基対］、v：一方向の速さ［塩基対/秒］、T：かかった時間・S期の長さ［秒］）
const FORK = {
  Z: {
    label: "細菌Z：環状DNA 4.8×10⁶ 塩基対・起点1か所・800 塩基対/秒",
    tag: "授業用の問題の条件（問1）",
    kind: "circle",
    name: "細菌Z",
    L: 4.8e6,
    v: 800,
    ask: "time",
  },
  human: {
    label: "ヒトの体細胞：6.0×10⁹ 塩基対・50 塩基対/秒・S期8時間",
    tag: "授業用の問題の条件（問3・問4）",
    kind: "line",
    name: "ヒトの体細胞",
    L: 6.0e9,
    v: 50,
    T: 8 * 3600,
    n: 2100,
    ask: "origins",
  },
  Y: {
    label: "細菌Y：環状DNA 3.6×10⁶ 塩基対・起点1か所・40分で終わる",
    tag: "問題演習の条件（問1）",
    kind: "circle",
    name: "細菌Y",
    L: 3.6e6,
    v: 750,
    T: 40 * 60,
    ask: "speed",
  },
  onion: {
    label: "タマネギの根端の細胞：3.2×10¹⁰ 塩基対・40 塩基対/秒・S期8時間",
    tag: "問題演習の条件（問3・問4）",
    kind: "line",
    name: "タマネギの根端の細胞",
    L: 3.2e10,
    v: 40,
    T: 8 * 3600,
    n: 14000,
    ask: "origins",
  },
};
const ORIGIN_STEPS = [100, 500, 1000, 1500, 2000, 2100, 3000, 5000, 7000, 10000, 14000, 20000, 30000];

// 問題データの simPresets で選べる名前
export const PRESETS = ["replication-01", "replication-01-p", "replication-02", "replication-02-p"];
const PRESET_STATE = {
  "replication-01": { mode: "tree", a: 1, b: 3, tag: "授業用の問題の条件（標識培地で1回 → 標識なしで3回）" },
  "replication-01-p": { mode: "tree", a: 2, b: 1, tag: "問題演習の条件（標識培地で2回 → 標識なしで1回）" },
  "replication-02": { mode: "fork", cond: "Z" },
  "replication-02-p": { mode: "fork", cond: "Y" },
};

const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
// 2.88e6 → "2.9×10⁶"
export function sci(x, digits = 2) {
  if (x < 1000) return `${Math.round(x * 10) / 10}`;
  const e = Math.floor(Math.log10(x));
  let m = (x / 10 ** e).toFixed(digits - 1);
  let ee = e;
  if (Number(m) >= 10) {
    m = (Number(m) / 10).toFixed(digits - 1);
    ee += 1;
  }
  return `${m}×10${String(ee)
    .split("")
    .map((c) => SUP[c])
    .join("")}`;
}
const num = (x) => (Number.isInteger(x) ? `${x}` : `${Math.round(x * 100) / 100}`);
// 秒 → 「3000 秒（50 分）」
function dur(sec) {
  if (sec < 120) return `${num(sec)} 秒`;
  if (sec < 3 * 3600) return `${num(Math.round(sec))} 秒 ＝ ${num(Math.round((sec / 60) * 10) / 10)} 分`;
  return `${sci(sec)} 秒 ≒ ${num(Math.round((sec / 3600) * 10) / 10)} 時間`;
}

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(
      root,
      720,
      470,
      "DNAの複製をくり返したときの、標識された鎖の分かれ方。複製起点から両方向に進む複製の時間と速さ",
    );
    const ui = controls(root);
    const st = {
      mode: "tree",
      a: 1,
      b: 1,
      how: "semi",
      t: 0,
      cond: "Z",
      dirs: 2,
      v: 800,
      n: 2100,
      tag: "",
      ...(PRESET_STATE[preset] || {}),
    };
    if (st.mode === "fork") {
      st.v = FORK[st.cond].v;
      st.n = FORK[st.cond].n || st.n;
    }
    const restart = () => (st.t = 0);
    select(ui, {
      label: "表示",
      value: st.mode,
      options: [
        { value: "tree", label: "標識のゆくえ（DNAの系図）" },
        { value: "fork", label: "複製起点と速さ" },
      ],
      onChange: (v) => {
        st.mode = v;
        restart();
        renderControls();
      },
    });
    button(ui, "はじめから", restart, false);
    const sub = document.createElement("div");
    root.appendChild(sub);
    const noteEl = note(root, "");

    function renderControls() {
      sub.innerHTML = "";
      const c = controls(sub);
      if (st.mode === "tree") {
        select(c, {
          label: "複製のしかた",
          value: st.how,
          options: [
            { value: "semi", label: "半保存的複製（実際の複製）" },
            { value: "cons", label: "保存的複製（仮説）" },
          ],
          onChange: (v) => ((st.how = v), restart()),
        });
        slider(c, {
          label: "標識した培地での複製",
          min: 0,
          max: 2,
          value: st.a,
          format: (v) => `${v}回`,
          onInput: (v) => ((st.a = v), (st.tag = ""), restart()),
        });
        slider(c, {
          label: "そのあと標識なしの培地での複製",
          min: 0,
          max: 3,
          value: st.b,
          format: (v) => `${v}回`,
          onInput: (v) => ((st.b = v), (st.tag = ""), restart()),
        });
        noteEl.innerHTML =
          "DNAが複製されるときは、2本鎖がほどけて、それぞれの鎖を鋳型に新しい鎖がつくられる。できた2本鎖DNAは、もとの鎖1本と新しい鎖1本からなる（<strong>半保存的複製</strong>）。赤い鎖は標識されたヌクレオチドでつくられた鎖。図では、上の分子の2本の鎖がほどけて細い線をたどり、下の2つの分子に1本ずつ受けつがれる。<strong>保存的複製</strong>（仮説）なら、もとの2本鎖はそのまま残り、新しい鎖どうしで別の2本鎖ができる。同じ分子から複製された2分子（図で隣り合う2つ）は、体細胞分裂の後期に2本の染色体として両極へ分かれる。";
      } else {
        select(c, {
          label: "生物",
          value: st.cond,
          options: Object.entries(FORK).map(([value, f]) => ({ value, label: f.label })),
          onChange: (v) => {
            st.cond = v;
            st.v = FORK[v].v;
            st.n = FORK[v].n || st.n;
            restart();
            renderControls();
          },
        });
        select(c, {
          label: "進む方向",
          value: String(st.dirs),
          options: [
            { value: "2", label: "起点から両方向（実際）" },
            { value: "1", label: "一方向だけと考えた場合（誤り）" },
          ],
          onChange: (v) => ((st.dirs = Number(v)), restart()),
        });
        const f = FORK[st.cond];
        if (f.kind === "circle")
          slider(c, {
            label: "一方向に進む速さ",
            min: 100,
            max: 1600,
            step: 50,
            value: st.v,
            format: (v) => `${v} 塩基対/秒`,
            onInput: (v) => ((st.v = v), restart()),
          });
        else
          slider(c, {
            label: "複製起点の数",
            min: 0,
            max: ORIGIN_STEPS.length - 1,
            step: 1,
            value: Math.max(0, ORIGIN_STEPS.indexOf(st.n)),
            format: (i) => `${ORIGIN_STEPS[i]} か所`,
            onInput: (i) => ((st.n = ORIGIN_STEPS[i]), restart()),
          });
        noteEl.innerHTML =
          "複製は<strong>複製起点</strong>から始まり、2本鎖がほどけながら<strong>両方向</strong>に進む（進んでいる先端が複製フォーク）。1か所の起点からは2つの方向へ同時に進むので、DNA全体を進む速さは一方向の速さの2倍になり、それぞれの方向が半分ずつを受けもつ。真核細胞のDNAはとても大きいが、多数の起点から同時に複製するので、限られたS期のうちに複製を終えられる。複製が終わると細胞あたりのDNA量は2倍になり、分裂でもとにもどる。";
      }
    }
    renderControls();

    const anim = loop(root, (dt) => {
      st.t += dt;
      ctx.clearRect(0, 0, W, H);
      if (st.mode === "tree") drawTree();
      else drawFork();
    });

    const OLD_INK = "#3b4a5a";
    const STEP = 2.4; // 1回の複製にかける秒数
    const ink = (lab) => (lab ? COLORS.red : OLD_INK);

    // 系図：各2本鎖DNAは [左の鎖, 右の鎖]。
    // 半保存的複製では、左の鎖は左の子へ、右の鎖は右の子へ受けつがれ、それぞれの内側に培地のヌクレオチドで新しい鎖がつくられる。
    // 保存的複製（仮説）では、もとの2本鎖は左の子にそのまま残り、右の子は新しい鎖2本でできる。
    function tree() {
      const cons = st.how === "cons";
      const gens = [[{ s: [0, 0], parent: -1, side: 0 }]];
      const media = [];
      for (let i = 0; i < st.a + st.b; i++) {
        const n = i < st.a ? 1 : 0;
        media.push(n);
        const next = [];
        gens.at(-1).forEach((m, pi) => {
          if (cons) {
            next.push({ s: [m.s[0], m.s[1]], parent: pi, side: 0, kept: true });
            next.push({ s: [n, n], parent: pi, side: 1, fresh: true });
          } else {
            next.push({ s: [m.s[0], n], parent: pi, side: 0 });
            next.push({ s: [n, m.s[1]], parent: pi, side: 1 });
          }
        });
        gens.push(next);
      }
      return { gens, media };
    }

    function line(x1, y1, x2, y2, color, w = 3, alpha = 1, dash = []) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.lineCap = "round";
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    function drawTree() {
      const cons = st.how === "cons";
      const { gens, media } = tree();
      const last = gens.length - 1;
      const step = Math.min(last, Math.floor(st.t / STEP)); // いま進んでいる複製（0 なら1回目）
      const u = last === 0 ? 1 : clamp((st.t - step * STEP) / STEP, 0, 1);
      const done = st.t >= last * STEP; // すべて終わった
      const shownRow = done ? last : step + (u > 0 ? 1 : 0);

      text(ctx, cons ? "保存的複製（仮説）の場合のDNAの系図" : "半保存的複製のDNAの系図", 20, 24, {
        size: 14,
        bold: true,
        color: cons ? COLORS.purple : COLORS.ink,
      });
      text(ctx, "縦の2本の線が2本鎖DNA1分子、細い線は鎖が受けつがれた先", 20, 44, { size: 12, color: COLORS.muted });
      if (st.tag) text(ctx, st.tag, 700, 24, { size: 12, bold: true, color: COLORS.blue, align: "right" });
      // 凡例
      line(560, 40, 590, 40, COLORS.red);
      text(ctx, "標識あり", 596, 44, { size: 12 });
      line(560, 58, 590, 58, OLD_INK);
      text(ctx, "標識なし", 596, 62, { size: 12 });

      const top = 80,
        bottom = 370; // 最後の行の分子の下端
      const left = 140,
        width = 560;
      const leaves = 2 ** last;
      const gap = clamp(width / leaves / 4.5, 4, 16); // 2本鎖の間かくの半分
      const lw = gap >= 10 ? 5 : gap >= 6 ? 4 : 2.6; // 鎖の太さ
      const mh = last === 0 ? 60 : clamp((bottom - top) / last - 22, 16, 60); // 分子の高さ
      const rowH = last === 0 ? 0 : (bottom - top - mh) / last;
      const posX = (g, i) => left + ((i + 0.5) * width) / 2 ** g;
      const rowY = (g) => top + g * rowH;
      // その世代の分子がほどけた割合（次の複製が始まると、上から2本の鎖が離れていく）。保存的複製ではほどけたままにならない
      const openOf = (g) => (cons ? 0 : g < step || (done && g < last) ? 1 : !done && g === step ? clamp(u / 0.25, 0, 1) : 0);
      // 塩基対（2本の鎖をつなぐ横棒）。y0 は分子の上端。from〜to（上端からの距離）の範囲だけ描く
      const rungs = (x1, x2, y0, from, to) => {
        if (gap < 5) return;
        const n = Math.max(2, Math.floor(mh / 9));
        for (let k = 0; k < n; k++) {
          const d = ((k + 0.5) * mh) / n;
          if (d >= from && d <= to) line(x1 + lw / 2, y0 + d, x2 - lw / 2, y0 + d, "#9aa7b3", 1.2);
        }
      };
      const beads = (nx, y, grow, lab, dir) => {
        ctx.fillStyle = ink(lab);
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.arc(nx + dir * (lw + 3 + k * 5), y + mh * grow + 3 + k * 4, lw * 0.6 + 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      // 行の見出しと培地の帯
      for (let g = 0; g <= Math.min(shownRow, last); g++) {
        const y = rowY(g);
        if (g > 0) {
          const lab = media[g - 1];
          ctx.fillStyle = lab ? "rgba(208,71,58,0.07)" : "rgba(59,74,90,0.05)";
          ctx.fillRect(left - 10, y - 8, width + 20, mh + 16);
          // 培地中のヌクレオチド（小さな粒）
          ctx.fillStyle = lab ? COLORS.red : OLD_INK;
          ctx.globalAlpha = 0.28;
          for (let k = 0; k < 26; k++) {
            const fx = left - 4 + ((k * 97.3 + g * 41) % (width + 8));
            const fy = y - 4 + ((k * 37.1 + g * 13) % (mh + 8));
            ctx.beginPath();
            ctx.arc(fx, fy, 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        const label = g === 0 ? "はじめ" : g <= st.a ? `標識あり培地で\n${g}回目` : `標識なし培地で\n${g - st.a}回目`;
        label
          .split("\n")
          .forEach((s, k) =>
            text(ctx, s, 20, y + mh / 2 - 2 + k * 16, { size: 12, color: g && g <= st.a ? COLORS.red : COLORS.muted, bold: k === 1 }),
          );
      }

      // 確定した世代：つながりの線と分子
      for (let g = 0; g <= last; g++) {
        const animating = !done && g === step + 1;
        if (g > shownRow) break;
        gens[g].forEach((m, i) => {
          const x = posX(g, i),
            y = rowY(g);
          const xs = [x - gap, x + gap];
          if (g === 0) {
            // はじめのDNA：複製が始まると2本の鎖がほどけていく
            const open = openOf(0);
            rungs(xs[0], xs[1], y, mh * open, mh);
            line(xs[0], y, xs[0], y + mh, ink(m.s[0]), lw, 1);
            line(xs[1], y, xs[1], y + mh, ink(m.s[1]), lw, 1);
            return;
          }
          const ppx = posX(g - 1, m.parent);
          const py = rowY(g - 1) + mh;
          const tr = animating ? clamp(u / 0.4, 0, 1) : 1; // 古い鎖が移動する割合
          const grow = animating ? clamp((u - 0.45) / 0.45, 0, 1) : 1; // 新しい鎖ができた割合
          if (m.kept) {
            // 保存的複製：もとの2本鎖がそのまま移る
            rungs(xs[0], xs[1], y, 0, mh * (animating ? tr : 1));
            [0, 1].forEach((k) => {
              const px = ppx + (k ? gap : -gap);
              const cx = lerp(px, xs[k], tr),
                cy = lerp(py, y, tr);
              line(px, py, cx, cy, ink(m.s[k]), 1.6, 0.5);
              line(cx, cy, cx, cy + mh, ink(m.s[k]), lw);
            });
          } else if (m.fresh) {
            // 保存的複製：新しい鎖2本だけでできた2本鎖
            line(ppx, py, x, y, COLORS.purple, 1.4, 0.45, [4, 4]);
            if (grow > 0) {
              rungs(xs[0], xs[1], y, 0, mh * grow);
              [0, 1].forEach((k) => line(xs[k], y, xs[k], y + mh * grow, ink(m.s[k]), lw));
              if (grow < 1) [0, 1].forEach((k) => beads(xs[k], y, grow, m.s[k], k ? 1 : -1));
            }
          } else {
            // 半保存的複製：親の鎖からこの分子の古い鎖へのつながり
            const px = ppx + (m.side ? gap : -gap);
            const oldX = xs[m.side];
            const oldLab = m.s[m.side];
            const cx = lerp(px, oldX, tr),
              cy = lerp(py, y, tr);
            line(px, py, cx, cy, ink(oldLab), 1.6, 0.5);
            line(cx, cy, cx, cy + mh, ink(oldLab), lw);
            // 新しい鎖：古い鎖を鋳型に、培地のヌクレオチドで上から順につくられる
            const newLab = m.s[1 - m.side];
            const nx = xs[1 - m.side];
            if (grow > 0) {
              rungs(Math.min(nx, oldX), Math.max(nx, oldX), y, openOf(g) * mh, mh * grow);
              line(nx, y, nx, y + mh * grow, ink(newLab), lw);
              if (grow < 1) beads(nx, y, grow, newLab, m.side ? -1 : 1);
            }
          }
        });
      }

      // 集計
      const row = Math.max(0, Math.min(shownRow, last));
      const finished = done || (row === step + 1 ? u >= 0.9 : true);
      const showRow = finished ? row : row - 1;
      const mols = gens[showRow].map((m) => m.s);
      const c = count(mols);
      const strands = mols.reduce((a, [p, q]) => a + p + q, 0);
      const bx = 20,
        by = 402;
      ctx.fillStyle = "#f3f7f5";
      roundRect(ctx, bx, by - 22, 680, 86, 8);
      ctx.fill();
      text(
        ctx,
        `${showRow}回目の複製のあと　DNA ${mols.length}分子（鎖 ${mols.length * 2}本）のうち、標識された鎖 ${strands}本`,
        bx + 10,
        by - 2,
        {
          size: 13,
        },
      );
      text(ctx, `2本とも標識：${c.both}分子`, bx + 10, by + 20, { size: 13, color: COLORS.red, bold: true });
      text(ctx, `1本だけ標識：${c.one}分子`, bx + 200, by + 20, { size: 13, color: COLORS.orange, bold: true });
      text(ctx, `標識なし：${c.none}分子`, bx + 390, by + 20, { size: 13, color: OLD_INK, bold: true });
      if (showRow > 0) {
        // 同じ分子から複製された2分子（染色分体）は、分裂期後期に2本の染色体として両極へ分かれる
        const pairs = { two: 0, one: 0, zero: 0 };
        for (let k = 0; k < mols.length; k += 2) {
          const l = (mols[k][0] + mols[k][1] > 0 ? 1 : 0) + (mols[k + 1][0] + mols[k + 1][1] > 0 ? 1 : 0);
          pairs[["zero", "one", "two"][l]]++;
        }
        const all = mols.length / 2;
        const msg =
          pairs.two === all
            ? "後期に分かれる2本の染色体：どの組も2本とも標識あり"
            : pairs.one === all
              ? "後期に分かれる2本の染色体：どの組も一方だけに標識"
              : pairs.zero === all
                ? "後期に分かれる2本の染色体：どの組にも標識なし"
                : `後期に分かれる2本の染色体：2本とも標識 ${pairs.two}組・一方だけ ${pairs.one}組・どちらもなし ${pairs.zero}組`;
        text(ctx, msg, bx + 10, by + 46, { size: 13, bold: true, color: COLORS.purple });
      }
    }

    // ---------- 複製起点と速さ ----------
    function drawFork() {
      const f = FORK[st.cond];
      const d = st.dirs;
      const circle = f.kind === "circle";
      const n = circle ? 1 : st.n;
      const v = circle ? st.v : f.v;
      const finish = f.L / (d * v * n); // 秒
      const PLAY = 6; // アニメーションの秒数
      const prog = clamp(st.t / PLAY, 0, 1);
      const elapsed = prog * finish;
      text(ctx, f.tag, 20, 24, { size: 13, bold: true, color: COLORS.blue });
      text(ctx, `${f.name}のDNA（${sci(f.L)} 塩基対）`, 20, 46, { size: 14, bold: true });

      if (circle) drawCircleDNA(prog, d);
      else drawLineDNA(prog, d, n);

      // 経過
      const tLabel = elapsed < 3 * 3600 ? `${Math.round(elapsed / 60)} 分` : `${Math.round((elapsed / 3600) * 10) / 10} 時間`;
      text(ctx, `経過：${tLabel}　複製された割合：${Math.round(prog * 100)}％`, 20, 404, { size: 13, bold: true });
      if (!circle) {
        const ok = finish <= f.T + 1;
        text(
          ctx,
          `起点 ${n} か所なら、終わるまで ${Math.round((finish / 3600) * 10) / 10} 時間 → S期（8時間）に${ok ? "間に合う" : "間に合わない"}`,
          20,
          428,
          { size: 13, bold: true, color: ok ? COLORS.green : COLORS.red },
        );
        text(ctx, `DNA量：G₁期 ${sci(f.L)} → 複製後（G₂期）${sci(f.L * 2)} → 分裂後の娘細胞 ${sci(f.L)} 塩基対`, 20, 452, { size: 13 });
      } else {
        text(ctx, `この速さなら、終わるまで ${dur(finish)}`, 20, 428, { size: 13, bold: true, color: COLORS.green });
        text(ctx, "複製が終わると環状DNAが2分子になり、分裂で1分子ずつ分かれる", 20, 452, { size: 13 });
      }

      // 右：計算
      const x0 = 452;
      ctx.fillStyle = "#f3f7f5";
      roundRect(ctx, 440, 60, 270, 320, 8);
      ctx.fill();
      const L = [];
      const dirTxt = d === 2 ? "× 2（両方向）" : "（一方向だけ）";
      if (f.ask === "time") {
        L.push(["かかる時間を求める", { bold: true, color: COLORS.purple }]);
        L.push([`DNA全体を進む速さ`]);
        L.push([`＝ ${v} ${dirTxt} ＝ ${v * d} 塩基対/秒`]);
        L.push([`かかる時間 ＝ ${sci(f.L)} ÷ ${v * d}`]);
        L.push([`＝ ${dur(f.L / (v * d))}`, { bold: true }]);
      } else if (f.ask === "speed") {
        const share = f.L / d;
        L.push(["一方向の速さを求める", { bold: true, color: COLORS.purple }]);
        L.push([`${f.T / 60} 分 ＝ ${f.T} 秒`]);
        L.push([d === 2 ? "一方向が受けもつ長さ（半分）" : "一方向が受けもつ長さ（全部）"]);
        L.push([`＝ ${sci(f.L)} ÷ ${d} ＝ ${sci(share)} 塩基対`]);
        L.push([`速さ ＝ ${sci(share)} ÷ ${f.T}`]);
        L.push([`＝ ${num(share / f.T)} 塩基対/秒`, { bold: true }]);
        L.push([`（スライダーを ${num(share / f.T)} にすると、`, { color: COLORS.muted }]);
        L.push([`　ちょうど ${f.T / 60} 分で終わる）`, { color: COLORS.muted }]);
      } else {
        const per = v * d * f.T;
        L.push(["必要な複製起点の数を求める", { bold: true, color: COLORS.purple }]);
        L.push([`1か所あたりの速さ ＝ ${v} ${dirTxt}`]);
        L.push([`＝ ${v * d} 塩基対/秒`]);
        L.push([`S期 8時間 ＝ ${8 * 3600} 秒`]);
        L.push([`1か所が複製できる長さ`]);
        L.push([`＝ ${v * d} × ${8 * 3600} ≒ ${sci(per)} 塩基対`]);
        L.push([`必要な数 ＝ ${sci(f.L)} ÷ ${sci(per)}`]);
        L.push([`≒ ${sci(f.L / per)} か所`, { bold: true }]);
      }
      if (d === 1) L.push(["一方向だけと考えると、答えが2倍ずれる", { color: COLORS.red, bold: true }]);
      L.forEach(([s, o = {}], i) => text(ctx, s, x0, 88 + i * 26, { size: 13, ...o }));
    }

    // 環状DNA：上の複製起点から両方向（または一方向）に複製が進む
    function drawCircleDNA(prog, d) {
      const cx = 220,
        cy = 205,
        R = 112;
      const start = -Math.PI / 2;
      const span = Math.PI * 2 * prog; // 複製された角度の合計
      const arcs = d === 2 ? [[start - span / 2, start + span / 2]] : [[start, start + span]];
      // もとの2本鎖
      ctx.lineWidth = 4;
      ctx.strokeStyle = OLD_INK;
      for (const r of [R, R - 9]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      // 複製された部分：内側にもう1組の2本鎖（新しい鎖は青）
      for (const [a0, a1] of arcs) {
        if (a1 - a0 < 0.001) continue;
        ctx.strokeStyle = "rgba(47,111,179,0.9)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, R - 9, a0, a1);
        ctx.stroke();
        ctx.strokeStyle = OLD_INK;
        ctx.beginPath();
        ctx.arc(cx, cy, R - 34, a0, a1);
        ctx.stroke();
        ctx.strokeStyle = "rgba(47,111,179,0.9)";
        ctx.beginPath();
        ctx.arc(cx, cy, R - 43, a0, a1);
        ctx.stroke();
      }
      // 複製起点
      ctx.fillStyle = COLORS.green;
      ctx.beginPath();
      ctx.arc(cx, cy - R + 4, 7, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, "複製起点", cx, cy - R - 30, { size: 12, align: "center", bold: true, color: COLORS.green });
      // 複製フォークと進む向き
      if (prog < 1) {
        const forks = d === 2 ? [start - span / 2, start + span / 2] : [start + span];
        forks.forEach((a, k) => {
          const dir = d === 2 && k === 0 ? -1 : 1;
          const fx = cx + Math.cos(a) * (R - 20),
            fy = cy + Math.sin(a) * (R - 20);
          ctx.fillStyle = COLORS.orange;
          ctx.beginPath();
          ctx.arc(fx, fy, 6, 0, Math.PI * 2);
          ctx.fill();
          const a2 = a + dir * 0.28;
          arrow(ctx, cx + Math.cos(a) * (R + 16), cy + Math.sin(a) * (R + 16), cx + Math.cos(a2) * (R + 16), cy + Math.sin(a2) * (R + 16), {
            color: COLORS.orange,
            width: 2.5,
          });
        });
      } else {
        text(ctx, "複製が終わり", cx, cy - 4, { size: 13, align: "center", bold: true, color: COLORS.green });
        text(ctx, "2分子になった", cx, cy + 16, { size: 13, align: "center", bold: true, color: COLORS.green });
      }
      legend(20, 352);
    }

    // 凡例（2行）
    function legend(x, y) {
      const dot = (dx, dy, col) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(dx, dy, 5, 0, Math.PI * 2);
        ctx.fill();
      };
      dot(x + 5, y - 4, COLORS.green);
      text(ctx, "複製起点", x + 14, y, { size: 12, color: COLORS.muted });
      dot(x + 85, y - 4, COLORS.orange);
      text(ctx, "複製フォーク（複製が進んでいる先端）", x + 94, y, { size: 12, color: COLORS.muted });
      const bar = (dx, dy, col) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx + 18, dy);
        ctx.stroke();
      };
      bar(x, y + 18, OLD_INK);
      text(ctx, "もとの鎖", x + 24, y + 22, { size: 12, color: COLORS.muted });
      bar(x + 85, y + 18, "rgba(47,111,179,0.9)");
      text(ctx, "新しくつくられた鎖", x + 109, y + 22, { size: 12, color: COLORS.muted });
    }

    // 線状のDNAの一部：等間隔に並んだ複製起点から、泡（複製された部分）が広がる
    function drawLineDNA(prog, d, n) {
      const x1 = 30,
        x2 = 420,
        y = 210;
      const K = 5; // 図に描く起点の数
      const sp = (x2 - x1) / K;
      ctx.lineWidth = 3;
      // 複製されていない部分
      ctx.strokeStyle = OLD_INK;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
      for (let k = 0; k < K; k++) {
        const ox = x1 + sp * (k + 0.5);
        const w = d === 2 ? (sp / 2) * prog : sp * prog;
        const a = d === 2 ? ox - w : ox,
          b = ox + w;
        if (b - a > 0.5) {
          // 泡：上下2本の2本鎖
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(a, y - 3, b - a, 6);
          for (const s of [-1, 1]) {
            ctx.strokeStyle = OLD_INK;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(a, y);
            ctx.bezierCurveTo(a + 8, y + s * 14, b - 8, y + s * 14, b, y);
            ctx.stroke();
            ctx.strokeStyle = "rgba(47,111,179,0.9)";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(a + 2, y + s * 4);
            ctx.bezierCurveTo(a + 10, y + s * 18, b - 10, y + s * 18, b - 2, y + s * 4);
            ctx.stroke();
          }
        }
        ctx.fillStyle = COLORS.green;
        ctx.beginPath();
        ctx.arc(ox, y, 5, 0, Math.PI * 2);
        ctx.fill();
        if (prog < 1) {
          for (const e of d === 2 ? [a, b] : [b]) {
            ctx.fillStyle = COLORS.orange;
            ctx.beginPath();
            ctx.arc(e, y, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      text(ctx, `DNAの一部だけを描いている（実際の起点は ${n} か所）`, x1, y + 60, { size: 12, color: COLORS.muted });
      legend(x1, y + 90);
      // 縮尺：起点1か所が受けもつ長さ
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x1, y - 40);
      ctx.lineTo(x1 + sp, y - 40);
      ctx.stroke();
      text(ctx, `起点1か所の受けもち：${sci(FORK[st.cond].L / n)} 塩基対`, x1, y - 48, { size: 12, color: COLORS.muted });
    }

    return { destroy: () => anim.stop() };
  },
};

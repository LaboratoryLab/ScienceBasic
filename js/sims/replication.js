// DNAの半保存的複製：標識したヌクレオチドを含む培地で複製させ、標識のゆくえを追う
import { createCanvas, controls, slider, button, note, loop, text, roundRect, lerp, clamp, COLORS } from "./lib.js";

// 1本鎖を 0（標識なし）/1（標識あり）で表し、2本鎖を [a, b] とする。
export function replicate(mols, labeled) {
  const n = labeled ? 1 : 0;
  return mols.flatMap(([a, b]) => [
    [a, n],
    [b, n],
  ]);
}
export function history(withLabel, without) {
  const gens = [[[0, 0]]];
  for (let i = 0; i < withLabel; i++) gens.push(replicate(gens.at(-1), true));
  for (let i = 0; i < without; i++) gens.push(replicate(gens.at(-1), false));
  return gens;
}
export function count(mols) {
  const c = { both: 0, one: 0, none: 0 };
  for (const [a, b] of mols) c[a + b === 2 ? "both" : a + b === 1 ? "one" : "none"]++;
  return c;
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 440, "DNAの複製をくり返したときの、標識された鎖の分かれ方");
    const ui = controls(root);
    const st = { a: 1, b: 1, t: 0 };
    const restart = () => (st.t = 0);
    slider(ui, { label: "標識した培地での複製", min: 0, max: 2, value: st.a, format: (v) => `${v}回`, onInput: (v) => ((st.a = v), restart()) });
    slider(ui, { label: "そのあと標識なしの培地での複製", min: 0, max: 3, value: st.b, format: (v) => `${v}回`, onInput: (v) => ((st.b = v), restart()) });
    button(ui, "はじめから", restart, false);
    note(
      root,
      "DNAが複製されるときは、2本鎖がほどけて、それぞれの鎖を鋳型に新しい鎖がつくられる。できた2本鎖DNAは、もとの鎖1本と新しい鎖1本からなる（<strong>半保存的複製</strong>）。赤い鎖は標識されたヌクレオチドでつくられた鎖。図では、上の分子の2本の鎖がほどけて細い線をたどり、下の2つの分子に1本ずつ受けつがれる。その横に培地のヌクレオチド（帯の中の粒）が並んで新しい鎖がつくられ、横棒（塩基対）で結びついて新しい2本鎖になる。体細胞分裂では、複製されたDNAが分裂期後期に2つの染色体に分かれて両極へ移動するので、1回目の分裂後期では両方の染色体に標識が見られる。",
    );

    const anim = loop(root, (dt) => {
      st.t += dt;
      draw();
    });

    const OLD_INK = "#3b4a5a";
    const STEP = 2.4; // 1回の複製にかける秒数
    const ink = (lab) => (lab ? COLORS.red : OLD_INK);

    // 系図：各2本鎖DNAは [左の鎖, 右の鎖]。複製すると、左の鎖は左の子へ、右の鎖は右の子へ受けつがれ、
    // それぞれの内側に培地のヌクレオチドで新しい鎖がつくられる。
    function tree() {
      const gens = [[{ s: [0, 0], parent: -1, side: 0 }]];
      const media = [];
      for (let i = 0; i < st.a + st.b; i++) {
        const n = i < st.a ? 1 : 0;
        media.push(n);
        const next = [];
        gens.at(-1).forEach((m, pi) => {
          next.push({ s: [m.s[0], n], parent: pi, side: 0 });
          next.push({ s: [n, m.s[1]], parent: pi, side: 1 });
        });
        gens.push(next);
      }
      return { gens, media };
    }

    function line(x1, y1, x2, y2, color, w = 3, alpha = 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const { gens, media } = tree();
      const last = gens.length - 1;
      const step = Math.min(last, Math.floor(st.t / STEP)); // いま進んでいる複製（0 なら1回目）
      const u = last === 0 ? 1 : clamp((st.t - step * STEP) / STEP, 0, 1);
      const done = st.t >= last * STEP; // すべて終わった
      const shownRow = done ? last : step + (u > 0 ? 1 : 0);

      text(ctx, "DNAの系図（縦の2本の線が2本鎖DNA1分子、細い線は鎖が受けつがれた先）", 20, 24, { size: 13, bold: true });
      // 凡例
      line(560, 40, 590, 40, COLORS.red);
      text(ctx, "標識あり", 596, 44, { size: 12 });
      line(560, 58, 590, 58, OLD_INK);
      text(ctx, "標識なし", 596, 62, { size: 12 });

      const top = 76,
        bottom = 372; // 最後の行の分子の下端
      const left = 140,
        width = 560;
      const leaves = 2 ** last;
      const gap = clamp(width / leaves / 4.5, 4, 16); // 2本鎖の間かくの半分
      const lw = gap >= 10 ? 5 : gap >= 6 ? 4 : 2.6; // 鎖の太さ
      const mh0 = last === 0 ? 60 : clamp((bottom - top) / last - 22, 16, 60); // 分子の高さ
      const rowH = last === 0 ? 0 : (bottom - top - mh0) / last;
      const mh = mh0;
      const posX = (g, i) => left + ((i + 0.5) * width) / 2 ** g;
      const rowY = (g) => top + g * rowH;
      // その世代の分子がほどけた割合（次の複製が始まると、上から2本の鎖が離れていく）
      const openOf = (g) => (g < step || (done && g < last) ? 1 : !done && g === step ? clamp(u / 0.25, 0, 1) : 0);
      // 塩基対（2本の鎖をつなぐ横棒）
      // y0 は分子の上端。from〜to（上端からの距離）の範囲だけ描く
      const rungs = (x1, x2, y0, from, to) => {
        if (gap < 5) return;
        const n = Math.max(2, Math.floor(mh / 9));
        for (let k = 0; k < n; k++) {
          const d = ((k + 0.5) * mh) / n;
          if (d >= from && d <= to) line(x1 + lw / 2, y0 + d, x2 - lw / 2, y0 + d, "#9aa7b3", 1.2);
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
        label.split("\n").forEach((s, k) =>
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
          if (g > 0) {
            // 親の鎖からこの分子の古い鎖へのつながり
            const px = posX(g - 1, m.parent) + (m.side ? gap : -gap);
            const py = rowY(g - 1) + mh;
            const oldX = xs[m.side];
            const oldLab = m.s[m.side];
            const tr = animating ? clamp(u / 0.4, 0, 1) : 1; // 古い鎖が移動する割合
            const cx = lerp(px, oldX, tr),
              cy = lerp(py, y, tr);
            line(px, py, cx, cy, ink(oldLab), 1.6, 0.5);
            // 古い鎖（親から受けつがれた鎖）
            line(cx, cy, cx, cy + mh, ink(oldLab), lw);
            // 新しい鎖：古い鎖を鋳型に、培地のヌクレオチドで上から順につくられる
            const grow = animating ? clamp((u - 0.45) / 0.45, 0, 1) : 1;
            const newLab = m.s[1 - m.side];
            const nx = xs[1 - m.side];
            if (grow > 0) {
              rungs(Math.min(nx, oldX), Math.max(nx, oldX), y, openOf(g) * mh, mh * grow);
              line(nx, y, nx, y + mh * grow, ink(newLab), lw);
              if (grow < 1) {
                ctx.fillStyle = ink(newLab);
                for (let k = 0; k < 3; k++) {
                  ctx.beginPath();
                  ctx.arc(nx + (m.side ? -1 : 1) * (lw + 3 + k * 5), y + mh * grow + 3 + k * 4, lw * 0.6 + 0.6, 0, Math.PI * 2);
                  ctx.fill();
                }
              }
            }
          } else {
            // はじめのDNA：複製が始まると2本の鎖がほどけていく
            const open = openOf(0);
            rungs(xs[0], xs[1], y, mh * open, mh);
            line(xs[0], y, xs[0], y + mh, ink(m.s[0]), lw, 1);
            line(xs[1], y, xs[1], y + mh, ink(m.s[1]), lw, 1);
          }
        });
      }

      // 集計
      const row = Math.max(0, Math.min(shownRow, last));
      const finished = done || (row === step + 1 ? u >= 0.9 : true);
      const showRow = finished ? row : row - 1;
      const c = count(gens[showRow].map((m) => m.s));
      const bx = 20,
        by = 402;
      ctx.fillStyle = "#f3f7f5";
      roundRect(ctx, bx, by - 22, 680, 54, 8);
      ctx.fill();
      text(ctx, `${showRow}回目の複製のあと　DNA ${gens[showRow].length}分子のうち`, bx + 10, by - 2, { size: 13 });
      text(ctx, `2本とも標識：${c.both}`, bx + 10, by + 20, { size: 13, color: COLORS.red, bold: true });
      text(ctx, `1本だけ標識：${c.one}`, bx + 200, by + 20, { size: 13, color: COLORS.orange, bold: true });
      text(ctx, `標識なし：${c.none}`, bx + 390, by + 20, { size: 13, color: OLD_INK, bold: true });
    }
    return { destroy: () => anim.stop() };
  },
};

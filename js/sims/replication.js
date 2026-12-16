// DNAの半保存的複製：標識したヌクレオチドを含む培地で複製させ、標識のゆくえを追う
import { createCanvas, controls, slider, button, note, loop, text, roundRect, COLORS } from "./lib.js";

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
    const { ctx, W, H } = createCanvas(root, 720, 400, "DNAの複製をくり返したときの、標識された鎖の分かれ方");
    const ui = controls(root);
    const st = { a: 1, b: 1, t: 0 };
    const restart = () => (st.t = 0);
    slider(ui, { label: "標識した培地での複製", min: 0, max: 2, value: st.a, format: (v) => `${v}回`, onInput: (v) => ((st.a = v), restart()) });
    slider(ui, { label: "そのあと標識なしの培地での複製", min: 0, max: 3, value: st.b, format: (v) => `${v}回`, onInput: (v) => ((st.b = v), restart()) });
    button(ui, "はじめから", restart, false);
    note(
      root,
      "DNAが複製されるときは、2本鎖がほどけて、それぞれの鎖を鋳型に新しい鎖がつくられる。できた2本鎖DNAは、もとの鎖1本と新しい鎖1本からなる（<strong>半保存的複製</strong>）。赤い鎖は標識されたヌクレオチドでつくられた鎖。体細胞分裂では、複製されたDNAが分裂期後期に2つの染色体に分かれて両極へ移動するので、1回目の分裂後期では両方の染色体に標識が見られる。",
    );

    const anim = loop(root, (dt) => {
      st.t += dt;
      draw();
    });

    function strand(x, y, w, lab) {
      ctx.strokeStyle = lab ? COLORS.red : "#3b4a5a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.stroke();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const gens = history(st.a, st.b);
      const shown = Math.min(gens.length - 1, Math.floor(st.t / 1.2));
      text(ctx, "複製の回数ごとのDNA（1本の線が1本鎖）", 20, 26, { size: 13, bold: true });
      const rowH = 300 / gens.length;
      gens.forEach((mols, g) => {
        if (g > shown) return;
        const y = 50 + g * rowH;
        const label = g === 0 ? "はじめ" : g <= st.a ? `標識あり ${g}回目` : `標識なし ${g - st.a}回目`;
        text(ctx, label, 20, y + 14, { size: 12, color: g && g <= st.a ? COLORS.red : COLORS.muted });
        const n = mols.length;
        const w = Math.min(60, 440 / n - 6);
        mols.forEach(([a, b], i) => {
          const x = 150 + i * (w + 6);
          const fresh = g === shown ? Math.min(1, (st.t - g * 1.2) / 0.8) : 1;
          strand(x, y + 6, w, a);
          strand(x, y + 14, w * fresh, b);
        });
      });
      // 集計
      const c = count(gens[shown]);
      const bx = 20,
        by = 360;
      ctx.fillStyle = "#f3f7f5";
      roundRect(ctx, bx, by - 22, 680, 54, 8);
      ctx.fill();
      text(ctx, `${shown}回目の複製のあと　DNA ${gens[shown].length}分子のうち`, bx + 10, by - 2, { size: 13 });
      text(ctx, `2本とも標識：${c.both}`, bx + 10, by + 20, { size: 13, color: COLORS.red, bold: true });
      text(ctx, `1本だけ標識：${c.one}`, bx + 200, by + 20, { size: 13, color: COLORS.orange, bold: true });
      text(ctx, `標識なし：${c.none}`, bx + 390, by + 20, { size: 13, color: "#3b4a5a", bold: true });
      ctx.strokeStyle = COLORS.red;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(600, 30);
      ctx.lineTo(630, 30);
      ctx.stroke();
      text(ctx, "標識あり", 636, 34, { size: 12 });
      ctx.strokeStyle = "#3b4a5a";
      ctx.beginPath();
      ctx.moveTo(600, 48);
      ctx.lineTo(630, 48);
      ctx.stroke();
      text(ctx, "標識なし", 636, 52, { size: 12 });
    }
    return { destroy: () => anim.stop() };
  },
};

// 酸・塩基のイオンの移動：リトマス紙に電圧をかけると、色の変わった部分がどちらへ広がるか
import { createCanvas, controls, select, button, note, loop, text, roundRect, rng, COLORS } from "./lib.js";

export const THREADS = {
  hcl: { label: "塩酸をしみこませた糸＋青色リトマス紙", ion: "H⁺", partner: "Cl⁻", dir: -1, paper: "#6f9fd8", mark: "#e0584a", markName: "赤色" },
  naoh: { label: "水酸化ナトリウム水溶液の糸＋赤色リトマス紙", ion: "OH⁻", partner: "Na⁺", dir: 1, paper: "#e3858a", mark: "#4f7fcf", markName: "青色" },
  nacl: { label: "食塩水をしみこませた糸＋青色リトマス紙", ion: "", partner: "", dir: 0, paper: "#6f9fd8", mark: "", markName: "" },
};
// dir：色を変えるイオンが動く向き。−1 は陰極（左）側、+1 は陽極（右）側
// 電圧をかけて t 秒後の、色の変わった部分の左端・右端（糸の位置を 0 とした相対位置、px）
export function stain(key, t, on) {
  const th = THREADS[key];
  if (!th.ion) return [0, 0];
  const w = 10 + Math.min(4, t) * 2; // 電圧がなくても少しはにじむ
  if (!on) return [-w, w];
  const d = Math.min(230, t * 26);
  return th.dir < 0 ? [-w - d, w] : [-w, w + d];
}

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 360, "リトマス紙の上の糸から、電圧をかけると色の変わった部分が一方の極へ広がる様子");
    const ui = controls(root);
    const st = { th: "hcl", on: true, t: 0, ions: [] };
    select(ui, {
      label: "糸と試験紙",
      value: st.th,
      options: Object.entries(THREADS).map(([value, o]) => ({ value, label: o.label })),
      onChange: (v) => ((st.th = v), reset()),
    });
    select(ui, {
      label: "電圧",
      value: "on",
      options: [
        { value: "on", label: "かける（左が陰極、右が陽極）" },
        { value: "off", label: "かけない" },
      ],
      onChange: (v) => ((st.on = v === "on"), reset()),
    });
    button(ui, "はじめから", () => reset(), false);
    note(
      root,
      "ろ紙は食塩水でしめらせてあり、電気を通す。塩酸の中の <strong>H⁺</strong> は正の電荷をもつので<strong>陰極</strong>に引き寄せられ、青色リトマス紙の赤くなった部分が陰極側へ広がる。Cl⁻ は陽極へ動くが、リトマス紙の色は変えない。水酸化ナトリウム水溶液なら、<strong>OH⁻</strong> が陽極へ動き、赤色リトマス紙の青くなった部分が陽極側へ広がる。酸性を示すもとは H⁺、塩基性を示すもとは OH⁻ であることがわかる。",
    );
    function reset() {
      st.t = 0;
      const r = rng(3);
      st.ions = Array.from({ length: 28 }, (_, i) => ({ kind: i % 2, x: (r() - 0.5) * 12, y: (r() - 0.5) * 70, v: 0.7 + r() * 0.6 }));
    }
    reset();
    const anim = loop(root, (dt) => {
      st.t = Math.min(10, st.t + dt);
      const th = THREADS[st.th];
      for (const io of st.ions) {
        if (!st.on || !th.ion) continue;
        // kind 0：色を変えるイオン、kind 1：相手のイオン（反対向き）
        const dir = io.kind === 0 ? th.dir : -th.dir;
        io.x = Math.max(-230, Math.min(230, io.x + dir * 26 * io.v * dt));
      }
      draw();
    });

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const th = THREADS[st.th];
      const cx = 360,
        cy = 170;
      // 電源
      text(ctx, "直流電源", cx, 30, { size: 13, align: "center", bold: true });
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 40, 38, 80, 28);
      text(ctx, "−", cx - 22, 58, { size: 16, align: "center", bold: true, color: COLORS.blue });
      text(ctx, "＋", cx + 22, 58, { size: 16, align: "center", bold: true, color: COLORS.red });
      ctx.beginPath();
      ctx.moveTo(cx - 22, 66);
      ctx.lineTo(70, 90);
      ctx.lineTo(70, cy);
      ctx.moveTo(cx + 22, 66);
      ctx.lineTo(650, 90);
      ctx.lineTo(650, cy);
      ctx.stroke();
      text(ctx, st.on ? "陰極" : "（電圧なし）", 70, cy + 70, { size: 13, align: "center", color: COLORS.blue, bold: true });
      text(ctx, st.on ? "陽極" : "", 650, cy + 70, { size: 13, align: "center", color: COLORS.red, bold: true });
      // 食塩水でしめらせたろ紙
      ctx.fillStyle = "#eef3f6";
      ctx.fillRect(60, cy - 50, 600, 100);
      // リトマス紙
      ctx.fillStyle = th.paper;
      ctx.fillRect(110, cy - 38, 500, 76);
      // 色の変わった部分
      if (th.ion) {
        const [a, b] = stain(st.th, st.t, st.on);
        ctx.fillStyle = th.mark;
        ctx.globalAlpha = 0.9;
        roundRect(ctx, cx + Math.max(-250, a), cy - 38, Math.min(250, b) - Math.max(-250, a), 76, 8);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      // 糸
      ctx.strokeStyle = "#f7f3e8";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 60);
      ctx.lineTo(cx, cy + 60);
      ctx.stroke();
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1;
      ctx.stroke();
      // イオン
      if (th.ion) {
        for (const io of st.ions) {
          const x = cx + io.x,
            y = cy + io.y * 0.9;
          const isMain = io.kind === 0;
          ctx.fillStyle = isMain ? (th.dir < 0 ? "#b5261b" : "#1f4f9c") : "#666";
          ctx.beginPath();
          ctx.arc(x, y, 7, 0, Math.PI * 2);
          ctx.fill();
          text(ctx, isMain ? th.ion : th.partner, x, y + 4, { size: 9, align: "center", color: "#fff", bold: true });
        }
      }
      // 説明
      let msg;
      if (!th.ion) msg = "食塩水は中性なので、リトマス紙の色は変わらない。";
      else if (!st.on) msg = `電圧をかけないと、${th.markName}の部分は糸のまわりにとどまる。`;
      else if (th.dir < 0) msg = "H⁺ が陰極へ動き、赤色の部分が陰極側へ広がる。";
      else msg = "OH⁻ が陽極へ動き、青色の部分が陽極側へ広がる。";
      text(ctx, msg, cx, 300, { size: 14, align: "center", bold: true, color: COLORS.ink });
      text(ctx, "糸", cx, cy - 66, { size: 12, align: "center", color: COLORS.muted });
    }
    return { destroy: () => anim.stop() };
  },
};

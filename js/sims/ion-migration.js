// 酸・塩基のイオンの移動：リトマス紙に電圧をかけると、色の変わった部分がどちらへ広がるか
// 糸にしみこませる液・ろ紙をしめらせる液・電源のつなぎ方（伏せることもできる）を変えて確かめる。
import { createCanvas, controls, select, button, note, loop, text, roundRect, rng, COLORS } from "./lib.js";

// 糸にしみこませる液。ion：リトマス紙の色を変えるイオン（cation なら陽イオンで陰極へ動く）、partner：相手のイオン
export const THREADS = {
  hcl: { label: "塩酸 HCl", ion: "H⁺", partner: "Cl⁻", cation: true, paper: "blue" },
  h2so4: { label: "うすい硫酸 H₂SO₄", ion: "H⁺", partner: "SO₄²⁻", cation: true, paper: "blue" },
  naoh: { label: "水酸化ナトリウム水溶液 NaOH", ion: "OH⁻", partner: "Na⁺", cation: false, paper: "red" },
  koh: { label: "水酸化カリウム水溶液 KOH", ion: "OH⁻", partner: "K⁺", cation: false, paper: "red" },
  nacl: { label: "食塩水 NaCl", ion: "", partner: "", cation: false, paper: "blue" },
};
// ろ紙をしめらせる液。conduct：電流が流れるか、acid：液が酸性か
export const WETS = {
  nacl: { label: "食塩水 NaCl（中性）", conduct: true, acid: false },
  kno3: { label: "硝酸カリウム KNO₃ 水溶液（中性）", conduct: true, acid: false },
  na2so4: { label: "硫酸ナトリウム Na₂SO₄ 水溶液（中性）", conduct: true, acid: false },
  nh4cl: { label: "塩化アンモニウム NH₄Cl 水溶液（弱い酸性）", conduct: true, acid: true },
  water: { label: "純水", conduct: false, acid: false },
};
const PAPER = { blue: { base: "#6f9fd8", name: "青色リトマス紙" }, red: { base: "#e3858a", name: "赤色リトマス紙" } };

// 色の変わった部分の左端・右端（糸の位置を 0 とした相対位置、px）。dir は色を変えるイオンが動く向き（−1 左、+1 右、0 動かない）
export function stain(t, dir) {
  const w = 10 + Math.min(4, t) * 2; // 電圧がなくても少しはにじむ
  if (!dir) return [-w, w];
  const d = Math.min(230, t * 26);
  return dir < 0 ? [-w - d, w] : [-w, w + d];
}

const PRESET_DATA = {
  "ion-migration-01": {
    th: "hcl",
    paper: "blue",
    wet: "nacl",
    power: "left",
    tag: "授業用の問題の条件（塩酸・青色リトマス紙・食塩水、左が陰極）",
  },
  "ion-migration-01-p": {
    th: "h2so4",
    paper: "blue",
    wet: "kno3",
    power: "right",
    hidden: true,
    tag: "問題演習の条件（硫酸・青色リトマス紙・KNO₃ 水溶液。電極の向きは伏せてある）",
  },
};
export const PRESETS = Object.keys(PRESET_DATA);

export default {
  mount(root, { preset } = {}) {
    const pd = PRESET_DATA[preset] || {};
    const { ctx, W, H } = createCanvas(root, 720, 370, "リトマス紙の上の糸から、電圧をかけると色の変わった部分が一方の極へ広がる様子");
    const st = {
      th: pd.th || "hcl",
      paper: pd.paper || "blue",
      wet: pd.wet || "nacl",
      power: pd.power || "left",
      hidden: !!pd.hidden,
      t: 0,
      ions: [],
    };
    const ui = controls(root);
    select(ui, {
      label: "糸にしみこませる液",
      value: st.th,
      options: Object.entries(THREADS).map(([value, o]) => ({ value, label: o.label })),
      onChange: (v) => {
        st.th = v;
        st.paper = THREADS[v].paper;
        paperSel.value = st.paper;
        reset();
      },
    });
    const paperSel = select(ui, {
      label: "試験紙",
      value: st.paper,
      options: Object.entries(PAPER).map(([value, o]) => ({ value, label: o.name })),
      onChange: (v) => ((st.paper = v), reset()),
    });
    const ui2 = controls(root);
    select(ui2, {
      label: "ろ紙をしめらせる液",
      value: st.wet,
      options: Object.entries(WETS).map(([value, o]) => ({ value, label: o.label })),
      onChange: (v) => ((st.wet = v), reset()),
    });
    select(ui2, {
      label: "電圧",
      value: st.power,
      options: [
        { value: "left", label: "かける（左が陰極、右が陽極）" },
        { value: "right", label: "かける（右が陰極、左が陽極）" },
        { value: "off", label: "かけない" },
      ],
      onChange: (v) => ((st.power = v), reset()),
    });
    const hideBtn = button(ui2, "", () => {
      st.hidden = !st.hidden;
      setLabel();
    });
    const setLabel = () => (hideBtn.textContent = st.hidden ? "電極の向きを見る" : "電極の向きを伏せる");
    setLabel();
    button(ui2, "はじめから", () => reset(), false);
    note(
      root,
      "電圧をかけると、<strong>陽イオンは陰極へ、陰イオンは陽極へ</strong>引かれる。酸の中の <strong>H⁺</strong>（陽イオン）は陰極へ動き、青色リトマス紙の赤くなった部分が陰極側へ広がる。塩基の中の <strong>OH⁻</strong>（陰イオン）は陽極へ動き、赤色リトマス紙の青くなった部分が陽極側へ広がる。相手のイオン（Cl⁻、SO₄²⁻、Na⁺、K⁺）は反対へ動くが、リトマス紙の色は変えない。だから、<strong>色の広がる向きから電極の向きを逆に推定できる</strong>。ろ紙をしめらせる液は、電流を通し（イオンを含む）、しかも中性で色を変えないもの（強酸と強塩基からできた正塩）を使う。純水ではほとんど電流が流れない。NH₄Cl の水溶液は弱い酸性なので、青色リトマス紙が全体に赤みを帯びてしまう。",
    );
    function reset() {
      st.t = 0;
      const r = rng(3);
      st.ions = Array.from({ length: 10 }, (_, i) => ({
        kind: i % 2,
        x: (r() - 0.5) * 16,
        y: ((i >> 1) / 4 - 0.5) * 60 + (i % 2) * 6,
        v: 0.6 + r() * 0.8,
      }));
    }
    reset();
    // 陰極の側（−1 左、+1 右、0 電流なし）
    const cathodeSide = () => (st.power === "off" || !WETS[st.wet].conduct ? 0 : st.power === "left" ? -1 : 1);
    // 色を変えるイオンの動く向き
    const moveDir = () => {
      const th = THREADS[st.th];
      const c = cathodeSide();
      return th.ion ? (th.cation ? c : -c) : 0;
    };
    // その試験紙の色を変えるか（青色リトマス紙は酸で赤、赤色リトマス紙は塩基で青）
    const changes = () => {
      const th = THREADS[st.th];
      return !!th.ion && (st.paper === "blue" ? th.cation : !th.cation);
    };
    const anim = loop(root, (dt) => {
      st.t = Math.min(10, st.t + dt);
      const d = moveDir();
      for (const io of st.ions) {
        if (!d) continue;
        const dir = io.kind === 0 ? d : -d;
        io.x = Math.max(-240, Math.min(240, io.x + dir * 26 * io.v * dt));
      }
      draw();
    });

    function pill(s, x, y, color) {
      const w = Math.max(26, s.length * 8 + 10);
      ctx.fillStyle = color;
      roundRect(ctx, x - w / 2, y - 8, w, 16, 8);
      ctx.fill();
      text(ctx, s, x, y + 4, { size: 12, align: "center", color: "#fff", bold: true });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const th = THREADS[st.th];
      const wet = WETS[st.wet];
      const cx = 360,
        cy = 190;
      if (pd.tag) text(ctx, pd.tag, 14, 20, { size: 13, bold: true, color: COLORS.purple });
      // 電源
      const on = st.power !== "off";
      const cathL = st.power === "left";
      text(ctx, "直流電源", cx, 44, { size: 13, align: "center", bold: true });
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 40, 52, 80, 28);
      if (on && !st.hidden) {
        text(ctx, cathL ? "−" : "＋", cx - 22, 72, { size: 16, align: "center", bold: true, color: cathL ? COLORS.blue : COLORS.red });
        text(ctx, cathL ? "＋" : "−", cx + 22, 72, { size: 16, align: "center", bold: true, color: cathL ? COLORS.red : COLORS.blue });
      } else if (on) text(ctx, "？　？", cx, 72, { size: 15, align: "center", bold: true, color: COLORS.muted });
      ctx.beginPath();
      ctx.moveTo(cx - 22, 80);
      ctx.lineTo(70, 100);
      ctx.lineTo(70, cy - 52);
      ctx.moveTo(cx + 22, 80);
      ctx.lineTo(650, 100);
      ctx.lineTo(650, cy - 52);
      ctx.stroke();
      for (const [left, x] of [
        [true, 70],
        [false, 650],
      ]) {
        let s = "（電圧なし）",
          c = COLORS.muted;
        if (on && st.hidden) s = left ? "左のクリップ ？" : "右のクリップ ？";
        else if (on) [s, c] = left === cathL ? ["陰極（−）", COLORS.blue] : ["陽極（＋）", COLORS.red];
        text(ctx, s, x, cy + 74, { size: 13, align: "center", color: c, bold: true });
      }
      // しめらせたろ紙
      ctx.fillStyle = st.wet === "water" ? "#f3f6f8" : "#e2ebf1";
      ctx.fillRect(40, cy - 52, 640, 104);
      // リトマス紙（NH₄Cl なら青色リトマス紙が全体に赤みを帯びる）
      ctx.fillStyle = PAPER[st.paper].base;
      ctx.fillRect(110, cy - 38, 500, 76);
      if (wet.acid && st.paper === "blue") {
        ctx.fillStyle = `rgba(224,88,74,${0.25 + 0.04 * Math.min(10, st.t)})`;
        ctx.fillRect(110, cy - 38, 500, 76);
      }
      // 色の変わった部分
      if (changes()) {
        const [a, b] = stain(st.t, moveDir());
        ctx.fillStyle = st.paper === "blue" ? "#e0584a" : "#4f7fcf";
        ctx.globalAlpha = 0.9;
        roundRect(ctx, cx + Math.max(-250, a), cy - 38, Math.min(250, b) - Math.max(-250, a), 76, 8);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      // 糸
      ctx.strokeStyle = "#f7f3e8";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 62);
      ctx.lineTo(cx, cy + 62);
      ctx.stroke();
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1;
      ctx.stroke();
      text(ctx, `糸：${th.label}`, cx, cy - 68, { size: 12, align: "center", color: COLORS.muted });
      text(ctx, `ろ紙をしめらせる液：${wet.label}　試験紙：${PAPER[st.paper].name}`, cx, cy + 98, {
        size: 12,
        align: "center",
        color: COLORS.muted,
      });
      // イオン
      if (th.ion)
        for (const io of st.ions)
          pill(io.kind === 0 ? th.ion : th.partner, cx + io.x, cy + io.y, io.kind === 0 ? (th.cation ? "#b5261b" : "#1f4f9c") : "#666");
      // 説明
      const d = moveDir();
      const pname = PAPER[st.paper].name;
      let msg;
      if (!th.ion) msg = "食塩水は中性で H⁺ も OH⁻ もほとんど含まないので、色は変わらない。";
      else if (!changes()) msg = `${th.ion} では${pname}の色は変わらない。`;
      else if (!on) msg = "電圧をかけないと、色の変わった部分は糸のまわりにとどまる。";
      else if (!wet.conduct) msg = "純水はほとんど電流を通さないので、イオンは引かれず、色は糸のまわりにとどまる。";
      else {
        const side = d < 0 ? "左" : "右";
        msg = `${th.ion} は${th.cation ? "陽イオンなので陰極" : "陰イオンなので陽極"}へ動き、色の変わった部分が${side}側へ広がる。`;
        if (st.hidden) msg += ` → ${side}が${th.cation ? "陰極" : "陽極"}`;
      }
      text(ctx, msg, cx, 312, { size: 14, align: "center", bold: true, color: COLORS.ink });
      if (wet.acid && st.paper === "blue")
        text(ctx, "NH₄Cl の水溶液は弱い酸性なので、リトマス紙全体が赤みを帯びて見分けにくい。", cx, 338, {
          size: 13,
          align: "center",
          color: COLORS.red,
        });
    }
    return { destroy: () => anim.stop() };
  },
};

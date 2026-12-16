// 成分元素の検出：炎色反応・硝酸銀水溶液・石灰水・塩化コバルト紙・ソーダ石灰とリトマス紙・酢酸鉛(II)
// 試料を選んで操作を行い、「何ができたか → どの元素を含むか」をたどる。名前を伏せた試料で推理もできる。
import { createCanvas, controls, select, button, note, loop, text, roundRect, arrow, COLORS } from "./lib.js";

// 試料。flame：炎色反応の色、cl：塩化物イオン、organic：燃える有機化合物（C と H を含む）、n：ソーダ石灰で NH₃、s：硫黄
export const SAMPLES = {
  NaCl: { name: "塩化ナトリウム NaCl", flame: "Na", cl: true },
  KCl: { name: "塩化カリウム KCl", flame: "K", cl: true },
  LiCl: { name: "塩化リチウム LiCl", flame: "Li", cl: true },
  CaCl2: { name: "塩化カルシウム CaCl₂", flame: "Ca", cl: true },
  NaNO3: { name: "硝酸ナトリウム NaNO₃", flame: "Na", cl: false },
  KNO3: { name: "硝酸カリウム KNO₃", flame: "K", cl: false },
  ethanol: { name: "エタノール C₂H₅OH", organic: true },
  glycine: { name: "グリシン（アミノ酸）C₂H₅NO₂", organic: true, n: true },
  cysteine: { name: "システイン（アミノ酸）C₃H₇NO₂S", organic: true, n: true, s: true },
};
const FLAME = {
  Na: { color: "#f5c518", name: "黄色" },
  K: { color: "#a35bd6", name: "赤紫色" },
  Li: { color: "#e0303a", name: "赤色" },
  Ca: { color: "#ec6a2a", name: "橙赤色" },
};

export const TESTS = {
  flame: { label: "炎色反応（白金線につけて炎に入れる）" },
  agno3: { label: "水に溶かして硝酸銀水溶液を加える" },
  lime: { label: "完全燃焼させ、生じた気体を石灰水に通す" },
  cobalt: { label: "燃焼で生じた液体を塩化コバルト紙につける" },
  soda: { label: "ソーダ石灰と加熱し、気体に湿った赤色リトマス紙を近づける" },
  lead: { label: "NaOH と加熱して溶かし、酢酸鉛(Ⅱ)水溶液を加える" },
};

// 操作の結果：{ ok（変化あり）, what（見えたこと）, el（わかる元素） }
export function result(key, test) {
  const s = SAMPLES[key];
  switch (test) {
    case "flame":
      return s.flame
        ? { ok: true, what: `炎が${FLAME[s.flame].name}になった`, el: s.flame }
        : { ok: false, what: "炎の色は変わらない（燃えるだけ）", el: "" };
    case "agno3":
      if (s.organic) return { ok: false, what: "白色沈殿はできない", el: "" };
      return s.cl ? { ok: true, what: "白色沈殿（AgCl）ができた", el: "Cl" } : { ok: false, what: "沈殿はできない", el: "" };
    case "lime":
      return s.organic
        ? { ok: true, what: "石灰水が白くにごった（CO₂ が生じた）", el: "C" }
        : { ok: false, what: "燃えないので CO₂ は生じない", el: "" };
    case "cobalt":
      return s.organic
        ? { ok: true, what: "塩化コバルト紙が青色→赤色（H₂O が生じた）", el: "H" }
        : { ok: false, what: "燃えないので H₂O は生じない", el: "" };
    case "soda":
      return s.n
        ? { ok: true, what: "赤色リトマス紙が青色になった（NH₃ が生じた）", el: "N" }
        : { ok: false, what: "リトマス紙の色は変わらない", el: "" };
    default:
      return s.s ? { ok: true, what: "黒色沈殿（PbS）ができた", el: "S" } : { ok: false, what: "黒色沈殿はできない", el: "" };
  }
}

const PRESET_DATA = {
  "elements-01": {
    tag: "授業用の問題の条件（名前を伏せた試料で、問1・問2の操作を行う）",
    hidden: [
      { id: "q1", label: "問1の白色の固体", real: "NaCl" },
      { id: "q2", label: "問2の燃やした物質", real: "ethanol" },
    ],
    sample: "q1",
    test: "agno3",
  },
  "elements-01-p": {
    tag: "問題演習の条件（名前を伏せた試料で、問1・問2の操作を行う）",
    hidden: [
      { id: "q1", label: "問1の白色の固体", real: "KCl" },
      { id: "q2", label: "問2の有機化合物", real: "glycine" },
    ],
    sample: "q1",
    test: "agno3",
  },
};
export const PRESETS = Object.keys(PRESET_DATA);

export default {
  mount(root, { preset } = {}) {
    const pd = PRESET_DATA[preset] || {};
    const hidden = pd.hidden || [];
    const { ctx, W, H } = createCanvas(root, 760, 450, "成分元素の検出の操作と結果");
    const st = { sample: pd.sample || "NaCl", test: pd.test || "flame", reveal: false, done: {} };
    const realOf = (k) => (hidden.find((h) => h.id === k) || {}).real || k;
    const nameOf = (k) => {
      const h = hidden.find((x) => x.id === k);
      if (!h) return SAMPLES[k].name;
      return st.reveal ? `${h.label}（${SAMPLES[h.real].name}）` : h.label;
    };
    const ui = controls(root);
    const sampleSel = select(ui, {
      label: "試料",
      value: st.sample,
      options: [
        ...hidden.map((h) => ({ value: h.id, label: `${h.label}（名前は伏せてある）` })),
        ...Object.entries(SAMPLES).map(([value, s]) => ({ value, label: s.name })),
      ],
      onChange: (v) => ((st.sample = v), mark()),
    });
    sampleSel.value = st.sample;
    select(ui, {
      label: "操作",
      value: st.test,
      options: Object.entries(TESTS).map(([value, t]) => ({ value, label: t.label })),
      onChange: (v) => ((st.test = v), mark()),
    });
    if (hidden.length) {
      const rb = button(ui, "伏せた試料の名前を見る", () => {
        st.reveal = !st.reveal;
        rb.textContent = st.reveal ? "名前を伏せる" : "伏せた試料の名前を見る";
      });
    }
    function mark() {
      (st.done[st.sample] ||= new Set()).add(st.test);
    }
    mark();
    note(
      root,
      "成分元素は、<strong>何ができたか → どの元素を含むか</strong> の対応で調べる。炎色反応：Na 黄・K 赤紫・Li 赤・Ca 橙赤。硝酸銀水溶液で白色沈殿（AgCl）→ Cl。完全燃焼で生じた気体が石灰水を白くにごらせる（CO₂）→ C。生じた液体が青色の塩化コバルト紙を赤色にする（H₂O）→ H。ソーダ石灰と加熱して NH₃ が出る（湿った赤色リトマス紙が青）→ N。酢酸鉛(Ⅱ)で黒色沈殿（PbS）→ S。燃焼では空気中の酸素も使われるので、CO₂ や H₂O ができても、もとの物質が O を含むかどうかはわからない。",
    );
    const anim = loop(root, () => draw());

    function tube(x, y, h, fill, fillH) {
      ctx.fillStyle = fill;
      ctx.fillRect(x - 13, y + h - fillH, 26, fillH);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 14, y);
      ctx.lineTo(x - 14, y + h);
      ctx.arc(x, y + h, 14, Math.PI, 0, true);
      ctx.lineTo(x + 14, y);
      ctx.stroke();
    }
    function burner(x, y, flameColor) {
      ctx.fillStyle = "#8a959c";
      ctx.fillRect(x - 10, y, 20, 70);
      ctx.fillRect(x - 30, y + 70, 60, 10);
      ctx.fillStyle = "rgba(90,140,230,0.35)";
      ctx.beginPath();
      ctx.moveTo(x - 14, y);
      ctx.quadraticCurveTo(x, y - 110, x + 14, y);
      ctx.fill();
      if (flameColor) {
        ctx.fillStyle = flameColor;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.moveTo(x - 18, y - 10);
        ctx.quadraticCurveTo(x, y - 130, x + 18, y - 10);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    function drawTest(real, r) {
      const t = st.test;
      if (t === "flame") {
        const s = SAMPLES[real];
        burner(180, 280, s.flame ? FLAME[s.flame].color : "");
        ctx.strokeStyle = "#888";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(60, 120);
        ctx.lineTo(176, 214);
        ctx.stroke();
        text(ctx, "白金線", 40, 112, { size: 12, color: COLORS.muted });
        text(ctx, "ガスバーナー", 180, 380, { size: 12, align: "center", color: COLORS.muted });
      } else if (t === "agno3") {
        tube(180, 150, 160, COLORS.water, 110);
        if (r.ok) {
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = COLORS.muted;
          for (let i = 0; i < 26; i++) {
            ctx.beginPath();
            ctx.arc(170 + ((i * 7) % 22), 316 - ((i * 5) % 22), 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
        ctx.fillStyle = "#c9d6cf";
        ctx.fillRect(172, 70, 16, 50);
        arrow(ctx, 180, 122, 180, 160, { color: COLORS.blue });
        text(ctx, "AgNO₃ 水溶液", 200, 96, { size: 12, color: COLORS.blue });
        text(ctx, "試料の水溶液", 180, 370, { size: 12, align: "center", color: COLORS.muted });
      } else if (t === "lime" || t === "cobalt") {
        // 燃焼させる試験管と、気体を通す石灰水
        tube(110, 140, 120, "rgba(0,0,0,0)", 0);
        burner(110, 300, "");
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(110, 140);
        ctx.lineTo(110, 100);
        ctx.lineTo(260, 100);
        ctx.lineTo(260, 260);
        ctx.stroke();
        if (t === "lime") {
          tube(260, 170, 140, r.ok ? "rgba(235,235,235,0.95)" : "rgba(214,236,247,0.9)", 100);
          text(ctx, "石灰水", 260, 360, { size: 12, align: "center", color: COLORS.muted });
        } else {
          ctx.fillStyle = r.ok ? "#e7a3b8" : "#5f86c8";
          ctx.fillRect(220, 200, 80, 26);
          ctx.strokeStyle = COLORS.ink;
          ctx.strokeRect(220, 200, 80, 26);
          text(ctx, "塩化コバルト紙", 260, 250, { size: 12, align: "center", color: COLORS.muted });
          if (r.ok) text(ctx, "水滴", 300, 190, { size: 12, color: COLORS.blue });
        }
        text(ctx, "試料を燃焼", 90, 200, { size: 12, align: "right", color: COLORS.muted });
      } else if (t === "soda") {
        tube(150, 170, 120, "#e8e3d8", 40);
        burner(150, 320, "");
        ctx.fillStyle = r.ok ? "#5f86c8" : "#e3858a";
        ctx.fillRect(140, 104, 20, 50);
        ctx.strokeStyle = COLORS.ink;
        ctx.strokeRect(140, 104, 20, 50);
        text(ctx, "湿った赤色リトマス紙", 170, 120, { size: 12, color: COLORS.muted });
        if (r.ok) text(ctx, "NH₃ ↑", 170, 150, { size: 13, bold: true, color: COLORS.blue });
        text(ctx, "試料＋ソーダ石灰", 126, 250, { size: 12, align: "right", color: COLORS.muted });
      } else {
        tube(180, 150, 160, "rgba(214,236,247,0.9)", 110);
        if (r.ok) {
          ctx.fillStyle = "#222";
          ctx.fillRect(168, 300, 24, 16);
        }
        arrow(ctx, 180, 110, 180, 150, { color: COLORS.blue });
        text(ctx, "酢酸鉛(Ⅱ) 水溶液", 200, 110, { size: 12, color: COLORS.blue });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (pd.tag) text(ctx, pd.tag, 14, 20, { size: 13, bold: true, color: COLORS.purple });
      const real = realOf(st.sample);
      const r = result(real, st.test);
      drawTest(real, r);
      const x0 = 380;
      text(ctx, `試料：${nameOf(st.sample)}`, x0, 64, { size: 14, bold: true });
      text(ctx, `操作：${TESTS[st.test].label}`, x0, 92, { size: 12, color: COLORS.muted });
      text(ctx, r.what, x0, 128, { size: 15, bold: true, color: r.ok ? COLORS.red : COLORS.muted });
      text(ctx, r.el ? `→ ${r.el} を含むとわかる` : "→ この操作で調べる元素は含まれていない", x0, 156, {
        size: 14,
        bold: true,
        color: r.el ? COLORS.green : COLORS.muted,
      });
      // この試料について行った操作の記録
      text(ctx, "この試料で行った操作と結果", x0, 200, { size: 13, bold: true, color: COLORS.purple });
      let y = 224;
      const found = [];
      for (const t of Object.keys(TESTS)) {
        if (!st.done[st.sample] || !st.done[st.sample].has(t)) continue;
        const rr = result(real, t);
        if (rr.el) found.push(rr.el);
        text(ctx, `・${rr.what}`, x0, y, { size: 12, color: rr.ok ? COLORS.ink : COLORS.muted });
        y += 20;
      }
      text(
        ctx,
        found.length ? `含まれるとわかった元素：${found.join("、")}` : "含まれるとわかった元素：まだない",
        x0,
        Math.max(y + 10, 360),
        {
          size: 15,
          bold: true,
          color: COLORS.green,
        },
      );
      if (SAMPLES[real].organic && (st.done[st.sample]?.has("lime") || st.done[st.sample]?.has("cobalt")))
        text(ctx, "O は空気中の O₂ からも来るので、含むかどうかはわからない", x0, Math.max(y + 36, 386), { size: 12, color: COLORS.muted });
    }
    return { destroy: () => anim.stop() };
  },
};

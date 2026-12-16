// 体液の塩類濃度の調節：飲んだもの・発汗 → 視床下部 → 脳下垂体後葉のバソプレシン → 集合管での水の再吸収 → 尿量
import { createCanvas, controls, select, note, loop, text, roundRect, arrow, clamp, COLORS } from "./lib.js";

// osm：体液の塩類濃度（ふだん＝1）、vol：体液の量（ふだん＝1）、adh：バソプレシン（何も飲まない安静＝1）、
// urine：2時間の尿量（mL）、conc：尿の塩類濃度、na：体液の Na⁺ の量（ふだん＝1）
export const CONDITIONS = {
  water: { short: "水を飲んだ", label: "水 1 L を飲む", osm: 0.97, vol: 1.1, adh: 0.2, urine: 820, conc: "低い", na: 1 },
  iso: {
    short: "同じ濃度の食塩水",
    label: "体液とほぼ同じ濃度の食塩水 1 L を飲む",
    osm: 1.0,
    vol: 1.1,
    adh: 0.8,
    urine: 180,
    conc: "体液と同じ程度",
    na: 1.1,
  },
  none: { short: "何も飲まない", label: "何も飲まない", osm: 1.01, vol: 1.0, adh: 1.0, urine: 90, conc: "高い", na: 1 },
  water2: { short: "A：水を飲んだ", label: "A：水 1 L を飲む", osm: 0.97, vol: 1.1, adh: 0.2, urine: 760, conc: "低い", na: 1 },
  salt: { short: "B：濃い食塩水", label: "B：濃い食塩水 0.5 L を飲む", osm: 1.04, vol: 1.03, adh: 2.8, urine: 70, conc: "高い", na: 1.15 },
  sweat: {
    short: "C：汗を多くかいた",
    label: "C：暑い部屋で汗を多くかく",
    osm: 1.05,
    vol: 0.95,
    adh: 3.0,
    urine: 50,
    conc: "高い",
    na: 0.9,
  },
  rest: { short: "D：安静", label: "D：何も飲まずに安静", osm: 1.01, vol: 1.0, adh: 1.0, urine: 100, conc: "高い", na: 1 },
};
const SETS = {
  "osmoregulation-01": ["water", "iso", "none"],
  "osmoregulation-01-p": ["water2", "salt", "sweat", "rest"],
};
// 問題で与えられている値（それ以外は問題から考えるモデルの値）
const GIVEN = { "osmoregulation-01-p": { sweat: true, rest: true } };
export const PRESETS = ["osmoregulation-01", "osmoregulation-01-p", "endocrine-01-p"];
const PRESET_INFO = {
  "osmoregulation-01": { set: "osmoregulation-01", cond: "water", title: "授業用の問題の条件：条件1〜3（2時間の尿量）" },
  "osmoregulation-01-p": { set: "osmoregulation-01-p", cond: "water2", title: "問題演習の条件：条件A〜D（2時間後のバソプレシン・尿量）" },
  "endocrine-01-p": { set: "osmoregulation-01-p", cond: "sweat", title: "大量に汗をかいて体液の塩類濃度が上がったとき" },
};

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(
      root,
      760,
      470,
      "飲んだものによって体液の塩類濃度が変わり、バソプレシンの分泌と尿量が変わるしくみの図",
    );
    const info = PRESET_INFO[preset] || { set: "osmoregulation-01", cond: "water", title: "" };
    const st = { set: info.set, cond: info.cond, title: info.title };
    const ui = controls(root);
    select(ui, {
      label: "比べる条件",
      value: st.set,
      options: [
        { value: "osmoregulation-01", label: "水・同じ濃度の食塩水・何も飲まない" },
        { value: "osmoregulation-01-p", label: "水・濃い食塩水・発汗・安静" },
      ],
      onChange: (v) => {
        st.set = v;
        st.cond = SETS[v][0];
        fill();
      },
    });
    const condSel = select(ui, { label: "注目する条件", value: st.cond, options: [], onChange: (v) => (st.cond = v) });
    function fill() {
      condSel.innerHTML = "";
      for (const k of SETS[st.set]) {
        const o = document.createElement("option");
        o.value = k;
        o.textContent = CONDITIONS[k].label;
        condSel.appendChild(o);
      }
      condSel.value = st.cond;
    }
    fill();
    note(
      root,
      "体液の塩類濃度（浸透圧）が上がると、<strong>間脳の視床下部</strong>がこれを感じとり、<strong>脳下垂体後葉</strong>から<strong>バソプレシン</strong>の分泌が増える（バソプレシンは視床下部の神経分泌細胞がつくり、後葉まで運ばれて血液中に出る）。バソプレシンは<strong>腎臓の集合管</strong>での水の再吸収を促すので、尿は少なく濃くなる。濃度が下がると逆に、尿は多くうすくなる。体液と同じ濃度の食塩水では濃度があまり変わらないので、尿量はあまり増えない。<strong>副腎皮質</strong>の<strong>鉱質コルチコイド</strong>は細尿管での Na⁺ の再吸収を促す。値は問題の傾向に合わせたモデル。",
    );
    const anim = loop(root, () => draw());

    function box(x, y, w, h, title, color, lines = []) {
      roundRect(ctx, x, y, w, h, 10);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, title, x + w / 2, y + 20, { size: 13, bold: true, align: "center", color });
      lines.forEach((l, i) =>
        text(ctx, l[0], x + w / 2, y + 40 + i * 18, { size: 12, align: "center", color: l[1] || COLORS.ink, bold: !!l[2] }),
      );
    }
    const updown = (v, base, th) => (v > base + th ? "↑" : v < base - th ? "↓" : "→");

    function draw() {
      ctx.clearRect(0, 0, W, H);
      if (st.title) text(ctx, st.title, 14, 20, { size: 13, bold: true, color: COLORS.purple });
      const c = CONDITIONS[st.cond];
      const top = 36;
      // 流れ（上段）
      const osmA = updown(c.osm, 1, 0.005);
      const adhA = updown(c.adh, 1, 0.1);
      box(10, top, 160, 74, "体液の塩類濃度", COLORS.orange, [
        [`${osmA === "↑" ? "上がる" : osmA === "↓" ? "下がる" : "ほぼ変わらない"} ${osmA}`, COLORS.orange, true],
        [c.short, COLORS.muted],
      ]);
      arrow(ctx, 172, top + 37, 196, top + 37, { color: COLORS.muted, width: 2 });
      box(198, top, 150, 74, "間脳の視床下部", COLORS.purple, [["濃度の変化を感知", COLORS.purple]]);
      arrow(ctx, 350, top + 37, 374, top + 37, { color: COLORS.muted, width: 2 });
      box(376, top, 170, 74, "脳下垂体後葉", COLORS.purple, [
        [`バソプレシン ${c.adh.toFixed(1)} ${adhA}`, COLORS.purple, true],
        ["（安静時の値＝1.0）", COLORS.muted],
      ]);
      arrow(ctx, 548, top + 37, 572, top + 37, { color: COLORS.muted, width: 2 });
      box(574, top, 176, 74, "腎臓の集合管", COLORS.blue, [
        [`水の再吸収 ${c.adh > 1.1 ? "増える" : c.adh < 0.9 ? "減る" : "ふつう"}`, COLORS.blue, true],
        [`尿 ${c.urine} mL（${c.conc}）`, COLORS.ink],
      ]);

      // 集合管の図
      const dx = 70,
        dy = 150;
      ctx.fillStyle = "#e9d9b8";
      ctx.fillRect(dx, dy, 34, 200);
      text(ctx, "集合管", dx + 17, dy - 6, { size: 12, align: "center", bold: true });
      const flow = clamp(c.adh / 3, 0.05, 1);
      for (let i = 0; i < 5; i++) {
        const y = dy + 20 + i * 38;
        arrow(ctx, dx + 36, y, dx + 36 + 20 + 50 * flow, y, { color: COLORS.blue, width: 1 + 4 * flow, head: 7 + 4 * flow });
      }
      text(ctx, "水 → 毛細血管へ", dx + 40, dy + 222, { size: 12, color: COLORS.blue });
      const uw = 8 + 26 * clamp(c.urine / 820, 0, 1);
      ctx.fillStyle = c.conc === "低い" ? "#e7f2fa" : c.conc === "高い" ? "#f2d57a" : "#f6e7b0";
      ctx.fillRect(dx + 17 - uw / 2, dy + 230, uw, 50);
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 1;
      ctx.strokeRect(dx + 17 - uw / 2, dy + 230, uw, 50);
      text(ctx, "尿", dx + 17, dy + 298, { size: 12, align: "center" });

      // 比べるグラフ（尿量とバソプレシン）
      const keys = SETS[st.set];
      const gx = 260,
        gy = 150,
        gw = 480;
      text(ctx, "条件ごとの比較", gx, gy, { size: 13, bold: true });
      const maxU = 900;
      const given = GIVEN[st.set] || {};
      keys.forEach((k, i) => {
        const r = CONDITIONS[k];
        const y = gy + 24 + i * 52;
        const on = k === st.cond;
        if (on) {
          ctx.fillStyle = "rgba(123,75,179,0.10)";
          ctx.fillRect(gx - 6, y - 14, gw + 12, 50);
        }
        text(ctx, r.label, gx, y, { size: 12, bold: on });
        const bw = (220 * r.urine) / maxU;
        ctx.fillStyle = "rgba(47,111,179,0.55)";
        ctx.fillRect(gx, y + 8, bw, 12);
        text(ctx, `尿量 ${r.urine} mL`, gx + bw + 6, y + 19, { size: 12, color: COLORS.blue });
        const aw = (70 * r.adh) / 3;
        ctx.fillStyle = "rgba(123,75,179,0.55)";
        ctx.fillRect(gx + 330, y + 8, aw, 12);
        const mark = given[k] ? "" : "（モデル）";
        text(ctx, `${r.adh.toFixed(1)}${mark}`, gx + 334 + aw, y + 19, { size: 12, color: COLORS.purple, align: "left" });
      });
      text(ctx, "バソプレシン（相対値）", gx + 330, gy, { size: 12, color: COLORS.purple, bold: true });

      // 鉱質コルチコイド
      const my = 400;
      roundRect(ctx, 260, my - 18, 490, 58, 10);
      ctx.fillStyle = "#f6efe1";
      ctx.fill();
      text(ctx, "副腎皮質 → 鉱質コルチコイド → 腎臓の細尿管で Na⁺ の再吸収を促す", 272, my + 2, {
        size: 12,
        bold: true,
        color: COLORS.orange,
      });
      const naMsg = c.na < 0.95 ? "汗で Na⁺ も失われた → 鉱質コルチコイドが増え、Na⁺ を体内に保つ" : "体液の Na⁺ の量が減ると分泌が増える";
      text(ctx, naMsg, 272, my + 24, { size: 12, color: COLORS.ink });
      if (c.osm > 1.02) text(ctx, "のどの渇きも起こり、水を飲みたくなる", 260, 128, { size: 12, color: COLORS.orange });
    }

    return { destroy: () => anim.stop() };
  },
};

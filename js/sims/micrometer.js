// ミクロメーターによる細胞の大きさの測定
import { createCanvas, controls, slider, select, button, note, loop, text, COLORS } from "./lib.js";

// 接眼ミクロメーターの1目盛は、画面上では倍率によらず同じ長さ（DIV px）に見える。
// 対物ミクロメーターは1目盛 10 μm。
export const OBJ_DIV_UM = 10;
const DIV = 6; // 接眼ミクロメーター1目盛の画面上の長さ（px）
const N_DIV = 50;
export const SPECIMENS = {
  onion: { label: "タマネギの表皮細胞", length: 160, width: 56 },
  elodea: { label: "オオカナダモの葉の細胞", length: 80, width: 26 },
  cheek: { label: "ヒトの口の内側の上皮細胞", length: 60, width: 50 },
  rbc: { label: "ヒトの赤血球", length: 7.5, width: 7.5 },
  lactic: { label: "乳酸菌（細菌）", length: 3, width: 1 },
};
// 問題ごとの条件：接眼1目盛が何 μm か（対物レンズの倍率ごと）と、問題で読んだ「重なる目盛り」の組
const CONFIGS = {
  "micrometer-01": {
    head: "授業用の条件：10倍で接眼25目盛＝対物10目盛、タマネギの表皮細胞",
    per: { 10: 4, 40: 1 },
    pair: { 10: [25, 10] },
    mag: 10,
    specimen: "onion",
  },
  "micrometer-01-p": {
    head: "問題演習の条件：40倍で接眼20目盛＝対物5目盛、オオカナダモの葉",
    per: { 10: 10, 40: 2.5 },
    pair: { 40: [20, 5] },
    mag: 40,
    specimen: "elodea",
  },
};
// 問題データの simPresets で選べる名前
export const PRESETS = Object.keys(CONFIGS);

// 接眼1目盛が per μm のとき、対物 obj 目盛と接眼 oc 目盛が一致する組（0 を除く）
export function coincidences(per, max = N_DIV) {
  const list = [];
  for (let oc = 1; oc <= max; oc++) {
    const um = oc * per;
    if (Math.abs(um / OBJ_DIV_UM - Math.round(um / OBJ_DIV_UM)) < 1e-9) list.push({ oc, obj: Math.round(um / OBJ_DIV_UM) });
  }
  return list;
}
const num = (v) => (Number.isInteger(v) ? String(v) : String(+v.toFixed(2)));

export default {
  mount(root, { preset } = {}) {
    const C = CONFIGS[preset] || CONFIGS["micrometer-01"];
    const { ctx, W, H } = createCanvas(root, 720, 400, "顕微鏡の視野に見える接眼ミクロメーターと対物ミクロメーター、または細胞");
    const ui = controls(root);
    const st = { mode: "calib", mag: C.mag, offset: 4, specimen: C.specimen, show: false, phase: 0, playing: false };
    select(ui, {
      label: "操作",
      options: [
        { value: "calib", label: "① 目盛りを合わせる（対物ミクロメーター）" },
        { value: "measure", label: "② 細胞の大きさを測る" },
      ],
      onChange: (v) => {
        st.mode = v;
        st.show = false;
      },
    });
    select(ui, {
      label: "対物レンズ",
      value: String(st.mag),
      options: [
        { value: "10", label: "10倍" },
        { value: "40", label: "40倍" },
      ],
      onChange: (v) => {
        st.mag = Number(v);
        st.show = false;
      },
    });
    select(ui, {
      label: "試料（②のとき）",
      value: st.specimen,
      options: Object.entries(SPECIMENS).map(([value, s]) => ({ value, label: s.label })),
      onChange: (v) => {
        st.specimen = v;
        st.show = false;
        flow.hidden = v !== "elodea";
      },
    });
    slider(ui, {
      label: "ステージを左右に動かす",
      min: -20,
      max: 20,
      step: 1,
      value: 4,
      format: (v) => (v === 0 ? "目盛りの0にそろった" : `${v > 0 ? "右" : "左"}へ ${Math.abs(v)}`),
      onInput: (v) => (st.offset = v),
    });
    button(ui, "目盛りを読む", () => (st.show = !st.show), false);
    // 原形質流動だけが時間で動くので、オオカナダモのときだけ再生ボタンを出す
    const flow = button(ui, "▶ スタート", () => {
      st.playing = !st.playing;
      flow.textContent = st.playing ? "⏸ 一時停止" : "▶ 再開";
    });
    flow.hidden = st.specimen !== "elodea";
    note(
      root,
      "接眼ミクロメーターは接眼レンズの中にあるので、対物レンズを替えても視野の中での見かけの長さは変わらない。一方、ステージにのせる対物ミクロメーター（1目盛10 μm）や細胞は、倍率を上げると大きく見える。そこで、倍率ごとに<strong>両方の目盛りが重なる2か所</strong>を探して「接眼1目盛＝対物の目盛り数×10 μm÷接眼の目盛り数」を求め、その値で細胞の長さを測る。オオカナダモでは、生きた細胞の中で細胞質基質が流れ、葉緑体がそれにのって動く（<strong>原形質流動</strong>）。",
    );

    const CX = 200,
      CY = 200,
      R = 165,
      X0 = CX - (DIV * N_DIV) / 2;
    const anim = loop(
      root,
      (dt) => {
        if (st.playing && st.specimen === "elodea" && st.mode === "measure") st.phase += dt * 0.12;
        draw();
      },
      { player: false },
    );

    function clipField(fn) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, R, 0, Math.PI * 2);
      ctx.clip();
      fn();
      ctx.restore();
    }

    function ocularScale() {
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(X0, CY);
      ctx.lineTo(X0 + DIV * N_DIV, CY);
      for (let i = 0; i <= N_DIV; i++) {
        const x = X0 + i * DIV;
        const h = i % 10 === 0 ? 14 : i % 5 === 0 ? 10 : 6;
        ctx.moveTo(x, CY);
        ctx.lineTo(x, CY - h);
      }
      ctx.stroke();
      for (let i = 0; i <= N_DIV; i += 10) text(ctx, String(i), X0 + i * DIV, CY - 18, { size: 12, align: "center" });
    }

    function drawCalib(ppu) {
      const objPx = OBJ_DIV_UM * ppu;
      const ox = X0 + st.offset;
      const y = CY + 8;
      ctx.fillStyle = "rgba(47,111,179,0.06)";
      ctx.fillRect(CX - R, y, R * 2, 40);
      ctx.strokeStyle = COLORS.blue;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ox, y);
      ctx.lineTo(CX + R, y);
      for (let j = 0; ox + j * objPx <= CX + R; j++) {
        const x = ox + j * objPx;
        const h = j % 10 === 0 ? 26 : j % 5 === 0 ? 20 : 14;
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + h);
      }
      ctx.stroke();
      const hits = [];
      for (let i = 0; i <= N_DIV; i++) {
        const xo = X0 + i * DIV;
        const j = (xo - ox) / objPx;
        if (j >= -1e-6 && Math.abs(j - Math.round(j)) * objPx < 0.6) hits.push({ i, j: Math.round(j), x: xo });
      }
      ctx.fillStyle = COLORS.orange;
      for (const h of hits) {
        ctx.beginPath();
        ctx.moveTo(h.x, CY + 3);
        ctx.lineTo(h.x - 5, CY + 12 + 40);
        ctx.lineTo(h.x + 5, CY + 12 + 40);
        ctx.globalAlpha = 0.35;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      return hits;
    }

    function brick(sp, ppu, sx, fillCell) {
      for (let row = -12; row <= 12; row++) {
        const yTop = CY - (sp.width / 2) * ppu + row * sp.width * ppu;
        if (yTop > CY + R || yTop + sp.width * ppu < CY - R) continue;
        const shift = (((row % 2) + 2) % 2) * (sp.length / 2) * ppu;
        for (let col = -8; col <= 8; col++) {
          const x = sx + shift + col * sp.length * ppu;
          if (x > CX + R || x + sp.length * ppu < CX - R) continue;
          fillCell(x, yTop, row === 0 && col === 0);
        }
      }
    }

    function drawSpecimen(ppu) {
      const sp = SPECIMENS[st.specimen];
      const sx = X0 + st.offset * 2; // 狙う細胞の左端（画面上の位置）
      const L = sp.length * ppu,
        Wd = sp.width * ppu;
      if (st.specimen === "onion" || st.specimen === "elodea") {
        const elodea = st.specimen === "elodea";
        ctx.fillStyle = elodea ? "#eef7e4" : "#f7efd9";
        ctx.fillRect(CX - R, CY - R, R * 2, R * 2);
        brick(sp, ppu, sx, (x, y, target) => {
          ctx.strokeStyle = elodea ? "#5e8a3a" : "#8a6d3b";
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, L, Wd);
          if (!elodea) {
            ctx.fillStyle = "rgba(150,90,60,0.55)";
            ctx.beginPath();
            ctx.ellipse(x + L * 0.5, y + Wd * 0.5, 7 * ppu, 5 * ppu, 0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // 葉緑体：細胞の周辺に沿って、細胞質基質の流れにのって動く
            const n = 14;
            const per = 2 * (L + Wd) - 8 * ppu * 2;
            for (let k = 0; k < n; k++) {
              let d = (((k / n + st.phase) % 1) + 1) % 1;
              d *= per;
              const m = 4 * ppu;
              const w2 = L - 2 * m,
                h2 = Wd - 2 * m;
              let px, py;
              if (d < w2) [px, py] = [x + m + d, y + m];
              else if (d < w2 + h2) [px, py] = [x + L - m, y + m + d - w2];
              else if (d < 2 * w2 + h2) [px, py] = [x + L - m - (d - w2 - h2), y + Wd - m];
              else [px, py] = [x + m, y + Wd - m - (d - 2 * w2 - h2)];
              ctx.fillStyle = "#3f8f4a";
              ctx.beginPath();
              ctx.ellipse(px, py, 2.5 * ppu, 1.6 * ppu, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          if (target) {
            ctx.strokeStyle = COLORS.orange;
            ctx.lineWidth = 3;
            ctx.strokeRect(x, y, L, Wd);
          }
        });
      } else if (st.specimen === "cheek") {
        ctx.fillStyle = "#fbf6f1";
        ctx.fillRect(CX - R, CY - R, R * 2, R * 2);
        const cells = [
          [0, 0],
          [-1.1, -1.0],
          [1.05, -0.95],
          [-1.0, 1.05],
          [1.1, 1.0],
        ];
        cells.forEach(([dx, dy], i) => {
          const cx = sx + L / 2 + dx * L,
            cy = CY + dy * L * 0.9;
          ctx.fillStyle = "rgba(230, 196, 190, 0.6)";
          ctx.strokeStyle = i === 0 ? COLORS.orange : "#b98a80";
          ctx.lineWidth = i === 0 ? 3 : 1.5;
          ctx.beginPath();
          for (let a = 0; a < 12; a++) {
            const th = (a / 12) * Math.PI * 2;
            const rr = (0.5 + 0.06 * Math.sin(a * 2.3 + i)) * (a % 6 === 0 ? L : (Wd + L) / 2);
            const px = cx + Math.cos(th) * rr * (a % 6 === 0 ? 1 : 0.96),
              py = cy + Math.sin(th) * rr * 0.92;
            a ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "rgba(150,70,90,0.6)";
          ctx.beginPath();
          ctx.arc(cx + 0.05 * L, cy, 4 * ppu, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        const lactic = st.specimen === "lactic";
        ctx.fillStyle = lactic ? "#f6f6f2" : "#fbf3f2";
        ctx.fillRect(CX - R, CY - R, R * 2, R * 2);
        const gap = lactic ? 6 : 11;
        for (let row = -40; row <= 40; row++) {
          for (let col = -40; col <= 40; col++) {
            const cx = sx + (sp.length / 2 + col * gap + (row % 2 ? gap / 2 : 0)) * ppu;
            const cy = CY + row * gap * 0.87 * ppu;
            if (Math.abs(cx - CX) > R + 20 || Math.abs(cy - CY) > R + 20) continue;
            if (lactic) {
              if ((row * 7 + col * 3) % 5 === 1 && !(row === 0 && col === 0)) continue;
              ctx.strokeStyle = "#6f7a8a";
              ctx.lineWidth = Math.max(2, Wd);
              ctx.lineCap = "round";
              ctx.beginPath();
              ctx.moveTo(cx - L / 2 + Wd / 2, cy);
              ctx.lineTo(cx + L / 2 - Wd / 2, cy);
              ctx.stroke();
              ctx.lineCap = "butt";
            } else {
              const r = (sp.length / 2) * ppu;
              ctx.fillStyle = "#d9675b";
              ctx.beginPath();
              ctx.arc(cx, cy, r, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = "#eba79f";
              ctx.beginPath();
              ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
              ctx.fill();
            }
            if (row === 0 && col === 0) {
              ctx.strokeStyle = COLORS.orange;
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.ellipse(cx, cy, L / 2 + 3, Wd / 2 + 3, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        }
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const per = C.per[st.mag];
      const ppu = DIV / per; // 1 μm が何 px に見えるか
      if (preset in CONFIGS) text(ctx, C.head, 14, 20, { size: 13, bold: true, color: COLORS.purple });
      ctx.fillStyle = "#222";
      ctx.beginPath();
      ctx.arc(CX, CY, R + 8, 0, Math.PI * 2);
      ctx.fill();
      let hits = [];
      clipField(() => {
        ctx.fillStyle = "#fdfdf8";
        ctx.fillRect(CX - R, CY - R, R * 2, R * 2);
        if (st.mode === "calib") hits = drawCalib(ppu);
        else drawSpecimen(ppu);
        ocularScale();
      });
      text(ctx, `視野（対物${st.mag}倍）`, CX, 392, { size: 12, align: "center", color: COLORS.muted });

      const x = 410;
      if (st.mode === "calib") {
        text(ctx, "接眼ミクロメーター（黒）", x, 60, { size: 13, bold: true });
        text(ctx, "対物ミクロメーター（青）1目盛＝10 μm", x, 82, { size: 13, bold: true, color: COLORS.blue });
        text(ctx, "重なっている目盛り（オレンジ）", x, 110, { size: 13, color: COLORS.orange, bold: true });
        const list = hits.slice(0, 5).map((h) => `接眼 ${h.i} ↔ 対物 ${h.j}`);
        list.forEach((s, k) => text(ctx, s, x + 10, 134 + k * 20, { size: 13 }));
        if (!hits.length) text(ctx, "ステージを動かして、目盛りの0どうしを合わせよう", x + 10, 134, { size: 12, color: COLORS.muted });
        if (st.show) {
          const c = coincidences(per);
          const last = c[c.length - 1];
          const [oc, obj] = (C.pair && C.pair[st.mag]) || [last.oc, last.obj];
          text(ctx, "求め方", x, 258, { size: 13, bold: true });
          text(ctx, `接眼 ${oc} 目盛 ＝ 対物 ${obj} 目盛 ＝ ${obj * OBJ_DIV_UM} μm`, x, 282, { size: 13 });
          text(ctx, `接眼1目盛 ＝ ${obj * OBJ_DIV_UM} ÷ ${oc} ＝ ${num(per)} μm`, x, 306, { size: 15, bold: true, color: COLORS.green });
          const other = st.mag === 10 ? 40 : 10;
          text(ctx, `対物${other}倍では 接眼1目盛 ＝ ${num(C.per[other])} μm（倍率に反比例）`, x, 332, { size: 12, color: COLORS.muted });
        } else {
          text(ctx, "「目盛りを読む」で計算を表示", x, 282, { size: 12, color: COLORS.muted });
        }
      } else {
        const sp = SPECIMENS[st.specimen];
        text(ctx, sp.label, x, 60, { size: 14, bold: true });
        text(ctx, `この倍率では 接眼1目盛 ＝ ${num(per)} μm`, x, 86, { size: 13 });
        text(ctx, "オレンジの細胞の左端を目盛りの0に合わせ、", x, 112, { size: 12, color: COLORS.muted });
        text(ctx, "右端までの目盛り数を読む", x, 130, { size: 12, color: COLORS.muted });
        if (st.show) {
          const n = sp.length / per;
          if (n > N_DIV) {
            text(ctx, `約 ${num(n)} 目盛 → 目盛りからはみ出す`, x, 168, { size: 14, bold: true, color: COLORS.red });
            text(ctx, `（${num(n)} × ${num(per)} μm ＝ ${sp.length} μm）倍率を下げて測る`, x, 192, { size: 13 });
          } else {
            text(ctx, `約 ${num(n)} 目盛`, x, 168, { size: 14, bold: true });
            text(ctx, `${num(n)} × ${num(per)} μm ＝ ${sp.length} μm`, x, 194, { size: 16, bold: true, color: COLORS.green });
            if (n < 4) text(ctx, "目盛り数が少なく読み取りにくい → 倍率を上げる", x, 220, { size: 12, color: COLORS.red });
          }
          if (st.offset !== 0) text(ctx, "（ステージを0に合わせると読みやすい）", x, 246, { size: 12, color: COLORS.muted });
        } else {
          text(ctx, "「目盛りを読む」で答えを表示", x, 168, { size: 12, color: COLORS.muted });
        }
        if (st.specimen === "elodea") {
          text(ctx, "葉緑体は、細胞質基質の流れにのって", x, 290, { size: 13, color: COLORS.green });
          text(ctx, "細胞の周辺に沿って動く（原形質流動）。", x, 310, { size: 13, color: COLORS.green });
          text(ctx, "生きた細胞でだけ見られる。", x, 330, { size: 13, color: COLORS.green });
          if (!st.playing && st.phase === 0) text(ctx, "「▶ スタート」で動きを見る", x, 354, { size: 12, color: COLORS.muted });
        }
        if (st.specimen === "lactic" || st.specimen === "cheek")
          text(ctx, st.specimen === "lactic" ? "細菌（原核細胞）は数 μm 程度" : "ヒトの上皮細胞（真核細胞）は数十 μm 程度", x, 290, {
            size: 13,
            color: COLORS.green,
          });
      }
    }

    return { destroy: () => anim.stop() };
  },
};

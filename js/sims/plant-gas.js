// 光合成と呼吸の気体の出入り：葉の昼と夜、BTB 溶液とオオカナダモの実験（光の強さと色の変化）
import { createCanvas, controls, select, button, note, loop, text, arrow, roundRect, COLORS } from "./lib.js";

// 速さの比（呼吸を 1 とする）。弱い光は光合成と呼吸がつり合う強さ（補償点）とした
const PHOTO = { strong: 3, weak: 1, dark: 0 };
const LIGHT_JA = { strong: "強い光", weak: "弱い光", dark: "暗所" };
const TEND = 180; // 3時間（分）
const MIN_PER_SEC = 20;

const CONFIGS = {
  "photo-resp-01": { head: "授業用の条件：晴れた日の昼（光は十分に強い）と夜", scene: "leaf", time: "day" },
  "photo-resp-01-p": {
    head: "問題演習の条件：試験管 A〜D（はじめは緑色、温度は同じ、3時間）",
    scene: "btb",
    tubes: [
      { plant: true, light: "strong" },
      { plant: true, light: "dark" },
      { plant: false, light: "strong" },
      { plant: true, light: "weak" },
    ],
  },
};
// 問題データの simPresets で選べる名前
export const PRESETS = Object.keys(CONFIGS);

// 時刻 t 分での CO₂ の増減（＋で増える）。はじめの緑色を 0 とする
export function co2Level(tube, t) {
  if (!tube.plant) return 0;
  return ((1 - PHOTO[tube.light]) * t) / 120;
}
export function colorWord(L) {
  if (Math.abs(L) < 0.12) return "緑色";
  if (L < -0.6) return "青色";
  if (L > 0.6) return "黄色";
  return L < 0 ? "青みがかった緑色" : "黄みがかった緑色";
}
function mix(a, b, f) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * f));
}
function btbColor(L) {
  const G = [96, 170, 90],
    B = [60, 110, 200],
    Y = [225, 200, 60];
  const f = Math.min(Math.abs(L), 1);
  const c = L < 0 ? mix(G, B, f) : mix(G, Y, f);
  return `rgba(${c[0]},${c[1]},${c[2]},0.75)`;
}

export default {
  mount(root, { preset } = {}) {
    const P = CONFIGS[preset];
    const st = {
      scene: P ? P.scene : "leaf",
      time: P && P.time ? P.time : "day",
      tubes: (P && P.tubes ? P.tubes : CONFIGS["photo-resp-01-p"].tubes).map((t) => ({ ...t })),
      sel: 0,
      t: 0,
      playing: false,
    };
    const { ctx, W, H } = createCanvas(root, 760, 470, "光合成と呼吸による気体の出入りと、BTB 溶液の色の変化");
    const ui = controls(root);
    select(ui, {
      label: "場面",
      value: st.scene,
      options: [
        { value: "leaf", label: "① 葉の気体の出入り（昼と夜）" },
        { value: "btb", label: "② BTB 溶液とオオカナダモ" },
      ],
      onChange: (v) => ((st.scene = v), show(), draw()),
    });
    const c1 = controls(root);
    select(c1, {
      label: "時間帯",
      value: st.time,
      options: [
        { value: "day", label: "昼（強い光）" },
        { value: "dim", label: "明け方・夕方（弱い光）" },
        { value: "night", label: "夜（光がない）" },
      ],
      onChange: (v) => ((st.time = v), draw()),
    });
    const c2 = controls(root);
    select(c2, {
      label: "設定する試験管",
      value: "0",
      options: ["A", "B", "C", "D"].map((l, i) => ({ value: String(i), label: l })),
      onChange: (v) => {
        st.sel = Number(v);
        plantSel.value = st.tubes[st.sel].plant ? "yes" : "no";
        lightSel.value = st.tubes[st.sel].light;
        draw();
      },
    });
    const plantSel = select(c2, {
      label: "入れるもの",
      value: st.tubes[0].plant ? "yes" : "no",
      options: [
        { value: "yes", label: "オオカナダモ" },
        { value: "no", label: "なし" },
      ],
      onChange: (v) => ((st.tubes[st.sel].plant = v === "yes"), reset()),
    });
    const lightSel = select(c2, {
      label: "光の条件",
      value: st.tubes[0].light,
      options: Object.entries(LIGHT_JA).map(([value, label]) => ({ value, label })),
      onChange: (v) => ((st.tubes[st.sel].light = v), reset()),
    });
    const c3 = controls(root);
    const play = button(c3, "▶ スタート", () => {
      if (st.t >= TEND) st.t = 0;
      st.playing = !st.playing;
      play.textContent = st.playing ? "⏸ 一時停止" : "▶ 再開";
    });
    button(c3, "はじめから", () => reset());
    function reset() {
      st.t = 0;
      st.playing = false;
      play.textContent = "▶ スタート";
      draw();
    }
    function show() {
      c1.hidden = st.scene !== "leaf";
      c2.hidden = c3.hidden = st.scene !== "btb";
    }
    show();
    note(
      root,
      "<strong>光合成</strong>（葉緑体）：光エネルギーを使って CO₂ と水から有機物をつくり、O₂ を出す（同化）。<strong>呼吸</strong>（おもにミトコンドリア）：O₂ を使って有機物を分解し、CO₂ と水ができる。取り出したエネルギーで ATP をつくる（異化）。植物は光が当たっていても呼吸をしている。ここでは呼吸の速さを一定とし、光合成の速さを「強い光：呼吸の3倍、弱い光：呼吸と同じ、暗所：0」とおいた。BTB 溶液は CO₂ が増えると酸性で黄色、減ると塩基性側で青色になる。",
    );

    const anim = loop(
      root,
      (dt) => {
        if (st.playing && st.scene === "btb") {
          st.t = Math.min(TEND, st.t + dt * MIN_PER_SEC);
          if (st.t >= TEND) {
            st.playing = false;
            play.textContent = "▶ もう一度";
          }
        }
        draw();
      },
      { player: false },
    );

    // ---------- ① 葉 ----------
    function gasArrow(x1, y1, x2, y2, rate, label, color, lx, ly, align = "left") {
      if (rate <= 0) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = COLORS.line;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
        text(ctx, label, lx, ly, { size: 12, color: COLORS.muted, align });
        text(ctx, "（なし）", lx, ly + 16, { size: 12, color: COLORS.muted, align });
        return;
      }
      arrow(ctx, x1, y1, x2, y2, { color, width: 1.5 + rate * 1.6, head: 10 + rate * 2 });
      text(ctx, label, lx, ly, { size: 13, bold: true, color, align });
    }
    function drawLeaf() {
      const p = { day: 3, dim: 1, night: 0 }[st.time];
      const r = 1;
      // 細胞
      ctx.fillStyle = "#f4faf0";
      ctx.strokeStyle = "#5f9a4e";
      ctx.lineWidth = 3;
      roundRect(ctx, 40, 110, 430, 200, 16);
      ctx.fill();
      ctx.stroke();
      text(ctx, "葉の細胞", 54, 300, { size: 12, color: COLORS.muted });
      text(ctx, "細胞の外（空気）", 40, 56, { size: 12, color: COLORS.muted });
      // 葉緑体
      ctx.fillStyle = "#3f8f4a";
      ctx.beginPath();
      ctx.ellipse(150, 215, 62, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, "葉緑体", 150, 220, { size: 13, bold: true, color: "#fff", align: "center" });
      // ミトコンドリア
      ctx.fillStyle = "#e8a28a";
      ctx.strokeStyle = "#a8523b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(360, 215, 64, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      text(ctx, "ミトコンドリア", 360, 220, { size: 13, bold: true, align: "center" });
      // 有機物と O₂ の受けわたし
      if (p > 0) {
        arrow(ctx, 214, 236, 294, 236, { color: COLORS.orange, width: 2 });
        text(ctx, "有機物", 254, 262, { size: 12, color: COLORS.orange, align: "center" });
      } else text(ctx, "たくわえた有機物を使う", 360, 270, { size: 12, color: COLORS.orange, align: "center" });
      // 光
      if (p > 0) {
        const sx = 60,
          sy = 150;
        ctx.fillStyle = p > 1 ? "#f2b632" : "#f5d98a";
        ctx.beginPath();
        ctx.arc(sx, sy, p > 1 ? 14 : 9, 0, Math.PI * 2);
        ctx.fill();
        arrow(ctx, sx + 14, sy + 14, 96, 192, { color: "#d9a21b", width: p > 1 ? 3 : 1.5 });
        text(ctx, "光", sx, sy - 20, { size: 12, color: "#b07d00", align: "center" });
      }
      // 気体（外とのやりとり）
      gasArrow(110, 76, 124, 180, p, "CO₂ 吸収", COLORS.blue, 104, 96, "right");
      gasArrow(176, 180, 190, 76, p, "O₂ 放出", COLORS.green, 196, 96);
      gasArrow(330, 76, 340, 184, r, "O₂ 吸収", COLORS.green, 324, 96, "right");
      gasArrow(384, 184, 394, 76, r, "CO₂ 放出", COLORS.blue, 400, 96);
      // 反応式
      text(ctx, "光合成（葉緑体）：CO₂ ＋ 水 → 有機物 ＋ O₂", 40, 344, { size: 13, bold: true, color: "#2f7d3a" });
      text(ctx, "光エネルギーを吸収して、複雑な物質をつくる＝同化", 56, 364, { size: 12, color: COLORS.muted });
      text(ctx, "呼吸（ミトコンドリア）：有機物 ＋ O₂ → CO₂ ＋ 水", 40, 392, { size: 13, bold: true, color: "#a8523b" });
      text(ctx, "複雑な物質を分解してエネルギーを取り出し、ATP をつくる＝異化", 56, 412, { size: 12, color: COLORS.muted });

      // 右：速さと差し引き
      const x = 500;
      text(ctx, { day: "昼（強い光）", dim: "明け方・夕方（弱い光）", night: "夜（光がない）" }[st.time], x, 70, { size: 14, bold: true });
      const bar = (y, label, v, color) => {
        text(ctx, label, x, y + 12, { size: 12 });
        ctx.fillStyle = color;
        ctx.fillRect(x + 90, y, v * 40, 16);
        ctx.strokeStyle = COLORS.line;
        ctx.strokeRect(x + 90, y, 120, 16);
        text(ctx, v ? `${v}` : "0（できない）", x + 96 + v * 40, y + 13, { size: 12, color: COLORS.muted });
      };
      text(ctx, "速さ（呼吸を1とする）", x, 100, { size: 12, color: COLORS.muted });
      bar(112, "光合成", p, "#3f8f4a");
      bar(138, "呼吸", r, "#e8a28a");
      const net = p - r;
      text(ctx, "葉全体として見た出入り", x, 190, { size: 13, bold: true });
      const co2 = net > 0 ? "吸収する" : net < 0 ? "放出する" : "見かけ上、出入りなし";
      const o2 = net > 0 ? "放出する" : net < 0 ? "吸収する" : "見かけ上、出入りなし";
      text(ctx, `CO₂：${co2}`, x, 216, { size: 14, bold: true, color: COLORS.blue });
      text(ctx, `O₂：${o2}`, x, 240, { size: 14, bold: true, color: COLORS.green });
      text(ctx, `光合成 ${p} − 呼吸 ${r} ＝ ${net > 0 ? "+" : ""}${net}`, x, 266, { size: 12, color: COLORS.muted });
      const why = {
        day: ["光合成のほうがさかんなので、", "CO₂ を吸収し O₂ を出す"],
        dim: ["光合成と呼吸の速さが等しく、", "出入りがつり合う"],
        night: ["光合成はできず呼吸だけなので、", "CO₂ を出し O₂ を吸収する"],
      }[st.time];
      text(ctx, why[0], x, 296, { size: 13 });
      text(ctx, why[1], x, 316, { size: 13, bold: true });
      text(ctx, "呼吸は昼も夜も行われている（光合成をする植物も呼吸をする）", 40, 446, { size: 13, bold: true, color: COLORS.purple });
    }

    // ---------- ② BTB ----------
    function drawBTB() {
      const xs = [95, 265, 435, 605];
      text(ctx, `経過時間 ${Math.floor(st.t / 60)}時間${String(Math.round(st.t % 60)).padStart(2, "0")}分 ／ 3時間`, 746, 24, {
        size: 13,
        bold: true,
        align: "right",
      });
      st.tubes.forEach((tb, i) => {
        const x = xs[i];
        const L = co2Level(tb, st.t);
        if (i === st.sel) {
          ctx.strokeStyle = COLORS.blue;
          ctx.lineWidth = 2;
          roundRect(ctx, x - 80, 40, 160, 372, 10);
          ctx.stroke();
        }
        text(ctx, "ABCD"[i], x, 62, { size: 16, bold: true, align: "center" });
        // 光
        if (tb.light === "dark") {
          ctx.fillStyle = "#3a3f3c";
          ctx.fillRect(x + 34, 72, 26, 26);
          text(ctx, "暗所", x + 47, 112, { size: 12, align: "center", color: COLORS.muted });
        } else {
          ctx.fillStyle = tb.light === "strong" ? "#f2b632" : "#f5d98a";
          ctx.beginPath();
          ctx.arc(x + 48, 86, tb.light === "strong" ? 13 : 8, 0, Math.PI * 2);
          ctx.fill();
          text(ctx, LIGHT_JA[tb.light], x + 48, 116, { size: 12, align: "center", color: COLORS.muted });
        }
        // 試験管
        const tx = x - 22,
          top = 80,
          bot = 260;
        ctx.fillStyle = btbColor(L);
        ctx.beginPath();
        ctx.moveTo(tx, top + 20);
        ctx.lineTo(tx, bot - 20);
        ctx.arc(x, bot - 20, 22, Math.PI, 0, true);
        ctx.lineTo(tx + 44, top + 20);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#7d8a83";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx, top);
        ctx.lineTo(tx, bot - 20);
        ctx.arc(x, bot - 20, 22, Math.PI, 0, true);
        ctx.lineTo(tx + 44, top);
        ctx.stroke();
        if (tb.plant) {
          ctx.strokeStyle = "#2f6b33";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x, bot - 10);
          ctx.lineTo(x, top + 34);
          ctx.stroke();
          ctx.fillStyle = "#3f8f4a";
          for (let k = 0; k < 7; k++) {
            const yy = top + 44 + k * 20;
            for (const s of [-1, 1]) {
              ctx.beginPath();
              ctx.ellipse(x + s * 9, yy, 9, 3.5, s * 0.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        text(ctx, tb.plant ? "オオカナダモ" : "なし", x, 284, { size: 12, align: "center" });
        // CO₂ の出入り
        const p = tb.plant ? PHOTO[tb.light] : 0,
          r = tb.plant ? 1 : 0;
        const bar = (y, label, v, color) => {
          text(ctx, label, x - 64, y + 11, { size: 12 });
          ctx.fillStyle = color;
          ctx.fillRect(x - 20, y, v * 24, 13);
          ctx.strokeStyle = COLORS.line;
          ctx.strokeRect(x - 20, y, 72, 13);
        };
        bar(298, "光合成", p, "#3f8f4a");
        bar(318, "呼吸", r, "#e8a28a");
        const net = r - p;
        text(ctx, !tb.plant ? "CO₂ の出入りなし" : net < 0 ? "CO₂ が減る" : net > 0 ? "CO₂ が増える" : "CO₂ は変わらない", x, 352, {
          size: 13,
          bold: true,
          align: "center",
          color: COLORS.blue,
        });
        text(ctx, colorWord(L), x, 380, {
          size: 15,
          bold: true,
          align: "center",
          color: L < -0.12 ? COLORS.blue : L > 0.12 ? "#a88a00" : COLORS.green,
        });
        text(ctx, st.t >= TEND ? "（3時間後）" : st.t > 0 ? "（途中）" : "（はじめ）", x, 400, {
          size: 12,
          align: "center",
          color: COLORS.muted,
        });
      });
      const tb = st.tubes[st.sel];
      const L = "ABCD"[st.sel];
      const msg = !tb.plant
        ? `${L}：植物がないので CO₂ は変わらない。光だけでは BTB の色は変わらないことを確かめる対照実験`
        : tb.light === "strong"
          ? `${L}：光合成で吸収する CO₂ ＞ 呼吸で出す CO₂ → CO₂ が減って青色に（呼吸もしている）`
          : tb.light === "weak"
            ? `${L}：光合成で吸収する CO₂ ＝ 呼吸で出す CO₂ → 見かけ上 CO₂ が変わらず緑色のまま`
            : `${L}：光がないので光合成はできず呼吸だけ → CO₂ が増えて黄色に`;
      text(ctx, msg, 20, 438, { size: 13, bold: true, color: COLORS.purple });
      if (st.t === 0)
        text(ctx, "「▶ スタート」で3時間ぶんの変化を見る（1秒で20分）。棒は CO₂ を光合成で吸収・呼吸で放出する速さ", 20, 460, {
          size: 12,
          color: COLORS.muted,
        });
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      text(ctx, P ? P.head : "条件を選んで調べる", 14, 24, { size: 13, bold: true, color: P ? COLORS.purple : COLORS.muted });
      if (st.scene === "leaf") drawLeaf();
      else drawBTB();
    }
    draw();
    return { destroy: () => anim.stop() };
  },
};

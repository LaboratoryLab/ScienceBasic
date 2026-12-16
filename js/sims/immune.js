// 免疫：抗体の産生（一次応答・二次応答）と、マウスの皮膚移植（拒絶反応）
import { createCanvas, controls, select, button, note, loop, text, clamp, roundRect, COLORS, FONT } from "./lib.js";

// 抗体量の時間変化（相対値）。t0 に抗原が入ってから lag 日後に増え始める。
function response(t, t0, { lag, peak, rise, half }) {
  const s = t - t0 - lag;
  if (s <= 0) return 0;
  if (s < rise) return peak * Math.pow(s / rise, 2) * (3 - 2 * (s / rise));
  return peak * Math.pow(0.5, (s - rise) / half);
}
const PRIMARY = { lag: 6, peak: 100, rise: 8, half: 8 };
const SECONDARY = { lag: 2, peak: 3000, rise: 6, half: 18 };

const GRAFTS = {
  first: {
    label: "系統Xの皮膚を移植（はじめて）",
    donor: "X",
    reject: 10,
    memo: "はじめて出会う抗原なので、キラーT細胞が増えて攻撃するまで時間がかかる（一次応答）。約10日で脱落。",
  },
  second: {
    label: "系統Xの皮膚を2回目に移植",
    donor: "X",
    reject: 6,
    memo: "1回目の移植で記憶細胞ができているので、すばやく強く反応する（二次応答）。約5〜6日で脱落。",
  },
  other: {
    label: "系統Xの移植後、系統Zの皮膚を移植",
    donor: "Z",
    reject: 10,
    memo: "系統Zは系統Xと異なる抗原をもつので、Xの記憶細胞ははたらかない。一次応答と同じく約10日で脱落。",
  },
  self: {
    label: "同じ系統Yの皮膚を移植",
    donor: "Y",
    reject: null,
    memo: "自分と同じ型の細胞は非自己と認識されないので、拒絶されず生着する。",
  },
  nude: {
    label: "胸腺のないマウスに系統Xの皮膚を移植",
    donor: "X",
    reject: null,
    nude: true,
    memo: "T細胞は胸腺で分化・成熟する。胸腺がないとT細胞がはたらかず、拒絶反応が起こらないので生着する。",
  },
};
const FUR = { X: "#3a3a3a", Y: "#f4f4f4", Z: "#9a6a3a" };

export default {
  mount(root) {
    const { ctx, W, H } = createCanvas(root, 720, 380, "抗体量の変化のグラフ、またはマウスの皮膚移植の様子");
    const ui = controls(root);
    const st = { mode: "antibody", second: "A", graft: "first", day: 0, playing: false, started: false };

    select(ui, {
      label: "実験",
      options: [
        { value: "antibody", label: "抗体の産生（体液性免疫）" },
        { value: "graft", label: "皮膚移植（細胞性免疫）" },
      ],
      onChange: (v) => {
        st.mode = v;
        st.day = 0;
        build();
      },
    });
    const sub = document.createElement("div");
    root.appendChild(sub);
    const noteEl = note(root, "");

    function build() {
      sub.innerHTML = "";
      const c = controls(sub);
      if (st.mode === "antibody") {
        select(c, {
          label: "30日目に注射するもの",
          options: [
            { value: "A", label: "抗原A（2回目）" },
            { value: "B", label: "抗原B（はじめて）" },
            { value: "none", label: "注射しない" },
          ],
          value: st.second,
          onChange: (v) => {
            st.second = v;
            st.day = 0;
          },
        });
        noteEl.innerHTML =
          "1回目の抗原に対する反応（<strong>一次応答</strong>）では抗体ができるまで時間がかかり、量も少ない。このとき一部のB細胞・T細胞が<strong>記憶細胞</strong>として残るため、同じ抗原が再び入ると、すばやく多量の抗体がつくられる（<strong>二次応答</strong>）。グラフの縦軸は対数目盛。";
      } else {
        select(c, {
          label: "移植の組み合わせ（受け取るのは系統Yのマウス）",
          options: Object.entries(GRAFTS).map(([value, g]) => ({ value, label: g.label })),
          value: st.graft,
          onChange: (v) => {
            st.graft = v;
            st.day = 0;
          },
        });
        noteEl.innerHTML =
          "移植した皮膚が脱落するのは、主に<strong>キラーT細胞</strong>が移植片の細胞を直接攻撃する<strong>細胞性免疫</strong>による（拒絶反応）。";
      }
      const pb = button(c, (st.started ? (st.playing ? "⏸ 一時停止" : "▶ 再開") : "▶ スタート"), () => {
        st.playing = !st.playing;
        st.started = true;
        pb.textContent = (st.started ? (st.playing ? "⏸ 一時停止" : "▶ 再開") : "▶ スタート");
        rb.hidden = false;
      }, false);
      const rb = button(c, "はじめから", () => (st.day = 0));
      rb.hidden = !st.started;
    }
    build();

    const anim = loop(
      root,
      (dt) => {
      const max = st.mode === "antibody" ? 60 : 20;
      if (st.playing) st.day = Math.min(max, st.day + dt * (st.mode === "antibody" ? 6 : 2));
      ctx.clearRect(0, 0, W, H);
      st.mode === "antibody" ? drawAntibody() : drawGraft();
      },
      { player: false },
    );

    function amounts(t) {
      const a = response(t, 0, PRIMARY) + (st.second === "A" ? response(t, 30, SECONDARY) : 0);
      const b = st.second === "B" ? response(t, 30, PRIMARY) : 0;
      return { a, b };
    }

    function drawAntibody() {
      const box = { x: 70, y: 40, w: 600, h: 260 };
      const px = (d) => box.x + (d / 60) * box.w;
      const py = (v) => box.y + box.h - (Math.log10(Math.max(v, 1)) / 4) * box.h;
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      [1, 10, 100, 1000, 10000].forEach((v) => {
        ctx.beginPath();
        ctx.moveTo(box.x, py(v));
        ctx.lineTo(box.x + box.w, py(v));
        ctx.stroke();
        text(ctx, String(v), box.x - 6, py(v), { size: 11, align: "right", base: "middle", color: COLORS.muted });
      });
      [0, 10, 20, 30, 40, 50, 60].forEach((d) =>
        text(ctx, String(d), px(d), box.y + box.h + 16, { size: 11, align: "center", color: COLORS.muted }),
      );
      ctx.strokeStyle = COLORS.ink;
      ctx.beginPath();
      ctx.moveTo(box.x, box.y);
      ctx.lineTo(box.x, box.y + box.h);
      ctx.lineTo(box.x + box.w, box.y + box.h);
      ctx.stroke();
      text(ctx, "抗体量（相対値・対数目盛）", box.x, box.y - 10, { size: 12, color: COLORS.muted });
      text(ctx, "抗原Aを最初に注射してからの日数", box.x + box.w, box.y + box.h + 36, { size: 12, align: "right", color: COLORS.muted });

      // 注射
      const shots = [[0, "抗原A"]];
      if (st.second !== "none") shots.push([30, st.second === "A" ? "抗原A" : "抗原B"]);
      for (const [d, l] of shots) {
        ctx.fillStyle = COLORS.orange;
        ctx.beginPath();
        ctx.moveTo(px(d), box.y + box.h - 2);
        ctx.lineTo(px(d) - 6, box.y + box.h - 14);
        ctx.lineTo(px(d) + 6, box.y + box.h - 14);
        ctx.fill();
        text(ctx, `${l}を注射`, px(d) + 8, box.y + box.h - 18, { size: 11, color: COLORS.orange, bold: true });
      }

      const line = (key, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        let started = false;
        for (let d = 0; d <= st.day; d += 0.25) {
          const v = amounts(d)[key];
          if (v < 1) {
            started = false;
            continue;
          }
          started ? ctx.lineTo(px(d), py(v)) : ctx.moveTo(px(d), py(v));
          started = true;
        }
        ctx.stroke();
      };
      line("a", COLORS.red);
      line("b", COLORS.blue);
      text(ctx, "抗原Aに対する抗体", box.x + box.w - 140, box.y + 14, { size: 12, color: COLORS.red, bold: true });
      if (st.second === "B") text(ctx, "抗原Bに対する抗体", box.x + box.w - 140, box.y + 32, { size: 12, color: COLORS.blue, bold: true });
      ctx.strokeStyle = COLORS.orange;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px(st.day), box.y);
      ctx.lineTo(px(st.day), box.y + box.h);
      ctx.stroke();
      text(ctx, `${Math.floor(st.day)}日目`, px(st.day) + 4, box.y + 12, { size: 11, color: COLORS.orange });
      if (st.day > 14) text(ctx, "記憶細胞：抗原A", 80, H - 14, { size: 12, color: COLORS.purple, bold: true });
    }

    function mouse(cx, cy, fur, graft, day) {
      // 尾
      ctx.strokeStyle = "#e7b5b5";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 110, cy + 10);
      ctx.bezierCurveTo(cx - 170, cy + 40, cx - 190, cy - 30, cx - 230, cy - 10);
      ctx.stroke();
      // 体
      ctx.fillStyle = fur;
      ctx.strokeStyle = "#999";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 120, 62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx + 115, cy - 10, 48, 38, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#f2c4c4";
      ctx.beginPath();
      ctx.arc(cx + 100, cy - 48, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#222";
      ctx.beginPath();
      ctx.arc(cx + 135, cy - 18, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e88";
      ctx.beginPath();
      ctx.arc(cx + 162, cy - 6, 5, 0, Math.PI * 2);
      ctx.fill();

      // 移植片
      const g = graft;
      const gx = cx - 40,
        gy = cy - 40,
        gw = 70,
        gh = 50;
      let state = "生着";
      if (g.reject !== null) {
        const startDark = g.reject - 3;
        if (day >= g.reject) state = "脱落";
        else if (day >= startDark) state = "拒絶反応";
      }
      if (state === "脱落") {
        ctx.fillStyle = "#e9c9b8";
        roundRect(ctx, gx, gy, gw, gh, 8);
        ctx.fill();
        ctx.strokeStyle = "#b08a74";
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        const dark = state === "拒絶反応" ? clamp((day - (g.reject - 3)) / 3, 0, 1) : 0;
        ctx.fillStyle = FUR[g.donor];
        roundRect(ctx, gx, gy, gw, gh, 6);
        ctx.fill();
        ctx.fillStyle = `rgba(120,40,30,${0.7 * dark})`;
        ctx.fill();
        ctx.strokeStyle = state === "拒絶反応" ? COLORS.red : "#bbb";
        ctx.lineWidth = 2;
        ctx.stroke();
        // 攻撃するキラーT細胞
        if (dark > 0) {
          for (let i = 0; i < Math.round(dark * 10); i++) {
            ctx.fillStyle = COLORS.blue;
            ctx.beginPath();
            ctx.arc(gx + 8 + ((i * 17) % (gw - 10)), gy + gh + 6 - ((i * 11) % 16), 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      return state;
    }

    function drawGraft() {
      const g = GRAFTS[st.graft];
      const state = mouse(260, 170, g.nude ? "#f2dcdc" : FUR.Y, g, st.day);
      text(ctx, g.nude ? "受け取る側：胸腺のない系統Yのマウス" : "受け取る側：系統Yのマウス（白）", 260, 40, {
        size: 13,
        align: "center",
        bold: true,
      });
      text(ctx, `移植片：系統${g.donor}`, 220, 100, { size: 12, align: "center", color: COLORS.muted });
      text(ctx, `移植後 ${Math.floor(st.day)} 日目：${state}`, 260, 270, {
        size: 16,
        align: "center",
        bold: true,
        color: state === "脱落" ? COLORS.red : state === "拒絶反応" ? COLORS.orange : COLORS.green,
      });
      // 日数の帯
      const bx = 60,
        bw = 400,
        by = 300;
      ctx.fillStyle = COLORS.grid;
      ctx.fillRect(bx, by, bw, 10);
      if (g.reject !== null) {
        ctx.fillStyle = "rgba(208,71,58,0.3)";
        ctx.fillRect(bx + (g.reject / 20) * bw, by, bw - (g.reject / 20) * bw, 10);
        text(ctx, `${g.reject}日`, bx + (g.reject / 20) * bw, by + 26, { size: 11, align: "center", color: COLORS.red });
      }
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(bx + (st.day / 20) * bw, by + 5, 7, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, "0", bx, by + 26, { size: 11, align: "center", color: COLORS.muted });
      text(ctx, "20日", bx + bw, by + 26, { size: 11, align: "center", color: COLORS.muted });
      // 説明
      const x0 = 500;
      ctx.fillStyle = "#f3f7f5";
      ctx.fillRect(x0 - 12, 0, W - x0 + 12, H);
      text(ctx, "結果と理由", x0, 40, { size: 14, bold: true });
      wrap(g.memo, x0, 68, 200, 22);
      text(ctx, "● キラーT細胞", x0, H - 20, { size: 12, color: COLORS.blue });
    }

    function wrap(s, x, y, width, lh) {
      ctx.font = `13px ${FONT}`;
      let line = "";
      let yy = y;
      for (const ch of s) {
        if (ctx.measureText(line + ch).width > width) {
          text(ctx, line, x, yy, { size: 13 });
          line = ch;
          yy += lh;
        } else line += ch;
      }
      if (line) text(ctx, line, x, yy, { size: 13 });
    }

    return { destroy: () => anim.stop() };
  },
};

// 免疫：抗体の産生（一次応答・二次応答）、マウスの皮膚移植（拒絶反応）、
// マウスの条件（胸腺なし・B細胞なし・放射線＋リンパ球の移入など）で抗体と拒絶を比べる
import { createCanvas, controls, select, slider, button, note, loop, text, clamp, roundRect, arrow, COLORS, FONT } from "./lib.js";

// 抗体量の時間変化（相対値）。t0 に抗原が入ってから lag 日後に増え始める。
function response(t, t0, { lag, peak, rise, half }) {
  const s = t - t0 - lag;
  if (s <= 0) return 0;
  if (s < rise) return peak * Math.pow(s / rise, 2) * (3 - 2 * (s / rise));
  return peak * Math.pow(0.5, (s - rise) / half);
}
// 一次応答は約14日目に最大 10、二次応答は注射の約7日後に最大 300（一次応答の30倍）
export const PRIMARY = { lag: 5, peak: 10, rise: 9, half: 8.5 };
export const SECONDARY = { lag: 3, peak: 300, rise: 4.5, half: 7 };

// マウスの条件。T：はたらくT細胞があるか、B：B細胞があるか
export const MICE = {
  normal: { label: "正常なマウス", T: 1, B: 1 },
  nude: { label: "生まれつき胸腺がないマウス", T: 0, B: 1, noT: "胸腺がないので、T細胞が成熟できない" },
  noB: { label: "B細胞をつくれないマウス", T: 1, B: 0 },
  irr: { label: "放射線を当て、何も移入しない", T: 0, B: 0, noT: "放射線でリンパ球がつくれない" },
  irrT: { label: "放射線を当て、T細胞だけを移入", T: 1, B: 0 },
  irrB: { label: "放射線を当て、B細胞だけを移入", T: 0, B: 1, noT: "T細胞を移入していない" },
  irrTB: { label: "放射線を当て、T細胞とB細胞を移入", T: 1, B: 1 },
  drug: { label: "T細胞のはたらきをおさえる薬剤を与える", T: 0, B: 1, noT: "薬剤でT細胞がはたらかない" },
  memT: { label: "拒絶したマウスのリンパ球を移入しておく", T: 1, B: 1, mem: true },
};
// 有効数字2桁（301 → 300）
const sig2 = (v) => Number(v.toPrecision(2));
export const makesAntibody = (m) => !!(m.T && m.B);
export const rejects = (m) => !!m.T;

// 問題ごとの条件
const SETS = {
  "immune-01": {
    mode: "antibody",
    title: "授業用の問題の条件",
    ag: ["A", "B"],
    day2: 30,
    second: "same",
    exps: [
      { label: "群1：30日目に抗原A", second: "same" },
      { label: "群2：30日目に抗原B", second: "other" },
    ],
  },
  "immune-01-p": {
    mode: "antibody",
    title: "問題演習の条件",
    ag: ["P", "Q"],
    day2: 40,
    second: "mix",
    table: {
      P: [
        [7, 2],
        [14, 10],
        [21, 6],
        [40, 1],
        [44, 30],
        [47, 300],
        [54, 150],
      ],
      Q: [
        [47, 2],
        [54, 10],
      ],
    },
  },
  "immune-02": {
    mode: "graft",
    title: "授業用の問題の条件",
    strains: { R: "Y", D: "X", O: "Z" },
    exps: [
      { label: "はじめの移植", mouse: "normal", graft: "first" },
      { label: "実験1", mouse: "normal", graft: "second" },
      { label: "実験2", mouse: "normal", graft: "other" },
      { label: "実験3", mouse: "nude", graft: "first" },
    ],
  },
  "immune-02-p": {
    mode: "graft",
    title: "問題演習の条件",
    strains: { R: "A", D: "B", O: "C" },
    exps: [
      { label: "はじめの移植", mouse: "normal", graft: "first" },
      { label: "実験1", mouse: "normal", graft: "same" },
      { label: "実験2", mouse: "memT", graft: "first" },
      { label: "実験3", mouse: "drug", graft: "first" },
    ],
  },
  "lymphocyte-origin-01": {
    mode: "mice",
    title: "授業用の問題の条件",
    rows: [
      ["normal", "系統 N"],
      ["nude", "系統 T"],
      ["noB", "系統 B"],
    ],
  },
  "lymphocyte-origin-01-p": {
    mode: "mice",
    title: "問題演習の条件",
    rows: [
      ["irr", "群1"],
      ["irrT", "群2"],
      ["irrB", "群3"],
      ["irrTB", "群4"],
    ],
  },
};
export const PRESETS = Object.keys(SETS);

const DEFAULT = {
  ag: ["A", "B"],
  day2: 30,
  second: "same",
  strains: { R: "Y", D: "X", O: "Z" },
  rows: ["normal", "nude", "noB", "irr", "irrT", "irrB", "irrTB"].map((k) => [k, ""]),
};
const FUR = ["#f4f4f4", "#3a3a3a", "#9a6a3a"]; // 受け取る側・提供する側・3つ目の系統

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 720, 400, "抗体量の変化のグラフ、マウスの皮膚移植の様子、またはマウスの条件と免疫の結果");
    const set = { ...DEFAULT, ...(SETS[preset] || {}) };
    const P = SETS[preset];
    const [A, B] = set.ag;
    const S = set.strains;
    const st = {
      mode: set.mode || "antibody",
      mouse: set.mode === "mice" ? set.rows[0][0] : "normal",
      second: set.second,
      day2: set.day2,
      graft: "first",
      day: 0,
      playing: false,
      started: false,
    };
    if (set.exps && set.mode === "graft") Object.assign(st, { mouse: set.exps[0].mouse, graft: set.exps[0].graft });
    const rowName = (k) => (set.rows.find((r) => r[0] === k) || [k, ""])[1];

    const ui = controls(root);
    const modeSel = select(ui, {
      label: "実験",
      value: st.mode,
      options: [
        { value: "antibody", label: "抗体の産生（体液性免疫）" },
        { value: "graft", label: "皮膚移植（細胞性免疫）" },
        { value: "mice", label: "マウスの条件で比べる（抗体と移植）" },
      ],
      onChange: (v) => {
        st.mode = v;
        if (v === "mice" && !set.rows.some((r) => r[0] === st.mouse)) st.mouse = set.rows[0][0];
        if (v !== "mice" && st.mouse === "memT" && v === "antibody") st.mouse = "normal";
        restart(false);
        build();
      },
    });
    const sub = document.createElement("div");
    root.appendChild(sub);
    const noteEl = note(root, "");

    function restart(play) {
      st.day = 0;
      if (play) {
        st.playing = true;
        st.started = true;
      }
    }

    function mouseSelect(c, keys) {
      select(c, {
        label: st.mode === "graft" ? `受け取るマウス（系統${S.R}）` : "マウス",
        value: st.mouse,
        options: keys.map((k) => ({ value: k, label: `${rowName(k) ? rowName(k) + "：" : ""}${MICE[k].label}` })),
        onChange: (v) => {
          st.mouse = v;
          restart(false);
        },
      });
    }

    function build() {
      sub.innerHTML = "";
      const c = controls(sub);
      if (st.mode === "antibody") {
        mouseSelect(c, ["normal", "nude", "noB", "irr", "irrT", "irrB", "irrTB", "drug"]);
        select(c, {
          label: "2回目に注射するもの",
          value: st.second,
          options: [
            { value: "same", label: `抗原${A}（2回目）` },
            { value: "other", label: `抗原${B}（はじめて）` },
            { value: "mix", label: `抗原${A}＋抗原${B}を混ぜて` },
            { value: "none", label: "注射しない" },
          ],
          onChange: (v) => {
            st.second = v;
            restart(false);
          },
        });
        slider(c, {
          label: "2回目の注射",
          min: 20,
          max: 50,
          step: 1,
          value: st.day2,
          format: (v) => `${v}日目`,
          onInput: (v) => {
            st.day2 = v;
            restart(false);
          },
        });
        noteEl.innerHTML =
          "1回目の抗原に対する反応（<strong>一次応答</strong>）では抗体ができるまで時間がかかり、量も少ない。このとき一部のB細胞・T細胞が<strong>記憶細胞</strong>として残るため、同じ抗原が再び入ると、すばやく多量の抗体がつくられる（<strong>二次応答</strong>）。記憶細胞は特定の抗原にだけ対応するので、はじめての抗原には一次応答になる。抗体をつくるのはB細胞が分化した形質細胞で、それには<strong>ヘルパーT細胞</strong>による活性化が必要。グラフの縦軸は対数目盛、値はモデル。";
      } else if (st.mode === "graft") {
        mouseSelect(c, ["normal", "nude", "noB", "drug", "memT", "irr", "irrT", "irrB", "irrTB"]);
        select(c, {
          label: "移植する皮膚",
          value: st.graft,
          options: [
            { value: "same", label: `同じ系統${S.R}の別の個体の皮膚` },
            { value: "first", label: `系統${S.D}の皮膚（はじめて）` },
            { value: "second", label: `系統${S.D}の皮膚（2回目）` },
            { value: "other", label: `系統${S.D}を拒絶したあと、系統${S.O}の皮膚` },
          ],
          onChange: (v) => {
            st.graft = v;
            restart(false);
          },
        });
        noteEl.innerHTML =
          "移植した皮膚が脱落するのは、主に<strong>キラーT細胞</strong>が移植片の細胞を非自己と認識して直接攻撃する<strong>細胞性免疫</strong>による（拒絶反応）。T細胞は骨髄でつくられ<strong>胸腺</strong>で成熟する。同じ系統の個体どうしは遺伝的にほぼ同じなので、自己と認識される。日数はモデル。";
      } else {
        mouseSelect(
          c,
          set.rows.map((r) => r[0]),
        );
        noteEl.innerHTML =
          "T細胞もB細胞も骨髄の造血幹細胞からできる。<strong>T細胞は胸腺</strong>で、<strong>B細胞は骨髄</strong>で成熟する。抗体は、抗原を認識したB細胞が<strong>ヘルパーT細胞</strong>に活性化されて形質細胞になってつくるので、B細胞とT細胞の両方が要る。移植片の拒絶は<strong>キラーT細胞</strong>が直接攻撃する細胞性免疫なので、T細胞があれば抗体がなくても起こる。";
      }
      if (P && P.exps && P.mode === st.mode) {
        const e = controls(sub);
        const head = document.createElement("span");
        head.textContent = `${P.title}：`;
        e.appendChild(head);
        for (const x of P.exps)
          button(e, x.label, () => {
            if (x.mouse) st.mouse = x.mouse;
            if (x.graft) st.graft = x.graft;
            if (x.second) st.second = x.second;
            restart(true);
            build();
          });
      }
      if (st.mode === "mice") {
        const e = controls(sub);
        button(e, "この条件で同じ抗原を2回注射したときの抗体を見る", () => {
          st.mode = "antibody";
          modeSel.value = "antibody";
          st.second = "same";
          restart(true);
          build();
        });
        return;
      }
      const label = () => (st.started ? (st.playing ? "⏸ 一時停止" : "▶ 再開") : "▶ スタート");
      const pb = button(
        c,
        label(),
        () => {
          st.playing = !st.playing;
          st.started = true;
          pb.textContent = label();
          rb.hidden = false;
        },
        false,
      );
      const rb = button(c, "はじめから", () => (st.day = 0));
      rb.hidden = !st.started;
    }
    build();

    const anim = loop(
      root,
      (dt) => {
        const max = st.mode === "antibody" ? 60 : 20;
        if (st.playing && st.mode !== "mice") st.day = Math.min(max, st.day + dt * (st.mode === "antibody" ? 6 : 2));
        ctx.clearRect(0, 0, W, H);
        if (st.mode === "antibody") drawAntibody();
        else if (st.mode === "graft") drawGraft();
        else drawMice();
        if (P) text(ctx, P.title, W - 10, 16, { size: 12, align: "right", color: COLORS.muted });
      },
      { player: false },
    );

    function amounts(t) {
      const m = MICE[st.mouse];
      if (!makesAntibody(m)) return { a: 0, b: 0 };
      const again = st.second === "same" || st.second === "mix";
      const fresh = st.second === "other" || st.second === "mix";
      const a = response(t, 0, PRIMARY) + (again ? response(t, st.day2, SECONDARY) : 0);
      const b = fresh ? response(t, st.day2, PRIMARY) : 0;
      return { a, b };
    }

    function whyNoAntibody(m) {
      if (!m.B) return "B細胞がないので、抗体をつくる形質細胞ができない";
      return `${m.noT}。ヘルパーT細胞がB細胞を活性化できないので、形質細胞にならない`;
    }

    function drawAntibody() {
      const box = { x: 70, y: 40, w: 600, h: 260 };
      const px = (d) => box.x + (d / 60) * box.w;
      const py = (v) => box.y + box.h - ((Math.log10(Math.max(v, 0.1)) + 1) / 4) * box.h;
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      [0.1, 1, 10, 100, 1000].forEach((v) => {
        ctx.beginPath();
        ctx.moveTo(box.x, py(v));
        ctx.lineTo(box.x + box.w, py(v));
        ctx.stroke();
        text(ctx, String(v), box.x - 6, py(v), { size: 12, align: "right", base: "middle", color: COLORS.muted });
      });
      [0, 10, 20, 30, 40, 50, 60].forEach((d) =>
        text(ctx, String(d), px(d), box.y + box.h + 16, { size: 12, align: "center", color: COLORS.muted }),
      );
      ctx.strokeStyle = COLORS.ink;
      ctx.beginPath();
      ctx.moveTo(box.x, box.y);
      ctx.lineTo(box.x, box.y + box.h);
      ctx.lineTo(box.x + box.w, box.y + box.h);
      ctx.stroke();
      text(ctx, "抗体量（相対値・対数目盛）", box.x, box.y - 10, { size: 12, color: COLORS.muted });
      text(ctx, `抗原${A}を最初に注射してからの日数`, box.x + box.w, box.y + box.h + 36, { size: 12, align: "right", color: COLORS.muted });

      // 注射
      const shots = [[0, `抗原${A}`]];
      if (st.second !== "none")
        shots.push([st.day2, st.second === "same" ? `抗原${A}` : st.second === "other" ? `抗原${B}` : `抗原${A}＋${B}`]);
      for (const [d, l] of shots) {
        ctx.fillStyle = COLORS.orange;
        ctx.beginPath();
        ctx.moveTo(px(d), box.y + box.h - 2);
        ctx.lineTo(px(d) - 6, box.y + box.h - 14);
        ctx.lineTo(px(d) + 6, box.y + box.h - 14);
        ctx.fill();
        text(ctx, `${l}を注射`, px(d) + 8, box.y + box.h - 8, { size: 12, color: COLORS.orange, bold: true });
      }

      const line = (key, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        let on = false;
        for (let d = 0; d <= st.day; d += 0.25) {
          const v = amounts(d)[key];
          if (v < 0.1) {
            on = false;
            continue;
          }
          on ? ctx.lineTo(px(d), py(v)) : ctx.moveTo(px(d), py(v));
          on = true;
        }
        ctx.stroke();
      };
      line("a", COLORS.red);
      line("b", COLORS.blue);
      // 問題の表の値
      if (set.table) {
        const dots = (pts, col) =>
          pts.forEach(([d, v]) => {
            ctx.strokeStyle = col;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(px(d), py(v), 5, 0, Math.PI * 2);
            ctx.stroke();
          });
        dots(set.table[A], COLORS.red);
        dots(set.table[B], COLORS.blue);
      }
      const lx = box.x + 14;
      text(ctx, `抗原${A}に対する抗体`, lx, box.y + 14, { size: 12, color: COLORS.red, bold: true });
      if (st.second === "other" || st.second === "mix")
        text(ctx, `抗原${B}に対する抗体`, lx, box.y + 32, { size: 12, color: COLORS.blue, bold: true });
      if (set.table) text(ctx, "○ 問題の表の値", lx + 170, box.y + 14, { size: 12, color: COLORS.muted });
      ctx.strokeStyle = COLORS.orange;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px(st.day), box.y);
      ctx.lineTo(px(st.day), box.y + box.h);
      ctx.stroke();
      text(ctx, `${Math.floor(st.day)}日目`, px(st.day) + 4, box.y + 50, { size: 12, color: COLORS.orange });

      // 下：マウスと結果
      const m = MICE[st.mouse];
      const mouseLabel = `${rowName(st.mouse) ? rowName(st.mouse) + "：" : ""}${m.label}`;
      if (!makesAntibody(m)) {
        // 理由は2行に分けて書く（マウスの名前はその上）
        const [w1, w2] = whyNoAntibody(m).split("。");
        text(ctx, mouseLabel, 20, w2 ? H - 52 : H - 34, { size: 13, bold: true });
        text(ctx, `抗体はつくられない：${w1}${w2 ? "。" : ""}`, 20, w2 ? H - 32 : H - 12, { size: 13, color: COLORS.red, bold: true });
        if (w2) text(ctx, `→ ${w2}`, 20, H - 12, { size: 13, color: COLORS.red });
        return;
      }
      text(ctx, mouseLabel, 20, H - 34, { size: 13, bold: true });
      if (st.day > st.day2 + 8 && st.second !== "none") {
        // 1回目と2回目の最大値を比べる
        let m1 = 0,
          m2 = 0;
        for (let d = 0; d <= 60; d += 0.5) {
          const v = amounts(d).a;
          if (d < st.day2) m1 = Math.max(m1, v);
          else m2 = Math.max(m2, v);
        }
        const msg =
          st.second === "other"
            ? `抗原${B}ははじめてなので一次応答（記憶細胞は抗原${A}にだけ対応する）`
            : `抗原${A}の最大値：1回目 約${sig2(m1)} → 2回目 約${sig2(m2)}（約${sig2(m2 / m1)}倍・二次応答）`;
        text(ctx, msg, 20, H - 12, { size: 13, color: COLORS.purple, bold: true });
      } else if (st.day > 14) text(ctx, `記憶細胞ができている：抗原${A}`, 20, H - 12, { size: 13, color: COLORS.purple, bold: true });
    }

    function mouse(cx, cy, fur, donorFur, rej, day) {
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
      const gx = cx - 40,
        gy = cy - 40,
        gw = 70,
        gh = 50;
      let state = "生着";
      if (rej !== null) {
        if (day >= rej) state = "脱落";
        else if (day >= rej - 3) state = "拒絶反応";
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
        const dark = state === "拒絶反応" ? clamp((day - (rej - 3)) / 3, 0, 1) : 0;
        ctx.fillStyle = donorFur;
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

    function graftResult() {
      const m = MICE[st.mouse];
      const g = st.graft;
      const donor = g === "same" ? S.R : g === "other" ? S.O : S.D;
      if (g === "same")
        return {
          donor,
          rej: null,
          why: `同じ系統${S.R}の個体どうしは遺伝的にほぼ同じなので、移植片は自己と認識され、拒絶されずに生着する。`,
        };
      if (!rejects(m))
        return {
          donor,
          rej: null,
          why: `${m.noT}。移植片を攻撃するキラーT細胞がはたらかないので、拒絶反応が起こらず生着する（脱落しにくい）。`,
        };
      const noB = m.B ? "" : "B細胞（抗体）がなくても、T細胞があれば拒絶は起こる。";
      if (g === "second")
        return {
          donor,
          rej: 6,
          why: `1回目の移植で系統${S.D}に対する記憶細胞ができているので、すばやく強く反応する（二次応答）。約5〜6日で脱落。${noB}`,
        };
      if (g === "first" && m.mem)
        return {
          donor,
          rej: 6,
          why: `移入したリンパ球に、系統${S.D}に対する記憶細胞が含まれている。はじめての移植でも二次応答と同じように速く拒絶し、約5〜6日で脱落。`,
        };
      if (g === "other")
        return {
          donor,
          rej: 10,
          why: `系統${S.O}は系統${S.D}と異なる抗原をもつので、${S.D}の記憶細胞ははたらかない。一次応答と同じく約10日で脱落。`,
        };
      return {
        donor,
        rej: 10,
        why: `はじめて出会う抗原なので、キラーT細胞が増えて攻撃するまで時間がかかる（一次応答）。約10日で脱落。${noB}`,
      };
    }

    function drawGraft() {
      const m = MICE[st.mouse];
      const g = graftResult();
      const furOf = (s) => (s === S.R ? FUR[0] : s === S.D ? FUR[1] : FUR[2]);
      const state = mouse(260, 170, st.mouse === "nude" ? "#f2dcdc" : FUR[0], furOf(g.donor), g.rej, st.day);
      text(ctx, `受け取る側：系統${S.R}のマウス（${m.label}）`, 20, 30, { size: 13, bold: true });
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
      if (g.rej !== null) {
        ctx.fillStyle = "rgba(208,71,58,0.3)";
        ctx.fillRect(bx + (g.rej / 20) * bw, by, bw - (g.rej / 20) * bw, 10);
        text(ctx, `${g.rej}日`, bx + (g.rej / 20) * bw, by + 26, { size: 12, align: "center", color: COLORS.red });
      }
      ctx.fillStyle = COLORS.orange;
      ctx.beginPath();
      ctx.arc(bx + (st.day / 20) * bw, by + 5, 7, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, "0", bx, by + 26, { size: 12, align: "center", color: COLORS.muted });
      text(ctx, "20日", bx + bw, by + 26, { size: 12, align: "center", color: COLORS.muted });
      // 説明
      const x0 = 500;
      ctx.fillStyle = "#f3f7f5";
      ctx.fillRect(x0 - 12, 24, W - x0 + 12, H - 24);
      text(ctx, "結果と理由", x0, 52, { size: 14, bold: true });
      wrap(g.why, x0, 80, 200, 22);
      text(ctx, "● キラーT細胞", x0, H - 20, { size: 12, color: COLORS.blue });
    }

    // マウスの条件：T細胞・B細胞の有無と、抗体・拒絶のつながり
    function drawMice() {
      const m = MICE[st.mouse];
      const name = rowName(st.mouse);
      text(ctx, `${name ? name + "：" : ""}${m.label}`, 20, 30, { size: 14, bold: true });
      const node = (x, y, w, s, ok) => {
        ctx.fillStyle = ok ? "#e7f2ec" : "#eeeeee";
        roundRect(ctx, x, y, w, 34, 8);
        ctx.fill();
        ctx.strokeStyle = ok ? COLORS.green : COLORS.line;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        text(ctx, s, x + w / 2, y + 22, { size: 13, align: "center", bold: ok, color: ok ? COLORS.ink : COLORS.muted });
        if (!ok) {
          // 右上に「×」の印（文字は消さない）
          ctx.fillStyle = COLORS.red;
          ctx.beginPath();
          ctx.arc(x + w - 2, y + 2, 9, 0, Math.PI * 2);
          ctx.fill();
          text(ctx, "×", x + w - 2, y + 7, { size: 14, align: "center", color: "#fff", bold: true });
        }
      };
      const link = (x1, x2, y, ok) => arrow(ctx, x1, y, x2, y, { color: ok ? COLORS.ink : COLORS.line, width: 2 });
      const T = !!m.T,
        Bc = !!m.B;
      // 1段目：体液性免疫（抗体）
      const y1 = 64;
      text(ctx, "体液性免疫（抗体）", 20, y1 - 6, { size: 12, color: COLORS.muted });
      node(20, y1, 120, "ヘルパーT細胞", T);
      link(140, 170, y1 + 17, T && Bc);
      node(170, y1, 90, "B細胞", Bc);
      link(260, 290, y1 + 17, T && Bc);
      node(290, y1, 100, "形質細胞", T && Bc);
      link(390, 420, y1 + 17, T && Bc);
      node(420, y1, 70, "抗体", T && Bc);
      // 2段目：細胞性免疫（拒絶）
      const y2 = 140;
      text(ctx, "細胞性免疫（移植片の拒絶）", 20, y2 - 6, { size: 12, color: COLORS.muted });
      node(20, y2, 120, "キラーT細胞", T);
      link(140, 170, y2 + 17, T);
      node(170, y2, 220, "移植片の細胞を直接攻撃", T);
      link(390, 420, y2 + 17, T);
      node(420, y2, 70, "拒絶", T);
      // 結果
      const x0 = 510;
      ctx.fillStyle = "#f3f7f5";
      ctx.fillRect(x0 - 10, 44, W - x0, 140);
      text(ctx, "ヒツジ赤血球に対する抗体", x0, 68, { size: 12, color: COLORS.muted });
      text(ctx, makesAntibody(m) ? "つくられる" : "つくられない", x0, 92, {
        size: 16,
        bold: true,
        color: makesAntibody(m) ? COLORS.green : COLORS.red,
      });
      text(ctx, "別の系統の皮膚の移植片", x0, 128, { size: 12, color: COLORS.muted });
      text(ctx, rejects(m) ? "拒絶する（脱落）" : "拒絶しない（生着）", x0, 152, {
        size: 16,
        bold: true,
        color: rejects(m) ? COLORS.green : COLORS.red,
      });
      // できる場所の説明
      const why = !T ? m.noT : !Bc ? "B細胞がない" : "T細胞（胸腺で成熟）とB細胞（骨髄で成熟）の両方がある";
      text(ctx, `T細胞は骨髄でつくられ胸腺で成熟、B細胞は骨髄で成熟。この条件：${why}`, 20, 208, { size: 12, color: COLORS.muted });
      // 表：問題の条件を並べて比べる
      const ty = 236;
      const cols = [20, 330, 410, 490, 600];
      ["マウス", "T細胞", "B細胞", "抗体", "拒絶"].forEach((s, i) =>
        text(ctx, s, cols[i], ty, { size: 12, bold: true, color: COLORS.muted }),
      );
      set.rows.slice(0, 7).forEach(([k, nm], i) => {
        const mm = MICE[k];
        const y = ty + 22 + i * 22;
        if (k === st.mouse) {
          ctx.fillStyle = "rgba(47,125,91,0.12)";
          ctx.fillRect(14, y - 15, W - 28, 21);
        }
        text(ctx, `${nm ? nm + "：" : ""}${mm.label}`, cols[0], y, { size: 12 });
        text(ctx, mm.T ? "○" : "×", cols[1] + 12, y, { size: 13 });
        text(ctx, mm.B ? "○" : "×", cols[2] + 12, y, { size: 13 });
        text(ctx, makesAntibody(mm) ? "つくられる" : "つくられない", cols[3], y, { size: 12 });
        text(ctx, rejects(mm) ? "拒絶する" : "拒絶しない", cols[4], y, { size: 12 });
      });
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

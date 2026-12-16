// 生体防御の流れ：物理的・化学的防御 → 食作用・NK細胞（自然免疫）→ 樹状細胞の抗原提示 →
// ヘルパーT細胞・B細胞・キラーT細胞（獲得免疫）→ 記憶細胞 → アレルギー・アナフィラキシーと血圧の回復
import { createCanvas, controls, select, button, note, text, roundRect, arrow, COLORS, FONT } from "./lib.js";

// 図の箱（x, y, 幅）。高さは共通
const BOX_H = 46;
const NODES = {
  barrier: { x: 20, y: 64, w: 160, title: "皮膚・粘膜" },
  phago: { x: 198, y: 64, w: 172, title: "食細胞の食作用" },
  nk: { x: 388, y: 64, w: 162, title: "NK細胞" },
  dc: { x: 570, y: 64, w: 170, title: "樹状細胞" },
  helper: { x: 570, y: 176, w: 170, title: "ヘルパーT細胞" },
  bcell: { x: 300, y: 150, w: 240, title: "B細胞 → 形質細胞 → 抗体" },
  killer: { x: 300, y: 208, w: 240, title: "キラーT細胞" },
  memory: { x: 20, y: 176, w: 240, title: "記憶細胞（B細胞・T細胞）" },
  allergy: { x: 20, y: 300, w: 200, title: "アレルギー" },
  shock: { x: 250, y: 300, w: 200, title: "アナフィラキシー" },
  fix: { x: 480, y: 300, w: 260, title: "" },
};
const LINKS = [
  ["barrier", "phago"],
  ["phago", "nk"],
  ["nk", "dc"],
  ["dc", "helper"],
  ["helper", "bcell"],
  ["helper", "killer"],
  ["bcell", "memory"],
  ["killer", "memory"],
  ["memory", "allergy"],
  ["allergy", "shock"],
  ["shock", "fix"],
];

const SETS = {
  "innate-01": {
    title: "授業用の問題：皮膚の傷口から細菌が入る",
    sub: {
      barrier: "角質層・涙や汗の酵素",
      phago: "好中球・マクロファージなど",
      nk: "感染細胞を直接攻撃",
      dc: "取りこんでリンパ節へ",
      helper: "抗原提示を受ける",
      bcell: "体液性免疫",
      killer: "感染細胞を攻撃（細胞性免疫）",
      memory: "2回目はすばやく強い",
      allergy: "無害な物質に過剰に反応",
      shock: "全身で急激・血圧が下がる",
      fix: "心臓の拍動が速く強く・血管が収縮",
    },
    fixTitle: "交感神経のはたらき",
    steps: [
      {
        on: ["barrier"],
        head: "① 物理的・化学的防御（自然免疫）",
        body: "皮膚の角質層が異物の侵入を防ぐ。涙や汗には細菌の細胞壁をこわす酵素（リゾチーム）が含まれる。",
      },
      {
        on: ["phago", "nk"],
        head: "② 食作用と炎症（自然免疫）",
        body: "傷口から入った細菌を、好中球・マクロファージ・樹状細胞が食作用で取りこむ。血管が広がって白血球が集まり、赤くはれて熱をもつ（炎症）。ウイルスなどに感染した細胞は、NK細胞が直接攻撃する。",
      },
      {
        on: ["dc", "helper"],
        head: "③ 抗原提示（自然免疫と獲得免疫をつなぐ）",
        body: "細菌を取りこんだ樹状細胞がリンパ節へ移動し、異物の情報をヘルパーT細胞に示す（抗原提示）。ここから獲得免疫が始まる。",
      },
      {
        on: ["helper", "bcell", "killer"],
        head: "④ 獲得免疫",
        body: "ヘルパーT細胞が、同じ抗原を認識したB細胞（→形質細胞が抗体をつくる）とキラーT細胞（→感染細胞を攻撃）を活性化する。",
      },
      {
        on: ["memory"],
        head: "⑤ 記憶細胞（2回目の侵入に備える）",
        body: "一部のB細胞・T細胞が記憶細胞として残る。同じ抗原が2回目に入ると、すばやく強く反応する（二次応答）。自然免疫には記憶がない。",
      },
      {
        on: ["memory", "allergy", "shock"],
        head: "⑥ アレルギーとアナフィラキシー",
        body: "花粉など本来無害な物質に獲得免疫が過剰にはたらく。くり返しさらされて記憶細胞ができ、2回目以降に症状が出る。全身で急激に起こるとアナフィラキシーで、血圧が急に下がる。",
      },
      {
        on: ["fix"],
        head: "⑦ 血圧を回復させる自律神経の反応",
        body: "交感神経がはたらくと、心臓の拍動が速く強くなり、血管が収縮して血圧が上がる。副交感神経は心臓の拍動をおそくする。",
      },
    ],
  },
  "innate-01-p": {
    title: "問題演習：鼻やのどからウイルスが入る",
    sub: {
      barrier: "粘液・繊毛・胃酸",
      phago: "好中球はすぐ食作用を始める",
      nk: "抗原提示なしで攻撃",
      dc: "取りこんでリンパ節へ",
      helper: "抗原提示を受ける",
      bcell: "体液性免疫",
      killer: "感染細胞を攻撃（細胞性免疫）",
      memory: "2回目はすばやく強い",
      allergy: "ハチの毒などに過剰に反応",
      shock: "2回目以降に全身で急激に",
      fix: "副腎髄質のホルモン。心拍促進・血管収縮",
    },
    fixTitle: "アドレナリンの注射",
    steps: [
      {
        on: ["barrier"],
        head: "① 物理的・化学的防御（自然免疫）",
        body: "鼻やのどの粘液がウイルスをとらえ、気管の繊毛の運動で外へ送り出す。胃液の塩酸も病原体の増殖を防ぐ。",
      },
      {
        on: ["phago", "nk"],
        head: "② 食作用とNK細胞（自然免疫）",
        body: "好中球などは、T細胞の指令がなくてもすぐ食作用を始める。ウイルスが細胞に感染すると、リンパ球の一種のNK細胞が、抗原提示を受けずに感染細胞を攻撃する。",
      },
      {
        on: ["dc", "helper"],
        head: "③ 抗原提示（自然免疫と獲得免疫をつなぐ）",
        body: "ウイルスを取りこんだ樹状細胞がリンパ節へ移動し、ヘルパーT細胞に抗原提示する。ここから獲得免疫が始まる。",
      },
      {
        on: ["helper", "bcell", "killer"],
        head: "④ 獲得免疫",
        body: "抗原提示を受けたヘルパーT細胞は増殖し、同じ抗原を認識したキラーT細胞（細胞性免疫）やB細胞（体液性免疫）を活性化する。抗体をつくるのはB細胞が分化した形質細胞。",
      },
      {
        on: ["memory"],
        head: "⑤ 記憶細胞（2回目の侵入に備える）",
        body: "一部のB細胞・T細胞が記憶細胞として残り、2回目にはすばやく強く反応する。NK細胞は記憶細胞にならない。",
      },
      {
        on: ["memory", "allergy", "shock"],
        head: "⑥ アレルギーとアナフィラキシー",
        body: "1回目にハチに刺されたときに記憶細胞ができ、2回目以降に全身で急激な反応（アナフィラキシー）が起こり、血圧が急に下がることがある。はじめてのときに最も強いのではない。",
      },
      {
        on: ["helper", "bcell", "killer"],
        head: "⑦ 免疫のはたらきが乱れる病気",
        body: "自己の成分を抗原として攻撃してしまうのが自己免疫疾患（関節リウマチ、1型糖尿病など）。エイズでは、HIVがヘルパーT細胞に感染して破壊するので、B細胞やキラーT細胞が活性化されず、獲得免疫がはたらきにくくなる。",
      },
      {
        on: ["fix"],
        head: "⑧ アドレナリンで血圧を上げる",
        body: "アドレナリンは副腎髄質から分泌され、心臓の拍動を促進し、血管を収縮させて血圧を上げる。血糖濃度も上げる。交感神経がはたらくときと同じ向きの変化。",
      },
    ],
  },
};
export const PRESETS = Object.keys(SETS);

// 文字幅の見積もり（全角は文字の大きさ、半角はその0.6倍）。環境によらず同じ位置で折り返す
const est = (s, size) => [...s].reduce((w, c) => w + (c.charCodeAt(0) > 255 ? size : size * 0.6), 0);

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(
      root,
      760,
      440,
      "体に異物が入ったときの防御のしくみを、自然免疫から獲得免疫、アレルギーまで順に示す図",
    );
    const st = { set: SETS[preset] ? preset : "innate-01", step: 0 };
    const ui = controls(root);
    select(ui, {
      label: "場面",
      value: st.set,
      options: Object.entries(SETS).map(([value, s]) => ({ value, label: s.title })),
      onChange: (v) => ((st.set = v), (st.step = 0), draw()),
    });
    const nav = controls(root);
    const back = button(nav, "← 前へ", () => ((st.step = Math.max(0, st.step - 1)), draw()));
    const fwd = button(nav, "次へ →", () => ((st.step = Math.min(SETS[st.set].steps.length - 1, st.step + 1)), draw()), false);
    button(nav, "はじめから", () => ((st.step = 0), draw()));
    note(
      root,
      "<strong>自然免疫</strong>は生まれつき備わったしくみで、異物の種類を細かく区別せずにすぐはたらき、記憶は残らない。<strong>獲得免疫</strong>は特定の抗原にだけはたらき（特異性）、記憶細胞が残る。樹状細胞は食作用で異物を取りこみ、ヘルパーT細胞に抗原提示して、2つをつなぐ。",
    );

    function wrap(s, x, y, width, lh, o) {
      ctx.font = `${o.size}px ${FONT}`;
      let line = "";
      let yy = y;
      for (const ch of s) {
        if (est(line + ch, o.size) > width && !"。、）」".includes(ch)) {
          text(ctx, line, x, yy, o);
          line = ch;
          yy += lh;
        } else line += ch;
      }
      if (line) text(ctx, line, x, yy, o);
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const set = SETS[st.set];
      const steps = set.steps;
      back.disabled = st.step === 0;
      fwd.disabled = st.step === steps.length - 1;
      // これまでに出てきた箱と、いまの段階の箱
      const seen = new Set(steps.slice(0, st.step + 1).flatMap((s) => s.on));
      const now = new Set(steps[st.step].on);
      text(ctx, set.title, 14, 22, { size: 13, color: COLORS.muted });
      text(ctx, `${st.step + 1} / ${steps.length}`, W - 14, 22, { size: 13, color: COLORS.muted, align: "right" });
      // 区分
      text(ctx, "自然免疫（すぐはたらく・記憶なし）", 20, 54, { size: 12, color: COLORS.green, bold: true });
      text(ctx, "獲得免疫（特定の抗原・記憶あり）", 20, 140, { size: 12, color: COLORS.blue, bold: true });
      text(ctx, "免疫が関係する反応", 20, 290, { size: 12, color: COLORS.purple, bold: true });
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      for (const y of [126, 276]) {
        ctx.beginPath();
        ctx.moveTo(14, y);
        ctx.lineTo(W - 14, y);
        ctx.stroke();
      }
      // つながり
      const mid = (n) => [n.x + n.w / 2, n.y + BOX_H / 2];
      for (const [a, b] of LINKS) {
        const A = NODES[a],
          B = NODES[b];
        if (!seen.has(a) || !seen.has(b)) continue;
        let [x1, y1] = mid(A);
        let [x2, y2] = mid(B);
        if (Math.abs(y1 - y2) < 4) {
          x1 = A.x + A.w;
          x2 = B.x;
        } else if (Math.abs(x1 - x2) < 4 || (a === "memory" && b === "allergy")) {
          y1 = A.y + BOX_H;
          y2 = B.y;
          x2 = x1 = a === "memory" ? NODES.allergy.x + 170 : x1;
        } else {
          x1 = A.x + (A.x > B.x ? 0 : A.w);
          x2 = B.x + (A.x > B.x ? B.w : 0);
        }
        arrow(ctx, x1, y1, x2, y2, { color: now.has(b) ? COLORS.orange : COLORS.muted, width: 2 });
      }
      // 箱
      for (const [k, n] of Object.entries(NODES)) {
        const on = now.has(k);
        const was = seen.has(k);
        ctx.globalAlpha = was ? 1 : 0.28;
        ctx.fillStyle = on ? "#fff4e2" : "#f4f7f5";
        roundRect(ctx, n.x, n.y, n.w, BOX_H, 8);
        ctx.fill();
        ctx.strokeStyle = on ? COLORS.orange : COLORS.line;
        ctx.lineWidth = on ? 2.5 : 1.2;
        ctx.stroke();
        const title = k === "fix" ? set.fixTitle : n.title;
        text(ctx, title, n.x + n.w / 2, n.y + 19, { size: 13, bold: true, align: "center" });
        text(ctx, set.sub[k], n.x + n.w / 2, n.y + 37, { size: 12, align: "center", color: COLORS.muted });
        ctx.globalAlpha = 1;
      }
      // 説明
      const s = steps[st.step];
      ctx.fillStyle = "#f3f7f5";
      ctx.fillRect(0, 360, W, H - 360);
      text(ctx, s.head, 14, 384, { size: 14, bold: true, color: COLORS.orange });
      wrap(s.body, 14, 408, W - 28, 20, { size: 13 });
    }
    draw();
    return { destroy() {} };
  },
};

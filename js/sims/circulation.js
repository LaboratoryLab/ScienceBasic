// 血液の循環：心臓の4つの部屋、肺循環と体循環、動脈血と静脈血、肝門脈、リンパ管。
// 経路を選ぶと、その道すじを血液（点）が流れる。右の図で血管のつくり・心臓の壁・血液の成分を見る。
import { createCanvas, controls, select, note, loop, text, arrow, COLORS, FONT } from "./lib.js";

const ART = COLORS.red;
const VEN = COLORS.blue;
const LYM = COLORS.green;

// 経路：区間ごとに [名前, 点の列, 色]
const ROUTES = {
  pulm2body: {
    label: "肺 → 心臓 → 全身",
    segs: [
      [
        "肺",
        [
          [280, 58],
          [300, 58],
          [300, 80],
        ],
        ART,
      ],
      [
        "肺静脈",
        [
          [300, 80],
          [300, 150],
        ],
        ART,
      ],
      [
        "左心房",
        [
          [300, 150],
          [286, 172],
          [286, 200],
        ],
        ART,
      ],
      [
        "左心室",
        [
          [286, 200],
          [286, 230],
          [320, 230],
        ],
        ART,
      ],
      [
        "大動脈",
        [
          [320, 230],
          [380, 230],
          [380, 420],
          [360, 420],
        ],
        ART,
      ],
      [
        "全身の毛細血管",
        [
          [360, 420],
          [270, 420],
        ],
        ART,
      ],
    ],
  },
  body2pulm: {
    label: "全身 → 心臓 → 肺",
    segs: [
      [
        "全身の毛細血管",
        [
          [270, 420],
          [180, 420],
        ],
        VEN,
      ],
      [
        "大静脈",
        [
          [180, 420],
          [130, 420],
          [130, 172],
          [160, 172],
        ],
        VEN,
      ],
      [
        "右心房",
        [
          [160, 172],
          [194, 172],
          [194, 200],
        ],
        VEN,
      ],
      [
        "右心室",
        [
          [194, 200],
          [194, 225],
          [228, 225],
        ],
        VEN,
      ],
      [
        "肺動脈",
        [
          [228, 225],
          [240, 225],
          [240, 80],
        ],
        VEN,
      ],
      [
        "肺",
        [
          [240, 80],
          [240, 58],
          [280, 58],
        ],
        ART,
      ],
    ],
  },
  glucose: {
    label: "小腸で吸収したグルコース → 心臓",
    segs: [
      [
        "小腸",
        [
          [52, 430],
          [65, 420],
          [65, 400],
        ],
        VEN,
      ],
      [
        "肝門脈",
        [
          [65, 400],
          [65, 356],
        ],
        VEN,
      ],
      [
        "肝臓",
        [
          [65, 356],
          [65, 338],
          [110, 338],
        ],
        VEN,
      ],
      [
        "肝静脈",
        [
          [110, 338],
          [130, 338],
        ],
        VEN,
      ],
      [
        "大静脈",
        [
          [130, 338],
          [130, 172],
          [160, 172],
        ],
        VEN,
      ],
      [
        "右心房",
        [
          [160, 172],
          [194, 172],
          [194, 186],
        ],
        VEN,
      ],
    ],
  },
  lymph: {
    label: "組織液 → リンパ管 → 血液",
    segs: [
      [
        "組織液（毛細血管からしみ出す）",
        [
          [330, 412],
          [340, 400],
        ],
        LYM,
      ],
      [
        "リンパ管",
        [
          [340, 400],
          [340, 300],
          [130, 300],
        ],
        LYM,
      ],
      [
        "鎖骨下静脈で静脈に合流 → 大静脈",
        [
          [130, 300],
          [130, 172],
          [160, 172],
        ],
        VEN,
      ],
      [
        "右心房",
        [
          [160, 172],
          [194, 172],
          [194, 186],
        ],
        VEN,
      ],
    ],
  },
};
// 血管の線（描くだけ）
const VESSELS = [
  {
    name: "肺動脈",
    pts: [
      [228, 225],
      [240, 225],
      [240, 80],
    ],
    c: VEN,
    lab: [246, 128],
  },
  {
    name: "肺静脈",
    pts: [
      [300, 80],
      [300, 150],
    ],
    c: ART,
    lab: [306, 128],
  },
  {
    name: "大動脈",
    pts: [
      [320, 230],
      [380, 230],
      [380, 460],
      [65, 460],
      [65, 440],
    ],
    c: ART,
    lab: [386, 330],
  },
  {
    name: "",
    pts: [
      [380, 420],
      [360, 420],
    ],
    c: ART,
  },
  {
    name: "大静脈",
    pts: [
      [180, 420],
      [130, 420],
      [130, 172],
      [160, 172],
    ],
    c: VEN,
    lab: [124, 250],
    right: true,
  },
  {
    name: "肝門脈",
    pts: [
      [65, 400],
      [65, 356],
    ],
    c: VEN,
    lab: [71, 384],
  },
  {
    name: "肝静脈",
    pts: [
      [110, 338],
      [130, 338],
    ],
    c: VEN,
    lab: [72, 320],
  },
];
const CHAMBERS = [
  { name: "右心房", x: 160, y: 150, w: 68, h: 46, wall: 1.5, c: VEN },
  { name: "左心房", x: 252, y: 150, w: 68, h: 46, wall: 1.5, c: ART },
  { name: "右心室", x: 160, y: 200, w: 68, h: 60, wall: 3.5, c: VEN },
  { name: "左心室", x: 252, y: 200, w: 68, h: 60, wall: 8, c: ART },
];

const SETS = {
  "circulation-01": { title: "授業用の問題", route: "pulm2body", panel: "vessel" },
  "circulation-01-p": { title: "問題演習", route: "glucose", panel: "blood" },
};
export const PRESETS = Object.keys(SETS);

function polyLen(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}
function along(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d <= l) {
      const t = l ? d / l : 0;
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
    }
    d -= l;
  }
  return pts[pts.length - 1];
}

export default {
  mount(root, { preset } = {}) {
    const { ctx, W, H } = createCanvas(root, 760, 520, "心臓と血管の模式図。選んだ経路を血液が流れ、右に血管のつくりや血液の成分を示す");
    const set = SETS[preset];
    const st = { route: set ? set.route : "pulm2body", panel: set ? set.panel : "vessel", d: 0 };
    const ui = controls(root);
    select(ui, {
      label: "経路",
      value: st.route,
      options: Object.entries(ROUTES).map(([value, r]) => ({ value, label: r.label })),
      onChange: (v) => ((st.route = v), (st.d = 0), draw()),
    });
    select(ui, {
      label: "右の図",
      value: st.panel,
      options: [
        { value: "vessel", label: "血管のつくり" },
        { value: "wall", label: "心臓の壁の厚さ" },
        { value: "blood", label: "血液の成分" },
      ],
      onChange: (v) => ((st.panel = v), draw()),
    });
    note(
      root,
      "模式図で、図の左側がからだの右側（正面から見た図）。<span style='color:#d0473a'>赤</span>は酸素を多く含む<strong>動脈血</strong>、<span style='color:#2f6fb3'>青</span>は酸素の少ない<strong>静脈血</strong>。血管の名前は血液の向き（心臓から出る＝動脈、心臓にもどる＝静脈）で決まるので、肺動脈には静脈血、肺静脈には動脈血が流れる。数値は成人のおよその値。",
    );

    function line(pts, color, width, dash = []) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.lineJoin = "round";
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    function box(x, y, w, h, label, fill) {
      ctx.fillStyle = fill;
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1.2;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      labels.push([label, x + w / 2, y + h / 2 + 5, { size: 13, align: "center" }]);
    }
    // 経路の太線の上でも読めるよう、白いふちどりをつけて最後に書く
    let labels = [];
    function halo(s, x, y, o) {
      ctx.font = `${o.bold ? "700 " : ""}${o.size}px ${FONT}`;
      ctx.textAlign = o.align || "left";
      ctx.textBaseline = "alphabetic";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 4;
      ctx.lineJoin = "round";
      ctx.strokeText(s, x, y);
      text(ctx, s, x, y, o);
    }

    function drawPanel() {
      const x0 = 486;
      ctx.fillStyle = "#f6f9f7";
      ctx.fillRect(x0 - 8, 30, W - x0 + 2, 440);
      if (st.panel === "vessel") {
        text(ctx, "血管のつくり", x0, 52, { size: 14, bold: true });
        const rows = [
          ["動脈", ART, 16, "壁が厚く弾力がある", "心臓から出る血液。血圧が高い"],
          ["静脈", VEN, 6, "壁がうすい・弁がある", "弁が逆流を防ぐ。血圧が低い"],
          ["毛細血管", COLORS.purple, 2, "壁は1層の細胞", "血しょうがしみ出て組織液になる"],
        ];
        rows.forEach(([name, c, wall, a, b], i) => {
          const cy = 104 + i * 92;
          ctx.strokeStyle = c;
          ctx.lineWidth = wall;
          ctx.beginPath();
          ctx.arc(x0 + 34, cy, 22 + wall / 2, 0, Math.PI * 2);
          ctx.stroke();
          if (name === "静脈") {
            // 弁（縦断面の模式）
            ctx.strokeStyle = c;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x0 + 16, cy - 8);
            ctx.lineTo(x0 + 34, cy + 6);
            ctx.lineTo(x0 + 52, cy - 8);
            ctx.stroke();
          }
          text(ctx, name, x0 + 74, cy - 14, { size: 14, bold: true, color: c });
          text(ctx, a, x0 + 74, cy + 6, { size: 13 });
          text(ctx, b, x0 + 74, cy + 26, { size: 12, color: COLORS.muted });
        });
        text(ctx, "組織液の一部はリンパ管に入りリンパ液に", x0, 392, { size: 12 });
        text(ctx, "なり、鎖骨下静脈で静脈に合流して血液に", x0, 410, { size: 12 });
        text(ctx, "もどる（経路「組織液 → リンパ管」）。", x0, 428, { size: 12 });
      } else if (st.panel === "wall") {
        text(ctx, "心臓の壁の筋肉の厚さ（目安）", x0, 52, { size: 14, bold: true });
        const rows = [
          ["右心房", 2],
          ["左心房", 2],
          ["右心室", 4],
          ["左心室", 12],
        ];
        rows.forEach(([n, mm], i) => {
          const y = 84 + i * 44;
          text(ctx, n, x0, y + 14, { size: 13, bold: n === "左心室" });
          ctx.fillStyle = n === "左心室" ? ART : COLORS.line;
          ctx.fillRect(x0 + 56, y, mm * 11, 20);
          text(ctx, `約${mm} mm`, x0 + 62 + mm * 11, y + 15, { size: 12, color: COLORS.muted });
        });
        text(ctx, "左心室：全身へ血液を送り出すので、", x0, 280, { size: 13 });
        text(ctx, "高い圧力が必要 → 壁がもっとも厚い", x0, 300, { size: 13, bold: true, color: ART });
        text(ctx, "右心室：肺へ送るだけなので左心室より", x0, 328, { size: 13 });
        text(ctx, "うすい。心房は血液を受け取る部屋で", x0, 346, { size: 13 });
        text(ctx, "壁がうすい。", x0, 364, { size: 13 });
      } else {
        text(ctx, "血液の成分", x0, 52, { size: 14, bold: true });
        const rows = [
          ["赤血球", "核なし", "約450万", "酸素を運ぶ（ヘモグロビン）", ART],
          ["白血球", "核あり", "4000〜9000", "食作用・免疫", COLORS.ink],
          ["血小板", "核なし", "20万〜40万", "血液凝固", COLORS.ink],
        ];
        text(ctx, "有形成分", x0, 80, { size: 12, color: COLORS.muted });
        text(ctx, "核", x0 + 62, 80, { size: 12, color: COLORS.muted });
        text(ctx, "数（1mm³中）", x0 + 112, 80, { size: 12, color: COLORS.muted });
        rows.forEach(([n, nuc, num, job, c], i) => {
          const y = 106 + i * 50;
          text(ctx, n, x0, y, { size: 14, bold: true, color: c });
          text(ctx, nuc, x0 + 62, y, { size: 13 });
          text(ctx, num, x0 + 112, y, { size: 13, bold: i === 0 });
          text(ctx, job, x0 + 12, y + 20, { size: 12, color: COLORS.muted });
        });
        text(ctx, "数がもっとも多いのは赤血球。", x0, 270, { size: 13, bold: true, color: ART });
        text(ctx, "ヒトの赤血球には核がない。", x0, 290, { size: 13, bold: true, color: ART });
        text(ctx, "液体成分：血しょう", x0, 330, { size: 14, bold: true });
        text(ctx, "水が大部分。グルコースなどの栄養分、", x0, 352, { size: 13 });
        text(ctx, "二酸化炭素、ホルモン、無機塩類、", x0, 370, { size: 13 });
        text(ctx, "タンパク質などを運ぶ", x0, 388, { size: 13 });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      labels = [];
      const route = ROUTES[st.route];
      if (set) text(ctx, `${set.title}の場面`, 14, 20, { size: 13, color: COLORS.muted });
      // 臓器
      box(160, 36, 160, 44, "肺（毛細血管）", "#fdeceb");
      box(180, 400, 180, 40, "全身の組織（毛細血管）", "#f4f1fa");
      box(20, 318, 90, 38, "肝臓", "#f6ece4");
      box(20, 400, 90, 40, "小腸", "#f8f3df");
      // 血管
      for (const v of VESSELS) line(v.pts, v.c, 5);
      line(
        [
          [340, 400],
          [340, 300],
          [130, 300],
        ],
        LYM,
        3,
        [6, 4],
      );
      labels.push(["リンパ管", 240, 318, { size: 12, color: LYM, align: "center" }]);
      labels.push(["鎖骨下静脈で合流", 136, 290, { size: 12, color: LYM }]);
      for (const v of VESSELS)
        if (v.name) labels.push([v.name, v.lab[0], v.lab[1], { size: 13, bold: true, color: v.c, align: v.right ? "right" : "left" }]);
      // 心臓
      for (const c of CHAMBERS) {
        ctx.fillStyle = c.c === ART ? "#fbe3e1" : "#e1ebf7";
        ctx.fillRect(c.x, c.y, c.w, c.h);
        ctx.strokeStyle = "#8a4b45";
        ctx.lineWidth = c.wall;
        ctx.strokeRect(c.x + c.wall / 2, c.y + c.wall / 2, c.w - c.wall, c.h - c.wall);
        labels.push([c.name, c.x + c.w / 2, c.y + c.h / 2 + 5, { size: 13, align: "center", bold: true }]);
      }
      labels.push(["体の右側", 194, 144, { size: 12, align: "center", color: COLORS.muted }]);
      labels.push(["体の左側", 274, 144, { size: 12, align: "center", color: COLORS.muted }]);
      // 選んだ経路
      const all = route.segs.flatMap((s) => s[1]);
      const total = polyLen(all);
      const d = st.d % (total + 80);
      let acc = 0;
      let curName = route.segs[0][0];
      for (const [name, pts, c] of route.segs) {
        const L = polyLen(pts);
        line(pts, c, 9);
        ctx.globalAlpha = 0.35;
        line(pts, "#ffffff", 3);
        ctx.globalAlpha = 1;
        if (d >= acc && d < acc + L) curName = name;
        acc += L;
      }
      if (d >= total) curName = route.segs[route.segs.length - 1][0];
      // 向きの矢印
      for (const [, pts, c] of route.segs) {
        const L = polyLen(pts);
        if (L < 30) continue;
        const [x1, y1] = along(pts, L / 2 - 6);
        const [x2, y2] = along(pts, L / 2 + 6);
        arrow(ctx, x1, y1, x2, y2, { color: "#ffffff", width: 2, head: 9 });
        arrow(ctx, x1, y1, x2, y2, { color: c, width: 0.1, head: 7 });
      }
      for (const [s2, lx, ly, o] of labels) halo(s2, lx, ly, o);
      // 流れる血液
      const [bx, by] = along(all, Math.min(d, total));
      const seg = route.segs.find((s) => s[0] === curName);
      ctx.fillStyle = seg[2];
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 経路の文字
      const y = 494;
      text(ctx, "経路：", 14, y, { size: 13, color: COLORS.muted });
      let x = 58;
      route.segs.forEach(([name, , c], i) => {
        const on = name === curName;
        text(ctx, name, x, y, { size: 13, bold: on, color: on ? c : COLORS.ink });
        ctx.font = `${on ? "700 " : ""}13px ${FONT}`;
        x += ctx.measureText(name).width + 4;
        if (i < route.segs.length - 1) {
          text(ctx, "→", x, y, { size: 13, color: COLORS.muted });
          x += 20;
        }
      });
      text(ctx, "動脈血が流れる：肺静脈・大動脈　　静脈血が流れる：肺動脈・大静脈・肝門脈・肝静脈", 14, 514, {
        size: 12,
        color: COLORS.muted,
      });
      drawPanel();
    }
    const lp = loop(root, (dt) => {
      st.d += dt * 70;
      draw();
    });
    draw();
    return {
      destroy() {
        lp.stop();
      },
    };
  },
};

// 科目の設定。画面の切り替え・問題データの場所・単元名はここで決める。
// アプリ（js/app.js）と検証スクリプト（scripts/validate.mjs）の両方が読む。
//   dir     問題データのフォルダ（index.json と <id>.json を置く）
//   prefix  画面のアドレス（# 以降）の頭に付ける文字。生物基礎は空（以前のアドレスのまま）
//   units   単元名。問題の unit とシミュレーションの unit はこのどれかにする
//   sections 共通テストの大問。問題一覧はこの順に並ぶ。
//            units を持つ大問は単元で問題が決まる。units がない大問には、問題の daimon（大問の番号）で入れる
//   jissen  ③実践解説・④実践演習（グラフ・図の読み取り）。dir は問題データのフォルダ、skills は読み取りの型（問題の skills の番号）。
//           ない科目では③④のタブを出さない
//   calc    計算問題（js/calc-gen.js が数値を変えて問題をつくる計算練習）。true の科目だけに計算問題のタブを出す
//   glossary 用語集（知識の確認）。dir は語のデータのフォルダ（index.json と小単元ごとのファイル）。ない科目では用語集のタブを出さない
export const SUBJECTS = [
  {
    key: "bio",
    name: "生物基礎",
    appName: "生物基礎 実験ラボ",
    dir: "data/bio",
    prefix: "",
    lead: "共通テスト・模試でよく出る実験を題材にした問題です。解答すると、解説で実験のシミュレーションや動く図を確かめられます。",
    units: ["生物の特徴", "遺伝子とその働き", "ヒトの体の調節", "生物の多様性と生態系"],
    sections: [
      { no: 1, title: "生物の特徴・遺伝子とその働き", units: ["生物の特徴", "遺伝子とその働き"] },
      { no: 2, title: "ヒトの体の調節", units: ["ヒトの体の調節"] },
      { no: 3, title: "生物の多様性と生態系", units: ["生物の多様性と生態系"] },
    ],
    jissen: {
      dir: "data/bio-jissen",
      skills: [
        { no: 1, name: "2つのグラフを見比べる" },
        { no: 2, name: "曲線から値を読む" },
        { no: 3, name: "度数分布・ヒストグラム" },
        { no: 4, name: "仮説から結果のグラフを予想する" },
        { no: 5, name: "散布図と傾き" },
        { no: 6, name: "複数の要因と分布の対応" },
      ],
    },
    glossary: { dir: "data/bio-glossary" },
  },
  {
    key: "chem",
    name: "化学基礎",
    appName: "化学基礎 実験・計算ラボ",
    dir: "data/chem",
    prefix: "c-",
    lead: "実験の問題と、物質量・濃度・中和滴定・量的関係などの計算問題です。計算問題は数値を入力して答え合わせし、途中式で解き方を確かめられます。",
    units: ["物質の構成", "物質量と化学反応式", "酸と塩基", "酸化還元反応"],
    sections: [
      { no: 1, title: "小問集合（知識・小計算）" },
      { no: 2, title: "実験・探究の総合問題" },
    ],
    calc: true,
  },
];

// 問題が入る大問（見つからなければ undefined）
export const sectionOf = (s, p) => s.sections.find((x) => (x.units ? x.units.includes(p.unit) : x.no === p.daimon));

export const findSubject = (key) => SUBJECTS.find((s) => s.key === key) || SUBJECTS[0];

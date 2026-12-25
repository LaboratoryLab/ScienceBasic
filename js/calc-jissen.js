// 化学基礎の実践的な計算問題（#c-calc-jissen）。共通テスト・模試の形に近い大問を、実験・場面・数値・小問を変えて毎回つくる。
// 実験は js/jissen/ に分野ごとに置く（各実験は { id, name, gen() }、gen() は { title, lead, graphs, questions } を返す）。
//   reactions.js      物質量と化学反応式（金属と塩酸・炭酸塩・熱分解・金属の酸化・酸化銅の還元・水和物・気体の反応）
//   acidbase.js       酸と塩基（滴定の測定値・滴定曲線・二段階滴定・逆滴定・電気伝導度滴定・イオンの物質量）
//   redox-others.js   酸化還元ほか（KMnO4 滴定・標定と定量・金属と金属イオン・H2O2 の分解・単分子膜・気体の分子量・燃焼と組成）
//   themes.js         よく出る題材（沈殿滴定・陽イオン交換樹脂・エタノールの蒸留・宇宙船内の空気・硝酸と気体・イオン結晶の溶解）
//   more.js           そのほか（溶存酸素・ビタミンCのヨウ素滴定・混合気体の密度・同位体と年代測定・金属の製錬）
// 小問には量の計算・グラフ選びのほか、係数決定・酸化数・正誤の組合せ・会話文・2つの実験の結合がある。
// 小問は計算問題と同じ数値の問に加えて、選ぶ問（choices と correct）と、グラフを選ぶ問（graphChoices と correct）がある。
// テーマは選ばせない。直前に解いた実験（recent）はなるべく出さない。
import { shuffle, Retry } from "./calc-gen.js";
import reactions from "./jissen/reactions.js";
import acidbase from "./jissen/acidbase.js";
import redoxOthers from "./jissen/redox-others.js";
import themes from "./jissen/themes.js";
import more from "./jissen/more.js";

export const JISSEN = [...reactions, ...acidbase, ...redoxOthers, ...themes, ...more];

// 1つの実験から大問を1つつくる
export function generateSet(exp) {
  for (let i = 0; i < 800; i++) {
    try {
      const set = exp.gen();
      return { exp: exp.id, ...set, graphs: set.graphs || [], questions: set.questions.map((q, k) => ({ ...q, id: `q${k + 1}` })) };
    } catch (e) {
      if (!(e instanceof Retry)) throw e;
    }
  }
  throw new Error(`実践問題「${exp.name}」をつくれませんでした`);
}

// 大問を n 個つくる。recent（最近出した実験の id、古い順）にないものを優先し、同じ回の中では実験を重ねない
export function generateJissen(n, recent = []) {
  const fresh = shuffle(JISSEN.filter((e) => !recent.includes(e.id)));
  const old = recent.map((id) => JISSEN.find((e) => e.id === id)).filter(Boolean);
  return [...fresh, ...old].slice(0, n).map(generateSet);
}

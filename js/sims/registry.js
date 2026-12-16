// シミュレーションの一覧。ここに書いた id と同じ名前のファイル js/sims/<id>.js が
// export default { mount(el) { ...; return { destroy() {} } } } を持つ。
// 問題データの "simulations" にはこの id を書く。

export const SIMS = [
  {
    id: "catalase",
    title: "カタラーゼと過酸化水素の分解",
    subject: "bio",
    unit: "生物の特徴",
    summary: "温度・pH・触媒の種類を変えて、気泡（酸素）の発生を比べる。基質や酵素を追加することもできる。",
  },
  {
    id: "micrometer",
    title: "ミクロメーターで細胞の大きさを測る",
    subject: "bio",
    unit: "生物の特徴",
    summary:
      "接眼ミクロメーターと対物ミクロメーターの目盛りを合わせて1目盛の長さを求め、細胞の大きさを測る。倍率を変えると何が変わるかがわかる。",
  },
  {
    id: "organelle",
    title: "ミトコンドリアと葉緑体のATP合成",
    subject: "bio",
    unit: "生物の特徴",
    summary: "細胞分画で取り出した細胞小器官に、物質・酸素・光の条件を変えて加え、ATPができるか、O₂やCO₂が出入りするかを比べる。",
  },
  {
    id: "pathway",
    title: "代謝の経路と酵素（変異株の生育）",
    subject: "bio",
    unit: "生物の特徴",
    summary:
      "酵素1〜3が順に進める代謝の経路で、どれかの酵素がはたらかない変異株に途中の物質を加えると、生育できるか・何がたまるかを確かめる。",
  },
  {
    id: "mitosis",
    title: "体細胞分裂の観察",
    subject: "bio",
    unit: "遺伝子とその働き",
    summary: "1個の細胞が分裂する様子とDNA量の変化、タマネギの根端の顕微鏡像での細胞数の数え方。",
  },
  {
    id: "dna-extraction",
    title: "DNAの抽出",
    subject: "bio",
    unit: "遺伝子とその働き",
    summary: "ブロッコリーからDNAを取り出す手順を1段階ずつ再現する。各操作の目的がわかる。",
  },
  {
    id: "phage",
    title: "ハーシーとチェイスの実験",
    subject: "bio",
    unit: "遺伝子とその働き",
    summary: "標識なし・³²P・³⁵Sで標識したファージを大腸菌に感染させ、撹拌・遠心分離・放射能の測定までを1段階ずつ再現する。",
  },
  {
    id: "phage-separation",
    title: "ハーシーとチェイスの実験：撹拌と遠心分離",
    subject: "bio",
    unit: "遺伝子とその働き",
    summary: "撹拌でファージの殻が大腸菌から外れ、遠心分離で大腸菌（中にDNA）が沈殿し殻（タンパク質）が上澄みに残る様子を続けて見る。",
  },
  {
    id: "replication",
    title: "DNAの半保存的複製と標識",
    subject: "bio",
    unit: "遺伝子とその働き",
    summary: "標識したヌクレオチドを含む培地と含まない培地で複製をくり返し、標識された鎖をもつDNAの数がどう変わるかを見る。",
  },
  {
    id: "cell-cycle-dna",
    title: "細胞周期とDNA量の分布",
    subject: "bio",
    unit: "遺伝子とその働き",
    summary: "細胞1個あたりのDNA量ごとの細胞数のグラフを見る。DNAの合成や紡錘体の形成を止める薬剤を加えると、分布がどう変わるかがわかる。",
  },
  {
    id: "transcription",
    title: "転写と翻訳（コドンと終止コドン）",
    subject: "bio",
    unit: "遺伝子とその働き",
    summary:
      "鋳型鎖か非鋳型鎖のどちらかから、もう一方の鎖、mRNA、コドン、アミノ酸の順に1段階ずつ求める。塩基の置換・欠失で何が変わるか、アミノ酸の数（コドンの数−1）も確かめる。",
  },
  {
    id: "codon-frame",
    title: "人工mRNAとコドンの読み枠",
    subject: "bio",
    unit: "遺伝子とその働き",
    summary:
      "AAG・AG などのくり返し配列の人工mRNAを、読みはじめの位置を変えて3塩基ずつ区切り、どんなコドンが並ぶか・何種類のポリペプチドができるかを確かめる。",
  },
  {
    id: "transformation",
    title: "肺炎球菌の形質転換",
    subject: "bio",
    unit: "遺伝子とその働き",
    summary: "S型菌の抽出液を酵素で処理してからR型菌に加えて培養し、S型菌のコロニーが現れるかを比べる。",
  },
  {
    id: "osmosis",
    title: "細胞と浸透（赤血球・植物細胞）",
    subject: "bio",
    unit: "ヒトの体の調節",
    summary: "外液の濃度を変えると、赤血球の溶血や植物細胞の原形質分離が起こる様子を見る。",
  },
  {
    id: "oxygen-curve",
    title: "酸素解離曲線（肺胞と組織）",
    subject: "bio",
    unit: "ヒトの体の調節",
    summary: "肺胞と組織の酸素分圧、組織の二酸化炭素分圧を変えて、酸素ヘモグロビンの割合と、組織で酸素を離す割合を求める。",
  },
  {
    id: "ventilation",
    title: "呼吸の調節（酸素・二酸化炭素と換気量）",
    subject: "bio",
    unit: "ヒトの体の調節",
    summary: "肺胞の酸素濃度と二酸化炭素濃度を変えて、1分間の換気量がどう変わるかをグラフで確かめる。",
  },
  {
    id: "blood-clot",
    title: "血液凝固",
    subject: "bio",
    unit: "ヒトの体の調節",
    summary:
      "傷口に血小板が集まり、フィブリンが血球をからめて血ぺいができるまでを見る。試験管の血液にクエン酸ナトリウムを加えたり、かき混ぜたりしたときの違いも比べる。",
  },
  {
    id: "kidney",
    title: "腎臓のろ過と再吸収",
    subject: "bio",
    unit: "ヒトの体の調節",
    summary: "糸球体でのろ過と細尿管での再吸収を粒子の動きで見る。イヌリンで原尿量を求める計算つき。",
  },
  {
    id: "autonomic",
    title: "自律神経と体温調節",
    subject: "bio",
    unit: "ヒトの体の調節",
    summary:
      "運動・寒さ・暑さ・食後の休息のときに、交感神経と副交感神経が各器官をどう変えるかを見る。運動の強さを変えて心拍数と体温の変化も比べられる。",
  },
  {
    id: "blood-glucose",
    title: "血糖濃度の調節",
    subject: "bio",
    unit: "ヒトの体の調節",
    summary: "食事のあとの血糖濃度・インスリン・グルカゴンの変化を、健康な人と糖尿病で比べる。",
  },
  {
    id: "thyroxine",
    title: "チロキシンの分泌調節（負のフィードバック）",
    subject: "bio",
    unit: "ヒトの体の調節",
    summary: "甲状腺や脳下垂体を除去したり、チロキシンを注射したりしたときのTRH・TSH・チロキシンの変化を見る。",
  },
  {
    id: "heat-balance",
    title: "外気温と熱産生・熱放散（体温調節）",
    subject: "bio",
    unit: "ヒトの体の調節",
    summary: "外気温を変えて、熱産生量・蒸発による放散・放射や伝導による放散と体温がどう変わるかをグラフで確かめる。",
  },
  {
    id: "immune",
    title: "免疫：抗体の産生と皮膚移植",
    subject: "bio",
    unit: "ヒトの体の調節",
    summary: "一次応答と二次応答の違い、マウスの皮膚移植と拒絶反応、胸腺の働きを確かめる。",
  },
  {
    id: "antigen-test",
    title: "抗原検査キット（イムノクロマト法）",
    subject: "bio",
    unit: "ヒトの体の調節",
    summary: "検体を変えて、ウイルスと標識抗体が流れ、判定ライン・確認ラインに色がつくしくみと、陽性・陰性・無効の判定を確かめる。",
  },
  {
    id: "precipitin",
    title: "寒天ゲルの沈降線（抗原抗体反応）",
    subject: "bio",
    unit: "ヒトの体の調節",
    summary: "抗原と抗体の濃度、抗原の種類を変えて、2つの穴から広がった抗原と抗体が沈降線をつくる位置と、抗体の特異性を確かめる。",
  },
  {
    id: "light-curve",
    title: "光の強さと光合成速度",
    subject: "bio",
    unit: "生物の多様性と生態系",
    summary: "陽生植物と陰生植物で、光補償点・光飽和点・見かけの光合成速度を比べる。",
  },
  {
    id: "day-cycle",
    title: "池の溶存酸素とpHの1日",
    subject: "bio",
    unit: "生物の多様性と生態系",
    summary: "天気と水草の量を変えて、池の溶存酸素とpHが光合成と呼吸で1日の間にどう変わるかを見る。",
  },
  {
    id: "succession",
    title: "植生の遷移とギャップ",
    subject: "bio",
    unit: "生物の多様性と生態系",
    summary: "一次遷移と二次遷移で植生・土壌・林床の光がどう変わるかを見る。極相林のギャップに陽樹と陰樹の苗木を植え、成長を比べる。",
  },
  {
    id: "biome",
    title: "暖かさの指数とバイオーム",
    subject: "bio",
    unit: "生物の多様性と生態系",
    summary: "月平均気温から暖かさの指数を求め、バイオームを判定する。標高を上げたときの垂直分布も確かめられる。",
  },
  {
    id: "keystone",
    title: "キーストーン種と生態系のバランス",
    subject: "bio",
    unit: "生物の多様性と生態系",
    summary: "岩礁のヒトデや海藻の林のラッコを取り除いたり戻したりして、ほかの生物の量や種数がどう変わるかを見る。",
  },
  {
    id: "matter-cycle",
    title: "炭素の循環とエネルギーの流れ",
    subject: "bio",
    unit: "生物の多様性と生態系",
    summary: "生産者・消費者・分解者と大気の間で炭素が循環するようすと、エネルギーが熱として出ていく流れを切り替えて比べる。",
  },
  {
    id: "atom",
    title: "原子の構造と電子配置",
    subject: "chem",
    unit: "物質の構成",
    summary: "原子番号1〜20の電子殻・価電子・周期を見る。イオンにすると、電子の数が変わって貴ガスと同じ電子配置になることを確かめる。",
  },
  {
    id: "solubility",
    title: "溶解度曲線と再結晶",
    subject: "chem",
    unit: "物質の構成",
    summary: "水100gに溶かした KNO₃ や NaCl を冷やすと何gの結晶が出るかを、溶解度曲線と点の位置で確かめる。",
  },
  {
    id: "mole-solution",
    title: "物質量の換算と溶液の調製・希釈",
    subject: "chem",
    unit: "物質量と化学反応式",
    summary: "物質量と質量・粒子の数・気体の体積の関係。メスフラスコで溶液をつくる手順と、ホールピペットでうすめたときの濃度。",
  },
  {
    id: "monolayer",
    title: "ステアリン酸の単分子膜とアボガドロ定数",
    subject: "chem",
    unit: "物質量と化学反応式",
    summary: "溶液の濃度・滴下量を変えて水面にできる単分子膜の面積を求め、N＝1000X/(Cvs) でアボガドロ定数を計算する。",
  },
  {
    id: "stoichiometry",
    title: "化学反応の量的関係（過不足）",
    subject: "chem",
    unit: "物質量と化学反応式",
    summary: "加える量を変えると、どこで過不足なく反応し、何が残るか。反応前後の粒子の数とグラフの折れ曲がりで確かめる。",
  },
  {
    id: "heating",
    title: "加熱による質量の変化",
    subject: "chem",
    unit: "物質量と化学反応式",
    summary: "CuSO₄・5H₂O や NaHCO₃ を加熱すると質量が減り、銅は増える。温度と質量のグラフから水和水の数や組成を考える。",
  },
  {
    id: "titration",
    title: "中和滴定と指示薬",
    subject: "chem",
    unit: "酸と塩基",
    summary: "強酸・弱酸と強塩基・弱塩基を組み合わせて滴定曲線を描く。中和点の位置と、使える指示薬がわかる。",
  },
  {
    id: "ion-amount",
    title: "中和の途中のイオンの物質量",
    subject: "chem",
    unit: "酸と塩基",
    summary: "塩基を加えた体積を変えて、H⁺・OH⁻ や反応しないイオン、沈殿の物質量の変化をグラフと棒で確かめる。",
  },
  {
    id: "carbonate-titration",
    title: "炭酸ナトリウムの二段階の中和滴定",
    subject: "chem",
    unit: "酸と塩基",
    summary: "Na₂CO₃ 水溶液に塩酸を滴下し、第1・第2中和点と指示薬の色、炭酸の成分の割合の変化を確かめる。",
  },
  {
    id: "ph",
    title: "pHと電離度・酢酸の存在割合",
    subject: "chem",
    unit: "酸と塩基",
    summary: "強酸・弱酸・強塩基をうすめたときの pH と電離度、pH による CH₃COOH と CH₃COO⁻ の割合をグラフで見る。",
  },
  {
    id: "ion-migration",
    title: "酸・塩基のイオンの移動（リトマス紙と電圧）",
    subject: "chem",
    unit: "酸と塩基",
    summary: "塩酸や水酸化ナトリウム水溶液をしみこませた糸をリトマス紙にのせて電圧をかけ、色の変わった部分がどちらの極へ広がるかを見る。",
  },
  {
    id: "redox-titration",
    title: "酸化還元滴定（KMnO₄ とシュウ酸）",
    subject: "chem",
    unit: "酸化還元反応",
    summary: "赤紫色が消えなくなる点が終点。電子のやりとりから物質量の比 2：5 を確かめる。塩酸や硝酸で酸性にしたときのずれもわかる。",
  },
  {
    id: "battery",
    title: "イオン化傾向と電池",
    subject: "chem",
    unit: "酸化還元反応",
    summary:
      "2種類の金属で電池をつくり、負極・電子の流れ・電圧を比べる。金属をほかの金属イオンの水溶液に入れたときに析出するかも確かめる。",
  },
];

export function findSim(id) {
  return SIMS.find((s) => s.id === id);
}

// opts.preset … 問題の数値でシミュレーションを開くための名前（問題データの simPresets。シミュレーションのファイルの PRESETS にある名前）
export async function mountSim(id, holder, opts = {}) {
  const meta = findSim(id);
  const box = document.createElement("div");
  box.className = "sim";
  holder.appendChild(box);
  if (!meta) {
    box.innerHTML = `<p class="error">シミュレーション「${id}」は登録されていません。</p>`;
    return null;
  }
  const title = document.createElement("div");
  title.className = "sim-title";
  const name = document.createElement("span");
  name.textContent = `実験シミュレーション：${meta.title}`;
  title.appendChild(name);
  // 図を画面いっぱいに大きく出す（スマホを横向きにすると、ほぼ元の大きさで読める）
  const zoom = document.createElement("button");
  zoom.type = "button";
  zoom.className = "btn secondary small sim-zoom";
  zoom.textContent = "⤢ 大きく表示";
  const setFull = (on) => {
    box.classList.toggle("full", on);
    document.body.classList.toggle("sim-open", on);
    zoom.textContent = on ? "✕ 閉じる" : "⤢ 大きく表示";
    zoom.setAttribute("aria-pressed", String(on));
    if (!on) box.scrollIntoView({ block: "nearest" });
  };
  zoom.addEventListener("click", () => setFull(!box.classList.contains("full")));
  box.addEventListener("keydown", (e) => e.key === "Escape" && box.classList.contains("full") && setFull(false));
  title.appendChild(zoom);
  box.appendChild(title);
  const hint = document.createElement("p");
  hint.className = "sim-rotate";
  hint.textContent = "スマホを横向きにすると、図が大きくなって文字も読みやすくなります。";
  box.appendChild(hint);
  try {
    const mod = await import(`./${id}.js`);
    return mod.default.mount(box, opts) || null;
  } catch (e) {
    console.error(e);
    box.insertAdjacentHTML("beforeend", `<p class="error">シミュレーションを読み込めませんでした。</p>`);
    return null;
  }
}

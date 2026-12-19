import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = [
  "data/recipes.json",
  "data/recipes.extra.json",
  "data/recipes.extra2.json",
  "data/recipes.extra3.json",
];

const includes = (text, words) => words.some((word) => text.includes(word));

function getHint(step, recipe, ingredientNames) {
  const text = `${step} ${ingredientNames}`;
  if (recipe.kind === "assembly") {
    if (includes(step, ["알레르기", "영양 정보"]))
      return "알레르기 표시를 먼저 확인하고, 영양 정보는 포장에 적힌 1회 제공량과 함께 읽어요. 몸에 맞지 않는 재료가 있으면 다른 제품을 골라요.";
    if (includes(step, ["필름", "벗겨", "제거"]))
      return "제품 그림을 보고 벗길 부분을 확인해요. 용기째 데우기 전에는 전자레인지 사용 가능 표시를 찾아요.";
    if (includes(step, ["씻", "토마토", "과일", "채소"]))
      return "곁들이는 채소와 과일은 흐르는 물에 씻고 물기를 빼요. 포장을 벗긴 음식은 깨끗한 접시에 놓아요.";
    if (includes(step, ["소비기한", "보관", "상태를 확인"]))
      return "포장이 찢어지거나 부풀지 않았는지도 살펴봐요. 보관 안내와 소비기한을 확인한 뒤 준비해요.";
    if (includes(step, ["남은", "먹어요", "곁들", "한 끼"]))
      return "바로 먹을 만큼만 꺼내요. 남은 제품은 포장지의 보관 방법을 지키고 소비기한 안에 먹어요.";
    return "제품마다 데우는 방법과 시간이 달라요. 포장 안내를 확인하고, 소스나 토핑은 조금씩 더해 입맛에 맞춰요.";
  }
  if (
    ["sushi", "salmon-don", "hoe-deopbap", "salmon-poke"].includes(
      recipe.menuId,
    ) &&
    includes(step, ["회용", "초밥용", "날생선", "생선은", "연어는"])
  )
    return "회용·초밥용으로 판매된 생선을 사용하고 냉장 상태를 지켜요. 먹기 직전에 꺼내고, 손과 도마를 깨끗이 씻어요.";
  if (includes(step, ["예열"]) && includes(step, ["오븐", "도"]))
    return "오븐이 설정 온도에 도달할 때까지 먼저 예열해요. 예열이 끝난 뒤 틀을 넣어야 적힌 굽는 시간이 맞아요.";
  if (includes(step, ["모닝빵", "가운데를", "자리를 만들"]))
    return "빵 바닥이 뚫리지 않도록 가운데만 천천히 눌러요. 속 재료가 넘치지 않게 빵을 팬 위에 세워 놓아요.";
  if (includes(step, ["오븐에서"]) && includes(step, ["달걀", "계란", "흰자"]))
    return "달걀 흰자가 투명하지 않고 완전히 하얗게 굳었는지 확인해요. 오븐 틀은 매우 뜨거우니 어른이 장갑을 끼고 꺼내요.";
  if (includes(step, ["달걀", "계란"]) && includes(step, ["깨", "껍데기"]))
    return "달걀은 하나씩 작은 그릇에 깨서 껍데기가 들어가지 않았는지 확인한 뒤 넣어요. 껍데기를 만진 손은 씻어요.";
  const stepHasProtein = includes(step, [
    "생고기",
    "돼지고기",
    "소고기",
    "닭고기",
    "닭",
    "고기",
    "새우",
    "오징어",
    "생선",
    "고등어",
    "연어",
    "조개",
    "해산물",
  ]);
  if (
    stepHasProtein &&
    includes(step, ["익", "굽", "볶", "삶", "끓", "튀", "조리"])
  ) {
    if (
      includes(step, [
        "새우",
        "오징어",
        "생선",
        "고등어",
        "연어",
        "조개",
        "해산물",
      ])
    )
      return "가장 두껍거나 큰 조각을 골라 속까지 익었는지 확인해요. 해산물은 불투명해지고 뜨거운 김이 날 때까지 익히고, 생재료에 닿은 도구는 씻어요.";
    return "고기 조각이 겹치지 않게 익히고 가장 두꺼운 부분의 속까지 확인해요. 생고기에 닿은 손과 도구는 씻은 뒤 다음 재료를 만져요.";
  }
  if (
    stepHasProtein &&
    includes(step, ["썰", "자르", "손질", "씻", "다지", "재워", "버무려"])
  )
    return "날고기는 채소나 바로 먹는 재료와 도마·칼을 나눠 손질해요. 손질을 마치면 손과 조리대를 비누로 씻고, 양념에 재울 때는 냉장고에 둬요.";
  if (
    /(?:국수|파스타|스파게티|우동|라면|당면|소면|쌀국수|메밀면|중화면|면(?:은|을|에|이|과|도|만|으로))/.test(
      step,
    ) &&
    includes(step, ["삶", "끓", "불리", "익히"])
  )
    return "물이 충분히 끓은 뒤 면을 넣고 포장지 시간을 기준으로 익혀요. 끝나기 전에 한 가닥을 확인해 가운데 심이 딱딱하지 않으면 건져요.";
  if (includes(step, ["뒤집", "밑면이 노릇", "가장자리가 익"]))
    return "가장자리 색이 바뀌고 밑면이 팬에서 잘 떨어질 때 뒤집어요. 넓은 뒤집개를 바닥까지 넣으면 모양이 덜 부서져요.";
  if (
    includes(step, ["달걀", "계란"]) &&
    includes(step, ["부치", "부친", "부쳐", "볶", "익혀", "넣어", "풀어"])
  )
    return "달걀은 흰자와 노른자가 원하는 정도로 굳었는지 확인해요. 어린이는 뜨거운 팬을 어른과 함께 사용하고, 덜 익힌 달걀을 피해야 하면 완전히 익혀요.";
  if (includes(step, ["김치"]) && includes(step, ["볶"]))
    return "김치의 시큼한 향이 올라오고 팬 바닥의 물기가 줄 때까지 볶아요. 수분이 많으면 밥을 넣기 전에 조금 더 볶아야 질척해지지 않아요.";
  if (includes(step, ["밥"]) && includes(step, ["볶"]))
    return "밥을 넣은 뒤 주걱으로 덩어리를 눌러 풀고, 팬을 넓게 써서 수분을 날려요. 양념은 밥 전체에 색이 고르게 돌도록 섞어요.";
  if (includes(step, ["말아요", "단단하게 말", "김 위에 얇게 펴"]))
    return "밥은 김 끝에 2cm 정도 여백을 남겨 얇고 고르게 펴요. 속을 한 줄로 놓고 손끝으로 잡아가며 당겨 말면 단면이 단단해져요.";
  if (includes(step, ["시금치"]) && includes(step, ["데쳐", "삶"]))
    return "시금치는 적힌 시간만 짧게 데쳐 색이 선명할 때 건져요. 충분히 식힌 뒤 물기를 짜야 비빔밥에 물이 고이지 않아요.";
  if (includes(step, ["두부"]) && includes(step, ["끓", "넣", "익"]))
    return "두부는 모양이 부서지기 쉬우니 숟가락으로 크게 떠 넣어요. 넣은 뒤에는 세게 휘젓지 말고 가장자리만 천천히 저어요.";
  if (includes(step, ["된장"]) && includes(step, ["풀", "끓"]))
    return "된장은 국물 한 국자를 덜어 그 안에서 먼저 풀면 덩어리가 적어요. 국물이 끓어 넘치지 않게 불을 낮춘 뒤 냄비에 다시 부어요.";
  if (includes(step, ["데쳐"]))
    return "물이 다시 끓기 시작한 뒤 적힌 시간을 지켜요. 건질 때는 체를 쓰고 뜨거운 물을 어른과 함께 조심히 버려요.";
  if (includes(step, ["재워", "밑간", "버무려"]))
    return "양념이 재료 전체에 묻도록 골고루 섞어요. 생고기를 상온에 오래 두지 말고, 기다리는 동안은 덮어서 냉장 보관해요.";
  if (includes(step, ["썰", "자르", "다지", "채 썰", "칼질"]))
    return "재료를 비슷한 두께로 썰면 익는 시간이 고르고 한입에 먹기 편해요. 도마가 미끄러지지 않게 젖은 행주를 밑에 깔고 손가락 끝을 안으로 접어요.";
  if (
    includes(step, ["채소", "양파", "당근", "애호박"]) &&
    includes(step, ["볶"])
  )
    return "단단한 채소부터 먼저 넣고 숨이 살짝 죽을 때 다음 재료를 더해요. 팬에 재료를 가득 채우지 않으면 물이 덜 생겨요.";
  if (
    includes(step, [
      "볶",
      "굽",
      "부치",
      "튀",
      "팬",
      "식용유",
      "기름에",
      "기름을 두르고",
    ])
  )
    return "팬을 먼저 중불로 달군 뒤 재료를 겹치지 않게 펼쳐요. 한꺼번에 많이 넣으면 물이 생겨 볶기보다 찌듯 익으니 나눠 익혀요.";
  if (includes(step, ["끓", "국물", "냄비"]))
    return "팔팔 끓기 시작하면 넘치지 않게 불을 낮춰 보글보글 끓여요. 바닥에 재료가 붙지 않도록 가끔 바닥까지 천천히 저어요.";
  if (includes(step, ["양념", "소스", "간장", "고추장", "섞", "비벼", "간을"]))
    return "양념은 먼저 적힌 양의 대부분만 넣고 맛을 봐요. 더 필요할 때 조금씩 보태면 짜거나 너무 매워지는 걸 줄일 수 있어요.";
  if (includes(step, ["씻", "헹", "물기"]))
    return "씻은 재료는 체에 받쳐 물기를 충분히 빼요. 볶음이나 튀김에 물기가 들어가면 기름이 튈 수 있어요.";
  if (includes(step, ["반죽", "오븐", "빵", "팬케이크"]))
    return "가루가 안 보일 정도로만 섞고 너무 오래 젓지 않아요. 색이 너무 빨리 나면 불이나 온도를 낮춰 속까지 익혀요.";
  if (includes(step, ["말아요", "감싸", "올려", "담아요", "곁들", "완성"]))
    return "속 재료의 물기를 먼저 빼고 한꺼번에 많이 올리지 않아요. 담은 뒤에는 가장 큰 조각의 익힘과 간을 마지막으로 확인해요.";
  if (includes(text, ["버터", "치즈", "크림", "우유"]))
    return "유제품은 센 불에서 오래 끓이면 눌어붙거나 분리될 수 있어요. 불을 낮추고 냄비 바닥을 저어가며 천천히 익혀요.";
  return "재료를 넣은 뒤에는 색과 식감이 어떻게 변하는지 살펴요. 적힌 시간은 기준이므로 재료 크기와 화력에 따라 조금 더 익히거나 불을 낮춰요.";
}

function getFinishCue(recipe, ingredientNames, steps) {
  const text = `${recipe.menuId} ${ingredientNames} ${steps.join(" ")}`;
  if (recipe.kind === "assembly")
    return "포장지에 적힌 보관·가열 방법을 지켰는지 확인해요. 재료가 고르게 섞이고 먹기 좋은 온도가 되면 완성이에요.";
  if (
    ["sushi", "salmon-don", "hoe-deopbap", "salmon-poke"].includes(
      recipe.menuId,
    )
  )
    return "생선은 냉장 상태로 두었다가 먹기 직전에 꺼내고, 밥과 채소 위에 올려 바로 먹어요. 날생선이 맞지 않으면 레시피에 적힌 익힌 재료로 바꿔요.";
  if (recipe.menuId === "bibimbap")
    return "밥 위에 채소와 달걀이 고르게 놓이고, 비볐을 때 양념이 밥알에 골고루 묻으면 완성이에요. 재료에서 물이 많이 나오면 물기를 먼저 정리해요.";
  if (recipe.menuId === "kimchi-fried-rice")
    return "밥알이 고르게 섞이고 팬 바닥에 물기가 고이지 않으면 좋아요. 달걀은 흰자와 노른자가 충분히 익었는지 확인해요.";
  if (recipe.menuId === "gimbap")
    return "속 재료가 김밥 가운데에 고르게 들어가고 김이 벌어지지 않게 말렸는지 확인해요. 칼로 자르기 전에 잠깐 두면 모양이 덜 흐트러져요.";
  if (recipe.menuId === "tteokbokki")
    return "떡 하나를 잘라 가운데까지 말랑하고 뜨거운지 확인해요. 양념이 너무 빨리 졸면 물을 조금 더하고 불을 낮춰요.";
  if (recipe.menuId === "eggs-benedict")
    return "수란 흰자가 하얗게 익고 머핀이 따뜻하게 구워졌는지 확인해요. 반숙 달걀이 부담스럽거나 어린이가 먹을 때는 노른자까지 충분히 익혀요.";
  if (
    includes(text, [
      "닭",
      "돼지고기",
      "소고기",
      "고기",
      "새우",
      "오징어",
      "생선",
      "조개",
      "해산물",
    ]) &&
    includes(text, ["굽", "볶", "삶", "끓", "튀", "익히", "조리"])
  )
    return "겉면 색만 보지 말고 가장 두꺼운 부분까지 충분히 익었는지 확인해요. 속이 덜 익었으면 불을 낮춰 더 조리해요.";
  if (includes(ingredientNames, ["면", "국수", "파스타", "우동", "라면"]))
    return "면 한 가닥을 먹어 가운데 심이 딱딱하지 않고 알맞게 익었는지 확인해요. 소스나 국물이 면에 고르게 묻으면 좋아요.";
  if (includes(text, ["찌개", "국", "탕", "수프", "스프", "육수"]))
    return "국물이 고르게 끓고 채소나 건더기가 부드럽게 익었는지 확인해요. 넘치지 않도록 마지막에는 불을 낮춰요.";
  if (includes(text, ["오븐", "빵", "반죽", "케이크", "쿠키", "파이"]))
    return "겉면이 고르게 익고 가운데에 묻어나는 생반죽이 없는지 확인해요. 굽는 기기와 그릇은 뜨거우니 어른과 함께 꺼내요.";
  if (includes(text, ["볶음밥", "볶음", "볶아", "팬", "부침", "전", "튀김"]))
    return "재료가 고르게 익고 팬 바닥에 물기가 흥건하지 않으면 좋아요. 불이 너무 세면 타기 전에 한 단계 낮춰요.";
  if (
    includes(text, [
      "샐러드",
      "토스트",
      "샌드위치",
      "요거트",
      "과일",
      "비빔",
      "초밥",
      "김밥",
    ])
  )
    return "재료가 고르게 섞이거나 얹혔는지 확인해요. 채소와 과일의 물기를 빼면 맛이 싱거워지거나 빵이 눅눅해지는 걸 줄일 수 있어요.";
  return "재료의 색과 식감을 확인해요. 덜 익었거나 질기면 불을 낮춰 조금 더 익히고, 간은 마지막에 조금씩 맞춰요.";
}

function getEquipment(steps, recipe, ingredientNames) {
  if (recipe.kind === "assembly")
    return ["깨끗한 그릇", "숟가락", "제품 포장 안내"];
  const text = steps.join(" ");
  const tools = ["계량할 컵과 숟가락", "작은 재료 그릇"];
  if (includes(text, ["칼", "썰", "자르", "다지"])) tools.push("도마와 칼");
  if (includes(text, ["팬", "볶", "굽", "부치", "기름", "튀"]))
    tools.push("프라이팬과 뒤집개");
  if (includes(text, ["냄비", "끓", "삶", "국물", "데쳐"]))
    tools.push("냄비와 국자");
  if (
    includes(ingredientNames, ["면", "국수", "파스타", "우동", "라면"]) ||
    includes(text, ["체에", "체로", "체를"])
  )
    tools.push("체");
  if (includes(text, ["오븐", "굽", "베이킹"])) tools.push("오븐용 장갑");
  return [...new Set(tools)];
}

function getSafetyNotes(recipe, ingredientNames, steps) {
  const text = `${ingredientNames} ${steps.join(" ")}`;
  const rawFishMenu = [
    "sushi",
    "salmon-don",
    "hoe-deopbap",
    "salmon-poke",
  ].includes(recipe.menuId);
  if (recipe.kind === "assembly")
    return [
      "제품 포장지의 조리·보관 방법과 알레르기 표시를 먼저 확인해요.",
      "전자레인지에 넣으면 안 되는 포장 용기는 반드시 다른 그릇으로 옮겨요.",
    ];
  const notes = [];
  if (includes(text, ["칼", "썰", "자르", "다지"]))
    notes.push("칼을 쓰는 단계는 천천히 하고, 어린이는 어른과 함께해요.");
  if (includes(text, ["팬", "기름", "끓", "냄비", "오븐", "굽", "튀", "삶"]))
    notes.push(
      "뜨거운 팬·물·그릇은 어른과 함께 다뤄요. 냄비 손잡이는 통로 쪽으로 나오지 않게 둬요.",
    );
  if (
    includes(text, [
      "돼지고기",
      "소고기",
      "닭고기",
      "닭",
      "새우",
      "생선",
      "해산물",
      "오징어",
    ])
  )
    notes.push("날고기나 생선에 닿은 손·도마·칼은 비누로 씻은 뒤 사용해요.");
  if (rawFishMenu)
    notes.push(
      "날생선은 회용·초밥용으로 판매된 제품만 사용하고 냉장 보관해요. 어린이나 날생선을 피해야 하는 사람은 익힌 재료로 바꿔요.",
    );
  const hasCookedMeat =
    includes(text, ["돼지고기", "소고기", "닭고기", "닭", "고기"]) &&
    includes(text, ["익", "굽", "볶", "삶", "끓", "튀"]);
  if (hasCookedMeat)
    notes.push(
      "식품안전나라 기준으로 육류는 속 중심이 75℃ 이상인 상태로 1분 이상 익혀요. 온도계가 있으면 가장 두꺼운 곳을 확인해요.",
    );
  const hasCookedSeafood =
    !rawFishMenu &&
    includes(text, [
      "새우",
      "생선",
      "해산물",
      "오징어",
      "조개",
      "굴",
      "어패류",
    ]) &&
    includes(text, ["익", "굽", "볶", "삶", "끓", "튀"]);
  if (hasCookedSeafood)
    notes.push(
      "식품안전나라 기준으로 어패류는 속 중심이 85℃ 이상인 상태로 1분 이상 익혀요. 온도계가 있으면 가장 두꺼운 곳을 확인해요.",
    );
  if (!notes.length)
    notes.push(
      "뜨거운 조리 도구가 있다면 어른과 함께 다루고, 먹기 전에 음식이 너무 뜨겁지 않은지 확인해요.",
    );
  return notes;
}

for (const file of files) {
  const fullPath = path.join(root, file);
  const source = JSON.parse(await readFile(fullPath, "utf8"));
  const enriched = source.map((recipe) => {
    const ingredientNames = recipe.ingredients
      .map((ingredient) =>
        Array.isArray(ingredient) ? ingredient[0] : ingredient.name,
      )
      .join(" ");
    const steps = recipe.steps;
    const prepNotes = [
      `재료 ${recipe.ingredients.length}가지를 분량대로 먼저 나눠 놓고, 순서를 한 번 읽어요.`,
    ];
    const fullText = `${ingredientNames} ${steps.join(" ")}`;
    if (
      includes(fullText, [
        "씻",
        "채소",
        "과일",
        "양상추",
        "시금치",
        "오이",
        "당근",
      ])
    )
      prepNotes.push(
        "채소와 과일은 먼저 씻어 물기를 빼고, 손질한 재료는 깨끗한 그릇에 담아요.",
      );
    if (includes(fullText, ["양념", "소스", "고추장", "간장", "춘장", "가루"]))
      prepNotes.push(
        "양념 재료는 미리 계량해 두면 불 앞에서 급하게 찾지 않아도 돼요.",
      );
    if (
      includes(fullText, [
        "고기",
        "닭",
        "돼지고기",
        "소고기",
        "새우",
        "생선",
        "해산물",
      ])
    )
      prepNotes.push("날재료와 바로 먹는 재료는 도마와 그릇을 나눠 사용해요.");
    if (prepNotes.length < 3)
      prepNotes.push(
        "불을 켜기 전에 필요한 냄비나 팬, 뒤집개를 손 닿는 곳에 준비해요.",
      );

    return {
      ...recipe,
      prepNotes: prepNotes.slice(0, 3),
      equipment: getEquipment(steps, recipe, ingredientNames),
      stepHints: steps.map((step) => getHint(step, recipe, ingredientNames)),
      finishCue: getFinishCue(recipe, ingredientNames, steps),
      safetyNotes: getSafetyNotes(recipe, ingredientNames, steps),
    };
  });
  await writeFile(fullPath, `${JSON.stringify(enriched, null, 2)}\n`, "utf8");
}

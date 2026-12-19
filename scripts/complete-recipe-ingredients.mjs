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

// These quantities are for each recipe's existing base serving count.
// Add only items already used by the authored method or needed to make that
// method executable; do not silently turn a simple recipe into a different one.
const additions = {
  bibimbap: [
    ["식용유", 1, "큰술"],
    ["다진 마늘", 1, "작은술"],
    ["소금", 0.25, "작은술"],
  ],
  gimbap: [
    ["식용유", 1, "작은술"],
    ["소금", 0.25, "작은술"],
  ],
  "cream-pasta": [["버터", 1, "큰술"]],
  jajangmyeon: [["식용유", 1, "큰술"]],
  jjamppong: [["식용유", 1, "큰술"]],
  tangsuyuk: [
    ["식용유", 1, "큰술"],
    ["물(소스)", 120, "ml"],
  ],
  "mapo-tofu": [["식용유", 1, "작은술"]],
  "pad-thai": [
    ["식용유", 1, "큰술"],
    ["설탕", 1, "큰술"],
  ],
  "nasi-goreng": [["식용유", 1, "큰술"]],
  "dal-curry": [["식용유", 1, "큰술"]],
  "beef-taco": [
    ["식용유", 1, "작은술"],
    ["물", 2, "큰술"],
  ],
  "cheese-quesadilla": [["식용유", 0.5, "작은술"]],
  "eggs-benedict": [["물(수란용)", 1, "L"]],
  "chicken-salad": [["소금", 0.25, "작은술"]],
  omelette: [["식용유", 1, "작은술"]],
  "sundubu-jjigae": [["식용유", 1, "작은술"]],
  "jeyuk-bokkeum": [["식용유", 1, "작은술"]],
  "dak-galbi": [["식용유", 1, "작은술"]],
  yuringi: [["식용유", 150, "ml"]],
  "stir-fried-jjamppong": [["식용유", 1, "큰술"]],
  "ojingeo-bokkeum": [["식용유", 1, "작은술"]],
  "gim-mari": [["식용유", 3, "큰술"]],
  "chicken-wrap": [["소금", 0.25, "작은술"]],
  "croque-monsieur": [["소금", 0.25, "작은술"]],
  "bun-cha": [["물", 3, "큰술"]],
  "kung-pao-chicken": [
    ["식용유", 1, "큰술"],
    ["물", 2, "큰술"],
  ],
  "chicken-tikka-masala": [["식용유", 1, "큰술"]],
  "mala-xiangguo": [["식용유", 1, "큰술"]],
  hotdog: [["물", 2, "큰술"]],
  "egg-sandwich": [["물(달걀 삶기)", 1, "L"]],
  "hummus-plate": [["물", 2, "큰술"]],
  "falafel-bowl": [
    ["밀가루", 2, "큰술"],
    ["식용유", 1, "큰술"],
    ["소금", 0.25, "작은술"],
  ],
  paella: [["올리브유", 1, "큰술"]],
  ratatouille: [["소금", 0.25, "작은술"]],
  "banh-mi": [
    ["고수(선택)", 10, "g"],
    ["후추", 0.1, "작은술"],
  ],
  "palak-paneer": [["물", 100, "ml"]],
};

const stepUpdates = {
  bibimbap: {
    1: "애호박과 당근은 식용유를 나누어 두르고 각각 2~3분 볶아요. 시금치는 끓는 물에 30초 데쳐 찬물에 헹군 뒤 물기를 짜고, 다진 마늘과 소금으로 가볍게 무쳐요.",
    2: "달걀은 남은 식용유를 조금 두른 팬에서 흰자까지 익혀요. 팬 손잡이를 몸 안쪽으로 두고 조심해요.",
  },
  gimbap: {
    0: "당근과 오이를 씻어 물기를 빼고 길게 썰어요. 당근은 식용유를 조금 두른 팬에서 2분 볶아 식혀요. 칼을 사용할 때는 손을 조심해요.",
    1: "달걀을 풀어 소금 한 꼬집을 넣고 식용유를 조금 두른 팬에 얇게 부쳐 길게 썰어요. 팬이 뜨거우니 어른의 도움을 받아요.",
    2: "밥에 참기름과 남은 소금을 섞고 김 위에 얇게 펴요.",
  },
  "cream-pasta": {
    2: "팬에 버터를 녹여 양파와 버섯을 3분 볶고 우유와 생크림을 부어요. 뜨거운 팬과 소스에 데지 않도록 조심해요.",
  },
  jjamppong: {
    1: "냄비에 식용유 1큰술을 두르고 양파와 양배추를 2분 볶아요. 고춧가루와 간장을 넣어 약불에서 20초만 더 볶아요.",
  },
  tangsuyuk: {
    1: "돼지고기에 감자전분 3큰술과 달걀 흰자를 묻혀요. 팬에 식용유 1큰술을 두르고 중불에서 고기를 겹치지 않게 놓아요.",
    3: "물 120ml 중 1큰술은 차갑게 남겨요. 나머지 물, 설탕, 간장, 식초와 얇게 썬 당근을 냄비에 넣고 끓여요. 남긴 물에 감자전분 1큰술을 풀어 소스에 조금씩 부으며 저어요.",
  },
  "pad-thai": {
    2: "팬에 식용유 1큰술을 두르고 새우를 익혀 한쪽에 둬요. 달걀을 깨 넣어 익힌 다음 면과 소스를 넣고 볶아요.",
  },
  "nasi-goreng": {
    1: "팬에 식용유 1큰술을 두르고 양파와 대파를 볶아요. 새우를 넣어 분홍색으로 변하고 속까지 익을 때까지 볶아요.",
  },
  "dal-curry": {
    1: "냄비에 식용유 1큰술을 두르고 양파를 3분 볶아요. 토마토와 카레가루를 넣고 1분 더 볶아요.",
  },
  "beef-taco": {
    1: "팬에 식용유 1작은술을 두르고 소고기를 넣어 중불에서 색이 바뀔 때까지 풀어가며 볶아요. 고기는 속까지 완전히 익혀요.",
  },
  "gim-mari": {
    3: "프라이팬에 식용유 3큰술을 두르고 중약불에서 김말이를 굴려가며 겉이 노릇하고 바삭해질 때까지 익혀요. 에어프라이어를 쓸 때는 제품 안내를 따르고, 뜨거운 기구는 어른과 함께 다뤄요.",
  },
  "falafel-bowl": {
    1: "병아리콩을 포크로 으깨고 레몬즙, 밀가루, 소금 1/4작은술을 섞어요. 손으로 눌렀을 때 모양이 유지되도록 작게 빚어요.",
    2: "팬에 식용유 1큰술을 두르고 어른과 함께 약불에서 콩볼을 굴려가며 겉이 노릇해지고 속까지 뜨거워질 때까지 익혀요.",
  },
  "cheese-quesadilla": {
    2: "팬을 약불로 달궈 식용유 1/2작은술을 두르고 접은 또띠야를 올려요. 한 면이 노릇해지면 넓은 뒤집개로 뒤집어요.",
  },
  omelette: {
    1: "팬에 식용유 1작은술을 두르고 양파와 파프리카, 시금치를 2분 볶아 한쪽에 둬요.",
  },
  "sundubu-jjigae": {
    1: "냄비에 식용유 1작은술과 고춧가루를 넣고 아주 약한 불에서 20초만 볶아요. 고춧가루가 타지 않게 바로 다음 단계로 넘어가요.",
  },
  "jeyuk-bokkeum": {
    2: "팬을 중불로 달군 뒤 식용유 1작은술을 두르고 고기를 펼쳐 볶아요. 고기는 속까지 완전히 익혀요.",
  },
  "dak-galbi": {
    2: "넓은 팬에 식용유 1작은술을 두르고 양념한 닭고기와 물을 넣어 중불에서 익혀요. 생닭을 만진 도구는 씻기 전 다른 재료에 쓰지 않아요.",
  },
  "stir-fried-jjamppong": {
    2: "팬에 식용유 1큰술을 두르고 채소와 해산물을 볶아요. 해산물은 속까지 익히고 고춧가루와 간장을 더해요.",
  },
  "ojingeo-bokkeum": {
    2: "팬에 식용유 1작은술을 두르고 채소를 2분 볶은 뒤 오징어와 양념을 넣어요.",
  },
  "kung-pao-chicken": {
    2: "팬에 식용유 1큰술을 두르고 닭고기를 속까지 익도록 볶은 다음 파프리카를 더해요.",
  },
  "chicken-tikka-masala": {
    1: "팬에 식용유 1큰술을 두르고 중불에서 닭고기를 볶아 겉면을 익혀요. 생닭을 만진 집게는 씻기 전 다른 음식에 쓰지 않아요.",
  },
  "mala-xiangguo": {
    1: "팬에 식용유 1큰술을 두르고 닭고기를 속까지 완전히 익혀요. 생닭 도구는 다른 재료에 쓰기 전에 씻어요.",
  },
  "palak-paneer": {
    2: "팬에 양파와 토마토를 볶고 카레가루를 넣어요. 시금치 퓌레와 물 100ml를 넣어 약불에서 5분 끓여요.",
  },
  hotdog: {
    1: "소시지를 팬에 올리고 물 2큰술을 넣어 중약불에서 뚜껑을 덮고 4분 익혀요. 뜨거운 김에 조심해요.",
  },
  "chicken-wrap": {
    1: "요거트에 소금 1/4작은술을 섞어 간단한 소스를 만들어요.",
  },
};

for (const file of files) {
  const fullPath = path.join(root, file);
  const recipes = JSON.parse(await readFile(fullPath, "utf8"));
  let changed = 0;

  for (const recipe of recipes) {
    const extra = additions[recipe.menuId];
    const updates = stepUpdates[recipe.menuId];
    if (!extra && !updates) continue;

    recipe.ingredients = recipe.ingredients.map((ingredient) =>
      Array.isArray(ingredient)
        ? {
            name: ingredient[0],
            quantity: ingredient[1],
            unit: ingredient[2],
          }
        : ingredient,
    );

    const existing = new Set(recipe.ingredients.map(({ name }) => name));
    for (const [name, quantity, unit] of extra ?? []) {
      if (!existing.has(name)) {
        recipe.ingredients.push({ name, quantity, unit });
        existing.add(name);
      }
    }

    for (const [index, step] of Object.entries(updates ?? {})) {
      recipe.steps[Number(index)] = step;
    }
    changed += 1;
  }

  await writeFile(fullPath, `${JSON.stringify(recipes, null, 2)}\n`, "utf8");
  console.log(`${file}: ${changed}개 레시피 점검 및 보완`);
}

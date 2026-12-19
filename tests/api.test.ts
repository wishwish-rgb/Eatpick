import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { resolve } from "node:path";
import app from "../server/app";
import menus from "../data/menus.json" with { type: "json" };
import menusExtra from "../data/menus.extra.json" with { type: "json" };
import menusExtra2 from "../data/menus.extra2.json" with { type: "json" };
import recipes from "../data/recipes.json" with { type: "json" };
import recipesExtra from "../data/recipes.extra.json" with { type: "json" };
import recipesExtra2 from "../data/recipes.extra2.json" with { type: "json" };
import recipesExtra3 from "../data/recipes.extra3.json" with { type: "json" };
import recipeVideos from "../data/recipe-videos.json" with { type: "json" };
import {
  getRecipeVideo,
  recommendFromCatalog,
  staticMenus,
} from "../src/catalog";
import { pickCategoryBalanced } from "../src/recommendation";

let server: Server;
let baseUrl: string;
const nativeFetch = globalThis.fetch;
before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  globalThis.fetch = nativeFetch;
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

async function get(path: string) {
  const response = await nativeFetch(`${baseUrl}${path}`);
  return { status: response.status, body: await response.json() };
}

test("메뉴 데이터와 조합 필터를 제공한다", async () => {
  const all = await get("/api/menu");
  assert.equal(all.status, 200);
  assert.equal(all.body.data.items.length, 160);
  assert.equal(all.body.data.categories.length, 18);
  assert.ok(all.body.data.categories.includes("멕시칸"));
  assert.ok(all.body.data.categories.includes("샐러드·건강식"));
  assert.ok(
    all.body.data.items.every((menu: { visual?: string }) => menu.visual),
  );
  assert.ok(
    all.body.data.items.every((menu: { image?: string }) => menu.image),
  );

  const filtered = await get(
    "/api/menu?category=%ED%95%9C%EC%8B%9D&noSpicy=true&noMeat=true&maxPrice=10000",
  );
  assert.deepEqual(
    filtered.body.data.items.map((menu: { id: string }) => menu.id).sort(),
    ["doenjang-jjigae", "gimbap", "gyeran-jjim"],
  );
});

test("메뉴 ID, 정적 음식 이미지, 레시피 데이터가 서로 맞는다", () => {
  const allMenus = [...menus, ...menusExtra, ...menusExtra2];
  const ids = new Set(allMenus.map((menu) => menu.id));
  const allRecipes = [
    ...recipes,
    ...recipesExtra,
    ...recipesExtra2,
    ...recipesExtra3,
  ];
  const recipeIds = new Set(allRecipes.map((recipe) => recipe.menuId));
  assert.equal(ids.size, 160);
  assert.equal(
    new Set(allMenus.map((menu) => menu.image)).size,
    allMenus.length,
  );
  assert.ok(
    allMenus.every(
      (menu) =>
        menu.image.startsWith("/images/food/illustrations/") &&
        /\.(?:jpe?g|webp)$/.test(menu.image) &&
        existsSync(resolve(process.cwd(), "public", menu.image.slice(1))),
    ),
  );
  assert.ok(
    allMenus.every((menu) => {
      const image = readFileSync(
        resolve(process.cwd(), "public", menu.image.slice(1)),
      );
      if (/\.webp$/.test(menu.image)) {
        return (
          image.toString("ascii", 0, 4) === "RIFF" &&
          image.toString("ascii", 8, 12) === "WEBP"
        );
      }
      return image[0] === 0xff && image[1] === 0xd8;
    }),
  );
  assert.ok(
    allMenus.every(
      (menu) => menu.visual && menu.hasRecipe === recipeIds.has(menu.id),
    ),
  );
  assert.ok(recipes.every((recipe) => ids.has(recipe.menuId)));
  assert.ok(recipesExtra.every((recipe) => ids.has(recipe.menuId)));
  assert.ok(recipesExtra2.every((recipe) => ids.has(recipe.menuId)));
  assert.ok(recipesExtra3.every((recipe) => ids.has(recipe.menuId)));
  assert.equal(recipeIds.size, allMenus.length);
  assert.equal(staticMenus.length, allMenus.length);
  assert.ok(staticMenus.every((menu) => menu.hasRecipe));
  assert.ok(
    allRecipes.every(
      (recipe) =>
        recipe.prepNotes?.length >= 2 &&
        recipe.equipment?.length >= 2 &&
        recipe.stepHints?.length === recipe.steps.length &&
        new Set(recipe.stepHints).size >= 2 &&
        recipe.finishCue &&
        recipe.safetyNotes?.length >= 1 &&
        recipe.ingredients.every((ingredient) => {
          const [name, quantity, unit] = Array.isArray(ingredient)
            ? ingredient
            : [ingredient.name, ingredient.quantity, ingredient.unit];
          return Boolean(name) && Number(quantity) > 0 && Boolean(unit);
        }),
    ),
  );
  for (const recipe of allRecipes) {
    const hasNoodleIngredient = recipe.ingredients.some((ingredient) => {
      const name = String(
        Array.isArray(ingredient) ? ingredient[0] : ingredient.name,
      );
      return /면|국수|파스타|우동|라면|스파게티/.test(name);
    });
    assert.ok(
      !recipe.finishCue.includes("면 한 가닥") || hasNoodleIngredient,
      `${recipe.menuId}: 면 요리 확인 문구가 재료와 맞지 않아요.`,
    );
  }
  const eggBenedict = allRecipes.find(
    (recipe) => recipe.menuId === "eggs-benedict",
  );
  assert.ok(eggBenedict?.finishCue.includes("수란 흰자"));
  assert.ok(!eggBenedict?.equipment.includes("체"));
});

test("조리 단계에 쓰인 기본 재료와 계량 재료가 장보기 목록에도 있다", () => {
  const allRecipes = [
    ...recipes,
    ...recipesExtra,
    ...recipesExtra2,
    ...recipesExtra3,
  ];
  for (const recipe of allRecipes) {
    if ("kind" in recipe && recipe.kind === "assembly") continue;
    const names = recipe.ingredients.map((ingredient) =>
      String(Array.isArray(ingredient) ? ingredient[0] : ingredient.name),
    );
    const steps = recipe.steps.join(" ");
    const usesCookingOil =
      /식용유|올리브유/.test(steps) ||
      (!steps.includes("참기름을") &&
        /기름을\s*(?:두|조금|얇게|넉넉히)/.test(steps));
    if (usesCookingOil)
      assert.ok(
        names.some((name) => /식용유|올리브유|카놀라유|버터/.test(name)),
        `${recipe.menuId}: 조리용 기름이 재료표에 없어요.`,
      );
    if (/소금(?:을|은|으로|\s*한|\s*1\/)/.test(steps))
      assert.ok(
        names.some((name) => name.includes("소금")),
        `${recipe.menuId}: 소금이 재료표에 없어요.`,
      );
    if (/설탕\s*(?:\d|한|반)/.test(steps))
      assert.ok(
        names.some((name) => /설탕|올리고당|물엿/.test(name)),
        `${recipe.menuId}: 설탕이 재료표에 없어요.`,
      );
    if (/물\s*(?:\d+\s*(?:큰술|작은술|ml|mL)|반\s*컵)/.test(steps))
      assert.ok(
        names.some((name) => name.includes("물")),
        `${recipe.menuId}: 계량해서 쓰는 물이 재료표에 없어요.`,
      );

    const explicitIngredients = [
      { label: "간장", used: /간장/, listed: /간장/ },
      { label: "마늘", used: /마늘/, listed: /마늘/ },
      { label: "후추", used: /후추/, listed: /후추/ },
      { label: "식초", used: /식초/, listed: /식초/ },
      { label: "전분", used: /전분/, listed: /전분/ },
      { label: "버터", used: /버터/, listed: /버터/ },
      { label: "참기름", used: /참기름/, listed: /참기름/ },
      { label: "올리브유", used: /올리브유/, listed: /올리브유/ },
    ];
    for (const ingredient of explicitIngredients) {
      if (!ingredient.used.test(steps)) continue;
      assert.ok(
        names.some((name) => ingredient.listed.test(name)),
        `${recipe.menuId}: 조리 단계의 ${ingredient.label}이 재료표에 없어요.`,
      );
    }
  }
});

test("메뉴 수가 많은 분류가 랜덤 추천을 독점하지 않는다", () => {
  const candidates = [
    ...Array.from({ length: 8 }, () => ({
      category: "편의점",
      name: "간편식",
    })),
    { category: "한식", name: "비빔밥" },
  ];
  const selected = pickCategoryBalanced(
    candidates,
    (candidate) => candidate.category,
    () => 0.75,
  );
  assert.equal(selected?.category, "한식");
});

test("요리 모드 영상은 원본 출처와 개인정보 보호형 삽입 주소를 함께 갖는다", () => {
  const video = getRecipeVideo("eggs-benedict");
  assert.ok(video);
  assert.equal(video.title, recipeVideos["eggs-benedict"].title);
  assert.equal(video.channel, "리구드");
  assert.match(video.url, /^https:\/\/www\.youtube\.com\/watch\?v=/);
  assert.match(
    video.embedUrl,
    /^https:\/\/www\.youtube-nocookie\.com\/embed\//,
  );
  const kimchiVideo = getRecipeVideo("kimchi-fried-rice");
  assert.equal(kimchiVideo?.channel, "백종원 PAIK JONG WON");
  assert.match(
    kimchiVideo?.embedUrl ?? "",
    /^https:\/\/www\.youtube-nocookie\.com\/embed\//,
  );
  const ramyeonVideo = getRecipeVideo("ramyeon");
  assert.equal(ramyeonVideo?.channel, "탱쭈입니다");
  assert.match(
    ramyeonVideo?.embedUrl ?? "",
    /^https:\/\/www\.youtube-nocookie\.com\/embed\//,
  );
});

test("정적 배포 모드에서도 필터·싫어요·최근 메뉴를 적용해 추천한다", () => {
  const recommendation = recommendFromCatalog(
    {
      category: "한식",
      situation: "혼밥",
      noSpicy: true,
      noMeat: true,
      maxPrice: "12000",
      maxMinutes: "30",
    },
    ["gimbap"],
    ["doenjang-jjigae"],
  );
  assert.ok(recommendation.menu);
  assert.ok(!["gimbap", "doenjang-jjigae"].includes(recommendation.menu.id));
  assert.equal(recommendation.menu.spicy, 0);
  assert.equal(recommendation.menu.meat, false);
  assert.equal(recommendation.menu.category, "한식");
});

test("최근 메뉴를 모두 본 뒤에도 바로 직전 메뉴는 피한다", async () => {
  const response = await get(
    "/api/recommend?category=%ED%95%9C%EC%8B%9D&noSpicy=true&noMeat=true&maxPrice=10000&recent=doenjang-jjigae,gimbap,gyeran-jjim",
  );
  assert.notEqual(response.body.data.menu.id, "gyeran-jjim");
  assert.ok(["doenjang-jjigae", "gimbap"].includes(response.body.data.menu.id));
  assert.equal(response.body.data.relaxedRecent, true);
});

test("정확히 맞는 메뉴가 전부 최근 메뉴면 가까운 새 메뉴를 먼저 찾는다", async () => {
  const recent = "doenjang-jjigae,gimbap,gyeran-jjim";
  const response = await get(
    `/api/recommend?category=%ED%95%9C%EC%8B%9D&noSpicy=true&noMeat=true&maxPrice=10000&fallback=true&recent=${recent}`,
  );
  assert.equal(response.status, 200);
  assert.ok(response.body.data.menu);
  assert.ok(!recent.split(",").includes(response.body.data.menu.id));
  assert.equal(response.body.data.fallback, true);
  assert.equal(response.body.data.relaxedRecent, false);
  assert.ok(response.body.data.relaxedFilters.length > 0);
});

test("정적 추천도 정확한 후보가 모두 최근 메뉴면 가까운 새 메뉴를 찾는다", () => {
  const recent = ["doenjang-jjigae", "gimbap", "gyeran-jjim"];
  const recommendation = recommendFromCatalog(
    {
      category: "한식",
      situation: "",
      noSpicy: true,
      noMeat: true,
      maxPrice: "10000",
      maxMinutes: "",
    },
    [],
    recent,
  );
  assert.ok(recommendation.menu);
  assert.ok(!recent.includes(recommendation.menu.id));
  assert.equal(recommendation.fallback, true);
  assert.equal(recommendation.relaxedRecent, false);
  assert.ok(recommendation.relaxedFilters.length > 0);
});

test("싫어요를 제외하고 빈 결과 이유를 돌려준다", async () => {
  const response = await get(
    "/api/recommend?category=%ED%95%9C%EC%8B%9D&noSpicy=true&noMeat=true&maxPrice=10000&disliked=doenjang-jjigae,gimbap,gyeran-jjim",
  );
  assert.equal(response.body.data.menu, null);
  assert.match(response.body.data.reason, /싫어요/);
});

test("정확한 후보가 없으면 단단한 제외 조건을 지키며 가까운 메뉴를 추천한다", async () => {
  const response = await get(
    "/api/recommend?category=%EB%B8%8C%EB%9F%B0%EC%B9%98&maxPrice=5000&maxMinutes=10&noSpicy=true&noMeat=true&fallback=true",
  );
  assert.equal(response.status, 200);
  assert.ok(response.body.data.menu);
  assert.equal(response.body.data.menu.spicy, 0);
  assert.equal(response.body.data.menu.meat, false);
  assert.equal(response.body.data.fallback, true);
  assert.ok(response.body.data.relaxedFilters.length > 0);
  assert.match(response.body.data.reason, /가장 가까운 메뉴/);
});

test("가까운 메뉴 추천은 최근 메뉴가 후보 상위에 있어도 새 후보를 찾아본다", async () => {
  const response = await get(
    "/api/recommend?category=%EB%B8%8C%EB%9F%B0%EC%B9%98&maxPrice=5000&maxMinutes=10&noSpicy=true&noMeat=true&fallback=true&recent=egg-sandwich,omelette,avocado-toast,banana-pancake",
  );
  assert.equal(response.status, 200);
  assert.equal(response.body.data.menu.id, "french-toast");
  assert.equal(response.body.data.relaxedRecent, false);
});

test("정적 추천도 가까운 후보 상위 몇 개만 반복하지 않는다", () => {
  const recommendation = recommendFromCatalog(
    {
      category: "브런치",
      situation: "",
      noSpicy: true,
      noMeat: true,
      maxPrice: "5000",
      maxMinutes: "10",
    },
    [],
    ["egg-sandwich", "omelette", "avocado-toast", "banana-pancake"],
  );
  assert.equal(recommendation.menu?.id, "french-toast");
  assert.equal(recommendation.relaxedRecent, false);
});

test("가까운 메뉴 추천 설정도 입력값을 검증한다", async () => {
  const response = await get("/api/recommend?fallback=yes");
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, "INVALID_FALLBACK");
});

test("레시피 유무와 잘못된 요청을 구분한다", async () => {
  const recipe = await get("/api/recipes/gimbap");
  assert.ok(recipe.body.data.recipe.ingredients.length > 0);
  assert.ok(recipe.body.data.recipe.steps.length > 0);
  const eggBenedict = await get("/api/recipes/eggs-benedict");
  assert.equal(
    eggBenedict.body.data.video.url,
    recipeVideos["eggs-benedict"].url,
  );
  const expanded = await get("/api/recipes/jeon");
  assert.equal(expanded.body.data.recipe.menuId, "jeon");
  assert.ok(expanded.body.data.recipe.ingredients.length > 0);
  const unknownRecipe = await get("/api/recipes/not-a-menu");
  assert.equal(unknownRecipe.status, 404);
  assert.equal(unknownRecipe.body.error.code, "MENU_NOT_FOUND");

  const invalid = await get(
    "/api/menu?category=%ED%95%9C%EC%8B%9D&category=%EC%9D%BC%EC%8B%9D",
  );
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error.code, "INVALID_FILTER");
  const unknown = await get("/api/unknown");
  assert.equal(unknown.status, 404);
  assert.equal(unknown.body.error.code, "NOT_FOUND");
});

test("추가 메뉴의 레시피와 편의점 조합 가이드를 API에서 제공한다", async () => {
  for (const [menuId, kind] of [
    ["galbijjim", "home"],
    ["store-oats", "assembly"],
    ["enchilada", "home"],
    ["kimchi-jjigae", "home"],
    ["hummus-plate", "home"],
  ]) {
    const response = await get(`/api/recipes/${menuId}`);
    assert.equal(response.status, 200);
    assert.equal(response.body.data.recipe.menuId, menuId);
    assert.equal(response.body.data.recipe.kind, kind);
    assert.ok(response.body.data.recipe.ingredients.length > 0);
    assert.ok(response.body.data.recipe.steps.length >= 3);
  }
});

test("무료 Photon API를 키 없이 연결해 검색하고 장소 상세를 제공한다", async () => {
  const requested: string[] = [];
  globalThis.fetch = async (input) => {
    const url = String(input);
    requested.push(url);
    if (
      url.includes("photon.komoot.io/api?") ||
      url.includes("photon.komoot.io/reverse?")
    ) {
      return new Response(
        JSON.stringify({
          features: [
            {
              type: "Feature",
              geometry: { type: "Point", coordinates: [126.9744, 37.5632] },
              properties: {
                osm_type: "N",
                osm_id: 731245,
                osm_key: "amenity",
                osm_value: "restaurant",
                name: "한입 테스트 식당",
                postcode: "04524",
                city: "서울특별시 중구",
                street: "세종대로",
                housenumber: "1",
                extra: {
                  cuisine: "korean",
                  opening_hours: "Mo-Su 10:00-22:00",
                  phone: "+82-2-1234-5678",
                  website: "https://example.com",
                },
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    throw new Error(`예상하지 못한 요청: ${url}`);
  };
  try {
    const health = await get("/api/health");
    assert.equal(health.body.data.placesApiAvailable, true);
    assert.equal(health.body.data.placesProvider, "openstreetmap-photon");

    const search = await get(
      "/api/places?lat=37.5631&lng=126.9743&type=restaurant&menu=%EA%B9%80%EB%B0%A5",
    );
    const place = search.body.data.places[0];
    assert.equal(search.status, 200);
    assert.equal(place.name, "한입 테스트 식당");
    assert.equal(place.address, "04524 서울특별시 중구 세종대로 1");
    assert.equal(place.openingHours, "Mo-Su 10:00-22:00");
    assert.equal(place.phone, "+82-2-1234-5678");
    assert.equal(place.cuisine, "korean");
    assert.ok(place.distanceM >= 0);
    assert.equal(place.mapsUrl, "https://www.openstreetmap.org/node/731245");
    assert.match(search.body.data.scope, /전체 목록이 아닙니다/);
    assert.equal(requested.length, 1);
    const url = new URL(requested[0]);
    assert.equal(url.searchParams.get("q"), "김밥");
    assert.equal(url.searchParams.get("osm_tag"), "amenity:restaurant");
    assert.ok(url.searchParams.has("bbox"));

    const detail = await get("/api/places/node%3A731245");
    assert.equal(detail.body.data.place.name, "한입 테스트 식당");
    assert.equal(
      requested.length,
      1,
      "상세 정보는 짧은 메모리 캐시를 사용합니다",
    );

    const convenience = await get(
      "/api/places?lat=37.5641&lng=126.9769&type=convenience_store",
    );
    assert.equal(convenience.status, 200);
    assert.equal(
      new URL(requested[1]).searchParams.get("osm_tag"),
      "shop:convenience",
    );
  } finally {
    globalThis.fetch = nativeFetch;
  }
});

test("무료 장소 API 입력값과 업스트림 오류를 읽기 쉽게 처리한다", async () => {
  const invalid = await get("/api/places?lat=500&lng=126.97&type=restaurant");
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error.code, "INVALID_LOCATION");
  const invalidType = await get("/api/places?lat=37.56&lng=126.97&type=park");
  assert.equal(invalidType.status, 400);
  assert.equal(invalidType.body.error.code, "INVALID_PLACE_TYPE");
  const invalidId = await get("/api/places/not-an-osm-id");
  assert.equal(invalidId.status, 400);
  assert.equal(invalidId.body.error.code, "INVALID_PLACE_ID");

  globalThis.fetch = async () => new Response("실패", { status: 500 });
  try {
    const response = await get(
      "/api/places?lat=37.5639&lng=126.9751&type=convenience_store",
    );
    assert.equal(response.status, 502);
    assert.equal(response.body.error.code, "PLACES_UPSTREAM_ERROR");
  } finally {
    globalThis.fetch = nativeFetch;
  }
});

test("Nominatim 주소 검색은 키 없이 JSON 좌표를 반환한다", async () => {
  globalThis.fetch = async (input) => {
    const url = new URL(String(input));
    assert.equal(url.hostname, "nominatim.openstreetmap.org");
    assert.equal(url.searchParams.get("q"), "서울시청");
    return new Response(
      JSON.stringify([
        {
          lat: "37.5665",
          lon: "126.9780",
          display_name: "서울특별시 중구 세종대로",
        },
      ]),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  };
  try {
    const response = await get(
      "/api/geocode?address=%EC%84%9C%EC%9A%B8%EC%8B%9C%EC%B2%AD",
    );
    assert.equal(response.status, 200);
    assert.equal(response.body.data.location.lat, 37.5665);
    assert.equal(response.body.data.location.lng, 126.978);
    const invalid = await get("/api/geocode?address=x");
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.code, "INVALID_ADDRESS");
  } finally {
    globalThis.fetch = nativeFetch;
  }
});

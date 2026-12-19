import "dotenv/config";
import express, { type Request, type Response } from "express";
import { schoolRoutes } from "./school";
import rateLimit from "express-rate-limit";
import { fileURLToPath } from "node:url";
import path from "node:path";
import menusJson from "../data/menus.json" with { type: "json" };
import menusExtraJson from "../data/menus.extra.json" with { type: "json" };
import menusExtra2Json from "../data/menus.extra2.json" with { type: "json" };
import recipesJson from "../data/recipes.json" with { type: "json" };
import recipesExtraJson from "../data/recipes.extra.json" with { type: "json" };
import recipesExtra2Json from "../data/recipes.extra2.json" with { type: "json" };
import recipesExtra3Json from "../data/recipes.extra3.json" with { type: "json" };
import recipeVideosJson from "../data/recipe-videos.json" with { type: "json" };
import {
  PlacesServiceError,
  getPlaceDetails,
  geocodeAddress,
  searchNearbyPlaces,
  type OSMPlaceType,
} from "../src/places";
import { pickCategoryBalanced } from "../src/recommendation";

type Menu = {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  minutes: number;
  spicy: number;
  meat: boolean;
  situations: string[];
  hasRecipe: boolean;
  recipeKind?: "home" | "assembly";
  visual: string;
  image: string;
};
type Ingredient = { name: string; quantity: number; unit: string };
type Recipe = {
  menuId: string;
  servings: number;
  difficulty: string;
  ingredients: Ingredient[];
  steps: string[];
  prepNotes: string[];
  equipment: string[];
  stepHints: string[];
  finishCue: string;
  safetyNotes: string[];
  tip: string;
  kind?: "home" | "assembly";
};
type CompactIngredient = [string, number, string];
type RecipeSource = Omit<Recipe, "ingredients"> & {
  ingredients: (Ingredient | CompactIngredient)[];
};

const recipeSources = [
  ...(recipesJson as RecipeSource[]),
  ...(recipesExtraJson as RecipeSource[]),
  ...(recipesExtra2Json as RecipeSource[]),
  ...(recipesExtra3Json as RecipeSource[]),
];
const recipes = recipeSources.map((recipe) => ({
  ...recipe,
  ingredients: recipe.ingredients.map((ingredient) =>
    Array.isArray(ingredient)
      ? { name: ingredient[0], quantity: ingredient[1], unit: ingredient[2] }
      : ingredient,
  ),
})) as Recipe[];
const recipeVideos = recipeVideosJson as Record<
  string,
  {
    title: string;
    channel?: string;
    platform: string;
    url: string;
    embedUrl: string;
  }
>;
const recipeKinds = new Map(
  recipes.map((recipe) => [recipe.menuId, recipe.kind ?? "home"] as const),
);
const menus = [
  ...(menusJson as Menu[]),
  ...(menusExtraJson as Menu[]),
  ...(menusExtra2Json as Menu[]),
].map((menu) => ({
  ...menu,
  hasRecipe: recipeKinds.has(menu.id),
  recipeKind: recipeKinds.get(menu.id),
}));
const menuIds = new Set(menus.map((menu) => menu.id));
const categories = [
  "전체",
  "한식",
  "중식",
  "일식",
  "양식",
  "분식",
  "패스트푸드",
  "디저트",
  "편의점",
  "동남아",
  "인도·커리",
  "멕시칸",
  "해산물",
  "샐러드·건강식",
  "브런치",
  "중동·아랍",
  "유럽·지중해",
  "베이커리·빵",
];
const situations = ["혼밥", "가족 식사", "친구와 함께", "간단한 간식"];
const root = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable("x-powered-by");
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60_000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      ok: false,
      error: {
        code: "RATE_LIMIT",
        message: "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.",
      },
    },
  }),
);
app.use(
  "/api/places",
  rateLimit({
    windowMs: 15 * 60_000,
    limit: 25,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      ok: false,
      error: {
        code: "RATE_LIMIT",
        message: "장소 검색 요청이 너무 많아요. 잠시 후 다시 시도해 주세요.",
      },
    },
  }),
);
app.use(
  "/api/geocode",
  rateLimit({
    windowMs: 15 * 60_000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      ok: false,
      error: {
        code: "RATE_LIMIT",
        message: "주소 검색 요청이 너무 많아요. 잠시 후 다시 시도해 주세요.",
      },
    },
  }),
);
app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.use("/api/school", schoolRoutes);

function success(res: Response, data: unknown, status = 200) {
  return res.status(status).json({ ok: true, data });
}
function failure(res: Response, status: number, code: string, message: string) {
  return res.status(status).json({ ok: false, error: { code, message } });
}
function single(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}
function bool(value: string | undefined): boolean {
  return value === "true";
}
function number(
  value: string | undefined,
  min: number,
  max: number,
): number | undefined {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max
    ? parsed
    : NaN;
}
function parseFilters(req: Request): {
  error?: string;
  category?: string;
  situation?: string;
  noSpicy: boolean;
  maxSpice?: number;
  noMeat: boolean;
  maxPrice?: number;
  maxMinutes?: number;
} {
  const filterKeys = [
    "category",
    "situation",
    "noSpicy",
    "maxSpice",
    "noMeat",
    "maxPrice",
    "maxMinutes",
  ];
  if (
    filterKeys.some(
      (key) =>
        req.query[key] !== undefined && typeof req.query[key] !== "string",
    )
  ) {
    return {
      error: "필터는 항목마다 한 번씩 입력해 주세요.",
      noSpicy: false,
      noMeat: false,
    };
  }
  const category = single(req.query.category) ?? "전체";
  const situation = single(req.query.situation);
  const noSpicyRaw = single(req.query.noSpicy);
  const maxSpice = number(single(req.query.maxSpice), 1, 10);
  const noMeatRaw = single(req.query.noMeat);
  const maxPrice = number(single(req.query.maxPrice), 1000, 100000);
  const maxMinutes = number(single(req.query.maxMinutes), 1, 240);
  if (!categories.includes(category))
    return {
      error: "음식 종류를 다시 선택해 주세요.",
      noSpicy: false,
      noMeat: false,
    };
  if (situation && !situations.includes(situation))
    return {
      error: "먹는 상황을 다시 선택해 주세요.",
      noSpicy: false,
      noMeat: false,
    };
  if (noSpicyRaw && !["true", "false"].includes(noSpicyRaw))
    return {
      error: "맵기 조건이 올바르지 않아요.",
      noSpicy: false,
      noMeat: false,
    };
  if (noMeatRaw && !["true", "false"].includes(noMeatRaw))
    return {
      error: "고기 조건이 올바르지 않아요.",
      noSpicy: false,
      noMeat: false,
    };
  if (Number.isNaN(maxPrice) || Number.isNaN(maxMinutes))
    return {
      error: "예산 또는 조리 시간 값이 올바르지 않아요.",
      noSpicy: false,
      noMeat: false,
    };
  if (Number.isNaN(maxSpice))
    return {
      error: "매운 단계는 1부터 10까지 선택해 주세요.",
      noSpicy: false,
      noMeat: false,
    };
  return {
    category,
    situation,
    noSpicy: bool(noSpicyRaw),
    maxSpice,
    noMeat: bool(noMeatRaw),
    maxPrice,
    maxMinutes,
  };
}
function filterMenus(filters: ReturnType<typeof parseFilters>) {
  return menus.filter(
    (menu) =>
      (filters.category === "전체" || menu.category === filters.category) &&
      (!filters.situation || menu.situations.includes(filters.situation)) &&
      (!filters.noSpicy || menu.spicy === 0) &&
      ([1, 3, 7, 9][Math.max(0, Math.min(3, menu.spicy))] <= (filters.maxSpice ?? 10)) &&
      (!filters.noMeat || !menu.meat) &&
      (filters.maxPrice === undefined || menu.price <= filters.maxPrice) &&
      (filters.maxMinutes === undefined || menu.minutes <= filters.maxMinutes),
  );
}

function closestMenus(
  filters: ReturnType<typeof parseFilters>,
  disliked: Set<string>,
) {
  return menus
    .filter(
      (menu) =>
        (!filters.noSpicy || menu.spicy === 0) &&
        ([1, 3, 7, 9][Math.max(0, Math.min(3, menu.spicy))] <= (filters.maxSpice ?? 10)) &&
        (!filters.noMeat || !menu.meat) &&
        !disliked.has(menu.id),
    )
    .map((menu) => {
      const relaxedFilters: string[] = [];
      let score = 0;
      if (filters.category !== "전체" && menu.category !== filters.category) {
        relaxedFilters.push("음식 종류");
        score += 60;
      }
      if (filters.situation && !menu.situations.includes(filters.situation)) {
        relaxedFilters.push("먹는 상황");
        score += 38;
      }
      if (filters.maxPrice !== undefined && menu.price > filters.maxPrice) {
        relaxedFilters.push("예산");
        score += 20 + Math.min(55, (menu.price - filters.maxPrice) / 1000);
      }
      if (
        filters.maxMinutes !== undefined &&
        menu.minutes > filters.maxMinutes
      ) {
        relaxedFilters.push("조리 시간");
        score += 20 + Math.min(55, menu.minutes - filters.maxMinutes);
      }
      return { menu, relaxedFilters, score };
    })
    .sort((a, b) => a.score - b.score || a.menu.price - b.menu.price);
}
function idSet(value: string | undefined): Set<string> | null {
  if (!value) return new Set();
  if (value.length > 2000) return null;
  const ids = value.split(",").filter(Boolean);
  if (
    ids.length > menus.length ||
    ids.some((id) => !/^[a-z0-9-]+$/.test(id) || !menuIds.has(id))
  )
    return null;
  return new Set(ids);
}

app.get("/api/health", (_req, res) =>
  success(res, {
    status: "ok",
    placesApiAvailable: true,
    placesProvider: "openstreetmap-photon",
  }),
);

app.get("/api/menu", (req, res) => {
  const filters = parseFilters(req);
  if (filters.error) return failure(res, 400, "INVALID_FILTER", filters.error);
  const results = filterMenus(filters);
  return success(res, {
    items: results,
    total: results.length,
    categories,
    situations,
  });
});

app.get("/api/recommend", (req, res) => {
  const filters = parseFilters(req);
  if (filters.error) return failure(res, 400, "INVALID_FILTER", filters.error);
  const fallbackRaw = single(req.query.fallback);
  if (fallbackRaw && !["true", "false"].includes(fallbackRaw))
    return failure(
      res,
      400,
      "INVALID_FALLBACK",
      "가까운 메뉴 추천 설정이 올바르지 않아요.",
    );
  const allowFallback = bool(fallbackRaw);
  if (
    ["disliked", "recent", "fallback"].some(
      (key) =>
        req.query[key] !== undefined && typeof req.query[key] !== "string",
    )
  )
    return failure(
      res,
      400,
      "INVALID_EXCLUSIONS",
      "제외할 메뉴 목록이 올바르지 않아요.",
    );
  const disliked = idSet(single(req.query.disliked));
  const recentValue = single(req.query.recent);
  const recent = idSet(recentValue);
  if (!disliked || !recent)
    return failure(
      res,
      400,
      "INVALID_EXCLUSIONS",
      "제외할 메뉴 목록이 올바르지 않아요.",
    );
  const allMatching = filterMenus(filters);
  const eligible = allMatching.filter((menu) => !disliked.has(menu.id));
  if (eligible.length && recent.size && allowFallback) {
    const freshExact = eligible.filter((menu) => !recent.has(menu.id));
    if (!freshExact.length) {
      const rankedFresh = closestMenus(filters, disliked).filter(
        (item) => !recent.has(item.menu.id),
      );
      if (rankedFresh.length) {
        const bestScore = rankedFresh[0].score;
        const nearest = rankedFresh.filter(
          (item) => item.score <= bestScore + 6,
        );
        const expanded = rankedFresh.filter(
          (item) => item.score <= bestScore + 10,
        );
        const candidates = nearest.length
          ? nearest
          : expanded.length
            ? expanded
            : rankedFresh;
        const picked = pickCategoryBalanced(
          candidates,
          (item) => item.menu.category,
        );
        if (!picked)
          return failure(res, 503, "NO_MENU", "추천할 메뉴가 없어요.");
        return success(res, {
          menu: picked.menu,
          total: candidates.length,
          reason: `${picked.relaxedFilters.join(", ")} 조건을 조금 넓혀 아직 추천하지 않은 가까운 메뉴를 골랐어요.`,
          relaxedRecent: false,
          fallback: true,
          relaxedFilters: picked.relaxedFilters,
        });
      }
    }
  }
  if (!eligible.length) {
    const ranked = allowFallback ? closestMenus(filters, disliked) : [];
    if (ranked.length) {
      const bestScore = ranked[0].score;
      const nearest = ranked.filter((item) => item.score <= bestScore + 6);
      const freshNearest = nearest.filter((item) => !recent.has(item.menu.id));
      const freshExpanded = ranked.filter(
        (item) => item.score <= bestScore + 10 && !recent.has(item.menu.id),
      );
      const freshAny = ranked.filter((item) => !recent.has(item.menu.id));
      const candidates = freshNearest.length
        ? freshNearest
        : freshExpanded.length
          ? freshExpanded
          : freshAny.length
            ? freshAny
            : nearest;
      const recentList = recentValue?.split(",").filter(Boolean) ?? [];
      const lastRecent = recentList.at(-1);
      const uniqueCandidates =
        freshNearest.length || freshExpanded.length
          ? candidates
          : candidates.filter((item) => item.menu.id !== lastRecent);
      const finalCandidates = uniqueCandidates.length
        ? uniqueCandidates
        : candidates;
      const picked = pickCategoryBalanced(
        finalCandidates,
        (item) => item.menu.category,
      );
      if (!picked) return failure(res, 503, "NO_MENU", "추천할 메뉴가 없어요.");
      return success(res, {
        menu: picked.menu,
        total: finalCandidates.length,
        reason: `${picked.relaxedFilters.join(", ")} 조건을 조금 넓혀 가장 가까운 메뉴를 골랐어요.`,
        relaxedRecent: freshNearest.length === 0 && freshExpanded.length === 0,
        fallback: true,
        relaxedFilters: picked.relaxedFilters,
      });
    }
    const reason = allMatching.length
      ? "조건에 맞는 메뉴를 모두 싫어요로 제외했어요."
      : "선택한 음식 종류, 상황, 예산 또는 조리 시간에 맞는 메뉴가 없어요.";
    return success(res, {
      menu: null,
      total: 0,
      reason: `${reason} 조건을 바꾸거나 싫어요 목록을 초기화해 보세요.`,
      relaxedRecent: false,
      fallback: false,
      relaxedFilters: [],
    });
  }
  let candidates = eligible.filter((menu) => !recent.has(menu.id));
  let relaxedRecent = false;
  if (!candidates.length) {
    const lastRecent = recentValue?.split(",").at(-1);
    candidates =
      eligible.length > 1
        ? eligible.filter((menu) => menu.id !== lastRecent)
        : eligible;
    if (!candidates.length) candidates = eligible;
    relaxedRecent = true;
  }
  const menu = pickCategoryBalanced(
    candidates,
    (candidate) => candidate.category,
  );
  if (!menu) return failure(res, 503, "NO_MENU", "추천할 메뉴가 없어요.");
  return success(res, {
    menu,
    total: eligible.length,
    relaxedRecent,
    fallback: false,
    relaxedFilters: [],
  });
});

app.get("/api/recipes/:menuId", (req, res) => {
  const menu = menus.find((item) => item.id === req.params.menuId);
  if (!menu)
    return failure(res, 404, "MENU_NOT_FOUND", "메뉴를 찾을 수 없어요.");
  const recipeData = recipes.find((item) => item.menuId === menu.id);
  return success(res, {
    menu,
    recipe: recipeData ?? null,
    video: recipeVideos[menu.id] ?? null,
    message: recipeData ? undefined : "아직 레시피를 준비 중이에요",
  });
});

function coords(req: Request): { lat: number; lng: number } | null {
  const lat = number(single(req.query.lat), -90, 90);
  const lng = number(single(req.query.lng), -180, 180);
  return lat !== undefined &&
    lng !== undefined &&
    !Number.isNaN(lat) &&
    !Number.isNaN(lng)
    ? { lat, lng }
    : null;
}
app.get("/api/geocode", async (req, res) => {
  const address = single(req.query.address)?.trim();
  if (!address || address.length < 2 || address.length > 120)
    return failure(
      res,
      400,
      "INVALID_ADDRESS",
      "주소나 장소 이름을 2~120자로 입력해 주세요.",
    );
  try {
    const location = await geocodeAddress(address);
    return success(res, {
      location,
      reason: location
        ? undefined
        : "입력한 장소를 찾지 못했어요. 더 자세한 주소로 다시 검색해 주세요.",
    });
  } catch (error) {
    if (error instanceof PlacesServiceError)
      return failure(res, error.status, error.code, error.message);
    return failure(
      res,
      502,
      "GEOCODING_ERROR",
      "주소를 찾지 못했어요. 잠시 후 다시 시도해 주세요.",
    );
  }
});

app.get("/api/places", async (req, res) => {
  const center = coords(req);
  const type = (single(req.query.type) ?? "restaurant") as OSMPlaceType;
  const menu = single(req.query.menu)?.trim() ?? "";
  if (!center)
    return failure(
      res,
      400,
      "INVALID_LOCATION",
      "위치 좌표가 올바르지 않아요.",
    );
  if (!["restaurant", "convenience_store"].includes(type))
    return failure(
      res,
      400,
      "INVALID_PLACE_TYPE",
      "음식점 또는 편의점을 선택해 주세요.",
    );
  if (menu.length > 50)
    return failure(
      res,
      400,
      "INVALID_MENU",
      "메뉴 이름은 50자 이하로 입력해 주세요.",
    );
  try {
    const places = await searchNearbyPlaces(center.lat, center.lng, type, menu);
    return success(res, {
      places,
      query: type === "restaurant" ? menu || "음식점" : "편의점",
      center,
      scope:
        "OpenStreetMap에 등록된 반경 약 1.8km 내 최대 35곳입니다. 공개 데이터가 누락되었거나 오래되었을 수 있으며 주변 장소 전체 목록이 아닙니다. 음식점의 메뉴 판매 여부와 현재 영업 여부는 확인되지 않습니다.",
    });
  } catch (error) {
    if (error instanceof PlacesServiceError)
      return failure(res, error.status, error.code, error.message);
    return failure(
      res,
      502,
      "PLACES_UPSTREAM_ERROR",
      "주변 장소를 가져오지 못했어요. 잠시 후 다시 시도해 주세요.",
    );
  }
});

app.get("/api/places/:placeId", async (req, res) => {
  try {
    const place = await getPlaceDetails(String(req.params.placeId ?? ""));
    return success(res, { place });
  } catch (error) {
    if (error instanceof PlacesServiceError)
      return failure(res, error.status, error.code, error.message);
    return failure(
      res,
      502,
      "PLACE_DETAIL_ERROR",
      "장소 상세 정보를 가져오지 못했어요. 잠시 후 다시 시도해 주세요.",
    );
  }
});

app.use("/api", (_req, res) =>
  failure(res, 404, "NOT_FOUND", "요청한 API를 찾을 수 없어요."),
);
const dist = path.resolve(root, "../dist");
app.use(express.static(dist));
app.get("/{*path}", (_req, res) => res.sendFile(path.join(dist, "index.html")));

export default app;

import menusBase from "../data/menus.json";
import menusExtra from "../data/menus.extra.json";
import menusExtra2 from "../data/menus.extra2.json";
import recipeIndex from "../data/recipe-index.json";
import recipeVideos from "../data/recipe-videos.json";
import { pickCategoryBalanced } from "./recommendation";

export type Menu = {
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
  searchIngredients?: string[];
  visual: string;
  image: string;
};

export type Ingredient = { name: string; quantity: number; unit: string };
export type Recipe = {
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

export type RecipeVideo = {
  title: string;
  channel?: string;
  platform: string;
  url: string;
  embedUrl: string;
  note?: string;
};

type RecipeIndexEntry = {
  kind: "home" | "assembly";
  ingredients: string[];
};
const recipeIndexById = recipeIndex as Record<string, RecipeIndexEntry>;
const recipeVideosById = recipeVideos as Record<string, RecipeVideo>;
const menuSources = [
  ...(menusBase as Menu[]),
  ...(menusExtra as Menu[]),
  ...(menusExtra2 as Menu[]),
];

export const staticMenus: Menu[] = menuSources.map((menu) => {
  const recipe = recipeIndexById[menu.id];
  return {
    ...menu,
    hasRecipe: Boolean(recipe),
    ...(recipe
      ? { recipeKind: recipe.kind, searchIngredients: recipe.ingredients }
      : {}),
  };
});

export const staticCategories = [
  "전체",
  ...new Set(staticMenus.map((menu) => menu.category)),
];
export const staticSituations = [
  "혼밥",
  "가족 식사",
  "친구와 함께",
  "간단한 간식",
];

export async function getStaticRecipe(menuId: string) {
  const recipes = await import("./recipes.lazy");
  return recipes.getRecipeById(menuId);
}

export function getRecipeVideo(menuId: string) {
  return recipeVideosById[menuId] ?? null;
}

export type RecommendationFilters = {
  category: string;
  situation: string;
  noSpicy: boolean;
  maxSpice?: string;
  noMeat: boolean;
  maxPrice: string;
  maxMinutes: string;
};

function rankByFilterDistance(
  filters: RecommendationFilters,
  candidates: Menu[],
) {
  return candidates
    .map((menu) => {
      const changes: string[] = [];
      let score = 0;
      if (filters.category !== "전체" && menu.category !== filters.category) {
        score += 60;
        changes.push("음식 종류");
      }
      if (filters.situation && !menu.situations.includes(filters.situation)) {
        score += 38;
        changes.push("먹는 상황");
      }
      if (filters.maxPrice && menu.price > Number(filters.maxPrice)) {
        score +=
          20 + Math.min(55, (menu.price - Number(filters.maxPrice)) / 1000);
        changes.push("예산");
      }
      if (filters.maxMinutes && menu.minutes > Number(filters.maxMinutes)) {
        score += 20 + Math.min(55, menu.minutes - Number(filters.maxMinutes));
        changes.push("조리 시간");
      }
      return { menu, score, changes };
    })
    .sort((a, b) => a.score - b.score || a.menu.price - b.menu.price);
}

export function recommendFromCatalog(
  filters: RecommendationFilters,
  dislikedIds: string[],
  recentIds: string[],
) {
  const hardMatches = staticMenus.filter(
    (menu) =>
      [1, 3, 7, 9][Math.max(0, Math.min(3, menu.spicy))] <= Number(filters.maxSpice ?? "10") &&
      (!filters.noSpicy || menu.spicy === 0) && (!filters.noMeat || !menu.meat),
  );
  const eligible = hardMatches.filter((menu) => !dislikedIds.includes(menu.id));
  const exact = eligible.filter(
    (menu) =>
      (filters.category === "전체" || menu.category === filters.category) &&
      (!filters.situation || menu.situations.includes(filters.situation)) &&
      (!filters.maxPrice || menu.price <= Number(filters.maxPrice)) &&
      (!filters.maxMinutes || menu.minutes <= Number(filters.maxMinutes)),
  );
  let candidateDetails = exact.map((menu) => ({
    menu,
    changes: [] as string[],
  }));

  if (!candidateDetails.length && eligible.length) {
    const ranked = rankByFilterDistance(filters, eligible);
    const bestScore = ranked[0].score;
    const nearest = ranked.filter((item) => item.score <= bestScore + 6);
    const freshNearest = nearest.filter(
      (item) => !recentIds.includes(item.menu.id),
    );
    const freshExpanded = ranked.filter(
      (item) =>
        item.score <= bestScore + 10 && !recentIds.includes(item.menu.id),
    );
    const freshAny = ranked.filter((item) => !recentIds.includes(item.menu.id));
    const choices = freshNearest.length
      ? freshNearest
      : freshExpanded.length
        ? freshExpanded
        : freshAny.length
          ? freshAny
          : nearest;
    candidateDetails = choices.map((item) => ({
      menu: item.menu,
      changes: item.changes,
    }));
  }

  if (!candidateDetails.length) {
    const reason = hardMatches.length
      ? "조건에 맞는 메뉴를 모두 싫어요로 제외했어요."
      : "매운 음식 제외 또는 고기 제외 조건에 맞는 메뉴가 없어요.";
    return {
      menu: null,
      total: 0,
      reason: `${reason} 조건을 바꾸거나 싫어요 목록을 초기화해 보세요.`,
      relaxedRecent: false,
      fallback: false,
      relaxedFilters: [],
    };
  }

  let fresh = candidateDetails.filter(
    ({ menu }) => !recentIds.includes(menu.id),
  );
  let relaxedRecent = false;
  if (!fresh.length) {
    // If every exact match is recent, prefer a nearby unseen choice before
    // reusing an exact match. This keeps variety without immediately discarding
    // the user's hard exclusions (spice, meat, and dislikes).
    if (exact.length && eligible.length) {
      const rankedFresh = rankByFilterDistance(filters, eligible).filter(
        ({ menu }) => !recentIds.includes(menu.id),
      );
      if (rankedFresh.length) {
        const bestScore = rankedFresh[0].score;
        const nearest = rankedFresh.filter(
          (item) => item.score <= bestScore + 6,
        );
        const expanded = rankedFresh.filter(
          (item) => item.score <= bestScore + 10,
        );
        const choices = nearest.length
          ? nearest
          : expanded.length
            ? expanded
            : rankedFresh;
        candidateDetails = choices.map((item) => ({
          menu: item.menu,
          changes: item.changes,
        }));
        fresh = candidateDetails;
      }
    }
  }
  if (!fresh.length) {
    const mostRecent = recentIds.at(-1);
    fresh =
      candidateDetails.length > 1
        ? candidateDetails.filter(({ menu }) => menu.id !== mostRecent)
        : candidateDetails;
    if (!fresh.length) fresh = candidateDetails;
    relaxedRecent = true;
  }

  const selected = pickCategoryBalanced(fresh, ({ menu }) => menu.category);
  if (!selected) {
    return {
      menu: null,
      total: 0,
      reason: "추천 가능한 메뉴가 없어요. 조건을 바꿔 다시 시도해 주세요.",
      relaxedRecent: false,
      fallback: false,
      relaxedFilters: [],
    };
  }
  return {
    menu: selected.menu,
    total: candidateDetails.length,
    reason: selected.changes.length
      ? `${selected.changes.join(", ")} 조건을 조금 넓혀 가장 가까운 메뉴를 골랐어요.`
      : undefined,
    relaxedRecent,
    fallback: selected.changes.length > 0,
    relaxedFilters: selected.changes,
  };
}

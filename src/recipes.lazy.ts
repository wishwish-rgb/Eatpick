import recipesBase from "../data/recipes.json";
import recipesExtra from "../data/recipes.extra.json";
import recipesExtra2 from "../data/recipes.extra2.json";
import recipesExtra3 from "../data/recipes.extra3.json";
import type { Ingredient, Recipe } from "./catalog";

type CompactIngredient = [string, number, string];
type RecipeSource = Omit<Recipe, "ingredients"> & {
  ingredients: (Ingredient | CompactIngredient)[];
};

const recipes = [
  ...(recipesBase as RecipeSource[]),
  ...(recipesExtra as RecipeSource[]),
  ...(recipesExtra2 as RecipeSource[]),
  ...(recipesExtra3 as RecipeSource[]),
].map<Recipe>((recipe) => ({
  ...recipe,
  ingredients: recipe.ingredients.map((ingredient) =>
    Array.isArray(ingredient)
      ? { name: ingredient[0], quantity: ingredient[1], unit: ingredient[2] }
      : ingredient,
  ),
}));

const recipesById = new Map(recipes.map((recipe) => [recipe.menuId, recipe]));

export function getRecipeById(menuId: string) {
  return recipesById.get(menuId) ?? null;
}

import { readFile, writeFile } from "node:fs/promises";

const sourceFiles = [
  "data/recipes.json",
  "data/recipes.extra.json",
  "data/recipes.extra2.json",
  "data/recipes.extra3.json",
];
const index = {};

for (const file of sourceFiles) {
  const recipes = JSON.parse(await readFile(file, "utf8"));
  for (const recipe of recipes) {
    index[recipe.menuId] = {
      kind: recipe.kind ?? "home",
      ingredients: recipe.ingredients.map((ingredient) =>
        Array.isArray(ingredient) ? ingredient[0] : ingredient.name,
      ),
    };
  }
}

await writeFile(
  "data/recipe-index.json",
  `${JSON.stringify(index, null, 2)}\n`,
);
console.log(`레시피 검색 인덱스 ${Object.keys(index).length}개 생성`);

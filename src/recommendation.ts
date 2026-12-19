export function pickCategoryBalanced<T>(
  items: T[],
  categoryOf: (item: T) => string,
  random: () => number = Math.random,
): T | null {
  if (!items.length) return null;

  const categories = new Map<string, T[]>();
  for (const item of items) {
    const category = categoryOf(item);
    const group = categories.get(category) ?? [];
    group.push(item);
    categories.set(category, group);
  }

  const groups = [...categories.values()];
  const categoryIndex = Math.min(
    groups.length - 1,
    Math.floor(random() * groups.length),
  );
  const selected = groups[categoryIndex];
  const itemIndex = Math.min(
    selected.length - 1,
    Math.floor(random() * selected.length),
  );
  return selected[itemIndex] ?? null;
}

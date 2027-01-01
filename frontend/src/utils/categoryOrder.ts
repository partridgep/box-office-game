type OrderedCategory = {
  id: string;
  sort_order: number;
  createdAt?: string;
};

function compareCategories(a: OrderedCategory, b: OrderedCategory) {
  return (
    a.sort_order - b.sort_order ||
    String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? ""))
  );
}

/**
 * Reorder only the currently visible lobby shelves, leaving every other
 * category in its existing slot so hidden/comp-only rows stay put.
 */
export function categoryIdsAfterLobbyReorder(
  allCategories: OrderedCategory[],
  visibleIdsInNewOrder: string[]
) {
  const sorted = [...allCategories].sort(compareCategories);
  const visible = new Set(visibleIdsInNewOrder);
  const queue = [...visibleIdsInNewOrder];
  const next: string[] = [];

  for (const category of sorted) {
    if (!visible.has(category.id)) {
      next.push(category.id);
      continue;
    }
    const id = queue.shift();
    if (!id) {
      throw new Error("Lobby reorder is missing a visible category");
    }
    next.push(id);
  }

  if (queue.length > 0) {
    throw new Error("Lobby reorder included an unknown category");
  }

  return next;
}

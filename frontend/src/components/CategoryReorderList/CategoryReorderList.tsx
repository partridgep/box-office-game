import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { GripVertical } from "lucide-react";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { Category } from "../../types";
import { prefersReducedMotion } from "../../utils/viewTransitions";

type CategoryReorderListProps = {
  categories: Category[];
  disabled?: boolean;
  density?: "compact" | "full";
  onReorder: (next: Category[]) => void;
  renderItem: (category: Category, index: number) => ReactNode;
};

function categoryLabel(cat: Category) {
  return cat.lobby_label || cat.comp_label || cat.slug;
}

function moveItem<T>(list: T[], from: number, to: number) {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) {
    return list;
  }
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export default function CategoryReorderList({
  categories,
  disabled = false,
  density = "full",
  onReorder,
  renderItem,
}: CategoryReorderListProps) {
  const reduceMotion = prefersReducedMotion();
  const [animateParent] = useAutoAnimate(reduceMotion ? { duration: 0 } : undefined);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [liveMessage, setLiveMessage] = useState("");
  const pendingFocusId = useRef<string | null>(null);

  useEffect(() => {
    const id = pendingFocusId.current;
    if (!id) return;
    const handle = document.querySelector<HTMLButtonElement>(
      `[data-reorder-id="${id}"]`
    );
    if (!handle) return;
    handle.focus();
    pendingFocusId.current = null;
  }, [categories, disabled]);

  function commit(next: Category[], moved: Category, toIndex: number) {
    pendingFocusId.current = moved.id;
    onReorder(next);
    setLiveMessage(
      `${categoryLabel(moved)} moved to position ${toIndex + 1} of ${next.length}`
    );
  }

  function moveById(categoryId: string, toIndex: number) {
    if (disabled) return;
    const from = categories.findIndex((category) => category.id === categoryId);
    if (from < 0) return;
    const next = moveItem(categories, from, toIndex);
    if (next === categories) return;
    commit(next, categories[from], toIndex);
  }

  function onHandleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    category: Category,
    index: number
  ) {
    if (disabled) return;
    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveById(category.id, index - 1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      moveById(category.id, index + 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      moveById(category.id, 0);
    } else if (event.key === "End") {
      event.preventDefault();
      moveById(category.id, categories.length - 1);
    }
  }

  function onDrop(targetId: string) {
    if (disabled || !dragId || dragId === targetId) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const from = categories.findIndex((category) => category.id === dragId);
    const to = categories.findIndex((category) => category.id === targetId);
    setDragId(null);
    setOverId(null);
    if (from < 0 || to < 0) return;
    const next = moveItem(categories, from, to);
    commit(next, categories[from], to);
  }

  const compact = density === "compact";

  return (
    <>
      <p className="sr-only" aria-live="polite">
        {liveMessage}
      </p>
      <ul
        ref={animateParent}
        className={compact ? "space-y-0.5" : "space-y-2"}
      >
        {categories.map((category, index) => {
          const label = categoryLabel(category);
          const isDragging = dragId === category.id;
          const isOver = overId === category.id && dragId !== category.id;
          return (
            <li
              key={category.id}
              onDragOver={(event) => {
                if (disabled) return;
                event.preventDefault();
                if (overId !== category.id) setOverId(category.id);
              }}
              onDrop={(event) => {
                event.preventDefault();
                onDrop(category.id);
              }}
              className={[
                compact
                  ? "rounded-lg"
                  : "rounded-xl border bg-cinema-900/50",
                isOver
                  ? "border-theater-gold/70 bg-theater-gold/10"
                  : compact
                    ? ""
                    : "border-cinema-800",
                isDragging ? "opacity-50" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <div
                className={
                  compact
                    ? "flex items-center gap-1"
                    : "flex flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center"
                }
              >
                <button
                  type="button"
                  draggable={!disabled}
                  data-reorder-id={category.id}
                  disabled={disabled}
                  aria-label={`Reorder ${label}. Position ${index + 1} of ${categories.length}. Drag, or use arrow keys. Home moves to top, End moves to bottom.`}
                  onDragStart={(event) => {
                    if (disabled) return;
                    setDragId(category.id);
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", category.id);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setOverId(null);
                  }}
                  onKeyDown={(event) => onHandleKeyDown(event, category, index)}
                  className={[
                    "shrink-0 rounded-md text-stone-500 hover:text-theater-gold disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-theater-gold",
                    compact ? "p-1" : "p-1.5",
                    disabled ? "cursor-not-allowed" : "cursor-grab active:cursor-grabbing",
                  ].join(" ")}
                >
                  <GripVertical
                    size={compact ? 14 : 18}
                    aria-hidden="true"
                  />
                </button>
                {!compact && (
                  <span className="hidden w-6 shrink-0 text-right text-xs tabular-nums text-stone-500 sm:block">
                    {index + 1}
                  </span>
                )}
                <div className="min-w-0 flex-1">{renderItem(category, index)}</div>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

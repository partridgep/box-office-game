import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import {
  getCategories,
  getLobbySections,
  reorderCategories,
} from "../../../services/categories.service";
import { useLobbyStore } from "../../../store/useLobbyStore";
import { categoryIdsAfterLobbyReorder } from "../../../utils/categoryOrder";
import { prefersReducedMotion } from "../../../utils/viewTransitions";
import styles from "./CinemaLobby.module.css";

type LobbyShelfSection = {
  id: string;
  label: string;
};

type LobbyCategoryShelvesProps<T extends LobbyShelfSection> = {
  sections: T[];
  enabled: boolean;
  renderShelf: (section: T, headingActions: ReactNode) => ReactNode;
};

function moveItem<T>(list: T[], from: number, to: number) {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) {
    return list;
  }
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export default function LobbyCategoryShelves<T extends LobbyShelfSection>({
  sections,
  enabled,
  renderShelf,
}: LobbyCategoryShelvesProps<T>) {
  const lobbySections = useLobbyStore((s) => s.sections);
  const setSections = useLobbyStore((s) => s.setSections);
  const reduceMotion = prefersReducedMotion();
  const [animateParent] = useAutoAnimate(
    enabled && !reduceMotion ? undefined : { duration: 0 }
  );
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [liveMessage, setLiveMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const pendingFocusId = useRef<string | null>(null);
  const persistInFlight = useRef(false);
  const queuedVisibleIds = useRef<string[] | null>(null);
  const snapshot = useRef<typeof lobbySections | null>(null);

  useEffect(() => {
    const id = pendingFocusId.current;
    if (!id) return;
    const handle = document.querySelector<HTMLButtonElement>(
      `[data-lobby-reorder-id="${id}"]`
    );
    if (!handle) return;
    handle.focus();
    pendingFocusId.current = null;
    handle.closest("[data-lobby-shelf]")?.scrollIntoView({
      block: "nearest",
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [sections, reduceMotion]);

  function applyVisibleOrder(nextVisible: T[]) {
    const byId = new Map(lobbySections.map((section) => [section.id, section]));
    const ordered = nextVisible
      .map((section) => byId.get(section.id))
      .filter((section): section is (typeof lobbySections)[number] => Boolean(section));
    const visibleIds = new Set(ordered.map((section) => section.id));
    const rest = lobbySections.filter((section) => !visibleIds.has(section.id));
    setSections([...ordered, ...rest]);
  }

  async function persistVisibleOrder(visibleIds: string[]) {
    persistInFlight.current = true;
    setError(null);
    try {
      const allCategories = await getCategories();
      const categoryIds = categoryIdsAfterLobbyReorder(
        allCategories,
        visibleIds
      );
      await reorderCategories(categoryIds);
      if (!queuedVisibleIds.current) {
        setSections(await getLobbySections());
      }
    } catch (err) {
      if (!queuedVisibleIds.current && snapshot.current) {
        setSections(snapshot.current);
      }
      setError(
        err instanceof Error ? err.message : "Couldn't save category order."
      );
    } finally {
      const queued = queuedVisibleIds.current;
      queuedVisibleIds.current = null;
      if (queued) {
        await persistVisibleOrder(queued);
        return;
      }
      persistInFlight.current = false;
      snapshot.current = null;
    }
  }

  function commit(nextVisible: T[], moved: T, toIndex: number) {
    if (!snapshot.current) snapshot.current = lobbySections;
    pendingFocusId.current = moved.id;
    applyVisibleOrder(nextVisible);
    setLiveMessage(
      `${moved.label} moved to position ${toIndex + 1} of ${nextVisible.length}`
    );
    const visibleIds = nextVisible.map((section) => section.id);
    if (persistInFlight.current) {
      queuedVisibleIds.current = visibleIds;
      return;
    }
    void persistVisibleOrder(visibleIds);
  }

  function moveById(sectionId: string, toIndex: number) {
    const from = sections.findIndex((section) => section.id === sectionId);
    if (from < 0) return;
    const next = moveItem(sections, from, toIndex);
    if (next === sections) return;
    commit(next, sections[from], toIndex);
  }

  function onHandleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    section: T,
    index: number
  ) {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveById(section.id, index - 1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      moveById(section.id, index + 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      moveById(section.id, 0);
    } else if (event.key === "End") {
      event.preventDefault();
      moveById(section.id, sections.length - 1);
    }
  }

  function onDrop(targetId: string) {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const from = sections.findIndex((section) => section.id === dragId);
    const to = sections.findIndex((section) => section.id === targetId);
    setDragId(null);
    setOverId(null);
    if (from < 0 || to < 0) return;
    const next = moveItem(sections, from, to);
    commit(next, sections[from], to);
  }

  if (!enabled || sections.length < 2) {
    return <>{sections.map((section) => renderShelf(section, null))}</>;
  }

  return (
    <>
      <p className="sr-only" aria-live="polite">
        {liveMessage}
      </p>
      {error ? (
        <p className="text-sm text-rose-300" role="alert">
          {error}
        </p>
      ) : null}
      <div ref={animateParent} className="space-y-12 sm:space-y-14">
        {sections.map((section, index) => {
          const isDragging = dragId === section.id;
          const isOver = overId === section.id && dragId !== section.id;
          const actions = (
            <div
              className={styles.shelfReorder}
              role="group"
              aria-label={`Reorder ${section.label}`}
            >
              <button
                type="button"
                className={styles.shelfReorderButton}
                disabled={index === 0}
                aria-label={`Move ${section.label} up`}
                onClick={() => moveById(section.id, index - 1)}
              >
                <ChevronUp size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={styles.shelfReorderButton}
                disabled={index === sections.length - 1}
                aria-label={`Move ${section.label} down`}
                onClick={() => moveById(section.id, index + 1)}
              >
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                draggable
                data-lobby-reorder-id={section.id}
                aria-label={`Reorder ${section.label}. Position ${index + 1} of ${sections.length}. Drag, or use arrow keys. Home moves to top, End moves to bottom.`}
                className={`${styles.shelfReorderButton} ${styles.shelfReorderGrip}`}
                onDragStart={(event) => {
                  setDragId(section.id);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", section.id);
                }}
                onDragEnd={() => {
                  setDragId(null);
                  setOverId(null);
                }}
                onKeyDown={(event) => onHandleKeyDown(event, section, index)}
              >
                <GripVertical size={16} aria-hidden="true" />
              </button>
            </div>
          );

          return (
            <div
              key={section.id}
              data-lobby-shelf={section.id}
              className={[
                styles.shelfReorderTarget,
                isOver ? styles.shelfReorderTargetOver : "",
                isDragging ? styles.shelfReorderTargetDragging : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onDragOver={(event) => {
                event.preventDefault();
                if (overId !== section.id) setOverId(section.id);
              }}
              onDrop={(event) => {
                event.preventDefault();
                onDrop(section.id);
              }}
            >
              {renderShelf(section, actions)}
            </div>
          );
        })}
      </div>
    </>
  );
}

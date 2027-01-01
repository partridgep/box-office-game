import { useLayoutEffect, useRef } from "react";

/** Square-capped check used on lock-in; stroke draws when `animate` is set. */
export default function LockCheck({
  animate = false,
  size = 22,
  className = "",
}: {
  animate?: boolean;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden
    >
      <path
        d="M4.5 12.5 9.5 17.5 19.5 6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="square"
        strokeLinejoin="miter"
        pathLength={1}
        className={animate ? "lock-check-draw" : undefined}
      />
    </svg>
  );
}

export function visibleElementRect(selector: string): DOMRect | null {
  for (const node of document.querySelectorAll(selector)) {
    if (!(node instanceof Element)) continue;
    const rect = node.getBoundingClientRect();
    // Hidden desktop/mobile mounts report 0×0; keep off-screen but laid-out nodes
    // so the check can still travel after the user scrolled to Lock In.
    if (rect.width < 2 || rect.height < 2) continue;
    return rect;
  }
  return null;
}

const FLIGHT_MS = 320;

/** FLIP the drawn check from the CTA onto the locked heading. */
export function LockCheckFlight({
  from,
  to,
  onDone,
}: {
  from: DOMRect;
  to: DOMRect;
  onDone: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      onDoneRef.current();
      return;
    }

    const dx = from.left - to.left;
    const dy = from.top - to.top;
    const sx = to.width > 0 ? from.width / to.width : 1;
    const sy = to.height > 0 ? from.height / to.height : 1;
    el.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      onDoneRef.current();
    };

    const frame = window.requestAnimationFrame(() => {
      el.style.transition = `transform ${FLIGHT_MS}ms var(--ease-snappy)`;
      el.style.transform = "none";
    });
    el.addEventListener("transitionend", finish, { once: true });
    const fallback = window.setTimeout(finish, FLIGHT_MS + 80);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(fallback);
      el.removeEventListener("transitionend", finish);
    };
  }, [from, to]);

  return (
    <div
      ref={ref}
      className="lock-check-flight"
      style={{
        left: to.left,
        top: to.top,
        width: to.width,
        height: to.height,
      }}
      aria-hidden
    >
      <LockCheck size={Math.round(to.width)} className="block h-full w-full" />
    </div>
  );
}

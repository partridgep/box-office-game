import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { Link } from "react-router-dom";
import {
  Check,
  Copy,
  KeyRound,
  LogOut,
  Shield,
  UserPlus,
} from "lucide-react";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import styles from "./AccountMenu.module.css";

export type AccountMenuUser = {
  name: string;
  short_id: string;
  access_key?: string;
};

type CloseOpts = { restoreFocus?: boolean };

interface AccountMenuProps {
  user: AccountMenuUser;
  variant: "desktop" | "sheet";
  menuId: string;
  panelRef: RefObject<HTMLDivElement>;
  showAdmin: boolean;
  /** `last` when the desktop trigger was opened with ArrowUp. */
  initialFocus?: "first" | "last";
  onClose: (opts?: CloseOpts) => void;
  onInvite: () => void;
  onAdmin: () => void;
  onLogout: () => void;
}

function menuItems(root: HTMLElement | null) {
  if (!root) return [];
  return Array.from(
    root.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')
  );
}

function focusables(root: HTMLElement | null) {
  if (!root) return [];
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => !el.hasAttribute("disabled") && el.tabIndex !== -1);
}

export default function AccountMenu({
  user,
  variant,
  menuId,
  panelRef,
  showAdmin,
  initialFocus = "first",
  onClose,
  onInvite,
  onAdmin,
  onLogout,
}: AccountMenuProps) {
  const isSheet = variant === "sheet";
  const headingId = useId();
  const statusId = useId();
  const stayRef = useRef<HTMLButtonElement>(null);
  const logoutItemRef = useRef<HTMLButtonElement>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>();

  const [confirmLogout, setConfirmLogout] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle"
  );

  useBodyScrollLock(isSheet);

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  useLayoutEffect(() => {
    const root = panelRef.current;
    if (!root) return;

    if (confirmLogout) {
      stayRef.current?.focus();
      return;
    }

    if (isSheet) {
      const items = focusables(root);
      items[0]?.focus();
      return;
    }

    const items = menuItems(root);
    const target = initialFocus === "last" ? items[items.length - 1] : items[0];
    target?.focus();
  }, [confirmLogout, initialFocus, isSheet, panelRef, showAdmin]);

  async function copyAccessKey() {
    if (!user.access_key) return;
    try {
      await navigator.clipboard.writeText(user.access_key);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopyState("idle"), 1600);
  }

  function moveMenuFocus(delta: number) {
    const items = menuItems(panelRef.current);
    if (items.length === 0) return;
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = items[(index + delta + items.length) % items.length];
    next?.focus();
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      if (confirmLogout) {
        setConfirmLogout(false);
        queueMicrotask(() => logoutItemRef.current?.focus());
        return;
      }
      onClose({ restoreFocus: true });
      return;
    }

    if (confirmLogout) {
      if (event.key === "Tab") trapTab(event);
      return;
    }

    if (isSheet) {
      if (event.key === "Tab") trapTab(event);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveMenuFocus(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveMenuFocus(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      menuItems(panelRef.current)[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      const items = menuItems(panelRef.current);
      items[items.length - 1]?.focus();
    } else if (event.key === "Tab") {
      event.preventDefault();
      onClose({ restoreFocus: true });
    } else if (event.key === " " && document.activeElement instanceof HTMLAnchorElement) {
      event.preventDefault();
      document.activeElement.click();
    }
  }

  function trapTab(event: KeyboardEvent<HTMLDivElement>) {
    const items = focusables(panelRef.current);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const copyLabel =
    copyState === "copied"
      ? "Copied"
      : copyState === "failed"
        ? "Couldn't copy"
        : "Copy access key";

  const itemRole = isSheet ? undefined : "menuitem";

  const panel = (
    <div
      ref={panelRef}
      id={menuId}
      className={`${styles.panel} ${isSheet ? styles.sheet : styles.dropdown}`}
      role={isSheet ? "dialog" : "menu"}
      aria-modal={isSheet ? true : undefined}
      aria-labelledby={isSheet ? headingId : undefined}
      aria-label={isSheet ? undefined : "Account"}
      tabIndex={-1}
      onKeyDown={onMenuKeyDown}
    >
      {isSheet ? <div className={styles.handle} aria-hidden /> : null}

      <div className={styles.identity}>
        <p id={headingId} className={styles.identityName}>
          {user.name}
        </p>
        <p className={styles.identityCode}>
          <span className="sr-only">User ID </span>
          {user.short_id}
        </p>
      </div>

      {confirmLogout ? (
        <div className={styles.confirm}>
          <p className={styles.confirmTitle}>Log out?</p>
          <p className={styles.confirmCopy}>
            You&apos;ll need your access key to restore this account.
          </p>
          <div className={styles.confirmActions}>
            <button
              ref={stayRef}
              type="button"
              className={styles.stayButton}
              onClick={() => {
                setConfirmLogout(false);
                queueMicrotask(() => logoutItemRef.current?.focus());
              }}
            >
              Stay
            </button>
            <button
              type="button"
              className={styles.confirmLogout}
              onClick={onLogout}
            >
              Log out
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className={styles.group} role={isSheet ? undefined : "none"}>
            {user.access_key ? (
              <button
                type="button"
                role={itemRole}
                tabIndex={isSheet ? undefined : -1}
                className={styles.item}
                onClick={() => {
                  void copyAccessKey();
                }}
              >
                {copyState === "copied" ? (
                  <Check size={16} strokeWidth={1.75} aria-hidden />
                ) : (
                  <KeyRound size={16} strokeWidth={1.75} aria-hidden />
                )}
                <span>{copyLabel}</span>
                {copyState === "idle" ? (
                  <Copy
                    size={13}
                    strokeWidth={1.75}
                    className={styles.itemHint}
                    aria-hidden
                  />
                ) : null}
              </button>
            ) : null}

            <button
              type="button"
              role={itemRole}
              tabIndex={isSheet ? undefined : -1}
              className={styles.item}
              onClick={onInvite}
            >
              <UserPlus size={16} strokeWidth={1.75} aria-hidden />
              <span>Invite</span>
            </button>

            {showAdmin ? (
              <Link
                role={itemRole}
                tabIndex={isSheet ? undefined : -1}
                to="/admin"
                className={styles.item}
                data-admin-entry=""
                onClick={(event) => {
                  event.preventDefault();
                  onAdmin();
                }}
              >
                <Shield size={16} strokeWidth={1.75} aria-hidden />
                <span>Admin</span>
              </Link>
            ) : null}
          </div>

          <div className={styles.rule} role="separator" />

          <button
            ref={logoutItemRef}
            type="button"
            role={itemRole}
            tabIndex={isSheet ? undefined : -1}
            className={`${styles.item} ${styles.logoutItem}`}
            onClick={() => setConfirmLogout(true)}
          >
            <LogOut size={16} strokeWidth={1.75} aria-hidden />
            <span>Log out</span>
          </button>
        </>
      )}

      <p id={statusId} className="sr-only" role="status" aria-live="polite">
        {copyState === "copied"
          ? "Access key copied"
          : copyState === "failed"
            ? "Couldn't copy access key"
            : ""}
      </p>
    </div>
  );

  if (!isSheet) return panel;

  return (
    <div className={styles.sheetRoot}>
      <button
        type="button"
        className={styles.backdrop}
        data-account-backdrop=""
        aria-label="Close account"
        onClick={() => onClose({ restoreFocus: true })}
      />
      {panel}
    </div>
  );
}

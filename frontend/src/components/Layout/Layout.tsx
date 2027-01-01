import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  Clapperboard,
  Loader2,
  Target,
  UserRound,
  Users,
} from "lucide-react";
import { useUserStore } from "../../store/useUserStore";
import { useFriendsStore } from "../../store/useFriendsStore";
import RecoverAccount from "../RecoverAccount/RecoverAccount";
import InviteDialog from "../Friends/InviteDialog";
import BrandMark from "./BrandMark";
import AccountMenu from "./AccountMenu";
import { canAccessAdmin } from "../../utils/adminAccess";
import {
  isDocumentReload,
  RESTORE_SCROLL_STATE,
  type TheaterLocationState,
} from "../../utils/viewTransitions";
import styles from "./Layout.module.css";

interface LayoutProps {
  children: ReactNode;
}

type BottomTab = "upcoming" | "guesses" | "friends" | "you";

/** Match MovieDetails / PredictContextSheet `lg` — keep bottom nav through tablet. */
const DESKTOP_MQ = "(min-width: 1024px)";

function isUpcomingPath(pathname: string) {
  return pathname === "/" || pathname.startsWith("/movie");
}

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(DESKTOP_MQ).matches : true
  );

  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_MQ);
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return isDesktop;
}

export default function Layout({ children }: LayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const isDesktop = useIsDesktop();
  const user = useUserStore((state) => state.user);
  const sessionStatus = useUserStore((state) => state.sessionStatus);
  const sessionMessage = useUserStore((state) => state.sessionMessage);
  const restoreAccessOpen = useUserStore((state) => state.restoreAccessOpen);
  const openRestoreAccess = useUserStore((state) => state.openRestoreAccess);
  const closeRestoreAccess = useUserStore((state) => state.closeRestoreAccess);
  const logout = useUserStore((state) => state.logout);

  const [accountOpen, setAccountOpen] = useState(false);
  const [accountFocus, setAccountFocus] = useState<"first" | "last">("first");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [flickerKey, setFlickerKey] = useState(0);
  const [flickerTab, setFlickerTab] = useState<BottomTab | null>(null);

  const accountMenuId = useId();
  const accountPanelRef = useRef<HTMLDivElement>(null);
  const accountTriggerRef = useRef<HTMLButtonElement>(null);
  const youPanelRef = useRef<HTMLDivElement>(null);
  const youTriggerRef = useRef<HTMLButtonElement>(null);
  const restoreButtonRef = useRef<HTMLButtonElement>(null);

  const followingCount = useFriendsStore((state) => state.following.length);
  const followingLoaded = useFriendsStore((state) => state.loaded);
  const loadFollowing = useFriendsStore((state) => state.loadFollowing);

  useLayoutEffect(() => {
    if (isDesktop) {
      document.documentElement.style.removeProperty("--bottom-nav-height");
      return;
    }
    const bar = document.querySelector<HTMLElement>("[data-bottom-nav]");
    if (!bar) return;
    const sync = () => {
      document.documentElement.style.setProperty(
        "--bottom-nav-height",
        `${Math.ceil(bar.getBoundingClientRect().height)}px`
      );
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty("--bottom-nav-height");
    };
  }, [isDesktop]);

  const signedIn = sessionStatus === "ready" && Boolean(user);
  const upcomingActive = isUpcomingPath(location.pathname) && !accountOpen;
  const guessesActive = location.pathname.startsWith("/guesses");
  const friendsActive = location.pathname.startsWith("/friends");
  const youActive =
    accountOpen ||
    location.pathname.startsWith("/admin") ||
    location.pathname.startsWith("/follow");

  useEffect(() => {
    if (sessionStatus === "ready" && user && !followingLoaded) {
      loadFollowing().catch(() => {});
    }
  }, [sessionStatus, user, followingLoaded, loadFollowing]);

  // RR7 BrowserRouter commits location updates inside startTransition, so
  // scroll-after-navigate in the click handler hits the old page. Scroll here
  // after the new route commits, before paint. Skip lobby restore from
  // exitTheater (CinemaLobby owns that) — except on full reload, always top.
  useLayoutEffect(() => {
    if (!isDocumentReload()) {
      const state = location.state as TheaterLocationState | null;
      if (typeof state?.[RESTORE_SCROLL_STATE] === "number") return;
    }
    window.scrollTo(0, 0);
  }, [location.pathname, location.state]);

  // One bulb flicker on the newly active bottom tab after a route change.
  useEffect(() => {
    let tab: BottomTab = "upcoming";
    if (location.pathname.startsWith("/guesses")) {
      tab = "guesses";
    } else if (location.pathname.startsWith("/friends")) {
      tab = "friends";
    } else if (
      location.pathname.startsWith("/admin") ||
      location.pathname.startsWith("/follow")
    ) {
      tab = "you";
    } else if (isUpcomingPath(location.pathname)) {
      tab = "upcoming";
    }
    setFlickerTab(tab);
    setFlickerKey((k) => k + 1);
    setAccountOpen(false);
    setAccountFocus("first");
  }, [location.pathname]);

  function accountTrigger() {
    return isDesktop ? accountTriggerRef.current : youTriggerRef.current;
  }

  function closeAccount({ restoreFocus = false }: { restoreFocus?: boolean } = {}) {
    setAccountOpen(false);
    setAccountFocus("first");
    if (restoreFocus) accountTrigger()?.focus();
  }

  function openAccount(focus: "first" | "last" = "first") {
    setAccountFocus(focus);
    setAccountOpen(true);
  }

  useEffect(() => {
    if (!accountOpen) return;

    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (
        accountPanelRef.current?.contains(target) ||
        accountTriggerRef.current?.contains(target) ||
        youPanelRef.current?.contains(target) ||
        youTriggerRef.current?.contains(target)
      ) {
        return;
      }
      const backdrop =
        target instanceof Element &&
        Boolean(target.closest("[data-account-backdrop]"));
      closeAccount({ restoreFocus: backdrop });
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeAccount({ restoreFocus: true });
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [accountOpen, isDesktop]);

  function navigateToTop(to: string) {
    if (location.pathname === to) {
      window.scrollTo(0, 0);
      return;
    }
    // No restore state — useLayoutEffect scrolls after the route commits.
    navigate(to);
  }

  function goUpcoming() {
    setAccountOpen(false);
    // Skip exitTheater restore — nav means top of Upcoming.
    navigateToTop("/");
  }

  function goGuesses() {
    setAccountOpen(false);
    navigateToTop("/guesses");
  }

  function goFriends() {
    setAccountOpen(false);
    navigateToTop("/friends");
  }

  function toggleAccount() {
    if (!signedIn) {
      openRestoreAccess();
      return;
    }
    if (accountOpen) closeAccount();
    else openAccount();
  }

  function handleAccountLogout() {
    logout();
    closeAccount();
    queueMicrotask(() => {
      if (isDesktop) restoreButtonRef.current?.focus();
      else youTriggerRef.current?.focus();
    });
  }

  return (
    <div
      className={`min-h-screen overflow-x-hidden overscroll-x-none bg-cinema-950 text-stone-100 flex flex-col selection:bg-cinema-500 selection:text-white ${styles.layout}`}
    >
      <header className={styles.topRail} data-top-rail>
        <button
          type="button"
          className={styles.brandButton}
          onClick={goUpcoming}
          aria-label="Box Office Guesser home"
        >
          <BrandMark className="size-10 shrink-0 md:size-11" />
          <span className={styles.wordmark}>Box Office Guesser</span>
        </button>

        {isDesktop ? (
          <nav className={styles.desktopNav} aria-label="Primary">
            <button
              type="button"
              onClick={goUpcoming}
              className={`${styles.navLink} ${
                location.pathname === "/" ? styles.navLinkActive : ""
              }`}
              aria-current={location.pathname === "/" ? "page" : undefined}
            >
              Upcoming
            </button>
            <button
              type="button"
              onClick={goGuesses}
              className={`${styles.navLink} ${
                guessesActive ? styles.navLinkActive : ""
              }`}
              aria-current={guessesActive ? "page" : undefined}
            >
              Guesses
            </button>
            <button
              type="button"
              onClick={goFriends}
              className={`${styles.navLink} ${
                friendsActive ? styles.navLinkActive : ""
              }`}
              aria-current={friendsActive ? "page" : undefined}
            >
              Friends
              {signedIn && followingLoaded ? (
                <span className="ml-1 tabular-nums text-stone-500">
                  {followingCount}
                </span>
              ) : null}
            </button>
          </nav>
        ) : null}

        <div className={styles.accountCluster}>
          {sessionStatus === "booting" ? (
            <div className={styles.sessionPill} role="status" aria-live="polite">
              <Loader2 size={14} className="animate-spin" aria-hidden />
              <span className="hidden sm:inline">Reconnecting…</span>
            </div>
          ) : null}

          {isDesktop && sessionStatus !== "booting" && signedIn && user ? (
            <div className={styles.accountMenu}>
              <button
                ref={accountTriggerRef}
                type="button"
                className={`${styles.accountTrigger} ${
                  accountOpen ? styles.accountTriggerOpen : ""
                }`}
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                aria-controls={accountMenuId}
                onClick={toggleAccount}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    openAccount("first");
                  } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    openAccount("last");
                  }
                }}
              >
                <UserRound size={15} aria-hidden />
                <span className={styles.accountName}>{user.name}</span>
                <ChevronDown
                  size={14}
                  strokeWidth={2}
                  className={styles.accountChevron}
                  aria-hidden
                />
              </button>
              {accountOpen ? (
                <AccountMenu
                  user={user}
                  variant="desktop"
                  menuId={accountMenuId}
                  panelRef={accountPanelRef}
                  showAdmin={canAccessAdmin(user)}
                  initialFocus={accountFocus}
                  onClose={closeAccount}
                  onInvite={() => {
                    closeAccount();
                    setInviteOpen(true);
                  }}
                  onAdmin={() => {
                    closeAccount();
                    navigateToTop("/admin");
                  }}
                  onLogout={handleAccountLogout}
                />
              ) : null}
            </div>
          ) : null}

          {isDesktop && sessionStatus !== "booting" && !signedIn ? (
            <button
              ref={restoreButtonRef}
              type="button"
              onClick={() => openRestoreAccess()}
              className={styles.restoreButton}
            >
              Restore Access
            </button>
          ) : null}
        </div>
      </header>

      {restoreAccessOpen && (
        <RecoverAccount
          message={sessionMessage}
          onClose={closeRestoreAccess}
        />
      )}

      {inviteOpen && signedIn && (
        <InviteDialog onClose={() => setInviteOpen(false)} />
      )}

      <main className={styles.main}>{children}</main>

      {!isDesktop && accountOpen && signedIn && user ? (
        <AccountMenu
          user={user}
          variant="sheet"
          menuId={accountMenuId}
          panelRef={youPanelRef}
          showAdmin={canAccessAdmin(user)}
          onClose={closeAccount}
          onInvite={() => {
            closeAccount();
            setInviteOpen(true);
          }}
          onAdmin={() => {
            closeAccount();
            navigateToTop("/admin");
          }}
          onLogout={handleAccountLogout}
        />
      ) : null}

      {!isDesktop ? (
        <nav
          className={styles.bottomBar}
          aria-label="Primary"
          data-bottom-nav
        >
          <button
            type="button"
            className={`${styles.bottomItem} ${
              upcomingActive ? styles.bottomItemActive : ""
            }`}
            onClick={goUpcoming}
            aria-current={upcomingActive ? "page" : undefined}
          >
            <span className={styles.bottomIconWrap}>
              <Clapperboard size={20} strokeWidth={1.75} aria-hidden />
              {upcomingActive ? (
                <span
                  key={`upcoming-${flickerKey}`}
                  className={`${styles.bulb} ${
                    flickerTab === "upcoming" ? styles.bulbFlicker : ""
                  }`}
                  aria-hidden
                />
              ) : null}
            </span>
            <span className={styles.bottomLabel}>Upcoming</span>
          </button>

          <button
            type="button"
            className={`${styles.bottomItem} ${
              guessesActive ? styles.bottomItemActive : ""
            }`}
            onClick={goGuesses}
            aria-current={guessesActive ? "page" : undefined}
          >
            <span className={styles.bottomIconWrap}>
              <Target size={20} strokeWidth={1.75} aria-hidden />
              {guessesActive ? (
                <span
                  key={`guesses-${flickerKey}`}
                  className={`${styles.bulb} ${
                    flickerTab === "guesses" ? styles.bulbFlicker : ""
                  }`}
                  aria-hidden
                />
              ) : null}
            </span>
            <span className={styles.bottomLabel}>Guesses</span>
          </button>

          <button
            type="button"
            className={`${styles.bottomItem} ${
              friendsActive ? styles.bottomItemActive : ""
            }`}
            onClick={goFriends}
            aria-current={friendsActive ? "page" : undefined}
          >
            <span className={styles.bottomIconWrap}>
              <Users size={20} strokeWidth={1.75} aria-hidden />
              {friendsActive ? (
                <span
                  key={`friends-${flickerKey}`}
                  className={`${styles.bulb} ${
                    flickerTab === "friends" ? styles.bulbFlicker : ""
                  }`}
                  aria-hidden
                />
              ) : null}
            </span>
            <span className={styles.bottomLabel}>Friends</span>
          </button>

          <div>
            <button
              ref={youTriggerRef}
              type="button"
              className={`${styles.bottomItem} w-full ${
                youActive ? styles.bottomItemActive : ""
              }`}
              onClick={toggleAccount}
              aria-haspopup={signedIn ? "dialog" : undefined}
              aria-expanded={signedIn ? accountOpen : undefined}
              aria-controls={signedIn ? accountMenuId : undefined}
            >
              <span className={styles.bottomIconWrap}>
                <UserRound size={20} strokeWidth={1.75} aria-hidden />
                {youActive ? (
                  <span
                    key={`you-${flickerKey}`}
                    className={`${styles.bulb} ${
                      flickerTab === "you" ? styles.bulbFlicker : ""
                    }`}
                    aria-hidden
                  />
                ) : null}
              </span>
              <span className={styles.bottomLabel}>
                {signedIn ? "You" : "Sign in"}
              </span>
            </button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}

import { lazy, Suspense, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import Community, { type CommunityPanel } from "./Community";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ExternalLink,
  Dumbbell,
  GraduationCap,
  CalendarPlus,
  BookOpen,
  Check,
  ChevronDown,
  Clock3,
  Compass,
  CookingPot,
  Heart,
  History,
  LocateFixed,
  ListChecks,
  LogIn,
  LogOut,
  MapPin,
  Palette,
  Phone,
  Play,
  Menu as MenuIcon,
  RefreshCw,
  Search,
  ShoppingBasket,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  UtensilsCrossed,
  UserRound,
  Users,
  Video,
  Wallet,
  X,
} from "lucide-react";
import {
  getRecipeVideo,
  getStaticRecipe,
  recommendFromCatalog,
  staticCategories,
  staticMenus,
  staticSituations,
  type Menu,
  type Recipe,
  type RecipeVideo,
} from "./catalog";
import { AdSlot } from "./AdSlot";
import {
  getSocialAuthClient,
  isSocialProviderEnabled,
  socialAuthConfigured,
  socialProviders,
  type SocialProvider,
} from "./auth";
import { SchoolMeals, TrainingMeals } from "./MealTools";
import {
  getPlaceDetails as getOsmPlaceDetails,
  geocodeAddress,
  searchNearbyPlaces,
  type OSMPlace,
  type OSMPlaceType,
} from "./places";
import { readLocalState, writeLocalState } from "./data/local-database";
import { readUserAppData, writeUserAppData } from "./cloud-sync";
type Place = OSMPlace;
function mapDestinationLinks(
  place: Place,
  origin?: { lat: number; lng: number; address?: string },
) {
  const searchText = [place.name, place.address].filter(Boolean).join(" ");
  const encodedSearch = encodeURIComponent(searchText);
  const coordinates =
    place.lat !== undefined && place.lng !== undefined
      ? `${place.lat},${place.lng}`
      : "";
  const naver = new URL(
    `https://map.naver.com/p/search/${encodedSearch}`,
  );
  const destinationSegment = coordinates
    ? `${encodeURIComponent(place.name)},${coordinates}`
    : encodeURIComponent(searchText);
  const originSegment = origin
    ? `${encodeURIComponent(origin.address || "내 위치")},${origin.lat},${origin.lng}`
    : "";
  const kakao = new URL(
    coordinates
      ? originSegment
        ? `https://map.kakao.com/link/from/${originSegment}/to/${destinationSegment}`
        : `https://map.kakao.com/link/to/${destinationSegment}`
      : `https://map.kakao.com/link/search/${encodedSearch}`,
  );
  const google = new URL("https://www.google.com/maps/dir/");
  google.searchParams.set("api", "1");
  google.searchParams.set("destination", coordinates || searchText);
  if (origin) google.searchParams.set("origin", `${origin.lat},${origin.lng}`);
  return { naver: naver.toString(), kakao: kakao.toString(), google: google.toString() };
}
type AppTheme = "peach" | "cream" | "sage" | "dark";
const APP_THEMES: Array<{
  id: AppTheme;
  name: string;
  description: string;
  swatch: string;
}> = [
  {
    id: "peach",
    name: "복숭아 글라스",
    description: "따뜻한 살구빛 유리",
    swatch: "linear-gradient(135deg, #ffe5d6, #ed9578)",
  },
  {
    id: "cream",
    name: "밀크 크림",
    description: "차분한 바닐라와 우드",
    swatch: "linear-gradient(135deg, #fffdf4, #d7c4a9)",
  },
  {
    id: "sage",
    name: "세이지 가든",
    description: "편안한 잎사귀 초록",
    swatch: "linear-gradient(135deg, #eef5ee, #88a890)",
  },
  {
    id: "dark",
    name: "잉크 나이트",
    description: "눈이 편안한 어두운 화면",
    swatch: "linear-gradient(135deg, #41454f, #15171d)",
  },
];
const OSMMap = lazy(() => import("./OSMMap"));
type Filters = {
  category: string;
  situation: string;
  noSpicy: boolean;
  maxSpice: string;
  noMeat: boolean;
  maxPrice: string;
  maxMinutes: string;
};

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function dateFromKey(value: string) {
  return new Date(`${value}T12:00:00`);
}
function weekFor(value: string) {
  const selected = dateFromKey(value);
  const mondayOffset = (selected.getDay() + 6) % 7;
  selected.setDate(selected.getDate() - mondayOffset);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(selected);
    day.setDate(selected.getDate() + index);
    return dateKey(day);
  });
}
function dateLabel(value: string, options: Intl.DateTimeFormatOptions = {}) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    ...options,
  }).format(dateFromKey(value));
}
function objectParticle(value: string) {
  const last = value.charCodeAt(value.length - 1);
  const hasFinalConsonant =
    last >= 0xac00 && last <= 0xd7a3 && (last - 0xac00) % 28 !== 0;
  return hasFinalConsonant ? "을" : "를";
}
function weekdayLabel(value: string) {
  return new Intl.DateTimeFormat("ko-KR", { weekday: "short" }).format(
    dateFromKey(value),
  );
}
function weekRangeLabel(start: string, end: string) {
  const first = dateFromKey(start);
  const last = dateFromKey(end);
  const firstDate = `${first.getFullYear()}년 ${first.getMonth() + 1}월 ${first.getDate()}일`;
  const lastDate =
    first.getFullYear() === last.getFullYear()
      ? first.getMonth() === last.getMonth()
        ? `${last.getDate()}일`
        : `${last.getMonth() + 1}월 ${last.getDate()}일`
      : `${last.getFullYear()}년 ${last.getMonth() + 1}월 ${last.getDate()}일`;
  return `${firstDate} – ${lastDate}`;
}
type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };

const defaultFilters: Filters = {
  category: "전체",
  situation: "",
  noSpicy: false,
  maxSpice: "10",
  noMeat: false,
  maxPrice: "",
  maxMinutes: "",
};
const spiceBenchmarks = [
  "순한 향신료 정도", "살짝 칼칼한 정도", "진라면 순한맛 정도",
  "진라면 매운맛 정도", "신라면보다 덜 매운 정도", "신라면보다 조금 덜 매운 정도",
  "신라면 정도", "불닭볶음면보다 덜 매운 정도", "불닭볶음면 정도", "아주 강한 매운맛",
];
function menuSpiceLevel(spicy: number) {
  return [1, 3, 7, 9][Math.max(0, Math.min(3, spicy))];
}
const quickPresets: { label: string; filters: Partial<Filters> }[] = [
  { label: "완전 랜덤", filters: {} },
  { label: "10분 컷", filters: { maxMinutes: "10" } },
  { label: "가볍게", filters: { category: "샐러드·건강식", maxMinutes: "20" } },
  { label: "가족과", filters: { situation: "가족 식사", maxPrice: "50000" } },
];
const priceOptions = [5000, 10000, 15000, 20000, 30000, 50000, 70000, 100000];
const timeOptions = [10, 20, 30, 60];
function coerceStoredValue<T>(parsed: unknown, fallback: T): T {
  if (Array.isArray(fallback))
    return (
      Array.isArray(parsed)
        ? parsed.filter((item) => typeof item === "string")
        : fallback
    ) as T;
  if (fallback !== null && typeof fallback === "object")
    return (
      parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
        ? { ...fallback, ...parsed }
        : fallback
    ) as T;
  return (typeof parsed === typeof fallback ? parsed : fallback) as T;
}
function readStore<T>(key: string, fallback: T, session = false): T {
  try {
    const raw = (session ? sessionStorage : localStorage).getItem(key);
    if (!raw) return fallback;
    return coerceStoredValue(JSON.parse(raw) as unknown, fallback);
  } catch {
    return fallback;
  }
}
function useStored<T>(key: string, fallback: T, session = false) {
  const [value, setValue] = useState<T>(() =>
    readStore(key, fallback, session),
  );
  const [storageReady, setStorageReady] = useState(session);
  useEffect(() => {
    if (session) {
      setStorageReady(true);
      return;
    }
    let active = true;
    void readLocalState<unknown>(key)
      .then((savedValue) => {
        if (!active) return;
        let localValueExists = false;
        try {
          localValueExists = localStorage.getItem(key) !== null;
        } catch {
          /* IndexedDB remains available when local storage is disabled. */
        }
        if (!localValueExists && savedValue !== undefined) {
          const restored = coerceStoredValue(savedValue, fallback);
          setValue(restored);
          try {
            localStorage.setItem(key, JSON.stringify(restored));
          } catch {
            /* Keep the IndexedDB copy when local storage is unavailable. */
          }
        }
        setStorageReady(true);
      })
      .catch(() => {
        if (active) setStorageReady(true);
      });
    return () => {
      active = false;
    };
  }, [key, session]);
  useEffect(() => {
    if (!storageReady) return;
    try {
      (session ? sessionStorage : localStorage).setItem(
        key,
        JSON.stringify(value),
      );
    } catch {
      /* private mode */
    }
    if (!session) void writeLocalState(key, value).catch(() => {});
  }, [key, value, session, storageReady]);
  return [value, setValue] as const;
}
async function request<T>(url: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error("서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
  let payload: ApiResult<T>;
  try {
    payload = (await response.json()) as ApiResult<T>;
  } catch {
    throw new Error("서버 응답을 읽지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
  if (!payload.ok) throw new Error(payload.error.message);
  return payload.data;
}
const won = (value: number) => `${value.toLocaleString("ko-KR")}원`;
function amount(value: number) {
  return Number.isInteger(value)
    ? String(value)
    : Number(value.toFixed(2)).toString();
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function mergeStrings(current: string[], incoming: unknown) {
  const remote = Array.isArray(incoming)
    ? incoming.filter((item): item is string => typeof item === "string")
    : [];
  return [...new Set([...remote, ...current])];
}
function mergeDateLists(
  current: Record<string, string[]>,
  incoming: unknown,
) {
  const remote = isRecord(incoming) ? incoming : {};
  const merged = { ...current };
  for (const [date, ids] of Object.entries(remote)) {
    if (!Array.isArray(ids)) continue;
    merged[date] = mergeStrings(current[date] ?? [], ids);
  }
  return merged;
}
function mergeBooleanMap(
  current: Record<string, boolean>,
  incoming: unknown,
) {
  const remote = isRecord(incoming) ? incoming : {};
  const safeRemote = Object.fromEntries(
    Object.entries(remote).filter((entry): entry is [string, boolean] =>
      typeof entry[1] === "boolean",
    ),
  );
  return { ...safeRemote, ...current };
}

function Modal({
  title,
  children,
  onClose,
  wide = false,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
  className?: string;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useLayoutEffect(() => {
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousBodyOverflow = document.body.style.overflow;
    const dialog = modalRef.current;
    if (dialog && previous && !dialog.contains(previous)) {
      const trigger = previous.getBoundingClientRect();
      const panel = dialog.getBoundingClientRect();
      const x = Math.max(0, Math.min(100, ((trigger.left + trigger.width / 2 - panel.left) / panel.width) * 100));
      const y = Math.max(0, Math.min(100, ((trigger.top + trigger.height / 2 - panel.top) / panel.height) * 100));
      dialog.style.setProperty("--dialog-origin-x", `${x}%`);
      dialog.style.setProperty("--dialog-origin-y", `${y}%`);
    }
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
      if (event.key !== "Tab" || !modalRef.current) return;
      const items = Array.from(
        modalRef.current.querySelectorAll<HTMLElement>(
          "button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], summary",
        ),
      );
      if (!items.length) return;
      const first = items[0],
        last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousBodyOverflow;
      previous?.focus();
    };
  }, []);
  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        ref={modalRef}
        className={`modal ${wide ? "modal-wide" : ""} ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="modal-header">
          <div>
            <span className="eyebrow">잇픽 가이드</span>
            <h2>{title}</h2>
          </div>
          <button
            ref={closeRef}
            className="icon-button"
            onClick={onClose}
            aria-label="닫기"
          >
            <X size={20} />
          </button>
        </header>
        {children}
      </section>
    </div>,
    document.body,
  );
}

type AppSelectOption = { value: string; label: string };

function AppSelect({
  value,
  options,
  onChange,
  ariaLabel,
  className = "",
}: {
  value: string;
  options: AppSelectOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
}) {
  const id = `hanipick-select-${useId().replace(/:/g, "")}`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const typeAhead = useRef("");
  const typeAheadTimer = useRef<number | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState<"top" | "bottom">("bottom");
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const selected = options[selectedIndex];

  const openMenu = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect || !options.length) return;
    const maxHeight = Math.min(320, Math.max(150, window.innerHeight - 32));
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const placeBelow =
      below >= Math.min(230, maxHeight) || below >= above;
    const room = Math.max(120, placeBelow ? below : above);
    const width = Math.min(rect.width, window.innerWidth - 24);
    const left = Math.max(
      12,
      Math.min(rect.left, window.innerWidth - width - 12),
    );
    setPlacement(placeBelow ? "bottom" : "top");
    setMenuStyle({
      left,
      width,
      maxHeight: Math.min(maxHeight, room),
      ...(placeBelow
        ? { top: rect.bottom + 7 }
        : { bottom: window.innerHeight - rect.top + 7 }),
    });
    setActiveIndex(selectedIndex);
    setOpen(true);
  };

  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        (triggerRef.current?.contains(target) || menuRef.current?.contains(target))
      ) return;
      setOpen(false);
    };
    const onScroll = (event: Event) => {
      if (
        event.target instanceof Node &&
        menuRef.current?.contains(event.target)
      ) return;
      setOpen(false);
    };
    const onResize = () => setOpen(false);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openMenu();
      } else {
        setActiveIndex((index) =>
          (index + (event.key === "ArrowDown" ? 1 : -1) + options.length) %
          options.length,
        );
      }
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      if (!open) return;
      event.preventDefault();
      setActiveIndex(event.key === "Home" ? 0 : options.length - 1);
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) choose(activeIndex);
      else openMenu();
      return;
    }
    if (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      typeAhead.current += event.key.toLocaleLowerCase("ko-KR");
      window.clearTimeout(typeAheadTimer.current);
      typeAheadTimer.current = window.setTimeout(() => {
        typeAhead.current = "";
      }, 700);
      const matchIndex = options.findIndex((option) =>
        option.label.toLocaleLowerCase("ko-KR").startsWith(typeAhead.current),
      );
      if (matchIndex >= 0) {
        if (open) setActiveIndex(matchIndex);
        else choose(matchIndex);
      }
    }
  };

  return (
    <div className={`app-select ${className}`} data-open={open || undefined}>
      <button
        ref={triggerRef}
        type="button"
        className="app-select-trigger"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-listbox`}
        aria-activedescendant={open ? `${id}-option-${activeIndex}` : undefined}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
      >
        <span>{selected?.label ?? "선택해 주세요"}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          id={`${id}-listbox`}
          role="listbox"
          aria-label={`${ariaLabel} 선택`}
          className="app-select-menu"
          data-placement={placement}
          style={menuStyle}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isActive = index === activeIndex;
            return (
              <div
                key={option.value}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={isSelected}
                className={`app-select-option${isSelected ? " is-selected" : ""}${isActive ? " is-active" : ""}`}
                onPointerMove={() => setActiveIndex(index)}
                onClick={() => choose(index)}
              >
                <span>{option.label}</span>
                {isSelected && <Check size={15} aria-hidden="true" />}
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </div>
  );
}

function RecipeVideoCard({
  menu,
  video,
  featured = false,
}: {
  menu: Menu;
  video: RecipeVideo | null;
  featured?: boolean;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  useEffect(() => setIsPlaying(false), [video?.embedUrl]);
  const searchQuery =
    menu.category === "편의점"
      ? `${menu.name} 먹는 방법 후기`
      : `${menu.name} 레시피 만드는 법`;
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(searchQuery)}`;
  const videoId = video?.embedUrl.match(/\/embed\/([^?]+)/)?.[1];
  return (
    <aside
      className={`cooking-video-card ${featured ? "recipe-video-featured" : ""}`}
      aria-label={`${menu.name} 만드는 영상`}
    >
      <div className="cooking-video-heading">
        <span className="cooking-video-icon">
          <Video size={18} />
        </span>
        <div>
          <strong>
            {video ? "요리 영상을 바로 재생해요" : "관련 영상 찾아보기"}
          </strong>
          <small>
            {video ? `${menu.name} 조리 영상` : "메뉴명으로 YouTube 검색"}
          </small>
        </div>
        {video && <span className="video-source-badge">출처 확인</span>}
      </div>
      {video ? (
        <>
          <div className="cooking-video-frame">
            {videoId && !isPlaying ? (
              <button
                className="video-preview"
                type="button"
                onClick={() => setIsPlaying(true)}
                aria-label={`${video.title} 영상 재생`}
              >
                <img
                  src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
                  alt=""
                  loading={featured ? "eager" : "lazy"}
                  decoding="async"
                />
                <span className="video-play-button" aria-hidden="true">
                  <Play size={25} fill="currentColor" />
                </span>
                <span className="video-preview-label">눌러서 영상 보기</span>
              </button>
            ) : (
              <iframe
                src={`${video.embedUrl}?playsinline=1&rel=0&autoplay=1`}
                title={`${video.title} · ${video.channel ?? video.platform}`}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            )}
          </div>
          <a
            className="cooking-video-source"
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="cooking-video-attribution-copy">
              <strong>{video.title}</strong>
              <small>
                영상 출처{video.channel ? ` · ${video.channel}` : ""} · {video.platform}
              </small>
            </span>
            <ExternalLink size={15} />
          </a>
          <p className="cooking-video-note">
            {video.note ??
              "영상의 재료와 분량은 앱 레시피와 다를 수 있어요. 장보기 목록을 기준으로 만들어 주세요."}
          </p>
        </>
      ) : (
        <div className="cooking-video-search-row">
          <a
            className="cooking-video-search"
            href={searchUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            YouTube에서 {menu.name} 영상 보기
            <ExternalLink size={15} />
          </a>
          <small>메뉴명 기준으로 검색 결과를 엽니다.</small>
        </div>
      )}
    </aside>
  );
}

function RecipeModal({
  menu,
  onClose,
  shopping,
  setShopping,
}: {
  menu: Menu;
  onClose: () => void;
  shopping: Record<string, boolean>;
  setShopping: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [recipeVideo, setRecipeVideo] = useState<RecipeVideo | null>(() =>
    getRecipeVideo(menu.id),
  );
  const [servings, setServings] = useState(2);
  const [cookingMode, setCookingMode] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [recipeTab, setRecipeTab] = useState<"overview" | "ingredients" | "steps" | "video">("overview");
  useEffect(() => {
    let active = true;
    setRecipeVideo(getRecipeVideo(menu.id));
    request<{ recipe: Recipe | null; video?: RecipeVideo | null }>(
      `/api/recipes/${menu.id}`,
    )
      .then(async (data) => {
        if (!active) return;
        const availableRecipe = data.recipe ?? (await getStaticRecipe(menu.id));
        if (!active) return;
        setRecipeVideo(data.video ?? getRecipeVideo(menu.id));
        setRecipe(availableRecipe);
        setServings(availableRecipe?.servings ?? 2);
        setCurrentStep(0);
        setRecipeTab("overview");
        setLoading(false);
      })
      .catch(async () => {
        if (!active) return;
        const availableRecipe = await getStaticRecipe(menu.id);
        if (!active) return;
        setRecipeVideo(getRecipeVideo(menu.id));
        setRecipe(availableRecipe);
        setServings(availableRecipe?.servings ?? 2);
        setCurrentStep(0);
        setRecipeTab("overview");
        setError("");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [menu.id]);
  return (
    <Modal
      title={`${menu.name} ${recipe?.kind === "assembly" ? "조합 가이드" : "레시피"}`}
      onClose={onClose}
      wide
      className="recipe-modal"
    >
      {loading ? (
        <div className="modal-body status-block">
          <span className="spinner" />
          레시피를 불러오는 중이에요
        </div>
      ) : error ? (
        <div className="modal-body status-block">
          <p>{error}</p>
          <button className="text-button" onClick={onClose}>
            닫기
          </button>
        </div>
      ) : !recipe ? (
        <div className="modal-body status-block">
          <BookOpen size={32} />
          <h3>아직 레시피를 준비 중이에요</h3>
          <p>다른 메뉴를 뽑아 보거나 주변 음식점을 찾아보세요.</p>
        </div>
      ) : (
        <div className={`recipe-content ${cookingMode ? "is-cooking" : ""}`}>
          <div className="recipe-hero">
            <img
              className="recipe-hero-image"
              src={menu.image}
              alt={`${menu.name} 완성 사진`}
              decoding="async"
              fetchPriority="high"
            />
            <div className="recipe-hero-shade" aria-hidden="true" />
            <div className="recipe-hero-copy">
              <span className="recipe-hero-kicker">
                {recipe.kind === "assembly"
                  ? "간편 조합 가이드"
                  : `${menu.category} · 집에서 만드는 버전`}
              </span>
              <p>{menu.description}</p>
            </div>
            <div className="recipe-hero-facts" aria-label="예상 조리 정보">
              <span>
                <Clock3 size={17} aria-hidden="true" />
                <span><strong>{menu.minutes}분</strong><small>예상 시간</small></span>
              </span>
              <span>
                <Sparkles size={17} aria-hidden="true" />
                <span><strong>{recipe.difficulty}</strong><small>난이도</small></span>
              </span>
              <span>
                <UtensilsCrossed size={17} aria-hidden="true" />
                <span><strong>{servings}인분</strong><small>기본 분량</small></span>
              </span>
            </div>
          </div>
          <div className="recipe-toolbar">
            <p>
              {recipe.kind === "assembly"
                ? "제품별 조리 방법과 알레르기 표기를 먼저 확인해 주세요."
                : "재료를 확인하고 한 단계씩 따라 해 보세요."}
            </p>
            <button
              className={`cooking-mode-toggle ${cookingMode ? "is-active" : ""}`}
              onClick={() => {
                setCookingMode((active) => !active);
                setCurrentStep(0);
              }}
              aria-pressed={cookingMode}
            >
              <CookingPot size={17} />
              {cookingMode ? "전체 순서 보기" : "요리 모드"}
            </button>
          </div>
          {!cookingMode && (
            <div className="recipe-section-tabs" role="tablist" aria-label="레시피 보기">
              {([
                ["overview", "한눈에"],
                ["ingredients", "재료"],
                ["steps", recipe.kind === "assembly" ? "조합 순서" : "만드는 순서"],
                ["video", "영상"],
              ] as const).map(([tab, label]) => (
                <button
                  key={tab}
                  id={`recipe-tab-${tab}`}
                  type="button"
                  role="tab"
                  aria-selected={recipeTab === tab}
                  aria-controls="recipe-tab-panel"
                  className={recipeTab === tab ? "is-active" : ""}
                  onClick={() => setRecipeTab(tab)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {(cookingMode || recipeTab === "overview") && <div className="recipe-guidance-grid">
            <section className="recipe-guidance-card">
              <div className="guidance-title">
                <ListChecks size={18} />
                <h3>요리 전에 준비해요</h3>
              </div>
              <ul>
                {(recipe.prepNotes?.length
                  ? recipe.prepNotes
                  : ["재료를 분량대로 준비하고 순서를 먼저 읽어 주세요."]
                ).map((note, index) => (
                  <li key={index}>{note}</li>
                ))}
              </ul>
              {recipe.equipment?.length > 0 && (
                <div className="equipment-row" aria-label="필요한 도구">
                  {recipe.equipment.map((tool) => (
                    <span key={tool}>{tool}</span>
                  ))}
                </div>
              )}
            </section>
            <section className="recipe-guidance-card finish-guidance">
              <div className="guidance-title">
                <Check size={18} />
                <h3>완성 확인</h3>
              </div>
              <p>
                {recipe.finishCue ??
                  "재료가 충분히 익었는지 확인하고, 간은 마지막에 조금씩 맞춰요."}
              </p>
            </section>
          </div>}
          {cookingMode ? (
            <section
              className="cooking-mode"
              aria-label={`${menu.name} 요리 모드`}
            >
              <div className="cooking-mode-main" aria-live="polite">
                <div className="cooking-mode-top">
                  <span className="eyebrow">
                    {recipe.kind === "assembly" ? "조합 순서" : "만드는 순서"}
                  </span>
                  <span>
                    {currentStep + 1} / {recipe.steps.length}
                  </span>
                </div>
                <div className="cooking-progress" aria-hidden="true">
                  <span
                    style={{
                      width: `${((currentStep + 1) / recipe.steps.length) * 100}%`,
                    }}
                  />
                </div>
                <div className="cooking-step" key={`${menu.id}-${currentStep}`}>
                  <span className="cooking-step-number">
                    {String(currentStep + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p>{recipe.steps[currentStep]}</p>
                    {recipe.stepHints?.[currentStep] && (
                      <small>{recipe.stepHints[currentStep]}</small>
                    )}
                  </div>
                </div>
                <div className="cooking-mode-actions">
                  <button
                    className="secondary-action"
                    onClick={() =>
                      setCurrentStep((step) => Math.max(0, step - 1))
                    }
                    disabled={currentStep === 0}
                  >
                    <ArrowLeft size={17} /> 이전
                  </button>
                  {currentStep < recipe.steps.length - 1 ? (
                    <button
                      className="spin-button"
                      onClick={() =>
                        setCurrentStep((step) =>
                          Math.min(recipe.steps.length - 1, step + 1),
                        )
                      }
                    >
                      다음 단계 <ArrowRight size={17} />
                    </button>
                  ) : (
                    <button
                      className="spin-button"
                      onClick={() => setCookingMode(false)}
                    >
                      <Check size={17} /> 다 만들었어요
                    </button>
                  )}
                </div>
              </div>
              <RecipeVideoCard menu={menu} video={recipeVideo} />
            </section>
          ) : (
            <>
              {recipeTab === "overview" && (
                <div id="recipe-tab-panel" role="tabpanel" aria-labelledby="recipe-tab-overview" className="recipe-tab-panel recipe-overview-panel">
                  <div className="recipe-overview-notes">
                    <div><span>준비</span><p>{recipe.prepNotes?.[0] ?? "재료와 도구를 먼저 준비해 주세요."}</p></div>
                    <div><span>완성 기준</span><p>{recipe.finishCue ?? "재료가 충분히 익었는지 확인하고 간을 마지막에 맞춰요."}</p></div>
                  </div>
                </div>
              )}
              {recipeTab === "video" && (
                <div id="recipe-tab-panel" role="tabpanel" aria-labelledby="recipe-tab-video" className="recipe-tab-panel recipe-video-panel">
                  <RecipeVideoCard menu={menu} video={recipeVideo} featured />
                </div>
              )}
              {recipeTab === "ingredients" && <div id="recipe-tab-panel" role="tabpanel" aria-labelledby="recipe-tab-ingredients" className="recipe-tab-panel recipe-columns">
                <section className="ingredients-panel">
                  <div className="section-line">
                    <div>
                      <span className="eyebrow">필요한 재료</span>
                      <h3>재료와 장보기</h3>
                    </div>
                    <ShoppingBasket size={20} />
                  </div>
                  <div className="servings-control">
                    <span>인분 조절</span>
                    <div>
                      <button
                        onClick={() => setServings(Math.max(1, servings - 1))}
                        disabled={servings <= 1}
                        aria-label="인분 줄이기"
                      >
                        −
                      </button>
                      <strong>{servings}인분</strong>
                      <button
                        onClick={() => setServings(Math.min(6, servings + 1))}
                        disabled={servings >= 6}
                        aria-label="인분 늘리기"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <p className="subtle">
                    필요한 재료를 준비했다면 체크해 주세요. 체크 상태는
                    저장됩니다.
                  </p>
                  <div className="ingredient-list">
                    {recipe.ingredients.map((item) => {
                      const key = `${menu.id}:${item.name}`;
                      return (
                        <label
                          className={`ingredient ${shopping[key] ? "checked" : ""}`}
                          key={key}
                        >
                          <input
                            type="checkbox"
                            checked={!!shopping[key]}
                            onChange={(e) =>
                              setShopping((prev) => ({
                                ...prev,
                                [key]: e.target.checked,
                              }))
                            }
                          />
                          <span className="check-square">
                            <Check size={13} />
                          </span>
                          <span>{item.name}</span>
                          <strong>
                            {amount(
                              (item.quantity * servings) / recipe.servings,
                            )}
                            {item.unit}
                          </strong>
                        </label>
                      );
                    })}
                  </div>
                </section>
              </div>}
              {recipeTab === "steps" && <div id="recipe-tab-panel" role="tabpanel" aria-labelledby="recipe-tab-steps" className="recipe-tab-panel recipe-columns">
                <section className="steps-panel">
                  <div className="section-line">
                    <div>
                      <span className="eyebrow">차근차근 따라 해요</span>
                      <h3>
                        {recipe.kind === "assembly"
                          ? "간편 조합 순서"
                          : "만드는 순서"}
                      </h3>
                    </div>
                    <BookOpen size={20} />
                  </div>
                  <ol className="steps">
                    {recipe.steps.map((step, i) => (
                      <li key={i}>
                        <span>{String(i + 1).padStart(2, "0")}</span>
                        <div>
                          <p>{step}</p>
                          {recipe.stepHints?.[i] && (
                            <small>{recipe.stepHints[i]}</small>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                  <div className="tip">
                    <span className="eyebrow">작은 팁</span>
                    <p>{recipe.tip}</p>
                  </div>
                  {recipe.safetyNotes?.length > 0 && (
                    <div className="recipe-safety">
                      <div className="guidance-title">
                        <ShieldCheck size={18} />
                        <h3>안전하게 만들어요</h3>
                      </div>
                      <ul>
                        {recipe.safetyNotes.map((note, index) => (
                          <li key={index}>{note}</li>
                        ))}
                      </ul>
                      <a
                        className="safety-source"
                        href="https://www.foodsafetykorea.go.kr/portal/board/board.do?menu_grp=MENU_NEW02&menu_no=4419"
                        target="_blank"
                        rel="noreferrer"
                      >
                        식품안전나라 조리·보관 안내
                      </a>
                    </div>
                  )}
                </section>
              </div>}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

function PlacesModal({
  menu,
  onClose,
  serverApiAvailable,
}: {
  menu: Menu;
  onClose: () => void;
  serverApiAvailable: boolean;
}) {
  const [type, setType] = useState<OSMPlaceType>(
    menu.category === "편의점" ? "convenience_store" : "restaurant",
  );
  const [mobilePlacesView, setMobilePlacesView] = useState<"map" | "results" | "detail">("map");
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState<{
    lat: number;
    lng: number;
    address?: string;
  } | null>(null);
  const [locationNote, setLocationNote] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [scope, setScope] = useState("");
  const [selected, setSelected] = useState<Place | null>(null);
  const [detail, setDetail] = useState<Place | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [error, setError] = useState("");
  const activeSearch = useRef(0);
  const activeDetail = useRef(0);
  const initialLocate = useRef(false);

  async function search(lat: number, lng: number, placeType = type) {
    const current = ++activeSearch.current;
    activeDetail.current += 1;
    setDetailLoading(false);
    setLoading(true);
    setError("");
    setPlaces([]);
    setSelected(null);
    setDetail(null);
    setMobilePlacesView("map");
    try {
      const menuQuery = placeType === "restaurant" ? menu.name : "";
      let results: Place[];
      let resultScope =
        "OpenStreetMap에 등록된 반경 약 1.8km 내 최대 35곳입니다. 공개 데이터가 누락되었거나 오래되었을 수 있으며 주변 장소 전체 목록이 아닙니다. 음식점의 메뉴 판매 여부와 현재 영업 여부는 확인되지 않습니다.";
      if (serverApiAvailable) {
        const params = new URLSearchParams({
          lat: String(lat),
          lng: String(lng),
          type: placeType,
        });
        if (menuQuery) params.set("menu", menuQuery);
        const data = await request<{ places: Place[]; scope: string }>(
          `/api/places?${params}`,
        );
        results = data.places;
        resultScope = data.scope;
      } else {
        results = await searchNearbyPlaces(lat, lng, placeType, menuQuery);
      }
      if (current === activeSearch.current) {
        setPlaces(results);
        setScope(resultScope);
      }
    } catch (e) {
      if (current === activeSearch.current) setError((e as Error).message);
    } finally {
      if (current === activeSearch.current) setLoading(false);
    }
  }

  function locate() {
    setError("");
    setLocationNote("");
    if (!navigator.geolocation) {
      setLocationNote(
        "이 브라우저는 위치 기능을 지원하지 않아요. 주소를 입력해 주세요.",
      );
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords: coordsAtUser }) => {
        const next = {
          lat: coordsAtUser.latitude,
          lng: coordsAtUser.longitude,
        };
        setLocation(next);
        setGeoLoading(false);
        setLocationNote(
          "선택한 위치 주변의 공개 지도 데이터를 불러왔어요. 지도 서비스에 좌표가 전달됩니다.",
        );
        void search(next.lat, next.lng);
      },
      () => {
        setGeoLoading(false);
        setLocationNote(
          "위치 권한을 사용할 수 없어요. 주소나 장소를 직접 입력해 주세요.",
        );
      },
      { enableHighAccuracy: false, timeout: 9000 },
    );
  }

  useEffect(() => {
    if (!initialLocate.current) {
      initialLocate.current = true;
      locate();
    }
  }, []); // 주변 찾기를 열면 위치 권한부터 요청합니다.

  async function addressSearch(event: React.FormEvent) {
    event.preventDefault();
    if (address.trim().length < 2) {
      setError("주소나 장소 이름을 2자 이상 입력해 주세요.");
      return;
    }
    setGeoLoading(true);
    setError("");
    setLocationNote("");
    try {
      const result = serverApiAvailable
        ? await request<{
            location: { lat: number; lng: number; address: string } | null;
            reason?: string;
          }>(`/api/geocode?address=${encodeURIComponent(address.trim())}`).then(
            (data) => data.location,
          )
        : await geocodeAddress(address.trim());
      if (!result) {
        setError(
          "입력한 장소를 찾지 못했어요. 조금 더 자세한 주소로 검색해 주세요.",
        );
        setPlaces([]);
        return;
      }
      setLocation(result);
      setLocationNote(`검색 기준: ${result.address}`);
      await search(result.lat, result.lng);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGeoLoading(false);
    }
  }

  async function selectPlace(place: Place) {
    const current = ++activeDetail.current;
    setMobilePlacesView("detail");
    setSelected(place);
    setDetail(null);
    setDetailLoading(true);
    setError("");
    try {
      const result = serverApiAvailable
        ? await request<{ place: Place }>(
            `/api/places/${encodeURIComponent(place.id)}`,
          ).then((data) => data.place)
        : await getOsmPlaceDetails(place.id);
      if (current === activeDetail.current) setDetail(result);
    } catch (e) {
      if (current === activeDetail.current) {
        setDetail(place);
        setError((e as Error).message);
      }
    } finally {
      if (current === activeDetail.current) setDetailLoading(false);
    }
  }

  const shownPlace = detail ?? selected;
  const mapLinks = shownPlace ? mapDestinationLinks(shownPlace, location ?? undefined) : null;
  return (
    <Modal title="주변에서 찾기" onClose={onClose} wide>
      <div className="places-content" data-mobile-view={mobilePlacesView}>
        <div className="places-intro">
          <div className="places-intro-feature">
            <img src={menu.image} alt="" aria-hidden="true" />
            <div>
              <span className="eyebrow">
                {type === "restaurant" ? "찾는 메뉴 · 음식점" : "주변 편의점"}
              </span>
              <p>
                {type === "restaurant"
                  ? `${menu.name} 주변 음식점이에요. 실제 메뉴 판매 여부는 매장에 확인해 주세요.`
                  : "현재 위치나 입력한 장소 주변의 편의점을 찾아요."}
              </p>
            </div>
          </div>
          <span className="places-source-chip">
            <MapPin size={15} aria-hidden="true" /> OpenStreetMap
          </span>
        </div>
        <div className="place-tools">
          <div className="place-type" role="group" aria-label="장소 종류">
            <button
              className={type === "restaurant" ? "active" : ""}
              aria-pressed={type === "restaurant"}
              onClick={() => {
                setType("restaurant");
                if (location)
                  void search(location.lat, location.lng, "restaurant");
              }}
            >
              음식점
            </button>
            <button
              className={type === "convenience_store" ? "active" : ""}
              aria-pressed={type === "convenience_store"}
              onClick={() => {
                setType("convenience_store");
                if (location)
                  void search(location.lat, location.lng, "convenience_store");
              }}
            >
              편의점
            </button>
          </div>
          <button
            className="locate-button"
            onClick={locate}
            disabled={geoLoading || loading}
          >
            <LocateFixed size={17} /> 내 위치 사용
          </button>
        </div>
        <form className="address-form" onSubmit={addressSearch}>
          <label htmlFor="address">주소나 장소로 찾기</label>
          <div>
            <Search size={18} />
            <input
              id="address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="예: 서울시청, 서울 중구 세종대로 110"
              autoComplete="street-address"
            />
            <button disabled={geoLoading || loading} type="submit">
              검색
            </button>
          </div>
        </form>
        {locationNote && (
          <p className="inline-note" role="status">
            {locationNote}
          </p>
        )}
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
        {(geoLoading || loading) && (
          <div className="map-loading" role="status">
            <span className="spinner" />
            {geoLoading
              ? "위치나 주소를 확인하고 있어요"
              : "주변 장소를 찾고 있어요"}
          </div>
        )}
        {!loading && location && (
          <>
          <div className="place-mobile-tabs" role="tablist" aria-label="주변 장소 보기">
            <button id="places-tab-map" role="tab" aria-selected={mobilePlacesView === "map"} aria-controls="places-panel" className={mobilePlacesView === "map" ? "is-active" : ""} onClick={() => setMobilePlacesView("map")}>
              <MapPin size={16} /> 지도
            </button>
            <button id="places-tab-results" role="tab" aria-selected={mobilePlacesView === "results"} aria-controls="places-panel" className={mobilePlacesView === "results" ? "is-active" : ""} onClick={() => setMobilePlacesView("results")}>
              <ListChecks size={16} /> 결과 {places.length > 0 && <span>{places.length}</span>}
            </button>
            {selected && (
              <button id="places-tab-detail" role="tab" aria-selected={mobilePlacesView === "detail"} aria-controls="places-detail-panel" className={mobilePlacesView === "detail" ? "is-active" : ""} onClick={() => setMobilePlacesView("detail")}>
                <MapPin size={16} /> 상세
              </button>
            )}
          </div>
          <div className="places-grid" id="places-panel" role="tabpanel" aria-labelledby={`places-tab-${mobilePlacesView === "detail" ? "detail" : mobilePlacesView}`} data-mobile-view={mobilePlacesView}>
            <Suspense
              fallback={
                <div className="map-wrap map-loading" role="status">
                  지도를 준비하고 있어요...
                </div>
              }
            >
              <OSMMap
                center={location}
                places={places}
                selectedId={selected?.id}
                onSelect={selectPlace}
              />
            </Suspense>
            <div
              className="place-list"
              aria-label="장소 검색 결과"
              aria-live="polite"
            >
              {places.map((place, index) => (
                <button
                  key={place.id}
                  className={`place-item ${selected?.id === place.id ? "selected" : ""}`}
                  aria-pressed={selected?.id === place.id}
                  onClick={() => void selectPlace(place)}
                >
                  <span className="place-num">{index + 1}</span>
                  <span className="place-main">
                    <strong>{place.name}</strong>
                    <small>
                      {place.address ?? "주소가 공개 지도에 등록되지 않았어요"}
                    </small>
                    <span className="place-meta">
                      {place.distanceM === undefined
                        ? "거리 정보 없음"
                        : place.distanceM < 1000
                          ? `직선거리 ${place.distanceM}m`
                          : `직선거리 ${(place.distanceM / 1000).toFixed(1)}km`}
                    </span>
                  </span>
                  <ArrowRight size={17} />
                </button>
              ))}
              {places.length === 0 && (
                <div className="empty-places">
                  <MapPin size={30} />
                  <h3>등록된 장소가 없어요</h3>
                  <p>
                    지도 데이터에 장소가 빠져 있을 수 있어요. 다른 위치나 장소
                    종류로 검색해 보세요.
                  </p>
                </div>
              )}
            </div>
          </div>
          </>
        )}
        {!location && !geoLoading && !error && (
          <div className="empty-places places-location-empty">
            <MapPin size={30} />
            <h3>주변 위치를 선택해 주세요</h3>
            <p>현재 위치를 사용하거나 주소와 장소를 입력하면 지도를 열어요.</p>
          </div>
        )}
        {shownPlace && (
          <section
            className="place-detail"
            id="places-detail-panel"
            aria-live="polite"
            aria-label="장소 상세 정보"
          >
            <div className="place-detail-heading">
              <span className="place-detail-mark"><MapPin size={22} aria-hidden="true" /></span>
              <div>
                <span className="eyebrow">OpenStreetMap 등록 정보</span>
                <h3>{shownPlace.name}</h3>
                {detailLoading && <span className="place-detail-loading" role="status">상세 정보를 확인하고 있어요</span>}
              </div>
            </div>
            <div className="place-detail-fields">
              {shownPlace.address && (
                <div className="place-detail-field">
                  <MapPin size={17} aria-hidden="true" />
                  <span><small>주소</small><strong>{shownPlace.address}</strong></span>
                </div>
              )}
              {shownPlace.distanceM !== undefined && (
                <div className="place-detail-field">
                  <LocateFixed size={17} aria-hidden="true" />
                  <span><small>현재 위치에서 직선거리</small><strong>{shownPlace.distanceM < 1000 ? `${shownPlace.distanceM}m` : `${(shownPlace.distanceM / 1000).toFixed(1)}km`}</strong></span>
                </div>
              )}
              {shownPlace.openingHours && (
                <div className="place-detail-field">
                  <Clock3 size={17} aria-hidden="true" />
                  <span><small>등록된 영업시간</small><strong>{shownPlace.openingHours}</strong></span>
                </div>
              )}
              {shownPlace.cuisine && (
                <div className="place-detail-field">
                  <UtensilsCrossed size={17} aria-hidden="true" />
                  <span><small>등록된 음식 종류</small><strong>{shownPlace.cuisine.replaceAll(";", ", ")}</strong></span>
                </div>
              )}
              {shownPlace.phone && (
                <div className="place-detail-field">
                  <Phone size={17} aria-hidden="true" />
                  <span><small>전화</small><strong>{shownPlace.phone}</strong></span>
                </div>
              )}
              {!shownPlace.address && !shownPlace.distanceM && !shownPlace.openingHours && !shownPlace.cuisine && !shownPlace.phone && (
                <p className="place-detail-empty">이 장소에는 공개 지도에 등록된 상세 정보가 많지 않아요.</p>
              )}
            </div>
            <div className="detail-links">
              {mapLinks && (
                <div className="map-directions">
                  <strong>지도에서 길찾기</strong>
                  <div className="map-directions-buttons">
                    <a href={mapLinks.naver} target="_blank" rel="noopener noreferrer">
                      네이버 지도 <ExternalLink size={14} aria-hidden="true" />
                    </a>
                    <a href={mapLinks.kakao} target="_blank" rel="noopener noreferrer">
                      카카오맵 <ExternalLink size={14} aria-hidden="true" />
                    </a>
                    <a href={mapLinks.google} target="_blank" rel="noopener noreferrer">
                      Google 지도 <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  </div>
                </div>
              )}
              <a
                href={shownPlace.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                OpenStreetMap에서 보기 <ArrowRight size={15} />
              </a>
              {shownPlace.website && (
                <a
                  href={shownPlace.website}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  등록된 웹사이트 <ArrowRight size={15} />
                </a>
              )}
            </div>
          </section>
        )}
        {scope && location && <p className="scope-note">{scope}</p>}
        <details className="map-policy">
          <summary>
            지도 데이터와 위치 정보 안내 <ChevronDown size={15} />
          </summary>
          <p>
            위치 좌표나 입력한 주소는 장소 검색을 위해 OpenStreetMap의 Nominatim
            및 Photon 공개 서비스로 전달돼요. 앱은 검색 기록을 브라우저 저장소에
            보관하지 않으며, 잠시 빠른 재검색을 위한 메모리 캐시만 사용해요.
            지도 타일과 장소 데이터에는{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
            >
              OpenStreetMap 저작권 및 ODbL 안내
            </a>
            가 적용돼요. 공개 서비스는 사용량 제한과 가용성에 따라 검색이 늦거나
            결과가 달라질 수 있어요.
          </p>
        </details>
      </div>
    </Modal>
  );
}
type MobileConditionDraft = { filters: Filters; disliked: string[] };

function MobileConditionSheet({
  draft,
  categories,
  situations,
  onChange,
  onClose,
  onRecommend,
}: {
  draft: MobileConditionDraft;
  categories: string[];
  situations: string[];
  onChange: (value: MobileConditionDraft) => void;
  onClose: () => void;
  onRecommend: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const controls = [
    {
      key: "category",
      label: "음식 종류",
      options: categories.map((value) => ({ value, label: value === "전체" ? "아무거나" : value })),
    },
    {
      key: "situation",
      label: "먹는 상황",
      options: [{ value: "", label: "상관없어요" }, ...situations.map((value) => ({ value, label: value }))],
    },
    {
      key: "maxPrice",
      label: "예산",
      options: [{ value: "", label: "상관없어요" }, ...priceOptions.map((value) => ({ value: String(value), label: `${won(value)} 이하` }))],
    },
    {
      key: "maxMinutes",
      label: "조리 시간",
      options: [{ value: "", label: "상관없어요" }, ...timeOptions.map((value) => ({ value: String(value), label: `${value}분 이내` }))],
    },
  ] as const;

  return (
    <dialog
      ref={dialogRef}
      className="pick-condition-sheet"
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form className="pick-condition-form" onSubmit={(event) => {
        event.preventDefault();
        onRecommend();
      }}>
        <header>
          <h2 id={headingId}>추천 조건 수정</h2>
          <button type="button" className="pick-condition-close" onClick={onClose} aria-label="조건 수정 닫기">
            <X size={21} />
          </button>
        </header>
        <div className="pick-condition-fields">
          {controls.map(({ key, label, options }) => (
            <label key={key}>
              <span>{label}</span>
              <select value={draft.filters[key]} onChange={(event) => onChange({
                ...draft,
                filters: { ...draft.filters, [key]: event.target.value },
              })}>
                {options.map(({ value, label: optionLabel }) => <option key={value} value={value}>{optionLabel}</option>)}
              </select>
            </label>
          ))}
        </div>
        <div className="pick-condition-switches">
          <label className="mobile-spice-field">
            <span>매운 단계 · {draft.filters.maxSpice}단계</span>
            <input type="range" min="1" max="10" step="1" value={draft.filters.maxSpice}
              aria-label="추천받을 최대 매운 단계"
              onChange={(event) => onChange({ ...draft, filters: { ...draft.filters, maxSpice: event.target.value } })} />
            <small>{spiceBenchmarks[Number(draft.filters.maxSpice) - 1]}까지 · 7단계는 신라면 정도</small>
          </label>
          {([
            ["noMeat", "고기 제외"],
          ] as const).map(([key, label]) => (
            <label key={key}>
              <input type="checkbox" checked={draft.filters[key]} onChange={(event) => onChange({
                ...draft,
                filters: { ...draft.filters, [key]: event.target.checked },
              })} />
              {label}
            </label>
          ))}
        </div>
        <footer>
          <button type="button" className="pick-condition-reset" onClick={() => onChange({ filters: defaultFilters, disliked: [] })}>초기화</button>
          <button type="submit" className="spin-button pick-condition-apply"><Sparkles size={17} /> 적용하고 추천 받기</button>
        </footer>
      </form>
    </dialog>
  );
}

function App() {
  const [menus, setMenus] = useState<Menu[]>(staticMenus);
  const [categories, setCategories] = useState<string[]>(staticCategories);
  const [situations, setSituations] = useState<string[]>(staticSituations);
  const [filters, setFilters] = useStored<Filters>(
    "hanipick:filters:v2",
    defaultFilters,
  );
  const [favorites, setFavorites] = useStored<string[]>(
    "hanipick:favorites",
    [],
  );
  const [plans, setPlans] = useStored<Record<string, string[]>>(
    "hanipick:plans",
    {},
  );
  const [mealLog, setMealLog] = useStored<Record<string, string[]>>(
    "hanipick:meal-log",
    {},
  );
  const [shopping, setShopping] = useStored<Record<string, boolean>>(
    "hanipick:shopping",
    {},
  );
  const [disliked, setDisliked] = useStored<string[]>(
    "hanipick:disliked:v2",
    [],
    true,
  );
  const [recent, setRecent] = useStored<string[]>(
    "hanipick:recent:v2",
    [],
    true,
  );
  const [result, setResult] = useStored<Menu | null>(
    "hanipick:result:v2",
    null,
    true,
  );
  const [isEditingConditions, setIsEditingConditions] = useState(() => !result);
  const [conditionDraft, setConditionDraft] = useState<MobileConditionDraft | null>(null);
  const [storedTheme, setStoredTheme] = useStored<string>(
    "hanipick:theme",
    "peach",
  );
  const theme: AppTheme =
    storedTheme === "dark"
      ? "dark"
      : storedTheme === "sage"
        ? "sage"
        : storedTheme === "cream" || storedTheme === "light"
          ? "cream"
          : "peach";
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const setTheme = (nextTheme: AppTheme) => {
    setStoredTheme(nextTheme);
    setThemeMenuOpen(false);
  };
  const [view, setView] = useState<
    "pick" | "explore" | "planner" | "history" | "favorites" | "community"
  >("pick");
  const [viewMotion, setViewMotion] = useState<
    "initial" | "forward" | "backward"
  >("initial");
  const [bloomingView, setBloomingView] = useState<typeof view | null>(null);
  const viewOriginRef = useRef({ x: 50, y: 8 });
  const bloomTimerRef = useRef<number | undefined>(undefined);
  const [favoriteQuery, setFavoriteQuery] = useState("");
  const [browseQuery, setBrowseQuery] = useState("");
  const [browseCategory, setBrowseCategory] = useState("전체");
  const [browseSituation, setBrowseSituation] = useState("");
  const [browseMaxPrice, setBrowseMaxPrice] = useState("");
  const [browseMaxMinutes, setBrowseMaxMinutes] = useState("");
  const [browseSpice, setBrowseSpice] = useState("any");
  const [browseNoMeat, setBrowseNoMeat] = useState(false);
  const [browseRecipeKind, setBrowseRecipeKind] = useState("any");
  const [showBrowseFilters, setShowBrowseFilters] = useState(false);
  const [browseSort, setBrowseSort] = useState<
    | "recommended"
    | "price"
    | "price-desc"
    | "time"
    | "time-desc"
    | "spice"
    | "name"
  >("recommended");
  const [plannerDate, setPlannerDate] = useState(() => dateKey(new Date()));
  const [plannerMenuId, setPlannerMenuId] = useState("");
  const [workspaceNotice, setWorkspaceNotice] = useState("");
  const [noticeView, setNoticeView] = useState<"planner" | "history" | null>(
    null,
  );
  const [mealTool, setMealTool] = useState<"school" | "training" | null>(null);
  const [socialUser, setSocialUser] = useState<{
    id: string;
    email?: string;
    user_metadata?: Record<string, unknown>;
  } | null>(null);
  const [communityPanel, setCommunityPanel] = useState<CommunityPanel>("feed");
  const [cloudSyncStatus, setCloudSyncStatus] = useState<
    "idle" | "syncing" | "synced" | "error"
  >("idle");
  const cloudLoadedForUser = useRef<string | null>(null);
  const [authBusy, setAuthBusy] = useState<SocialProvider | null>(null);
  const [authMessage, setAuthMessage] = useState("");
  const [recipeMenu, setRecipeMenu] = useState<Menu | null>(null);
  const [placesMenu, setPlacesMenu] = useState<Menu | null>(null);
  const [serverApiAvailable, setServerApiAvailable] = useState(false);
  const [staticMode, setStaticMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState("");
  const [emptyReason, setEmptyReason] = useState("");
  const [relaxedRecent, setRelaxedRecent] = useState(false);
  const [relaxedFilters, setRelaxedFilters] = useState<string[]>([]);
  const resultRef = useRef<HTMLDivElement>(null);
  const pickRequest = useRef(0);

  useEffect(() => {
    if (!socialAuthConfigured) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void getSocialAuthClient()
      .then(async (client) => {
        if (!client || !active) return;
        const { data } = await client.auth.getSession();
        if (active) setSocialUser(data.session?.user ?? null);
        const { data: authState } = client.auth.onAuthStateChange((_event, session) => {
          setSocialUser(session?.user ?? null);
        });
        unsubscribe = () => authState.subscription.unsubscribe();
      })
      .catch(() => {
        if (active) setAuthMessage("로그인 상태를 확인하지 못했어요. 다시 시도해 주세요.");
      });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    const userId = socialUser?.id;
    cloudLoadedForUser.current = null;
    if (!userId) {
      setCloudSyncStatus("idle");
      return;
    }

    let active = true;
    setCloudSyncStatus("syncing");
    void (async () => {
      try {
        const remote = await readUserAppData(userId);
        if (!active) return;

        const remoteFilters = isRecord(remote?.filters) ? remote.filters : {};
        const mergedFilters: Filters = {
          ...filters,
          category:
            typeof remoteFilters.category === "string"
              ? remoteFilters.category
              : filters.category,
          situation:
            typeof remoteFilters.situation === "string"
              ? remoteFilters.situation
              : filters.situation,
          noSpicy:
            typeof remoteFilters.noSpicy === "boolean"
              ? remoteFilters.noSpicy
              : filters.noSpicy,
          maxSpice:
            typeof remoteFilters.maxSpice === "string"
              ? remoteFilters.maxSpice
              : filters.maxSpice,
          noMeat:
            typeof remoteFilters.noMeat === "boolean"
              ? remoteFilters.noMeat
              : filters.noMeat,
          maxPrice:
            typeof remoteFilters.maxPrice === "string"
              ? remoteFilters.maxPrice
              : filters.maxPrice,
          maxMinutes:
            typeof remoteFilters.maxMinutes === "string"
              ? remoteFilters.maxMinutes
              : filters.maxMinutes,
        };
        const mergedFavorites = mergeStrings(favorites, remote?.favorites);
        const mergedPlans = mergeDateLists(plans, remote?.plans);
        const mergedMealLog = mergeDateLists(mealLog, remote?.mealLog);
        const mergedShopping = mergeBooleanMap(shopping, remote?.shopping);
        const mergedDisliked = mergeStrings(disliked, remote?.disliked);
        const mergedRecent = mergeStrings(recent, remote?.recent);
        const remoteResultId = isRecord(remote?.result)
          ? remote.result.id
          : undefined;
        const mergedResult =
          typeof remoteResultId === "string"
            ? menus.find((menu) => menu.id === remoteResultId) ?? result
            : result;
        const mergedTheme =
          typeof remote?.theme === "string" ? remote.theme : storedTheme;

        setFavorites(mergedFavorites);
        setPlans(mergedPlans);
        setMealLog(mergedMealLog);
        setShopping(mergedShopping);
        setDisliked(mergedDisliked);
        setRecent(mergedRecent);
        setFilters(mergedFilters);
        setResult(mergedResult);
        setStoredTheme(mergedTheme);

        await writeUserAppData(userId, {
          version: 1,
          favorites: mergedFavorites,
          plans: mergedPlans,
          mealLog: mergedMealLog,
          shopping: mergedShopping,
          disliked: mergedDisliked,
          recent: mergedRecent,
          filters: mergedFilters,
          result: mergedResult,
          theme: mergedTheme,
        });
        if (!active) return;
        cloudLoadedForUser.current = userId;
        setCloudSyncStatus("synced");
      } catch {
        if (!active) return;
        setCloudSyncStatus("error");
        setAuthMessage("로그인은 됐지만 클라우드 저장을 연결하지 못했어요. 다시 로그인해 주세요.");
      }
    })();

    return () => {
      active = false;
    };
  }, [socialUser?.id]);

  useEffect(() => {
    const userId = socialUser?.id;
    if (!userId || cloudLoadedForUser.current !== userId) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setCloudSyncStatus("syncing");
      void writeUserAppData(userId, {
        version: 1,
        favorites,
        plans,
        mealLog,
        shopping,
        disliked,
        recent,
        filters,
        result,
        theme: storedTheme,
      })
        .then(() => {
          if (active) setCloudSyncStatus("synced");
        })
        .catch(() => {
          if (active) setCloudSyncStatus("error");
        });
    }, 650);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    socialUser?.id,
    favorites,
    plans,
    mealLog,
    shopping,
    disliked,
    recent,
    filters,
    result,
    storedTheme,
  ]);

  async function beginSocialSignIn(provider: SocialProvider) {
    if (!isSocialProviderEnabled(provider)) return;
    setAuthBusy(provider);
    setAuthMessage("");
    try {
      const client = await getSocialAuthClient();
      if (!client) throw new Error("로그인 설정을 찾지 못했어요.");
      const { error } = await client.auth.signInWithOAuth({
        provider,
        options: { redirectTo: window.location.origin },
      });
      if (error) throw error;
    } catch (cause) {
      setAuthMessage(
        cause instanceof Error
          ? `로그인을 시작하지 못했어요. ${cause.message}`
          : "로그인을 시작하지 못했어요. 제공자 설정을 확인해 주세요.",
      );
      setAuthBusy(null);
    }
  }

  async function signOutSocial() {
    setAuthMessage("");
    try {
      const client = await getSocialAuthClient();
      const { error } = await client!.auth.signOut();
      if (error) throw error;
      setSocialUser(null);
    } catch {
      setAuthMessage("로그아웃하지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  }

  const navigateTo = (nextView: typeof view, trigger?: HTMLElement | null) => {
    if (nextView === view) return;
    const viewElement = document.querySelector<HTMLElement>(
      ".app-view-transition",
    );
    const viewRect = viewElement?.getBoundingClientRect();
    const triggerRect = trigger?.getBoundingClientRect();
    if (viewRect?.width && viewRect.height && triggerRect) {
      const originX =
        ((triggerRect.left + triggerRect.width / 2 - viewRect.left) /
          viewRect.width) *
        100;
      const originY =
        ((triggerRect.top + triggerRect.height / 2 - viewRect.top) /
          viewRect.height) *
        100;
      viewOriginRef.current = { x: originX, y: originY };
    } else {
      viewOriginRef.current = { x: 50, y: 8 };
    }
    const viewOrder: (typeof view)[] = [
      "pick",
      "explore",
      "planner",
      "history",
      "favorites",
      "community",
    ];
    const direction =
      viewOrder.indexOf(nextView) < viewOrder.indexOf(view)
        ? "backward"
        : "forward";
    setViewMotion(direction);
    setView(nextView);
    setBloomingView(nextView);
    if (bloomTimerRef.current !== undefined) {
      window.clearTimeout(bloomTimerRef.current);
    }
    bloomTimerRef.current = window.setTimeout(() => {
      setBloomingView(null);
      bloomTimerRef.current = undefined;
    }, 860);
  };

  useEffect(() => {
    document
      .querySelector(".app-view-transition")
      ?.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [view]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        "content",
        theme === "dark"
          ? "#17191d"
          : theme === "sage"
            ? "#e7eee8"
            : theme === "cream"
              ? "#f5f2ea"
              : "#f7e8df",
      );
  }, [theme]);
  useEffect(() => {
    if (storedTheme !== theme) setStoredTheme(theme);
  }, [storedTheme, theme]);
  useEffect(() => {
    if (!themeMenuOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !themeMenuRef.current?.contains(event.target)
      ) {
        setThemeMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setThemeMenuOpen(false);
        themeMenuRef.current
          ?.querySelector<HTMLButtonElement>(".theme-button")
          ?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [themeMenuOpen]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [view]);
  useEffect(() => {
    let active = true;
    const menuRequest = request<{
      items: Menu[];
      categories: string[];
      situations: string[];
    }>("/api/menu")
      .then((data) => {
        if (!active) return;
        const apiIds = new Set(data.items.map((menu) => menu.id));
        setMenus([
          ...data.items,
          ...staticMenus.filter((menu) => !apiIds.has(menu.id)),
        ]);
        setCategories([...new Set([...data.categories, ...staticCategories])]);
        setSituations([...new Set([...data.situations, ...staticSituations])]);
        setStaticMode(data.items.length < staticMenus.length);
      })
      .catch(() => {
        if (!active) return;
        setMenus(staticMenus);
        setCategories(staticCategories);
        setSituations(staticSituations);
        setStaticMode(true);
      });
    const healthRequest = request<{ placesApiAvailable: boolean }>(
      "/api/health",
    )
      .then((health) => {
        if (active) setServerApiAvailable(health.placesApiAvailable);
      })
      .catch(() => {
        if (active) {
          setServerApiAvailable(false);
          setStaticMode(true);
        }
      });
    Promise.all([menuRequest, healthRequest]).finally(() => {
      if (active) setInitialLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const favoriteMenus = [...favorites]
    .reverse()
    .map((id) => menus.find((menu) => menu.id === id))
    .filter((menu): menu is Menu => Boolean(menu));
  const visibleFavorites = favoriteMenus.filter((menu) =>
    `${menu.name} ${menu.category}`.includes(favoriteQuery.trim()),
  );
  const weekDates = useMemo(() => weekFor(plannerDate), [plannerDate]);
  const browsedMenus = useMemo(() => {
    const query = browseQuery.trim().toLocaleLowerCase("ko-KR");
    const searchTerms = query.split(/[\s,]+/).filter(Boolean);
    const matching = menus.filter((menu) => {
      const searchableText = [
        menu.name,
        menu.category,
        menu.description,
        ...menu.situations,
        ...(menu.searchIngredients ?? []),
        menu.recipeKind === "assembly"
          ? "간편식 편의점 조립"
          : "집밥 요리 레시피",
      ]
        .join(" ")
        .toLocaleLowerCase("ko-KR");
      return (
        (browseCategory === "전체" || menu.category === browseCategory) &&
        searchTerms.every((term) => searchableText.includes(term)) &&
        (!browseSituation || menu.situations.includes(browseSituation)) &&
        (!browseMaxPrice || menu.price <= Number(browseMaxPrice)) &&
        (!browseMaxMinutes || menu.minutes <= Number(browseMaxMinutes)) &&
        (browseSpice === "any" ||
          (browseSpice === "zero" && menu.spicy === 0) ||
          (browseSpice === "mild" && menu.spicy <= 1) ||
          (browseSpice === "spicy" && menu.spicy >= 2)) &&
        (!browseNoMeat || !menu.meat) &&
        (browseRecipeKind === "any" ||
          (browseRecipeKind === "home" && menu.recipeKind !== "assembly") ||
          (browseRecipeKind === "assembly" && menu.recipeKind === "assembly"))
      );
    });
    if (browseSort === "price")
      return matching.sort((a, b) => a.price - b.price);
    if (browseSort === "price-desc")
      return matching.sort((a, b) => b.price - a.price);
    if (browseSort === "time")
      return matching.sort((a, b) => a.minutes - b.minutes);
    if (browseSort === "time-desc")
      return matching.sort((a, b) => b.minutes - a.minutes);
    if (browseSort === "spice")
      return matching.sort((a, b) => a.spicy - b.spicy);
    if (browseSort === "name")
      return matching.sort((a, b) => a.name.localeCompare(b.name, "ko-KR"));
    return matching;
  }, [
    menus,
    browseCategory,
    browseQuery,
    browseSituation,
    browseMaxPrice,
    browseMaxMinutes,
    browseSpice,
    browseNoMeat,
    browseRecipeKind,
    browseSort,
  ]);
  const activeBrowseFilterCount = [
    browseSituation,
    browseMaxPrice,
    browseMaxMinutes,
    browseSpice !== "any",
    browseNoMeat,
    browseRecipeKind !== "any",
  ].filter(Boolean).length;
  const resetBrowseFilters = () => {
    setBrowseQuery("");
    setBrowseCategory("전체");
    setBrowseSituation("");
    setBrowseMaxPrice("");
    setBrowseMaxMinutes("");
    setBrowseSpice("any");
    setBrowseNoMeat(false);
    setBrowseRecipeKind("any");
    setBrowseSort("recommended");
    setShowBrowseFilters(false);
  };
  const plannedCount = Object.values(plans).reduce(
    (total, items) => total + (Array.isArray(items) ? items.length : 0),
    0,
  );
  const mealCount = Object.values(mealLog).reduce(
    (total, items) => total + (Array.isArray(items) ? items.length : 0),
    0,
  );
  const matchedCount = useMemo(
    () =>
      menus.filter(
        (menu) =>
          (filters.category === "전체" || menu.category === filters.category) &&
          (!filters.situation || menu.situations.includes(filters.situation)) &&
          menuSpiceLevel(menu.spicy) <= Number(filters.maxSpice) &&
          (!filters.noMeat || !menu.meat) &&
          (!filters.maxPrice || menu.price <= Number(filters.maxPrice)) &&
          (!filters.maxMinutes || menu.minutes <= Number(filters.maxMinutes)) &&
          !disliked.includes(menu.id),
      ).length,
    [menus, filters, disliked],
  );
  const resultReasons = result
    ? [
        filters.situation && result.situations.includes(filters.situation)
          ? `${filters.situation}에 잘 맞아요`
          : "",
        `맵기 ${menuSpiceLevel(result.spicy)}단계 기준에 맞아요`,
        filters.noMeat && !result.meat ? "고기 없이 즐길 수 있어요" : "",
        filters.maxPrice && result.price <= Number(filters.maxPrice)
          ? `${won(Number(filters.maxPrice))} 예산 안이에요`
          : "",
        filters.maxMinutes && result.minutes <= Number(filters.maxMinutes)
          ? `${filters.maxMinutes}분 안에 준비할 수 있어요`
          : "",
      ].filter(Boolean)
    : [];
  function updateFilter<K extends keyof Filters>(key: K, value: Filters[K]) {
    pickRequest.current += 1;
    setFilters((prev) => ({ ...prev, [key]: value }));
    setResult(null);
    setLoading(false);
    setError("");
    setEmptyReason("");
    setRelaxedRecent(false);
    setRelaxedFilters([]);
  }
  function applyPreset(next: Partial<Filters>) {
    pickRequest.current += 1;
    setFilters({ ...defaultFilters, ...next });
    setDisliked([]);
    setResult(null);
    setLoading(false);
    setError("");
    setEmptyReason("");
    setRelaxedRecent(false);
    setRelaxedFilters([]);
  }
  function resetConditions() {
    pickRequest.current += 1;
    setIsEditingConditions(true);
    setFilters(defaultFilters);
    setDisliked([]);
    setResult(null);
    setLoading(false);
    setError("");
    setEmptyReason("");
    setRelaxedRecent(false);
    setRelaxedFilters([]);
  }
  function toggleFavorite(menu: Menu) {
    setFavorites((prev) =>
      prev.includes(menu.id)
        ? prev.filter((id) => id !== menu.id)
        : [...prev, menu.id],
    );
  }
  function addToPlan(menu: Menu, day = dateKey(new Date())) {
    setPlans((prev) => ({
      ...prev,
      [day]: [...(Array.isArray(prev[day]) ? prev[day] : []), menu.id],
    }));
    setPlannerDate(day);
    setWorkspaceNotice(
      `${menu.name}${objectParticle(menu.name)} ${dateLabel(day)} 식단에 담았어요.`,
    );
    setNoticeView("planner");
    navigateTo("planner");
  }
  function logMeal(menu: Menu) {
    const day = dateKey(new Date());
    setMealLog((prev) => ({
      ...prev,
      [day]: [...(Array.isArray(prev[day]) ? prev[day] : []), menu.id],
    }));
    setWorkspaceNotice(
      `${menu.name}${objectParticle(menu.name)} 오늘의 식사 기록에 저장했어요.`,
    );
    setNoticeView("history");
    navigateTo("history");
  }
  function removePlan(day: string, index: number) {
    setPlans((prev) => ({
      ...prev,
      [day]: (Array.isArray(prev[day]) ? prev[day] : []).filter(
        (_, itemIndex) => itemIndex !== index,
      ),
    }));
  }
  function removeMeal(day: string, index: number) {
    setMealLog((prev) => ({
      ...prev,
      [day]: (Array.isArray(prev[day]) ? prev[day] : []).filter(
        (_, itemIndex) => itemIndex !== index,
      ),
    }));
  }
  function spin() {
    void recommendMenu(filters, disliked);
  }
  async function recommendMenu(criteria: Filters, excludedMenus: string[]) {
    const requestId = ++pickRequest.current;
    navigateTo("pick");
    setIsEditingConditions(false);
    setLoading(true);
    setError("");
    setEmptyReason("");
    setRelaxedRecent(false);
    const params = new URLSearchParams({
      category: criteria.category,
      noSpicy: String(criteria.noSpicy),
      maxSpice: criteria.maxSpice,
      noMeat: String(criteria.noMeat),
      fallback: "true",
    });
    if (criteria.situation) params.set("situation", criteria.situation);
    if (criteria.maxPrice) params.set("maxPrice", criteria.maxPrice);
    if (criteria.maxMinutes) params.set("maxMinutes", criteria.maxMinutes);
    if (excludedMenus.length) params.set("disliked", excludedMenus.join(","));
    if (recent.length) params.set("recent", recent.join(","));
    const showRecommendation = (data: {
      menu: Menu | null;
      reason?: string;
      relaxedRecent: boolean;
      fallback: boolean;
      relaxedFilters: string[];
    }) => {
      if (requestId !== pickRequest.current) return;
      if (data.menu?.image) {
        const image = new Image();
        image.fetchPriority = "high";
        image.decoding = "async";
        image.src = data.menu.image;
      }
      setResult(data.menu);
      setRelaxedRecent(data.relaxedRecent);
      setRelaxedFilters(data.menu ? data.relaxedFilters : []);
      if (data.menu) {
        setRecent((prev) =>
          [...prev.filter((id) => id !== data.menu!.id), data.menu!.id].slice(
            -8,
          ),
        );
      } else {
        setEmptyReason(data.reason ?? "조건에 맞는 메뉴가 없어요.");
      }
      setTimeout(() => {
        if (requestId === pickRequest.current)
          resultRef.current?.scrollIntoView({
            behavior: "smooth",
            block: window.matchMedia("(max-width: 760px)").matches
              ? "start"
              : "nearest",
          });
      }, 60);
    };
    try {
      if (staticMode) {
        showRecommendation(recommendFromCatalog(criteria, excludedMenus, recent));
      } else {
        const data = await request<{
          menu: Menu | null;
          reason?: string;
          relaxedRecent: boolean;
          fallback: boolean;
          relaxedFilters: string[];
        }>(`/api/recommend?${params}`);
        showRecommendation(data);
      }
    } catch {
      if (requestId === pickRequest.current) {
        setStaticMode(true);
        showRecommendation(recommendFromCatalog(criteria, excludedMenus, recent));
      }
    } finally {
      if (requestId === pickRequest.current) setLoading(false);
    }
  }
  function dislike(menu: Menu) {
    pickRequest.current += 1;
    setDisliked((prev) => (prev.includes(menu.id) ? prev : [...prev, menu.id]));
    setResult(null);
    setRelaxedFilters([]);
    setEmptyReason(
      `${menu.name}은 이번 추천에서 제외했어요. 다시 뽑아 보세요.`,
    );
  }
  function menuActions(menu: Menu, compact = false) {
    const recipeActionLabel =
      menu.recipeKind === "assembly" ? "조합 가이드" : "레시피 보기";
    return (
      <div className={`menu-actions icon-menu-actions ${compact ? "compact" : ""}`}>
        <button
          onClick={() => setRecipeMenu(menu)}
          aria-label={`${menu.name} ${recipeActionLabel}`}
          title={recipeActionLabel}
        >
          <BookOpen size={19} aria-hidden="true" />
        </button>
        <button
          onClick={() => setPlacesMenu(menu)}
          aria-label={`${menu.name} 주변에서 찾기`}
          title="주변에서 찾기"
        >
          <MapPin size={19} aria-hidden="true" />
        </button>
        <button
          className={favorites.includes(menu.id) ? "is-favorite" : ""}
          onClick={() => toggleFavorite(menu)}
          aria-pressed={favorites.includes(menu.id)}
          aria-label={`${menu.name} ${favorites.includes(menu.id) ? "찜 취소" : "찜하기"}`}
          title={favorites.includes(menu.id) ? "찜 취소" : "찜하기"}
        >
          <Heart
            size={19}
            aria-hidden="true"
            fill={favorites.includes(menu.id) ? "currentColor" : "none"}
          />
        </button>
      </div>
    );
  }

  return (
    <div className="app-shell" data-view={view}>
      <header className="site-header">
        <div className="header-inner">
          <button
            className="brand"
            onClick={(event) => navigateTo("pick", event.currentTarget)}
            aria-label="잇픽 홈"
          >
            <span className="brand-mark">
              <UtensilsCrossed size={18} strokeWidth={2.3} />
            </span>
            <span>잇픽</span>
          </button>
          <nav aria-label="주 메뉴">
            <button
              className={view === "pick" ? "nav-active" : ""}
              data-bloom={bloomingView === "pick" ? "true" : undefined}
              onClick={(event) => navigateTo("pick", event.currentTarget)}
            >
              <Shuffle size={15} /> 메뉴 고르기
            </button>
            <button
              className={view === "explore" ? "nav-active" : ""}
              data-bloom={bloomingView === "explore" ? "true" : undefined}
              onClick={(event) => navigateTo("explore", event.currentTarget)}
            >
              <Search size={15} /> 둘러보기
            </button>
            <button
              className={view === "planner" ? "nav-active" : ""}
              data-bloom={bloomingView === "planner" ? "true" : undefined}
              onClick={(event) => navigateTo("planner", event.currentTarget)}
            >
              <CalendarDays size={15} /> 식단{" "}
              <span className="nav-count">{plannedCount}</span>
            </button>
            <button
              className={view === "history" ? "nav-active" : ""}
              data-bloom={bloomingView === "history" ? "true" : undefined}
              onClick={(event) => navigateTo("history", event.currentTarget)}
            >
              <History size={15} /> 기록{" "}
              <span className="nav-count">{mealCount}</span>
            </button>
            <button
              className={view === "favorites" ? "nav-active" : ""}
              data-bloom={bloomingView === "favorites" ? "true" : undefined}
              onClick={(event) =>
                navigateTo("favorites", event.currentTarget)
              }
            >
              <Heart size={15} /> 찜{" "}
              <span className="nav-count">{favorites.length}</span>
            </button>
            <button
              className={view === "community" ? "nav-active" : ""}
              data-bloom={bloomingView === "community" ? "true" : undefined}
              onClick={(event) => {
                setCommunityPanel("feed");
                navigateTo("community", event.currentTarget);
              }}
            >
              <Users size={15} /> 커뮤니티
            </button>
          </nav>
          <div className="header-actions">
            <div className="theme-switcher" ref={themeMenuRef}>
              <button
                className="theme-button"
                onClick={() => setThemeMenuOpen((open) => !open)}
                aria-label="화면 테마 선택"
                aria-expanded={themeMenuOpen}
                aria-controls="theme-menu"
              >
                <Palette size={18} />
              </button>
              <div
                id="theme-menu"
                className="theme-menu"
                role="group"
                aria-label="화면 테마"
                hidden={!themeMenuOpen}
              >
                <div className="theme-menu-heading">
                  <strong>화면 테마</strong>
                  <span>원하는 분위기를 골라 보세요</span>
                </div>
                {APP_THEMES.map((option) => (
                  <button
                    className="theme-option"
                    key={option.id}
                    onClick={() => setTheme(option.id)}
                    aria-pressed={theme === option.id}
                  >
                    <i
                      className="theme-swatch"
                      style={{ background: option.swatch }}
                      aria-hidden="true"
                    />
                    <span>
                      <strong>{option.name}</strong>
                      <small>{option.description}</small>
                    </span>
                    {theme === option.id && (
                      <Check size={17} aria-hidden="true" />
                    )}
                  </button>
                ))}
              </div>
            </div>
            <div className="account-switcher">
              <details className="account-details">
                <summary
                  className="account-button"
                  aria-label="로그인 및 로그아웃"
                >
                  <UserRound size={18} />
                </summary>
                <div className="account-menu">
                  {socialUser ? (
                    <div className="account-social-session">
                      <span className="account-session-mark" aria-hidden="true">
                        <UserRound size={16} />
                      </span>
                      <span className="account-session-copy">
                        <strong>잇픽 계정으로 연결됐어요</strong>
                        <small>{socialUser.email ?? "잇픽 계정"}</small>
                        <small className="account-cloud-status" role="status">
                          {cloudSyncStatus === "syncing"
                            ? "찜·식단 동기화 중"
                            : cloudSyncStatus === "synced"
                              ? "찜·식단이 계정에 저장돼요"
                              : cloudSyncStatus === "error"
                                ? "클라우드 저장 연결을 확인해 주세요"
                                : "계정 저장을 준비하고 있어요"}
                        </small>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCommunityPanel("profile");
                          navigateTo("community");
                        }}
                      >
                        프로필·커뮤니티
                      </button>
                      <button type="button" onClick={() => void signOutSocial()}>
                        로그아웃
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="account-menu-heading">
                        <strong>간편 로그인</strong>
                        <span>계정을 연결해 시작할 수 있어요</span>
                      </div>
                      <div className="account-social-list" role="group" aria-label="소셜 로그인">
                        {socialProviders.map((provider) => {
                          const ready = isSocialProviderEnabled(provider.id);
                          return (
                            <button
                              key={provider.id}
                              type="button"
                              className="account-social-button"
                              disabled={!ready || authBusy === provider.id}
                              title={ready ? undefined : "인증 제공자 설정 후 사용할 수 있어요"}
                              onClick={() => void beginSocialSignIn(provider.id)}
                            >
                              <span className={`auth-provider-mark auth-${provider.mark.toLowerCase()}`} aria-hidden="true">
                                {provider.mark}
                              </span>
                              <span>{authBusy === provider.id ? "연결 중…" : provider.id === "kakao" ? "카카오톡으로 로그인" : `${provider.name}로 로그인`}</span>
                              {!ready && <small>설정 필요</small>}
                            </button>
                          );
                        })}
                      </div>
                      {(!socialAuthConfigured ||
                        socialProviders.some((provider) =>
                          !isSocialProviderEnabled(provider.id),
                        )) && (
                        <p className="account-auth-note">
                          {socialAuthConfigured
                            ? "잇픽 계정 저장소가 연결됐어요. Google·네이버·카카오는 제공자 앱 키 등록 후 켤 수 있어요."
                            : "간편 로그인은 인증 서버와 각 서비스의 개발자 설정을 연결한 뒤 사용할 수 있어요."}
                        </p>
                      )}
                    </>
                  )}
                  {authMessage && <p className="account-auth-message" role="alert">{authMessage}</p>}
                  <div className="account-menu-divider" />
                  <a href="/signin-with-chatgpt?return_to=%2F" target="_top">
                    <LogIn size={16} /> ChatGPT로 로그인
                  </a>
                  <a href="/signout-with-chatgpt?return_to=%2F" target="_top">
                    <LogOut size={16} /> 로그아웃
                  </a>
                </div>
              </details>
            </div>
          </div>
        </div>
      </header>
      <main>
        <div
          key={view}
          className="app-view-transition"
          data-motion={viewMotion}
          style={
            {
              "--view-origin-x": `${viewOriginRef.current.x}%`,
              "--view-origin-y": `${viewOriginRef.current.y}%`,
            } as CSSProperties
          }
        >
          {view === "pick" ? (
            <>
              <header className="app-titlebar">
                <div>
                  <div className="app-breadcrumb">
                    <span>잇픽</span>
                    <ChevronDown size={13} />
                    <strong>메뉴 선택</strong>
                  </div>
                  <h1>오늘 뭐 먹지?</h1>
                  <p>조건을 고르고 잇픽을 돌려보세요.</p>

                </div>
              </header>
              <div className="pick-result-workspace">
                <section id="pick" className="pick-section">
                  <div className="section-intro">
                    <div>
                      <span className="eyebrow">오늘의 조건</span>
                      <h2>취향을 가볍게 좁혀요</h2>
                      <p>필요한 조건만 고르면 나머지는 잇픽이 고를게요.</p>
                    </div>
                    <span className="section-icon">
                      <SlidersHorizontal size={22} />
                    </span>
                  </div>
                  <div className="meal-shortcuts" aria-label="식사 도구">
                    <button type="button" onClick={() => setMealTool("school")}>
                      <GraduationCap size={17} /> 오늘 학교 급식
                    </button>
                    <button type="button" onClick={() => setMealTool("training")}>
                      <Sparkles size={17} /> AI 식단 만들기
                    </button>
                  </div>
                  <div
                    className={`filter-panel ${!isEditingConditions ? "has-recommendation" : ""}`}
                  >
                    {isEditingConditions && (
                      <>
                      <div className="mobile-pick-quick">
                        <h2>추천 조건</h2>
                        <p>{[
                          filters.category === "전체" ? "모든 음식" : filters.category,
                          filters.situation,
                          filters.maxPrice && `${won(Number(filters.maxPrice))} 이하`,
                          filters.maxMinutes && `${filters.maxMinutes}분 이내`,
                          `맵기 ${filters.maxSpice}단계까지`,
                          filters.noMeat && "고기 제외",
                        ].filter(Boolean).join(" · ")}</p>
                        <div className="mobile-pick-actions">
                          <button type="button" className="mobile-edit-conditions" onClick={() => setConditionDraft({ filters, disliked })}>
                            <SlidersHorizontal size={17} /> 조건 수정
                          </button>
                          <button type="button" className="spin-button" onClick={spin} disabled={initialLoading}>
                            <Sparkles size={18} /> 잇픽 돌리기
                          </button>
                        </div>
                      </div>
                      <div className="condition-editor">
                        <div className="condition-presets" role="group" aria-label="빠른 선택">
                          <span><Sparkles size={16} /> 빠른 선택</span>
                          {quickPresets.map((preset) => (
                            <button key={preset.label} type="button" onClick={() => applyPreset(preset.filters)}>
                              {preset.label}
                            </button>
                          ))}
                        </div>
                        <div className="condition-fields">
                          <label>
                            <span>음식 종류</span>
                            <AppSelect
                              className="condition-select"
                              ariaLabel="음식 종류"
                              value={filters.category}
                              onChange={(value) => updateFilter("category", value)}
                              options={categories.map((item) => ({
                                value: item,
                                label: item === "전체" ? "아무거나" : item,
                              }))}
                            />
                          </label>
                          <label>
                            <span>먹는 상황</span>
                            <AppSelect
                              className="condition-select"
                              ariaLabel="먹는 상황"
                              value={filters.situation}
                              onChange={(value) => updateFilter("situation", value)}
                              options={[
                                { value: "", label: "상관없어요" },
                                ...situations.map((item) => ({ value: item, label: item })),
                              ]}
                            />
                          </label>
                          <label>
                            <span>예산</span>
                            <AppSelect
                              className="condition-select"
                              ariaLabel="예산"
                              value={filters.maxPrice}
                              onChange={(value) => updateFilter("maxPrice", value)}
                              options={[
                                { value: "", label: "상관없어요" },
                                ...priceOptions.map((price) => ({
                                  value: String(price),
                                  label: `${won(price)} 이하`,
                                })),
                              ]}
                            />
                          </label>
                          <label>
                            <span>조리 시간</span>
                            <AppSelect
                              className="condition-select"
                              ariaLabel="조리 시간"
                              value={filters.maxMinutes}
                              onChange={(value) => updateFilter("maxMinutes", value)}
                              options={[
                                { value: "", label: "상관없어요" },
                                ...timeOptions.map((minutes) => ({
                                  value: String(minutes),
                                  label: `${minutes}분 이내`,
                                })),
                              ]}
                            />
                          </label>
                        </div>
                        <div className="spice-level-control">
                          <label htmlFor="recommend-spice-level">매운 단계 · {filters.maxSpice}단계</label>
                          <input id="recommend-spice-level" type="range" min="1" max="10" step="1" value={filters.maxSpice}
                            aria-label="추천받을 최대 매운 단계"
                            onChange={(event) => updateFilter("maxSpice", event.target.value)} />
                          <p>{spiceBenchmarks[Number(filters.maxSpice) - 1]}까지 추천해요. 7단계는 신라면 정도예요.</p>
                        </div>
                        <div className="condition-toggles" role="group" aria-label="제외 조건">
                          <label>
                            <input type="checkbox" role="switch" checked={filters.noMeat}
                              onChange={(event) => updateFilter("noMeat", event.target.checked)} />
                            <span className="condition-switch" aria-hidden="true" />
                            <span>고기 제외</span>
                          </label>
                        </div>
                        <div className="condition-footer">
                          <span className="condition-count" aria-live="polite">
                            {initialLoading ? "메뉴 불러오는 중" : matchedCount ? (
                              <><strong>{matchedCount}가지</strong> 메뉴가 조건에 맞아요</>
                            ) : "정확히 맞는 메뉴가 없어요"}
                          </span>
                          <button type="button" className="condition-reset" onClick={resetConditions}>초기화</button>
                          <button type="button" className="spin-button condition-spin" onClick={spin} disabled={loading || initialLoading}>
                            <Sparkles size={18} />
                            {loading ? "고르는 중…" : matchedCount === 0 && !initialLoading ? "가까운 메뉴 추천" : "잇픽 돌리기"}
                          </button>
                        </div>
                      </div>
                      </>
                    )}
                    {!isEditingConditions &&
                      (loading || error || emptyReason || result) && (
                        <div
                          className="recommendation-panel"
                          ref={resultRef}
                          aria-live="polite"
                        >
                          <div className="recommendation-panel-heading">
                            <div>
                              <span className="eyebrow">오늘의 잇픽</span>
                              <h3>
                                {loading
                                  ? "메뉴를 고르고 있어요"
                                  : error
                                    ? "잠시 문제가 생겼어요"
                                    : emptyReason
                                      ? "다른 메뉴를 골라 볼까요?"
                                      : "오늘은 이 메뉴 어때요?"}
                              </h3>
                            </div>
                            <button type="button" className="mobile-edit-conditions" disabled={loading} onClick={() => setConditionDraft({ filters, disliked })}>
                              <SlidersHorizontal size={17} /> 조건 수정
                            </button>
                            <span
                              className="recommendation-orbit"
                              aria-hidden="true"
                            >
                              <Sparkles size={18} />
                            </span>
                          </div>
                          {loading && (
                            <div
                              className="recommendation-status"
                              role="status"
                            >
                              <span
                                className="recommendation-loader"
                                aria-hidden="true"
                              />
                              <div>
                                <strong>취향에 맞는 메뉴를 찾고 있어요</strong>
                                <p>
                                  고른 조건을 바탕으로 메뉴를 살펴보는 중이에요.
                                </p>
                              </div>
                            </div>
                          )}
                          {!loading && error && (
                            <div
                              className="recommendation-status is-error"
                              role="alert"
                            >
                              <X size={20} />
                              <div>
                                <strong>{error}</strong>
                                <p>
                                  잠시 후 다시 시도하거나 조건을 바꿔 보세요.
                                </p>
                              </div>
                            </div>
                          )}
                          {!loading && !error && emptyReason && (
                            <div className="recommendation-status">
                              <Compass size={21} />
                              <div>
                                <strong>
                                  {emptyReason.includes("이번 추천에서 제외")
                                    ? "이 메뉴는 이번 추천에서 제외했어요"
                                    : "조건에 맞는 메뉴를 찾지 못했어요"}
                                </strong>
                                <p>{emptyReason}</p>
                              </div>
                            </div>
                          )}
                          {!loading && !error && !emptyReason && result && (
                            <article
                              className="result-card in-panel-result"
                              key={result.id}
                              style={
                                {
                                  "--result-image": `url("${result.image}")`,
                                } as CSSProperties
                              }
                            >
                              <div className="result-art">
                                <img
                                  className="food-art food-photo"
                                  src={result.image}
                                  alt={`${result.name} 사진`}
                                  loading="eager"
                                  decoding="async"
                                  fetchPriority="high"
                                  width={900}
                                  height={900}
                                />
                                <span className="result-badge">
                                  <Sparkles size={14} /> 오늘의 추천
                                </span>
                              </div>
                              <div className="result-copy">
                                <span className="eyebrow">
                                  {result.category} · 오늘의 선택
                                </span>
                                <h3>{result.name}</h3>
                                <div className="result-facts">
                                  <span>
                                    <Wallet size={16} /> 약 {won(result.price)}
                                  </span>
                                  <span>
                                    <Clock3 size={16} /> {result.minutes}분
                                  </span>
                                  <span>
                                    맵기 {menuSpiceLevel(result.spicy)}단계 · {spiceBenchmarks[menuSpiceLevel(result.spicy) - 1]}
                                  </span>
                                </div>
                                <p className="recommendation-description">
                                  {result.description}
                                </p>
                                {resultReasons.length > 0 && (
                                  <p className="recommendation-note">
                                    <Sparkles size={14} />{" "}
                                    {resultReasons.join(" · ")}
                                  </p>
                                )}
                                {resultReasons.length === 0 && (
                                  <p className="recommendation-note">
                                    <Sparkles size={14} /> 선택한 메뉴 범위에서
                                    무작위로 골랐어요.
                                  </p>
                                )}
                                {relaxedFilters.length > 0 && (
                                  <p className="recommendation-note">
                                    <Sparkles size={14} />{" "}
                                    {relaxedFilters.join(", ")} 조건을 넓혀
                                    가까운 메뉴를 골랐어요.
                                  </p>
                                )}
                                {relaxedRecent && (
                                  <p className="recommendation-note">
                                    추천 메뉴를 한 바퀴 돌아 이전 메뉴도 다시
                                    포함했어요.
                                  </p>
                                )}
                                <div className="result-footer">
                                  <button
                                    className="reroll"
                                    onClick={spin}
                                    disabled={loading}
                                  >
                                    <RefreshCw size={17} /> 다시 뽑기
                                  </button>
                                  <button
                                    className="dislike"
                                    onClick={() => dislike(result)}
                                  >
                                    <ThumbsDown size={17} /> 이번엔 싫어요
                                  </button>
                                </div>
                                {menuActions(result)}
                              </div>
                            </article>
                          )}
                          {!loading && (error || emptyReason) && (
                            <div className="recommendation-recovery">
                              <button className="spin-button" onClick={spin}>
                                <RefreshCw size={17} /> 다시 뽑기{" "}
                                <ArrowRight size={17} />
                              </button>
                            </div>
                          )}
                          <button
                            className="edit-conditions-button"
                            onClick={() => {
                              setIsEditingConditions(true);
                              requestAnimationFrame(() =>
                                document
                                  .querySelector("#pick")
                                  ?.scrollIntoView({
                                    behavior: "smooth",
                                    block: "start",
                                  }),
                              );
                            }}
                          >
                            <SlidersHorizontal size={17} />{" "}
                            <span>조건을 수정하시겠어요?</span>{" "}
                            <ArrowRight size={17} />
                          </button>
                        </div>
                      )}
                  </div>
                </section>
              </div>
              {conditionDraft && (
                <MobileConditionSheet
                  draft={conditionDraft}
                  categories={categories}
                  situations={situations}
                  onChange={setConditionDraft}
                  onClose={() => setConditionDraft(null)}
                  onRecommend={() => {
                    setConditionDraft(null);
                    setFilters(conditionDraft.filters);
                    setDisliked(conditionDraft.disliked);
                    void recommendMenu(conditionDraft.filters, conditionDraft.disliked);
                  }}
                />
              )}
            </>
          ) : view === "explore" ? (
            <section className="workspace-page explore-page">
              <div className="workspace-heading">
                <span className="eyebrow">탐색</span>
                <h1>전체 메뉴</h1>
                <p>이름, 음식 종류, 가격, 조리 시간으로 메뉴를 찾아보세요.</p>
              </div>
              <div className="explore-tools glass-panel">
                <div className="browse-search">
                  <Search size={18} aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="메뉴명, 재료, 음식 종류 검색"
                    aria-controls="browse-results"
                    value={browseQuery}
                    onChange={(event) => setBrowseQuery(event.target.value)}
                    placeholder="메뉴명, 재료, 음식 종류 검색"
                  />
                  {browseQuery && (
                    <button
                      className="browse-search-clear"
                      aria-label="검색어 지우기"
                      onClick={() => setBrowseQuery("")}
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
                <div className="browse-sort">
                  <span>정렬</span>
                  <AppSelect
                    className="browse-sort-control"
                    ariaLabel="정렬"
                    value={browseSort}
                    onChange={(value) =>
                      setBrowseSort(value as typeof browseSort)
                    }
                    options={[
                      { value: "recommended", label: "기본 순서" },
                      { value: "price", label: "가격 낮은 순" },
                      { value: "price-desc", label: "가격 높은 순" },
                      { value: "time", label: "조리 시간 짧은 순" },
                      { value: "time-desc", label: "조리 시간 긴 순" },
                      { value: "spice", label: "덜 매운 순" },
                      { value: "name", label: "이름 순" },
                    ]}
                  />
                </div>
                <button
                  className={`browse-filter-toggle ${showBrowseFilters ? "is-open" : ""}`}
                  aria-expanded={showBrowseFilters}
                  aria-controls="browse-filter-panel"
                  onClick={() => setShowBrowseFilters((open) => !open)}
                >
                  <SlidersHorizontal size={17} />
                  상세 필터
                  {activeBrowseFilterCount > 0 && (
                    <span>{activeBrowseFilterCount}</span>
                  )}
                  <ChevronDown size={15} />
                </button>
              </div>
              {showBrowseFilters && (
                <div
                  className="browse-filter-panel glass-panel"
                  id="browse-filter-panel"
                >
                  <label className="browse-filter-field">
                    <span>먹는 상황</span>
                    <AppSelect
                      className="browse-select-wrap"
                      ariaLabel="먹는 상황"
                      value={browseSituation}
                      onChange={setBrowseSituation}
                      options={[
                        { value: "", label: "상관없어요" },
                        ...situations.map((situation) => ({
                          value: situation,
                          label: situation,
                        })),
                      ]}
                    />
                  </label>
                  <label className="browse-filter-field">
                    <span>예산</span>
                    <AppSelect
                      className="browse-select-wrap"
                      ariaLabel="예산"
                      value={browseMaxPrice}
                      onChange={setBrowseMaxPrice}
                      options={[
                        { value: "", label: "상관없어요" },
                        ...[
                          5000, 10000, 15000, 20000, 30000, 50000, 70000,
                          100000,
                        ].map((price) => ({
                          value: String(price),
                          label: `${won(price)} 이하`,
                        })),
                      ]}
                    />
                  </label>
                  <label className="browse-filter-field">
                    <span>준비 시간</span>
                    <AppSelect
                      className="browse-select-wrap"
                      ariaLabel="준비 시간"
                      value={browseMaxMinutes}
                      onChange={setBrowseMaxMinutes}
                      options={[
                        { value: "", label: "상관없어요" },
                        ...[10, 20, 30, 45, 60].map((minutes) => ({
                          value: String(minutes),
                          label: `${minutes}분 이내`,
                        })),
                      ]}
                    />
                  </label>
                  <label className="browse-filter-field">
                    <span>매운 정도</span>
                    <AppSelect
                      className="browse-select-wrap"
                      ariaLabel="매운 정도"
                      value={browseSpice}
                      onChange={setBrowseSpice}
                      options={[
                        { value: "any", label: "모든 맵기" },
                        { value: "zero", label: "맵지 않아요" },
                        { value: "mild", label: "순한 편" },
                        { value: "spicy", label: "매콤한 편" },
                      ]}
                    />
                  </label>
                  <label className="browse-filter-field">
                    <span>만드는 방법</span>
                    <AppSelect
                      className="browse-select-wrap"
                      ariaLabel="만드는 방법"
                      value={browseRecipeKind}
                      onChange={setBrowseRecipeKind}
                      options={[
                        { value: "any", label: "모두 보기" },
                        { value: "home", label: "집에서 요리" },
                        { value: "assembly", label: "간편 조합" },
                      ]}
                    />
                  </label>
                  <label className="browse-meat-toggle">
                    <input
                      type="checkbox"
                      checked={browseNoMeat}
                      onChange={(event) =>
                        setBrowseNoMeat(event.target.checked)
                      }
                    />
                    <span className="browse-meat-check">
                      {browseNoMeat && <Check size={14} />}
                    </span>
                    <span>
                      <strong>고기 없는 메뉴</strong>
                      <small>메뉴 데이터에 표시된 재료 기준</small>
                    </span>
                  </label>
                  {activeBrowseFilterCount > 0 && (
                    <button
                      className="browse-filter-reset"
                      onClick={resetBrowseFilters}
                    >
                      필터 초기화
                    </button>
                  )}
                </div>
              )}
              <div
                className="browse-categories"
                role="group"
                aria-label="메뉴 분류"
              >
                {categories.map((category) => (
                  <button
                    key={category}
                    className={browseCategory === category ? "selected" : ""}
                    aria-pressed={browseCategory === category}
                    onClick={() => setBrowseCategory(category)}
                  >
                    {category === "전체" ? "모든 메뉴" : category}
                  </button>
                ))}
              </div>
              <div className="browse-results-heading" id="browse-results">
                <strong>
                  <span className="browse-count" key={browsedMenus.length}>
                    {browsedMenus.length}
                  </span>
                  개 메뉴
                </strong>
                <span>
                  {browseQuery.trim()
                    ? `“${browseQuery.trim()}”에 맞는 메뉴를 찾았어요.`
                    : "가격과 시간은 메뉴 데이터의 예상값이에요."}
                </span>
              </div>
              <AdSlot placement="explore" />
              {browsedMenus.length ? (
                <div className="browse-grid">
                  {browsedMenus.map((menu, index) => (
                    <article
                      className="browse-card"
                      key={menu.id}
                      style={{
                        animationDelay: `${Math.min(index, 8) * 35}ms`,
                      }}
                    >
                      <div className="browse-card-art">
                        <img
                          className="food-art food-photo"
                          src={menu.image}
                          alt={`${menu.name} 음식 사진`}
                          loading={index < 4 ? "eager" : "lazy"}
                          decoding="async"
                          fetchPriority={index < 2 ? "high" : "auto"}
                        />
                      </div>
                      <div className="browse-card-copy">
                        <span className="eyebrow">{menu.category}</span>
                        <h2>{menu.name}</h2>
                        <p>{menu.description}</p>
                        <div className="browse-facts">
                          <span>
                            <Wallet size={15} /> 약 {won(menu.price)}
                          </span>
                          <span>
                            <Clock3 size={15} /> {menu.minutes}분
                          </span>
                        </div>
                        {menuActions(menu, true)}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="workspace-empty">
                  <Search size={30} />
                  <h2>검색 결과가 없어요</h2>
                  <p>
                    메뉴 이름이나 재료를 다르게 입력하거나 필터를 조정해 보세요.
                  </p>
                  <button className="clear-search" onClick={resetBrowseFilters}>
                    모두 보기
                  </button>
                </div>
              )}
            </section>
          ) : view === "planner" ? (
            <section className="workspace-page planner-page">
              <div className="workspace-heading">
                <span className="eyebrow">식단</span>
                <h1>주간 식단</h1>
                <p>이번 주 식사를 날짜별로 정리하고 메뉴를 미리 담아 보세요.</p>
                <div className="meal-shortcuts">
                  <button type="button" onClick={() => setMealTool("training")}><Dumbbell size={17} /> 운동 식단</button>
                </div>
              </div>
              {workspaceNotice && noticeView === "planner" && (
                <p className="workspace-notice" role="status">
                  {workspaceNotice}
                </p>
              )}
              <div className="planner-summary">
                <div>
                  <CalendarDays size={19} />
                  <span>
                    <strong>{plannedCount}</strong>개 메뉴 예정
                  </span>
                </div>
                <div>
                  <BookOpen size={19} />
                  <span>레시피가 있는 메뉴는 바로 열어 볼 수 있어요</span>
                </div>
              </div>
              <div className="planner-add glass-panel">
                <div className="planner-add-title">
                  <span className="section-icon">
                    <CalendarPlus size={21} />
                  </span>
                  <div>
                    <strong>식단에 메뉴 추가</strong>
                    <small>날짜와 메뉴를 선택해 주세요.</small>
                  </div>
                </div>
                <label className="planner-field">
                  <span>날짜</span>
                  <input
                    type="date"
                    value={plannerDate}
                    onChange={(event) => setPlannerDate(event.target.value)}
                  />
                </label>
                <label className="planner-field">
                  <span>메뉴</span>
                  <AppSelect
                    className="planner-select-control"
                    ariaLabel="식단에 추가할 메뉴"
                    value={plannerMenuId || menus[0]?.id || ""}
                    onChange={setPlannerMenuId}
                    options={menus.map((menu) => ({
                      value: menu.id,
                      label: `${menu.name} · ${menu.category}`,
                    }))}
                  />
                </label>
                <button
                  className="spin-button planner-add-button"
                  disabled={!menus.length}
                  onClick={() => {
                    const menu = menus.find(
                      (item) => item.id === (plannerMenuId || menus[0]?.id),
                    );
                    if (menu) addToPlan(menu, plannerDate);
                  }}
                >
                  <CalendarPlus size={17} /> 식단에 추가
                </button>
                {result && (
                  <button
                    className="planner-result-button"
                    onClick={() => addToPlan(result, plannerDate)}
                  >
                    <Sparkles size={16} /> 오늘의 추천 메뉴 담기 · {result.name}
                  </button>
                )}
              </div>
              <div className="week-toolbar">
                <button
                  className="icon-button"
                  aria-label="이전 주"
                  onClick={() => {
                    const date = dateFromKey(plannerDate);
                    date.setDate(date.getDate() - 7);
                    setPlannerDate(dateKey(date));
                  }}
                >
                  <ArrowLeft size={17} />
                </button>
                <strong>{weekRangeLabel(weekDates[0], weekDates[6])}</strong>
                <button
                  className="icon-button"
                  aria-label="다음 주"
                  onClick={() => {
                    const date = dateFromKey(plannerDate);
                    date.setDate(date.getDate() + 7);
                    setPlannerDate(dateKey(date));
                  }}
                >
                  <ArrowRight size={17} />
                </button>
                <button
                  className="week-today"
                  onClick={() => setPlannerDate(dateKey(new Date()))}
                >
                  오늘
                </button>
              </div>
              <div className="week-grid">
                {weekDates.map((day) => {
                  const dayMenus = Array.isArray(plans[day]) ? plans[day] : [];
                  const isToday = day === dateKey(new Date());
                  return (
                    <article
                      className={`week-day ${isToday ? "is-today" : ""} ${plannerDate === day ? "is-selected" : ""}`}
                      key={day}
                    >
                      <button
                        className="week-day-heading"
                        onClick={() => setPlannerDate(day)}
                        aria-label={`${dateLabel(day, { weekday: "long" })} 선택`}
                      >
                        <span>{weekdayLabel(day)}</span>
                        <time dateTime={day}>
                          {dateLabel(day, { year: undefined })}
                        </time>
                        {isToday && <small>오늘</small>}
                      </button>
                      {dayMenus.length ? (
                        <ul>
                          {dayMenus.map((id, index) => {
                            const menu = menus.find((item) => item.id === id);
                            if (!menu) return null;
                            return (
                              <li key={`${day}-${id}-${index}`}>
                                <button
                                  className="week-menu"
                                  onClick={() => setRecipeMenu(menu)}
                                  title={`${menu.name} 레시피 열기`}
                                >
                                  <strong>{menu.name}</strong>
                                  <small>
                                    {menu.category} · {menu.minutes}분
                                  </small>
                                </button>
                                <button
                                  className="remove-plan"
                                  aria-label={`${menu.name} 식단에서 삭제`}
                                  onClick={() => removePlan(day, index)}
                                >
                                  <X size={14} />
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="week-empty">아직 계획이 없어요</p>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ) : view === "history" ? (
            <section className="workspace-page history-page">
              <div className="workspace-heading">
                <span className="eyebrow">기록</span>
                <h1>식사 기록</h1>
                <p>먹은 메뉴를 날짜별로 확인하고 기록을 관리할 수 있어요.</p>
              </div>
              {workspaceNotice && noticeView === "history" && (
                <p className="workspace-notice" role="status">
                  {workspaceNotice}
                </p>
              )}
              <div className="planner-summary">
                <div>
                  <History size={19} />
                  <span>
                    <strong>{mealCount}</strong>끼를 기록했어요
                  </span>
                </div>
                <div>
                  <Heart size={19} />
                  <span>자주 먹는 메뉴를 찜해 다시 찾아보세요</span>
                </div>
              </div>
              {Object.keys(mealLog)
                .filter(
                  (day) => Array.isArray(mealLog[day]) && mealLog[day].length,
                )
                .sort((a, b) => b.localeCompare(a)).length ? (
                <div className="history-days">
                  {Object.keys(mealLog)
                    .filter(
                      (day) =>
                        Array.isArray(mealLog[day]) && mealLog[day].length,
                    )
                    .sort((a, b) => b.localeCompare(a))
                    .map((day) => (
                      <section className="history-day" key={day}>
                        <h2>
                          <CalendarDays size={18} />
                          {dateLabel(day, { weekday: "long", year: "numeric" })}
                        </h2>
                        <div className="history-list">
                          {mealLog[day].map((id, index) => {
                            const menu = menus.find((item) => item.id === id);
                            if (!menu) return null;
                            return (
                              <article
                                className="history-item"
                                key={`${day}-${id}-${index}`}
                              >
                                <img
                                  className="food-art food-photo"
                                  src={menu.image}
                                  alt={`${menu.name} 음식 일러스트`}
                                  loading="lazy"
                                />
                                <div className="history-item-copy">
                                  <span className="eyebrow">
                                    {menu.category}
                                  </span>
                                  <h3>{menu.name}</h3>
                                  <p>{menu.description}</p>
                                </div>
                                <button
                                  className="history-recipe"
                                  onClick={() => setRecipeMenu(menu)}
                                >
                                  <BookOpen size={16} /> 레시피
                                </button>
                                <button
                                  className="remove-plan"
                                  aria-label={`${menu.name} 기록 삭제`}
                                  onClick={() => removeMeal(day, index)}
                                >
                                  <X size={15} />
                                </button>
                              </article>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                </div>
              ) : (
                <div className="workspace-empty">
                  <History size={32} />
                  <h2>아직 식사 기록이 없어요</h2>
                  <p>
                    추천 메뉴를 먹었다면 ‘오늘 먹었어요’를 눌러 기록해 보세요.
                  </p>
                  <button
                    className="spin-button"
                    onClick={() => navigateTo("pick")}
                  >
                    메뉴 고르기 <ArrowRight size={17} />
                  </button>
                </div>
              )}
            </section>
          ) : view === "community" ? (
            <Community
              key={socialUser?.id ?? "guest"}
              userId={socialUser?.id ?? null}
              panel={communityPanel}
              onPanelChange={setCommunityPanel}
              onLogin={() => void beginSocialSignIn("google")}
              onRecipe={setRecipeMenu}
            />
          ) : (
            <section className="favorites-section">
              <div className="favorites-top">
                <span className="eyebrow">찜</span>
                <h1>찜한 메뉴</h1>
                <p>저장한 메뉴를 살펴보고 레시피나 장소를 확인하세요.</p>
              </div>
              {favoriteMenus.length ? (
                <>
                  <div className="favorites-tools">
                    <span>{favoriteMenus.length}개 메뉴를 모아 뒀어요</span>
                    <label className="favorite-search">
                      <Search size={17} aria-hidden="true" />
                      <span className="sr-only">찜한 메뉴 검색</span>
                      <input
                        value={favoriteQuery}
                        onChange={(event) =>
                          setFavoriteQuery(event.target.value)
                        }
                        placeholder="메뉴나 종류 검색"
                      />
                    </label>
                  </div>
                  {visibleFavorites.length ? (
                    <div className="favorites-grid">
                      {visibleFavorites.map((menu) => (
                        <article key={menu.id} className="favorite-card">
                          <img
                            className="food-art food-photo"
                            src={menu.image}
                            alt={`${menu.name} 음식 일러스트`}
                            loading="lazy"
                          />
                          <div className="favorite-copy">
                            <span className="eyebrow">{menu.category}</span>
                            <h2>{menu.name}</h2>
                            <p>{menu.description}</p>
                            <div className="favorite-facts">
                              <span>{won(menu.price)}</span>
                              <span>{menu.minutes}분</span>
                            </div>
                            {menuActions(menu, true)}
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="favorites-empty">
                      <Search size={30} />
                      <h2>찾는 메뉴가 없어요</h2>
                      <p>다른 이름이나 음식 종류로 검색해 보세요.</p>
                      <button
                        className="clear-search"
                        onClick={() => setFavoriteQuery("")}
                      >
                        검색어 지우기
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="favorites-empty">
                  <Heart size={35} />
                  <h2>아직 찜한 메뉴가 없어요</h2>
                  <p>마음에 드는 메뉴가 나오면 하트를 눌러 모아 보세요.</p>
                  <button
                    className="spin-button"
                    onClick={() => navigateTo("pick")}
                  >
                    메뉴 고르기 <ArrowRight size={17} />
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      </main>
      <footer className="site-footer">
        <div>
          <span className="footer-brand">
            <span className="brand-mark">
              <UtensilsCrossed size={16} />
            </span>{" "}
            잇픽
          </span>
          <p>찜·식단·기록은 이 기기에 자동 저장돼요.</p>
        </div>
        <div className="footer-end">
          <span>메뉴 가격과 조리 시간은 예시이며 실제와 다를 수 있어요.</span>
          <span>
            <a href="/terms.html">이용약관</a>
            <a href="/privacy.html">개인정보 안내</a>
          </span>
        </div>
      </footer>
      {mealTool && (
        <Modal title={mealTool === "school" ? "오늘 학교 급식" : "AI 식단 만들기"} onClose={() => setMealTool(null)} className={mealTool === "school" ? "modal-school-meals" : "modal-training-meals"}>
          {mealTool === "school" ? <SchoolMeals /> : (
            <TrainingMeals
              menus={menus}
              date={plannerDate}
              onOpenPlanner={() => {
                setMealTool(null);
                navigateTo("planner");
              }}
              onSave={(ids, day) => {
                setPlans((prev) => ({
                  ...prev,
                  [day]: [...new Set([...(prev[day] ?? []), ...ids])],
                }));
                setPlannerDate(day);
              }}
            />
          )}
        </Modal>
      )}
      {recipeMenu && (
        <RecipeModal
          menu={recipeMenu}
          onClose={() => setRecipeMenu(null)}
          shopping={shopping}
          setShopping={setShopping}
        />
      )}
      {placesMenu && (
        <PlacesModal
          menu={placesMenu}
          onClose={() => setPlacesMenu(null)}
          serverApiAvailable={serverApiAvailable}
        />
      )}
    </div>
  );
}

export default App;

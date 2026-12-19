import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CalendarPlus,
  Check,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ExternalLink,
  GraduationCap,
  RefreshCw,
  Search,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import type { Menu } from "./catalog";
import type { School, SchoolMeal } from "./school-types";

const schoolPortal = "https://academy.prompie.com/";
const neisSource = "https://www.data.go.kr/data/15139198/openapi.do";
const unavailable =
  "나이스에서 급식 정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.";
const allergenNames = [
  "난류",
  "우유",
  "메밀",
  "땅콩",
  "대두",
  "밀",
  "고등어",
  "게",
  "새우",
  "돼지고기",
  "복숭아",
  "토마토",
  "아황산류",
  "호두",
  "닭고기",
  "쇠고기",
  "오징어",
  "조개류",
  "잣",
];

function koreaToday() {
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  return parts
    .filter((part) => ["year", "month", "day"].includes(part.type))
    .map((part) => part.value)
    .join("-");
}

async function schoolRequest<T>(
  path: string,
  params: Record<string, string>,
  signal: AbortSignal,
) {
  // Prefer the same-origin server when available; the published static app
  // falls back to NEIS's public, read-only endpoint without exposing a key.
  try {
    const response = await fetch(
      `/api/school/${path}?${new URLSearchParams(params)}`,
      { signal },
    );
    const result = (await response.json().catch(() => null)) as
      | { ok: true; data: T }
      | { ok: false; error: { message: string; code: string } }
      | null;
    if (result?.ok) return result.data;
    if (
      result &&
      !result.ok &&
      !["NEIS_NOT_CONFIGURED", "NEIS_UNAVAILABLE"].includes(result.error.code)
    ) {
      throw new Error(result.error.message);
    }
  } catch (cause) {
    if (signal.aborted) throw cause;
    if (cause instanceof Error && cause.message !== "Failed to fetch") {
      throw cause;
    }
  }

  const dataset = path === "search" ? "schoolInfo" : "mealServiceDietInfo";
  const fields: Record<string, string> =
    path === "search"
      ? { SCHUL_NM: params.q }
      : {
          ATPT_OFCDC_SC_CODE: params.office,
          SD_SCHUL_CODE: params.school,
          MLSV_YMD: params.date?.replaceAll("-", ""),
        };
  const url = new URL(`https://open.neis.go.kr/hub/${dataset}`);
  url.search = new URLSearchParams({
    Type: "json",
    pIndex: "1",
    pSize: "50",
    ...fields,
  }).toString();
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(unavailable);
  const payload = (await response.json()) as Record<string, unknown>;
  const parts = Array.isArray(payload[dataset])
    ? (payload[dataset] as Record<string, unknown>[])
    : [];
  const code =
    (payload.RESULT as { CODE?: string } | undefined)?.CODE ??
    parts
      .flatMap((part) =>
        Array.isArray(part.head)
          ? (part.head as Record<string, unknown>[])
          : [],
      )
      .map((head) => (head.RESULT as { CODE?: string } | undefined)?.CODE)
      .find(Boolean);
  if (code === "INFO-200") return [] as T;
  if (code && code !== "INFO-000") throw new Error(unavailable);
  const rows = parts.flatMap((part) =>
    Array.isArray(part.row) ? (part.row as Record<string, string>[]) : [],
  );
  if (path === "search") {
    return rows
      .filter(
        (row) =>
          /^[A-Z][0-9]{2}$/.test(row.ATPT_OFCDC_SC_CODE ?? "") &&
          /^[0-9]{7}$/.test(row.SD_SCHUL_CODE ?? ""),
      )
      .map((row) => ({
        id: row.SD_SCHUL_CODE,
        office: row.ATPT_OFCDC_SC_CODE,
        name: row.SCHUL_NM,
        address: row.ORG_RDNMA || row.LCTN_SC_NM || "",
      }))
      .sort((a, b) => Number(b.name === params.q) - Number(a.name === params.q))
      .slice(0, 20) as T;
  }
  return rows.map((row) => ({
    kind: row.MMEAL_SC_NM,
    calories: row.CAL_INFO ?? "",
    dishes: (row.DDISH_NM ?? "")
      .split(/<br\s*\/?\s*>/i)
      .map((dish) => dish.trim())
      .filter(Boolean)
      .map((dish) => {
        const codes = dish.match(/\(([\d.\s]+)\)\s*$/);
        return {
          name: codes ? dish.slice(0, codes.index).trim() : dish,
          allergens: codes
            ? codes[1]
                .split(".")
                .map(Number)
                .filter((n) => n >= 1 && n <= 19)
            : [],
        };
      }),
  })) as T;
}

export function SchoolMeals() {
  const [query, setQuery] = useState("");
  const [schools, setSchools] = useState<School[] | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [date, setDate] = useState(koreaToday);
  const [meals, setMeals] = useState<SchoolMeal[] | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);

  async function run<T>(
    path: string,
    params: Record<string, string>,
    onResult: (value: T) => void,
  ) {
    current.current?.abort();
    const request = new AbortController();
    current.current = request;
    setPending(true);
    setError("");
    try {
      const value = await schoolRequest<T>(path, params, request.signal);
      if (!request.signal.aborted) onResult(value);
    } catch (cause) {
      if (!request.signal.aborted)
        setError(cause instanceof Error ? cause.message : unavailable);
    } finally {
      if (!request.signal.aborted) setPending(false);
    }
  }

  function loadMeals(selected: School, day: string) {
    setMeals(null);
    return run<SchoolMeal[]>(
      "meals",
      { office: selected.office, school: selected.id, date: day },
      setMeals,
    );
  }

  function shiftDate(amount: number) {
    const selected = new Date(`${date}T12:00:00+09:00`);
    selected.setDate(selected.getDate() + amount);
    const next = selected.toISOString().slice(0, 10);
    setDate(next);
    if (school) void loadMeals(school, next);
  }

  return (
    <div className="meal-tool school-meal-tool">
      {!school && (
        <>
          <div className="school-tool-intro">
            <span className="school-tool-icon">
              <GraduationCap size={18} />
            </span>
            <div>
              <strong>학교 이름을 검색해 보세요</strong>
              <p>오늘과 다른 날짜의 공개 급식도 확인할 수 있어요.</p>
            </div>
          </div>
          <form
            className="meal-tool-form"
            onSubmit={(event) => {
              event.preventDefault();
              setSchool(null);
              setSchools(null);
              setMeals(null);
              void run<School[]>("search", { q: query.trim() }, setSchools);
            }}
          >
            <label htmlFor="school-query">학교 이름</label>
            <div className="meal-tool-inputs">
              <input
                id="school-query"
                placeholder="학교 이름 (예: 서울고등학교)"
                value={query}
                maxLength={60}
                onChange={(event) => setQuery(event.target.value)}
              />
              <button
                type="submit"
                className="meal-tool-primary"
                disabled={query.trim().length < 2 || pending}
              >
                <Search size={17} /> 검색
              </button>
            </div>
          </form>
        </>
      )}
      {schools !== null &&
        !school &&
        (schools.length ? (
          <ul className="school-results" aria-label="검색된 학교">
            {schools.map((item) => (
              <li key={`${item.office}-${item.id}`}>
                <button
                  type="button"
                  onClick={() => {
                    setSchool(item);
                    void loadMeals(item, date);
                  }}
                >
                  <strong>{item.name}</strong>
                  <small>{item.address}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status">
            학교를 찾지 못했어요. 학교의 정식 이름으로 다시 검색해 보세요.
          </p>
        ))}
      {school && (
        <div className="school-selected">
          <div className="school-selected-name">
            <strong>{school.name}</strong>
            <small>{school.address}</small>
          </div>
          <button
            className="school-change"
            type="button"
            onClick={() => {
              setSchool(null);
              setSchools(null);
              setMeals(null);
            }}
          >
            학교 변경
          </button>
          <div className="school-date-tools" aria-label="급식 날짜 선택">
            <button
              type="button"
              aria-label="하루 전"
              onClick={() => shiftDate(-1)}
            >
              <ChevronLeft size={17} />
            </button>
            <input
              aria-label="급식 날짜"
              type="date"
              value={date}
              onChange={(event) => {
                const value = event.target.value;
                if (!value) return;
                setDate(value);
                void loadMeals(school, value);
              }}
            />
            <button
              type="button"
              onClick={() => {
                const today = koreaToday();
                setDate(today);
                void loadMeals(school, today);
              }}
            >
              <CalendarDays size={15} /> 오늘
            </button>
            <button
              type="button"
              aria-label="하루 뒤"
              onClick={() => shiftDate(1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      )}
      {pending && (
        <p className="school-loading" role="status">
          <span />
          급식표를 불러오고 있어요
        </p>
      )}
      {error && (
        <p className="meal-tool-status" role="alert">
          {error}
        </p>
      )}
      {meals &&
        (meals.length ? (
          meals.map((meal) => (
            <section key={meal.kind} className="school-meal">
              <h3>
                <span className="school-meal-title">
                  <UtensilsCrossed size={19} aria-hidden="true" />
                  {meal.kind}
                </span>
                <small>{meal.calories || "오늘의 급식"}</small>
              </h3>
              <ul>
                {meal.dishes.map((dish, index) => (
                  <li key={index}>
                    <strong>{dish.name}</strong>
                    {dish.allergens.length > 0 && (
                      <small>
                        {dish.allergens
                          .map((code) => allergenNames[code - 1])
                          .join(", ")}
                      </small>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))
        ) : (
          <p role="status">
            이 날짜에 공개된 급식 정보가 없어요. 다른 날짜를 선택해 보세요.
          </p>
        ))}
      <div className="meal-tool-links school-sources">
        <span>교육부 나이스 급식 자료 · 알레르기는 학교 원재료 안내도 확인해 주세요</span>
        <a href={neisSource} target="_blank" rel="noreferrer">
          데이터 안내 <ExternalLink size={14} />
        </a>
        <a href={schoolPortal} target="_blank" rel="noreferrer">
          Prompie 학교 정보 <ExternalLink size={14} />
        </a>
      </div>
    </div>
  );
}

type MealGoal = "balanced" | "strength" | "endurance" | "light";
type PlanSlot = "아침" | "점심" | "저녁";
type PlannedMeal = { slot: PlanSlot; menu: Menu; reason: string };
type PlannedDay = { date: string; meals: PlannedMeal[] };

const mealGoalLabels: Record<MealGoal, string> = {
  balanced: "균형 있게",
  strength: "근력 운동",
  endurance: "달리기·유산소",
  light: "가볍게 먹기",
};
const mealSlotCategories: Record<PlanSlot, string[]> = {
  아침: ["브런치", "편의점", "베이커리·빵", "샐러드·건강식", "한식"],
  점심: ["한식", "일식", "중식", "샐러드·건강식", "동남아", "양식", "분식"],
  저녁: ["한식", "해산물", "일식", "중식", "양식", "인도·커리", "유럽·지중해", "중동·아랍"],
};
const proteinCue = /닭|치킨|고기|소고기|돼지|연어|참치|고등어|생선|두부|달걀|계란|콩|렌틸|새우|오징어/;
const energyCue = /밥|면|파스타|빵|감자|커리|비빔|죽|우동|국수/;

function moveDate(date: string, offset: number) {
  const next = new Date(`${date}T12:00:00`);
  next.setDate(next.getDate() + offset);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
}

function planReason(menu: Menu, slot: PlanSlot, goal: MealGoal) {
  if (goal === "strength" && proteinCue.test(menu.name)) return "운동하는 날 든든하게";
  if (goal === "endurance" && energyCue.test(menu.name)) return "움직이는 날 잘 어울려요";
  if (goal === "light" && (menu.category === "샐러드·건강식" || menu.minutes <= 20)) return "부담 없이 간단하게";
  if (slot === "아침" && menu.minutes <= 15) return "아침에 빠르게 챙기기 좋아요";
  if (menu.hasRecipe) return "집에서도 만들어 볼 수 있어요";
  return `${menu.category} 메뉴를 골랐어요`;
}

function generateMealPlan(
  menus: Menu[],
  options: { goal: MealGoal; noMeat: boolean; noSpicy: boolean; budget: number; maxMinutes: number },
  startDate: string,
): { days: PlannedDay[]; available: number } {
  const eligible = menus.filter((menu) =>
    menu.category !== "디저트" &&
    (!options.noMeat || !menu.meat) &&
    (!options.noSpicy || menu.spicy === 0) &&
    (!options.budget || menu.price <= options.budget) &&
    (!options.maxMinutes || menu.minutes <= options.maxMinutes),
  );
  if (!eligible.length) return { days: [], available: 0 };

  const used = new Set<string>();
  const slots: PlanSlot[] = ["아침", "점심", "저녁"];
  const days = Array.from({ length: 7 }, (_, dayIndex) => {
    const perDayCategoryCount = new Map<string, number>();
    const meals = slots.map((slot) => {
      const unused = eligible.filter((menu) => !used.has(menu.id));
      const pool = unused.length ? unused : eligible;
      const preference = mealSlotCategories[slot];
      const ranked = pool.map((menu) => {
        const categoryIndex = preference.indexOf(menu.category);
        let score = categoryIndex < 0 ? 0 : (preference.length - categoryIndex) * 1.8;
        score -= (perDayCategoryCount.get(menu.category) ?? 0) * 2.7;
        if (options.goal === "strength" && proteinCue.test(menu.name)) score += 2.2;
        if (options.goal === "endurance" && energyCue.test(menu.name)) score += 1.8;
        if (options.goal === "light" && menu.category === "샐러드·건강식") score += 2.4;
        if (menu.hasRecipe) score += 0.3;
        score += Math.random() * 2.2;
        return { menu, score };
      }).sort((a, b) => b.score - a.score);
      const chosen = ranked[Math.floor(Math.random() * Math.min(4, ranked.length))]?.menu ?? ranked[0].menu;
      used.add(chosen.id);
      perDayCategoryCount.set(chosen.category, (perDayCategoryCount.get(chosen.category) ?? 0) + 1);
      return { slot, menu: chosen, reason: planReason(chosen, slot, options.goal) };
    });
    return { date: moveDate(startDate, dayIndex), meals };
  });
  return { days, available: eligible.length };
}

export function TrainingMeals({
  menus,
  date,
  onSave,
  onOpenPlanner,
}: {
  menus: Menu[];
  date: string;
  onSave: (ids: string[], date: string) => void;
  onOpenPlanner: () => void;
}) {
  const [goal, setGoal] = useState<MealGoal>("balanced");
  const [noMeat, setNoMeat] = useState(false);
  const [noSpicy, setNoSpicy] = useState(false);
  const [budget, setBudget] = useState("");
  const [maxMinutes, setMaxMinutes] = useState("");
  const [startDate, setStartDate] = useState(date);
  const [days, setDays] = useState<PlannedDay[]>([]);
  const [available, setAvailable] = useState(0);
  const [message, setMessage] = useState("");
  const [savedDates, setSavedDates] = useState<string[]>([]);

  useEffect(() => setStartDate(date), [date]);

  function createPlan() {
    const result = generateMealPlan(menus, {
      goal,
      noMeat,
      noSpicy,
      budget: Number(budget) || 0,
      maxMinutes: Number(maxMinutes) || 0,
    }, startDate);
    setAvailable(result.available);
    setDays(result.days);
    setSavedDates([]);
    if (!result.days.length) {
      setMessage("조건에 맞는 메뉴가 없어요. 예산이나 조리 시간 제한을 조금 넓혀 주세요.");
    } else if (result.available < 21) {
      setMessage(`조건에 맞는 메뉴 ${result.available}개를 찾았어요. 21끼를 채우기 위해 일부 메뉴가 반복될 수 있어요.`);
    } else {
      setMessage(`${result.available}개 메뉴를 살펴 7일 식단을 구성했어요. 메뉴는 다시 만들 때마다 달라져요.`);
    }
  }

  return (
    <div className="meal-tool ai-meal-tool">
      <section className="ai-meal-intro">
        <span className="ai-meal-icon" aria-hidden="true"><Sparkles size={21} /></span>
        <div>
          <span className="eyebrow">잇픽 맞춤 플래너</span>
          <h3>이번 주 식사를 가볍게 짜 볼까요?</h3>
          <p>운동 목적과 예산에 맞춰 160가지 메뉴에서 7일 조합을 만들어요.</p>
        </div>
      </section>

      <div className="ai-meal-controls">
        <label>
          <span>식사 방향</span>
          <span className="ai-meal-select"><select value={goal} onChange={(event) => setGoal(event.target.value as MealGoal)}>
            {Object.entries(mealGoalLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select><ChevronDown size={15} /></span>
        </label>
        <label>
          <span>한 끼 예산</span>
          <span className="ai-meal-select"><select value={budget} onChange={(event) => setBudget(event.target.value)}>
            <option value="">제한 없음</option>
            {[5000, 10000, 15000, 20000, 30000, 50000, 100000].map((value) => <option key={value} value={value}>{value.toLocaleString("ko-KR")}원 이하</option>)}
          </select><ChevronDown size={15} /></span>
        </label>
        <label>
          <span>조리 시간</span>
          <span className="ai-meal-select"><select value={maxMinutes} onChange={(event) => setMaxMinutes(event.target.value)}>
            <option value="">제한 없음</option>
            {[15, 30, 45, 60].map((value) => <option key={value} value={value}>{value}분 이내</option>)}
          </select><ChevronDown size={15} /></span>
        </label>
        <label>
          <span>시작 날짜</span>
          <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
      </div>

      <div className="ai-meal-toggles" role="group" aria-label="식단 제외 조건">
        <label><input type="checkbox" checked={noSpicy} onChange={(event) => setNoSpicy(event.target.checked)} /><span className="ai-toggle-track" aria-hidden="true" /><span>매운 메뉴 제외</span></label>
        <label><input type="checkbox" checked={noMeat} onChange={(event) => setNoMeat(event.target.checked)} /><span className="ai-toggle-track" aria-hidden="true" /><span>고기 메뉴 제외</span></label>
      </div>

      <div className="ai-meal-actions">
        <p>메뉴 가격과 시간은 카탈로그 예상치예요. 칼로리·영양 수치는 임의로 만들지 않아요.</p>
        <button type="button" className="meal-tool-primary" onClick={createPlan}><Sparkles size={17} /> 7일 식단 생성</button>
      </div>

      {message && <p className={`ai-meal-message ${days.length ? "is-ready" : "is-empty"}`} role="status">{message}</p>}
      {days.length > 0 && (
        <section className="ai-plan-results" aria-label="생성된 7일 식단">
          <header><div><span className="eyebrow">이번 주 플랜</span><strong>{available}개 메뉴 중 매일 다른 조합</strong></div><button type="button" onClick={createPlan}><RefreshCw size={15} /> 다시 만들기</button></header>
          <ol className="ai-plan-days">
            {days.map((day) => {
              const dayDate = new Date(`${day.date}T12:00:00`);
              const dateLabel = new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", weekday: "short" }).format(dayDate);
              const saved = savedDates.includes(day.date);
              return (
                <li key={day.date}>
                  <div className="ai-plan-day-heading"><strong>{dateLabel}</strong><button type="button" disabled={saved} onClick={() => { onSave(day.meals.map(({ menu }) => menu.id), day.date); setSavedDates((previous) => [...previous, day.date]); }}>{saved ? <Check size={14} /> : <CalendarPlus size={14} />}{saved ? "저장됨" : "이날 담기"}</button></div>
                  <div className="ai-plan-meals">
                    {day.meals.map(({ slot, menu, reason }) => (
                      <article key={slot}>
                        <span>{slot} · {menu.category}</span>
                        <strong>{menu.name}</strong>
                        <small>{reason}</small>
                        <div><span>약 {menu.price.toLocaleString("ko-KR")}원</span><span>{menu.minutes}분</span></div>
                      </article>
                    ))}
                  </div>
                </li>
              );
            })}
          </ol>
          <button type="button" className="ai-plan-open" onClick={onOpenPlanner}><BookOpen size={16} /> 주간 식단표에서 보기</button>
        </section>
      )}
      <p className="meal-tool-footnote"><BookOpen size={15} /> 규칙 기반 메뉴 조합으로 API 키 없이 작동해요. 건강 상태에 따른 처방이나 영양 분석은 제공하지 않아요.</p>
    </div>
  );
}

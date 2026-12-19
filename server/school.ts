import { Router, type Response } from "express";
import rateLimit from "express-rate-limit";
import type { School, SchoolMeal } from "../src/school-types";

export const schoolRoutes = Router();
const emptyCode = "INFO-200";

function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
) {
  res.status(status).json({ ok: false, error: { code, message } });
}

schoolRoutes.get("/status", (_req, res) => {
  res.json({
    ok: true,
    data: {
      available: true,
      mode: process.env.NEIS_API_KEY?.trim() ? "server" : "public",
    },
  });
});

schoolRoutes.use(
  rateLimit({
    windowMs: 60_000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      ok: false,
      error: { code: "RATE_LIMIT", message: "잠시 후 다시 검색해 주세요." },
    },
  }),
);

type NeisPart = {
  head?: { RESULT?: { CODE?: string } }[];
  row?: Record<string, string>[];
};
async function neisRows(
  endpoint: "schoolInfo" | "mealServiceDietInfo",
  filters: Record<string, string>,
) {
  const key = process.env.NEIS_API_KEY?.trim();
  const url = new URL(`https://open.neis.go.kr/hub/${endpoint}`);
  url.search = new URLSearchParams({
    ...(key ? { KEY: key } : {}),
    Type: "json",
    pIndex: "1",
    pSize: "50",
    ...filters,
  }).toString();
  const result = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!result.ok) throw new Error("NEIS request failed");
  const data = (await result.json()) as {
    RESULT?: { CODE?: string };
  } & Partial<Record<typeof endpoint, NeisPart[]>>;
  const parts = data[endpoint] ?? [];
  const code =
    data.RESULT?.CODE ??
    parts.flatMap((part) => part.head ?? []).find((part) => part.RESULT)?.RESULT
      ?.CODE;
  if (code === emptyCode) return [];
  if (code !== "INFO-000") throw new Error("Unexpected NEIS response");
  return parts.flatMap((part) => part.row ?? []);
}

schoolRoutes.get("/search", async (req, res) => {
  const name = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (
    name.length < 2 ||
    name.length > 60 ||
    !/^[\p{L}\p{N}\s().·-]+$/u.test(name)
  ) {
    sendError(
      res,
      400,
      "INVALID_SCHOOL_NAME",
      "학교 이름을 2~60자로 입력해 주세요.",
    );
    return;
  }
  try {
    const rows = await neisRows("schoolInfo", { SCHUL_NM: name });
    const schools: School[] = rows
      .filter(
        (row) =>
          /^[A-Z][0-9]{2}$/.test(row.ATPT_OFCDC_SC_CODE) &&
          /^[0-9]{7}$/.test(row.SD_SCHUL_CODE),
      )
      .map((row) => ({
        id: row.SD_SCHUL_CODE,
        office: row.ATPT_OFCDC_SC_CODE,
        name: row.SCHUL_NM,
        address: row.ORG_RDNMA || row.LCTN_SC_NM || "",
      }))
      .sort((a, b) => Number(b.name === name) - Number(a.name === name));
    res.json({ ok: true, data: schools.slice(0, 20) });
  } catch {
    sendError(
      res,
      502,
      "NEIS_UNAVAILABLE",
      "나이스에서 학교를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
    );
  }
});

schoolRoutes.get("/meals", async (req, res) => {
  const { office, school, date } = req.query;
  if (
    typeof office !== "string" ||
    !/^[A-Z][0-9]{2}$/.test(office) ||
    typeof school !== "string" ||
    !/^[0-9]{7}$/.test(school) ||
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  ) {
    sendError(
      res,
      400,
      "INVALID_MEAL_QUERY",
      "학교와 날짜를 다시 선택해 주세요.",
    );
    return;
  }
  try {
    const rows = await neisRows("mealServiceDietInfo", {
      ATPT_OFCDC_SC_CODE: office,
      SD_SCHUL_CODE: school,
      MLSV_YMD: date.replaceAll("-", ""),
    });
    const meals: SchoolMeal[] = rows.map((row) => ({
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
    }));
    res.json({ ok: true, data: meals });
  } catch {
    sendError(
      res,
      502,
      "NEIS_UNAVAILABLE",
      "급식 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
    );
  }
});

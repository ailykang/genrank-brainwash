import "server-only";
import { createQuizLoader } from "./quiz-cache";
import path from "node:path";
import { unstable_cache } from "next/cache";
import {
  prepare,
  Missing,
  type Edition,
  type Matrix,
  type Question,
} from "./prepare";
import { topics } from "./quiz";

async function get<T>(path: string): Promise<T> {
  const token = process.env.GENRANK_API_KEY;
  if (!token) throw Error("configuration");
  const response = await fetch("https://www.genrank.com/api/v2/" + path, {
    cache: "no-store",
    redirect: "error",
    headers: { Authorization: "Bearer " + token },
    signal: AbortSignal.timeout(13000),
  });
  if (!response.ok) throw Error(response.status === 429 ? "quota" : "provider");
  return response.json() as Promise<T>;
}

const ranks = unstable_cache(
  async (k: string, w: string) =>
    get<Edition>(
      "categories/" +
        encodeURIComponent(k) +
        "/rankings?language=ko&limit=10&week=" +
        encodeURIComponent(w),
    ),
  ["rank-by-week"],
  { revalidate: 604800 },
);
// 429일 때 뒤의 여섯 요청까지 한꺼번에 보내지 않는다.
async function byTopic<T>(read: (key: string) => Promise<T>) {
  const first = await read(topics[0][0]);
  return [
    first,
    ...(await Promise.all(topics.slice(1).map(([key]) => read(key)))),
  ];
}

type Index = {
  questions: { slug: string; status: string; region_id: string | null }[];
};
const index = unstable_cache(
  async (week: string) => {
    const pages = await byTopic((key) =>
      get<Index>("categories/" + key + "/questions?language=ko"),
    );
    const groups = pages.map((page) =>
      page.questions
        .filter((q) => q.status === "active" && !q.region_id)
        .map((q) => q.slug),
    );
    if (!week || groups.some((g) => !g.length)) throw new Missing();
    return [...new Set(groups.flat())];
  },
  ["questions-v1"],
  { revalidate: 604800 },
);
// 날짜를 캐시 키에 포함하여 한국 시간 일요일에 지난 주 결과를 재사용하지 않는다.
const snapshot = unstable_cache(
  async (week: string) => {
    const slugs = await index(week);
    const matrices = await byTopic((key) =>
      get<Matrix>("categories/" + key + "/matrix?language=ko&limit=10"),
    );
    const results: Question[] = [];
    for (let i = 0; i < slugs.length; i += 50) {
      const batch = slugs
        .slice(i, i + 50)
        .map(encodeURIComponent)
        .join(",");
      const data = await get<{ results: Question[] }>(
        "questions/results?language=ko&slugs=" + batch,
      );
      results.push(...data.results);
    }
    const w = matrices[0]?.window.to_week;
    if (!w) throw new Missing();
    if (w !== week) throw new Missing();
    const editions: (Edition | null)[] = [];
    for (let i = 0; i < topics.length; i += 3) {
      let stop = false;
      const batch = await Promise.all(
        topics.slice(i, i + 3).map(async ([key]) => {
          try {
            return await ranks(key, w);
          } catch (e) {
            console.warn("지난주 순위 조회 실패", key);
            if (
              e instanceof Error &&
              (e.message === "quota" || e.name === "TimeoutError")
            )
              stop = true;
            return null;
          }
        }),
      );
      editions.push(...batch);
      if (stop) break;
    }
    return prepare(matrices, results, editions);
  },
  ["quiz-proof-v1"],
  { revalidate: 21600 },
);

export const loadQuiz = createQuizLoader(
  snapshot,
  process.env.VERCEL
    ? undefined
    : path.join(process.cwd(), ".artifacts", "quiz-cache.json"),
);

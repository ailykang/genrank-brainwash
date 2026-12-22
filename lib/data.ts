import "server-only";
import { createQuizLoader, Quota } from "./quiz-cache";
import path from "node:path";
import { unstable_cache } from "next/cache";
import {
  prepare,
  Missing,
  type Edition,
  type Matrix,
  type Question,
} from "./prepare";
import { day, topics } from "./quiz";

async function get<T>(path: string): Promise<T> {
  const token = process.env.GENRANK_API_KEY;
  if (!token) throw Error("configuration");
  const response = await fetch("https://www.genrank.com/api/v2/" + path, {
    cache: "no-store",
    redirect: "error",
    headers: { Authorization: "Bearer " + token },
    signal: AbortSignal.timeout(13000),
  });
  if (response.status === 429) throw await Quota.fromResponse(response);
  if (!response.ok) throw Error("provider");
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
// 분당 한도에 걸려도 이미 받은 분야를 처음부터 다시 요청하지 않는다.
const matrix = unstable_cache(
  async (key: string, week: string) => {
    const data = await get<Matrix>(
      "categories/" + key + "/matrix?language=ko&limit=10",
    );
    if (
      data.window?.to_week !== week ||
      data.category?.key !== key ||
      !data.rows?.length
    )
      throw new Missing();
    return data;
  },
  ["matrix-by-week"],
  { revalidate: 21600 },
);

// 일·월 한도는 배치의 질문 수만큼 차감된다. 같은 주의 완성된 답변은 재사용한다.
const answers = unstable_cache(
  async (week: string, batch: string) => {
    const data = await get<{ results: Question[] }>(
      "questions/results?language=ko&slugs=" + batch,
    );
    if (
      !data.results?.length ||
      data.results.some((q) => q.week_start !== week)
    )
      throw new Missing();
    return data.results;
  },
  ["answers-by-week"],
  { revalidate: 604800 },
);

async function readWeek(week: string) {
  const slugs = await index(week);
  const matrices = await byTopic((key) => matrix(key, week));
  const results: Question[] = [];
  for (let i = 0; i < slugs.length; i += 50) {
    const batch = slugs
      .slice(i, i + 50)
      .map(encodeURIComponent)
      .join(",");
    results.push(...(await answers(week, batch)));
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
}

const offset = 9 * 3600000;
const snapshot = unstable_cache(
  async (week: string, kstDay: number) => {
    try {
      return { quiz: await readWeek(week) };
    } catch (e) {
      // 자정까지 막힌 응답만 배포 인스턴스끼리 공유한다. 분당 제한은 저장하지 않는다.
      if (
        e instanceof Quota &&
        e.retryAt &&
        e.retryAt >= (kstDay + 1) * day - offset
      )
        return { retryAt: e.retryAt };
      throw e;
    }
  },
  ["quiz-proof-v2"],
  { revalidate: 21600 },
);

export const loadQuiz = createQuizLoader(
  async (week) => {
    const data = await snapshot(week, Math.floor((Date.now() + offset) / day));
    if (data.quiz) return data.quiz;
    throw new Quota(data.retryAt);
  },
  process.env.VERCEL
    ? undefined
    : path.join(process.cwd(), ".artifacts", "quiz-cache.json"),
);

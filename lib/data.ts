import "server-only";
import { unstable_cache } from "next/cache";
import { prepare, Missing, type Matrix, type Question } from "./prepare";
import { topics, sunday, type Quiz } from "./quiz";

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
type Index = {
  questions: { slug: string; status: string; region_id: string | null }[];
};
const index = unstable_cache(
  async (week: string) => {
    const pages = await Promise.all(
      topics.map(([key]) =>
        get<Index>("categories/" + key + "/questions?language=ko"),
      ),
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
  async (week: string, period: number) => {
    if (!period) throw Error("time");
    const slugs = await index(week);
    const matrices = await Promise.all(
      topics.map(([key]) =>
        get<Matrix>("categories/" + key + "/matrix?language=ko&limit=10"),
      ),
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
    return prepare(matrices, results);
  },
  ["quiz-v2"],
  { revalidate: 21600 },
);
let pending: { key: string; promise: Promise<Quiz> } | undefined;
export async function loadQuiz() {
  const now = new Date();
  const week = sunday(now),
    period = Math.floor(+now / 21600000);
  const key = week + "/" + period;
  try {
    if (pending?.key !== key) {
      pending = {
        key,
        promise: snapshot(week, period).finally(() => {
          if (pending?.key === key) pending = undefined;
        }),
      };
    }
    return { quiz: await pending.promise } as const;
  } catch (err) {
    const error =
      err instanceof Missing
        ? "empty"
        : err instanceof Error && err.name === "TimeoutError"
          ? "slow"
          : err instanceof Error && err.message === "quota"
            ? "quota"
            : "error";
    console.warn("GenRank", error);
    return { error } as const;
  }
}

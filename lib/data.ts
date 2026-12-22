import "server-only";
import { unstable_cache } from "next/cache";
import { prepare, Missing, type Matrix, type Question } from "./prepare";
import { topics, sunday, type Choice, type Quiz } from "./quiz";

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

const normalizeName = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[\s·\-_.'"`()\[\]{}&/]+/g, "");

const extendedMatrix = unstable_cache(
  async (week: string, categoryKey: string) => {
    if (!week) throw new Missing();
    return get<Matrix>(
      "categories/" + encodeURIComponent(categoryKey) + "/matrix?language=ko&limit=50",
    );
  },
  ["category-matrix-50-v1"],
  { revalidate: 21600 },
);

type SearchEntity = {
  id: string;
  name: string;
  slug: string;
  aliases?: string[];
  categories?: { key: string }[];
};

type EntityOverview = {
  entity: { name: string; slug: string };
  categories?: { key: string; rank: number; mentions_4w?: number }[];
};

export async function lookupCustomChoice(
  categoryKey: string,
  rawQuery: string,
): Promise<{ found: boolean; choice: Choice }> {
  const query = rawQuery.trim();
  const normQ = normalizeName(query);
  const week = sunday(new Date());
  const matrix = await extendedMatrix(week, categoryKey);
  const services = matrix.surfaces ?? [];

  const totalMentionsOf = (row: Matrix["rows"][number]) =>
    services.reduce((sum, { model_id }) => {
      const cell = row.cells.find((c) => c.model_id === model_id);
      return sum + (cell && Number.isFinite(cell.mentions) ? cell.mentions : 0);
    }, 0);

  const topRow = matrix.rows.find((r) => r.rank === 1) || matrix.rows[0];
  const topName = topRow?.name ?? "";
  const topMentions = topRow ? Math.round(totalMentionsOf(topRow)) : 0;

  // 1) 현재 카테고리 상위 50 매트릭스에서 정확/정규화 일치 검색
  const matrixHit = matrix.rows.find(
    (r) =>
      normalizeName(r.name) === normQ ||
      normalizeName(r.slug) === normQ ||
      normalizeName(r.slug.replace(/-\d+$/, "")) === normQ,
  );
  if (matrixHit) {
    const mentions = Math.round(totalMentionsOf(matrixHit));
    const maxByModel = services.map(({ model_id }) => {
      let bestRate = 0;
      for (const r of matrix.rows) {
        const cell = r.cells.find((c) => c.model_id === model_id);
        if (cell && cell.trials > 0) {
          bestRate = Math.max(bestRate, cell.mentions / cell.trials);
        }
      }
      return bestRate;
    });
    const affinity = services.map(({ model_id }, idx) => {
      const cell = matrixHit.cells.find((c) => c.model_id === model_id);
      const rate = cell && cell.trials > 0 ? cell.mentions / cell.trials : 0;
      const denom = maxByModel[idx];
      return denom > 0 ? Math.min(100, Math.round((rate / denom) * 100)) : 0;
    });
    return {
      found: true,
      choice: {
        name: matrixHit.name,
        slug: matrixHit.slug,
        rank: matrixHit.rank,
        affinity: affinity.length === 6 ? affinity : [0, 0, 0, 0, 0, 0],
        mentions,
        topName,
        topMentions,
      },
    };
  }

  // 2) GenRank 공식 엔티티 검색 API (GET /entities/search)
  const searchRes = await get<{ entities?: SearchEntity[] }>(
    "entities/search?language=ko&q=" + encodeURIComponent(query),
  );
  const candidates = searchRes.entities ?? [];
  const exact =
    candidates.find(
      (e) =>
        normalizeName(e.name) === normQ ||
        normalizeName(e.slug) === normQ ||
        e.aliases?.some((a) => normalizeName(a) === normQ),
    ) ||
    candidates.find(
      (e) =>
        e.categories?.some((c) => c.key === categoryKey) &&
        (normalizeName(e.name).includes(normQ) ||
          normQ.includes(normalizeName(e.name))),
    );

  if (exact && /^[\p{L}\p{N}_.-]+$/u.test(exact.id) && exact.id !== "." && exact.id !== "..") {
    const overview = await get<EntityOverview>(
      "entities/" + encodeURIComponent(exact.id) + "/overview?language=ko",
    );
    const catInfo =
      overview.categories?.find((c) => c.key === categoryKey) ||
      overview.categories?.[0];
    const mentions = Math.max(0, Math.round(catInfo?.mentions_4w ?? 0));
    const rank =
      catInfo && Number.isInteger(catInfo.rank) && catInfo.rank >= 1
        ? catInfo.rank
        : 0;
    if (rank >= 1 && mentions > 0) {
      const ratio =
        topMentions > 0
          ? Math.min(100, Math.round((mentions / topMentions) * 100))
          : 0;
      return {
        found: true,
        choice: {
          name: overview.entity.name || exact.name,
          slug: overview.entity.slug || exact.slug,
          rank,
          affinity: [ratio, ratio, ratio, ratio, ratio, ratio],
          mentions,
          topName,
          topMentions,
        },
      };
    }
  }

  // 3) DB에 없거나 언급 0건 → AI 6곳이 아예 모르는 1% 취향!
  return {
    found: false,
    choice: {
      name: query,
      slug: "",
      rank: 0,
      affinity: [0, 0, 0, 0, 0, 0],
      mentions: 0,
      topName,
      topMentions,
      unknown: true,
    },
  };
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

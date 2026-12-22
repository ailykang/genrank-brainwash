import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { Missing } from "./prepare";
import { sunday, topics, validProof, type Quiz } from "./quiz";
import bundled from "./quiz-fallback.json";

const hour = 3600000;
export class Quota extends Error {
  constructor(readonly retryAt?: number) {
    super("quota");
  }

  static async fromResponse(response: Response, now = Date.now()) {
    const seconds = Number(response.headers.get("Retry-After"));
    if (Number.isSafeInteger(seconds) && seconds > 0 && seconds <= 32 * 86400)
      return new Quota(now + seconds * 1000);
    const body = await response.json().catch(() => null);
    const at = Date.parse(body?.retry_at);
    return new Quota(at > now && at <= now + 32 * 24 * hour ? at : undefined);
  }
}

export type FallbackReason = "empty" | "slow" | "quota" | "error";
type Result =
  | {
      quiz: Quiz;
      error?: never;
      fallbackReason?: FallbackReason;
      retryAt?: number;
    }
  | {
      quiz?: never;
      error: FallbackReason;
      fallbackReason?: never;
      retryAt?: never;
    };

// 구버전·부분 저장본이 문항이나 점수 계산을 깨뜨리지 않도록 확인한다.
export function validQuiz(value: unknown, week: string): value is Quiz {
  const quiz = value as Quiz | null;
  const text = (s: unknown) => typeof s === "string" && s.trim().length > 0;
  const count = (n: unknown) =>
    typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  return (
    !!quiz &&
    typeof quiz.week === "string" &&
    /^20\d\d-\d\d-\d\d$/.test(quiz.week) &&
    quiz.week <= week &&
    new Date(quiz.week).getUTCDay() === 0 &&
    new Date(quiz.week).toISOString().slice(0, 10) === quiz.week &&
    count(quiz.questionCount) &&
    quiz.questionCount > 0 &&
    Array.isArray(quiz.models) &&
    quiz.models.length === 6 &&
    quiz.models.every(text) &&
    (!quiz.tracking ||
      (Array.isArray(quiz.tracking) &&
        quiz.tracking.length === topics.length &&
        quiz.tracking.every(
          (rows) =>
            Array.isArray(rows) &&
            rows.every(
              (row) =>
                row &&
                text(row.slug) &&
                count(row.rank) &&
                row.rank >= 1 &&
                row.rank <= 10,
            ),
        ))) &&
    Array.isArray(quiz.choices) &&
    quiz.choices.length === topics.length &&
    quiz.choices.every(
      (group) =>
        Array.isArray(group) &&
        group.length === 4 &&
        group.every(
          (item) =>
            item &&
            text(item.name) &&
            text(item.slug) &&
            count(item.rank) &&
            item.rank > 0 &&
            item.rank <= 10 &&
            text(item.topName) &&
            count(item.mentions) &&
            count(item.topMentions) &&
            (item.previousRank === undefined ||
              (count(item.previousRank) && item.previousRank > 0)) &&
            (item.proof === undefined || validProof(item.proof)) &&
            Array.isArray(item.affinity) &&
            item.affinity.length === 6 &&
            item.affinity.every((n: number) => count(n) && n <= 100),
        ),
    )
  );
}

async function fromDisk(file: string) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT")
      console.warn("퀴즈 저장본 읽기 실패");
    return null;
  }
}

async function save(file: string, key: string, quiz: Quiz) {
  try {
    await mkdir(path.dirname(file), { recursive: true });
    const pending = file + "." + crypto.randomUUID() + ".tmp";
    await writeFile(pending, JSON.stringify({ key, quiz }), "utf8");
    await rename(pending, file);
  } catch {
    console.warn("퀴즈 저장본 갱신 실패");
  }
}

// 로컬은 디스크를 함께 사용한다. 배포본에는 공개 문항만 담은 실측본을 포함한다.
export function createQuizLoader(
  fetchQuiz: (week: string) => Promise<Quiz>,
  file?: string,
  clock = Date.now,
) {
  let memo:
    | {
        key: string;
        until: number;
        quiz: Quiz;
        fallbackReason?: FallbackReason;
        retryAt?: number;
      }
    | undefined;
  let pending: { key: string; promise: Promise<Result> } | undefined;

  async function resolve(week: string, key: string): Promise<Result> {
    const saved = file ? await fromDisk(file) : null;
    const disk = validQuiz(saved?.quiz, week)
      ? (saved.quiz as Quiz)
      : undefined;
    if (disk?.week === week && saved.key === key) {
      memo = { key, until: clock() + hour, quiz: disk };
      return { quiz: disk };
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      // Bound the whole chain, including slow batches. Next's data cache can
      // still finish warming after the page has returned a dated snapshot.
      const quiz = await Promise.race([
        fetchQuiz(week),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new DOMException("timeout", "TimeoutError")),
            8500,
          );
        }),
      ]);
      if (!validQuiz(quiz, week) || quiz.week !== week) throw new Missing();
      memo = { key, until: clock() + hour, quiz };
      if (file) await save(file, key, quiz);
      return { quiz };
    } catch (err) {
      const error =
        err instanceof Missing
          ? "empty"
          : err instanceof Error && err.name === "TimeoutError"
            ? "slow"
            : err instanceof Error && err.message === "quota"
              ? "quota"
              : "error";
      const quiz = [memo?.quiz, disk, bundled]
        .filter((q): q is Quiz => validQuiz(q, week))
        .sort((a, b) => b.week.localeCompare(a.week))[0];
      const retryAt =
        err instanceof Quota && err.retryAt && err.retryAt > clock()
          ? err.retryAt
          : undefined;
      console.warn(
        "GenRank",
        error,
        quiz?.week ?? "저장본 없음",
        retryAt ? new Date(retryAt).toISOString() : "",
      );
      if (!quiz) return { error };
      // 실패한 응답은 정상 실측본을 덮어쓰지 않으며 새로고침마다 재시도하지 않는다.
      memo = {
        key,
        until:
          retryAt ??
          clock() + (error === "quota" || error === "empty" ? 15 : 1) * 60000,
        quiz,
        fallbackReason: error,
        retryAt,
      };
      return { quiz, fallbackReason: error, retryAt };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  return async (): Promise<Result> => {
    const now = clock();
    const week = sunday(new Date(now));
    const key = week + "/" + Math.floor(now / (6 * hour));
    if (memo && (memo.key === key || memo.retryAt) && memo.until > now)
      return {
        quiz: memo.quiz,
        fallbackReason: memo.fallbackReason,
        retryAt: memo.retryAt,
      };
    if (pending?.key !== key) {
      const promise = resolve(week, key).finally(() => {
        if (pending?.key === key) pending = undefined;
      });
      pending = { key, promise };
    }
    return pending.promise;
  };
}

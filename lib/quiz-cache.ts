import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { Missing } from "./prepare";
import { sunday, topics, type Quiz } from "./quiz";
import bundled from "./quiz-fallback.json";

const hour = 3600000;
type Result = { quiz: Quiz; error?: never } | {
  quiz?: never;
  error: "empty" | "slow" | "quota" | "error";
};

// 구버전·부분 저장본이 문항이나 점수 계산을 깨뜨리지 않도록 확인한다.
export function validQuiz(value: unknown, week: string): value is Quiz {
  const quiz = value as Quiz | null;
  const text = (s: unknown) => typeof s === "string" && s.trim().length > 0;
  const count = (n: unknown) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  return !!quiz && typeof quiz.week === "string" &&
    /^20\d\d-\d\d-\d\d$/.test(quiz.week) && quiz.week <= week &&
    new Date(quiz.week).getUTCDay() === 0 &&
    new Date(quiz.week).toISOString().slice(0, 10) === quiz.week &&
    count(quiz.questionCount) && quiz.questionCount > 0 &&
    Array.isArray(quiz.models) && quiz.models.length === 6 && quiz.models.every(text) &&
    Array.isArray(quiz.choices) && quiz.choices.length === topics.length &&
    quiz.choices.every(group => Array.isArray(group) && group.length === 4 &&
      group.every(item => item && text(item.name) && text(item.slug) &&
        count(item.rank) && item.rank > 0 && item.rank <= 10 &&
        text(item.topName) && count(item.mentions) && count(item.topMentions) &&
        (item.previousRank === undefined || (count(item.previousRank) && item.previousRank > 0)) &&
        Array.isArray(item.affinity) && item.affinity.length === 6 &&
        item.affinity.every((n: number) => count(n) && n <= 100)));
}

async function fromDisk(file: string) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") console.warn("퀴즈 저장본 읽기 실패");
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
  let memo: { key: string; until: number; quiz: Quiz } | undefined;
  let pending: { key: string; promise: Promise<Result> } | undefined;

  async function resolve(week: string, key: string): Promise<Result> {
    const saved = file ? await fromDisk(file) : null;
    const disk = validQuiz(saved?.quiz, week) ? saved.quiz as Quiz : undefined;
    if (disk?.week === week && saved.key === key) {
      memo = { key, until: clock() + hour, quiz: disk };
      return { quiz: disk };
    }

    try {
      const quiz = await fetchQuiz(week);
      if (!validQuiz(quiz, week) || quiz.week !== week) throw new Missing();
      memo = { key, until: clock() + hour, quiz };
      if (file) await save(file, key, quiz);
      return { quiz };
    } catch (err) {
      const error = err instanceof Missing ? "empty"
        : err instanceof Error && err.name === "TimeoutError" ? "slow"
        : err instanceof Error && err.message === "quota" ? "quota" : "error";
      const quiz = [memo?.quiz, disk, bundled]
        .filter((q): q is Quiz => validQuiz(q, week))
        .sort((a, b) => b.week.localeCompare(a.week))[0];
      console.warn("GenRank", error, quiz?.week ?? "저장본 없음");
      if (!quiz) return { error };
      // 실패한 응답은 정상 실측본을 덮어쓰지 않으며 새로고침마다 재시도하지 않는다.
      memo = { key, until: clock() + (error === "quota" || error === "empty" ? 15 : 1) * 60000, quiz };
      return { quiz };
    }
  }

  return async (): Promise<Result> => {
    const now = clock();
    const week = sunday(new Date(now));
    const key = week + "/" + Math.floor(now / (6 * hour));
    if (memo?.key === key && memo.until > now) return { quiz: memo.quiz };
    if (pending?.key !== key) {
      const promise = resolve(week, key).finally(() => {
        if (pending?.key === key) pending = undefined;
      });
      pending = { key, promise };
    }
    return pending.promise;
  };
}

import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { Missing } from "../lib/prepare";
import { createQuizLoader, Quota, validQuiz } from "../lib/quiz-cache";
import bundled from "../lib/quiz-fallback.json";

const start = Date.parse(bundled.week);
const unavailable = async () => {
  throw Error("quota");
};

test("429는 짧은 분당 제한과 6시간 경계를 넘는 한도 모두 Retry-After 이후에만 재조회한다", async () => {
  for (const seconds of [23, 7 * 3600]) {
    let now = start,
      calls = 0;
    const blocked = await Quota.fromResponse(
      new Response(null, {
        status: 429,
        headers: { "Retry-After": String(seconds) },
      }),
      now,
    );
    const load = createQuizLoader(
      async () => {
        if (++calls === 1) throw blocked;
        return bundled;
      },
      undefined,
      () => now,
    );
    const at = start + seconds * 1000;
    assert.equal((await load()).retryAt, at);
    now = at - 1;
    assert.equal((await load()).retryAt, at);
    assert.equal(calls, 1);
    now = at;
    assert.equal((await load()).fallbackReason, undefined);
    assert.equal(calls, 2);
  }
});

test("헤더가 없으면 유효한 retry_at만 쓰고 잘못된 오류 본문은 무시한다", async () => {
  const at = start + 123000;
  const response = Response.json(
    { retry_at: new Date(at).toISOString() },
    { status: 429 },
  );
  assert.equal((await Quota.fromResponse(response, start)).retryAt, at);
  assert.equal(
    (await Quota.fromResponse(new Response("bad"), start)).retryAt,
    undefined,
  );
});

test("저장 파일과 메모리가 없어도 429에서 7문항을 복구하고 재시도와 중복 호출을 제한한다", async () => {
  let now = start;
  let calls = 0;
  const load = createQuizLoader(
    async () => {
      if (++calls === 1) return unavailable();
      return { ...bundled, questionCount: 50 };
    },
    undefined,
    () => now,
  );
  const results = await Promise.all([load(), load(), load()]);
  assert.ok(results.every((r) => r.quiz?.choices.length === 7));
  assert.deepEqual((await load()).quiz, bundled);
  assert.equal(calls, 1);
  now += 15 * 60000;
  assert.equal((await load()).quiz?.questionCount, 50);
  assert.equal(calls, 2);
});

test("재시작 시 현재 구간은 저장본을 먼저 사용하고 다음 주 한도 초과 시 측정 주차를 보존한다", async () => {
  const file = path.join(
    await mkdtemp(path.join(tmpdir(), "genrank-")),
    "quiz-cache.json",
  );
  const now = start + 7 * 86400000;
  const live = { ...bundled, week: new Date(now).toISOString().slice(0, 10) };
  await createQuizLoader(
    async () => live,
    file,
    () => now,
  )();
  const original = await readFile(file, "utf8");
  let calls = 0;
  const offline = async () => {
    calls++;
    return unavailable();
  };
  assert.deepEqual(
    (await createQuizLoader(offline, file, () => now)()).quiz,
    live,
  );
  assert.equal(calls, 0);
  const later = createQuizLoader(offline, file, () => now + 7 * 86400000);
  assert.deepEqual((await later()).quiz, live);
  assert.equal(calls, 1);
  assert.equal(await readFile(file, "utf8"), original);
  await writeFile(file, "{");
  assert.deepEqual(
    (await createQuizLoader(offline, file, () => now)()).quiz,
    bundled,
  );
});

test("손상된 선택지, 점수 누락, 미래 주차는 재사용하지 않는다", () => {
  assert.ok(validQuiz(bundled, bundled.week));
  assert.ok(!validQuiz({ ...bundled, choices: [[]] }, bundled.week));
  const broken = structuredClone(bundled);
  broken.choices[0][0].affinity.pop();
  assert.ok(!validQuiz(broken, bundled.week));
  assert.ok(!validQuiz(bundled, "2020-01-05"));
});

test("저장본을 써도 첫 응답과 캐시 적중 모두 원인을 전달한다", async () => {
  for (const [error, reason] of [
    [new Missing(), "empty"],
    [new DOMException("timeout", "TimeoutError"), "slow"],
    [Error("quota"), "quota"],
    [Error("provider"), "error"],
  ] as const) {
    const load = createQuizLoader(
      async () => {
        throw error;
      },
      undefined,
      () => start,
    );
    for (let i = 0; i < 2; i++) {
      const result = await load();
      assert.equal(result.quiz?.week, bundled.week);
      assert.equal(result.fallbackReason, reason);
    }
  }
});

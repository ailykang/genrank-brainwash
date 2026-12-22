import assert from "node:assert/strict";
import test from "node:test";
import {
  pack,
  unpack,
  replayFor,
  restoreReceipt,
  validProof,
  priorWeek,
  type Receipt,
} from "../lib/quiz";
import { createQuizLoader } from "../lib/quiz-cache";
import snapshot from "../lib/quiz-fallback.json";

const { week, choices, questionCount, models } = snapshot;
const picks = [0, 1, 2, 0, 3, 2, 1].map((j, i) => choices[i][j]);
const receipt: Receipt = { week, models, questionCount, picks };

test("429 저장본의 모든 보기에 실제 질문과 전주 비교가 있다", async () => {
  const load = createQuizLoader(
    async () => {
      throw new Error("quota");
    },
    undefined,
    () => Date.parse(week),
  );
  const result = await load();
  assert.equal(result.fallbackReason, "quota");
  assert.equal(result.quiz?.choices.flat().length, 28);
  for (const p of result.quiz!.choices.flat()) {
    assert.ok(validProof(p.proof));
    assert.ok(p.previousRank);
    if (p.rank === 1) assert.equal(p.proof.first, p.proof.leaderFirst);
  }
});

test("16,384개 조합 모두 공유 후 질문·선택·역전 쌍·시점이 복원된다", () => {
  for (let n = 0; n < 4 ** choices.length; n++) {
    const picks = choices.map((g, i) => g[(n >> (2 * i)) & 3]);
    const replay = replayFor(choices, picks);
    if (replay) {
      replay.index = replay.pairs.length - 1;
      replay.past = true;
    }
    const selected = n % picks.length;
    const encoded = pack({
      ...receipt,
      picks,
      selected,
      replay,
      lift: { more: 0, total: 16384 },
    });
    assert.ok(encoded.length <= 5000);
    const decoded = unpack(encoded);
    assert.ok(decoded);
    assert.equal(decoded.selected, selected);
    assert.deepEqual(
      decoded.picks.map((p) => p.proof),
      picks.map((p) => p.proof),
    );
    assert.equal(decoded.replay?.index, replay?.index);
    assert.equal(decoded.replay?.past, replay?.past);
    assert.equal(pack(decoded), encoded);
  }
});

test("기존 공유본은 측정 주와 선택이 일치할 때만 보강한다", () => {
  const legacy = unpack(
    pack({ ...receipt, picks: picks.map((p) => ({ ...p, proof: undefined })) }),
  )!;
  const full = restoreReceipt(legacy, snapshot);
  assert.deepEqual(full.picks, picks);
  assert.ok(full.replay?.pairs.length);
  const old = { ...legacy, week: priorWeek(week) };
  assert.equal(restoreReceipt(old, snapshot), old);
  legacy.picks[0].name = "다른 항목";
  assert.equal(restoreReceipt(legacy, snapshot), legacy);
});

test("순서가 바뀌지 않거나 경로와 선택 인덱스가 잘못된 비교는 거부한다", () => {
  const replay = replayFor(choices, picks)!;
  assert.ok(replay);
  assert.equal(
    unpack(
      pack({ ...receipt, replay: { ...replay, index: replay.pairs.length } }),
    ),
    null,
  );
  const bad = structuredClone(replay);
  bad.pairs[0].other.slug = "../경로";
  assert.equal(unpack(pack({ ...receipt, replay: bad })), null);
  const tie = structuredClone(replay);
  tie.pairs[0].other.rank = tie.pairs[0].pick.rank;
  assert.equal(unpack(pack({ ...receipt, replay: tie })), null);
});

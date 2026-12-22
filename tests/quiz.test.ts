import assert from "node:assert/strict";
import test from "node:test";
import {
  calendar,
  pack,
  priorWeek,
  score,
  sunday,
  topics,
  unpack,
  weekName,
  type Receipt,
} from "../lib/quiz";
import { prepare, Missing, type Matrix, type Question } from "../lib/prepare";

function fixture() {
  const week = "2026-12-20";
  const surfaces = Array.from({ length: 6 }, (_, i) => ({
    name: "모델" + i,
    model_id: String(i),
  }));
  const matrices: Matrix[] = topics.map(([key]) => ({
    category: { key },
    window: { to_week: week },
    surfaces,
    rows: [1, 2, 3, 4].map((rank) => ({
      id: String(rank),
      slug: key + rank,
      name: "선택" + rank,
      rank,
      cells: surfaces.map(({ model_id }) => ({
        model_id,
        trials: 8,
        mentions: 5 - rank,
      })),
    })),
  }));
  const questions: Question[] = topics.map(([key]) => ({
    week_start: week,
    question: { categories: [key] },
    responses: surfaces.map(({ model_id }) => ({
      model_id,
      status: "ok",
      entities: [{ role: "answer", id: model_id === "0" ? "2" : "1", rank: 1 }],
    })),
  }));
  return { matrices, questions };
}
function perfect(): Receipt {
  return {
    week: "2026-12-20",
    models: ["가", "나", "다", "라", "마", "바"],
    picks: topics.map(([slug, name]) => ({
      slug,
      name,
      rank: 1,
      affinity: [100, 100, 100, 100, 100, 100],
    })),
  };
}
test("한국 자정과 주차 경계", () => {
  assert.equal(sunday(new Date("2026-12-19T14:59:59Z")), "2026-12-13");
  assert.equal(sunday(new Date("2026-12-19T15:00:00Z")), "2026-12-20");
  assert.equal(priorWeek("2026-01-04"), "2025-12-28");
  assert.equal(weekName("2026-12-20"), "2026-52주");
  assert.equal(weekName("2025-12-28"), "2026-01주");
});
test("일요일과 월요일 모두 다음 월요일 오전 9시 한국 시간", () => {
  for (const [date, stamp] of [
    ["2026-12-20", "20261221"],
    ["2026-12-21", "20261228"],
  ]) {
    const ics = calendar(new Date(date), "https://example.org");
    assert.ok(
      ics.includes(
        "DTSTART:" + stamp + "T000000Z\r\nDTEND:" + stamp + "T001000Z",
      ),
    );
  }
});
test("선택된 순위와 실제 1순위 응답에 따라 일치도가 달라짐", () => {
  const { matrices, questions } = fixture();
  const data = prepare(matrices, questions);
  const picks = data.choices.map(
    (options) => options.find((p) => p.rank === 1)!,
  );
  assert.deepEqual(picks[0].affinity, [70, 100, 100, 100, 100, 100]);
  const result = score({ ...data, picks });
  assert.equal(result.total, 97);
  assert.equal(result.last.name, "모델0");
  assert.equal(result.best.value, 100);
  const second = score({
    ...data,
    picks: data.choices.map((opts) => opts.find((p) => p.rank === 2)!),
  });
  assert.equal(second.best.name, "모델0");
  assert.ok(second.total < result.total);
});
test("실제 언급 횟수 변동 및 첫 추천이 없을 때 처리", () => {
  const { matrices, questions } = fixture();
  questions[0].responses[0].entities = [];
  matrices[0].rows[0].cells[0].mentions = 1;
  const data = prepare(matrices, questions);
  assert.equal(data.choices[0].find((p) => p.rank === 1)?.affinity[0], 33);
});
test("빈 데이터나 다른 주차를 혼합하지 않음", () => {
  const { matrices, questions } = fixture();
  assert.throws(() => prepare(matrices, []), Missing);
  matrices[2].window.to_week = "2026-12-13";
  assert.throws(() => prepare(matrices, questions), Missing);
});
test("일치 최댓값, 한글 공유 링크 보존", () => {
  const r = perfect();
  assert.equal(score(r).total, 100);
  assert.deepEqual(unpack(pack(r)), r);
});
test("잘린 링크, 잘못된 경로, 범위를 벗어난 점수 거부", () => {
  assert.equal(unpack("!@#"), null);
  assert.equal(unpack("a".repeat(5001)), null);
  const r = perfect();
  r.picks[1].slug = "..";
  assert.equal(unpack(pack(r)), null);
  const s = perfect();
  s.picks[0].affinity[3] = 101;
  assert.equal(unpack(pack(s)), null);
});

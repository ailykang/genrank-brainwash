import assert from "node:assert/strict";
import test from "node:test";
import {
  calendar,
  crossings,
  liftBaseline,
  settle,
  discovery,
  pack,
  priorWeek,
  score,
  sunday,
  tierOf,
  topics,
  unpack,
  weekName,
  type Receipt,
} from "../lib/quiz";
import { prepare, Missing, type Matrix, type Question } from "../lib/prepare";

test("두 주 모두 순위가 있고 같은 분야 안에서 선후가 바뀐 보기만 찾는다", () => {
  const pick = { name: "A", slug: "a", rank: 1, previousRank: 2, affinity: [] };
  const other = { ...pick, name: "B", slug: "b", rank: 2, previousRank: 1 };
  const stable = { ...pick, slug: "c", rank: 3, previousRank: 4 };
  const group = [pick, other, stable, { ...other, previousRank: undefined }];
  assert.deepEqual(crossings([group, [stable]], [pick, stable]), [
    { i: 0, pick, other, before: -1, after: 1 },
  ]);
  assert.equal(crossings([group], [other])[0].after, -1);
  assert.deepEqual(
    crossings([group], [{ ...pick, previousRank: undefined }]),
    [],
  );
  assert.deepEqual(crossings([group], [{ ...pick, previousRank: 1 }]), []);
});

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
    questionCount: 42,
    picks: topics.map(([slug, name]) => ({
      slug,
      name,
      rank: 1,
      affinity: [100, 100, 100, 100, 100, 100],
      mentions: 24,
      topName: name,
      topMentions: 24,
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

test("선택된 순위·실제 언급 건수·1위 격차·질문 수가 정확히 계산됨", () => {
  const { matrices, questions } = fixture();
  const data = prepare(matrices, questions);
  assert.equal(data.questionCount, 7);
  const picks = data.choices.map((options) =>
    options.find((p) => p.rank === 1)!,
  );
  assert.deepEqual(picks[0].affinity, [70, 100, 100, 100, 100, 100]);
  assert.equal(picks[0].mentions, 24);
  assert.equal(picks[0].topMentions, 24);
  assert.equal(picks[0].topName, "선택1");

  const result = score({ ...data, picks });
  assert.equal(result.total, 97);
  assert.equal(result.title, "AI가 당신을 베꼈습니다");
  assert.equal(result.last.name, "모델0");
  assert.equal(result.best.value, 100);

  const fourth = data.choices.map((opts) => opts.find((p) => p.rank === 4)!);
  assert.equal(fourth[0].mentions, 6);
  assert.equal(fourth[0].topMentions, 24);
  const lowResult = score({ ...data, picks: fourth });
  assert.equal(lowResult.title, "AI가 아직 못 따라온 최강자");
});

test("3단 결과 티어 문구가 최종 확정 카피와 일치함", () => {
  assert.equal(tierOf(90).title, "AI가 당신을 베꼈습니다");
  assert.equal(tierOf(70).title, "AI가 슬쩍 참고하는 사람");
  assert.equal(tierOf(45).title, "AI가 아직 못 따라온 최강자");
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

test("v2 공유 링크 및 기존 v1 공유 링크 하위 호환성 보존", () => {
  const r = perfect();
  assert.equal(score(r).total, 100);
  assert.deepEqual(unpack(pack(r)), r);

  // Legacy v1 receipt (no mentions/topName/topMentions)
  const legacy: Receipt = {
    week: "2026-12-20",
    models: ["가", "나", "다", "라", "마", "바"],
    picks: topics.map(([slug, name]) => ({
      slug,
      name,
      rank: 2,
      affinity: [80, 70, 75, 65, 70, 80],
    })),
  };
  const encodedV1 = pack(legacy);
  assert.deepEqual(unpack(encodedV1), legacy);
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

test("직접 입력 브랜드(DB 미등재 0건 및 하위 순위) 점수 산출과 공유 링크 복원", () => {
  const r = perfect();
  r.picks[0] = {
    name: "우리동네전설맛집",
    slug: "",
    rank: 0,
    affinity: [0, 0, 0, 0, 0, 0],
    mentions: 0,
    topName: "맘스터치",
    topMentions: 39,
    unknown: true,
  };
  r.picks[1] = {
    name: "서브웨이",
    slug: "subway",
    rank: 14,
    affinity: [20, 15, 25, 10, 20, 18],
    mentions: 9,
    topName: "레고",
    topMentions: 38,
  };
  const res = score(r);
  assert.ok(res.total >= 0 && res.total < 100);
  const restored = unpack(pack(r));
  assert.deepEqual(restored, r);
});

test("16,384개 모든 선택 조합에서 점수와 티어가 안정적으로 산출됨", () => {
  const { matrices, questions } = fixture();
  const data = prepare(matrices, questions);
  const seenTiers = new Set<string>();
  for (let mask = 0; mask < 16384; mask++) {
    const picks = data.choices.map((opts, i) => opts[(mask >> (i * 2)) & 3]);
    const res = score({ week: data.week, models: data.models, picks });
    assert.ok(res.total >= 0 && res.total <= 100);
    seenTiers.add(res.level);
  }
  assert.equal(seenTiers.size, 3);
});

test("연속된 주의 같은 분야·항목만 비교하고 공유한다", () => {
  const { matrices, questions } = fixture();
  const ed = {
    category: matrices[0].category,
    week_start: "2026-12-20",
    previous_week: "2026-12-13",
    rankings: [{ id: "1", rank: 1, previous_rank: 3 }],
  };
  const first = (e: typeof ed) =>
    prepare(matrices, questions, [e]).choices[0].find((x) => x.rank === 1)!;
  const r = perfect();
  r.picks[0] = first(ed);
  assert.equal(r.picks[0].previousRank, 3);
  assert.deepEqual(unpack(pack(r)), r);
  assert.equal(
    first({ ...ed, previous_week: "2026-12-06" }).previousRank,
    undefined,
  );
  assert.equal(
    first({ ...ed, category: matrices[1].category }).previousRank,
    undefined,
  );
  assert.equal(first({ ...ed, rankings: [] }).previousRank, undefined);
  matrices[0].rows[0].rank = 5;
  assert.throws(() => prepare(matrices, questions), Missing);
});

test("질문 선택은 실제 같은 주의 추천만 세며 전체 1위를 앞서는 상황을 복원한다", () => {
  const { questions, matrices } = fixture();
  const key = topics[0][0];
  const q = {
    ...questions[0],
    question: {
      categories: [key],
      slug: "burger",
      text: "어떤 햄버거를 고를까?",
    },
  };
  q.responses = q.responses.map((r, i) => ({
    ...r,
    status: i === 5 ? "failed" : "ok",
    entities: [
      { role: "answer", id: i < 4 ? "2" : "1", rank: 1 },
      { role: "source", id: "3", rank: 1 },
    ],
  }));
  const wrongWeek = {
    ...q,
    week_start: "2026-12-13",
    question: { ...q.question, slug: "old" },
  };
  const quiz = prepare(matrices, [wrongWeek, ...questions, q]);
  const picks = quiz.choices.map((row) => row.find((v) => v.rank === 2)!);
  assert.deepEqual(picks[0].proof, {
    ...{ slug: "burger", text: q.question.text },
    first: 4,
    hits: 4,
    valid: 5,
    leaderFirst: 1,
  });
  assert.equal(quiz.choices[0].find((p) => p.rank === 3)?.proof, undefined);
  assert.equal(discovery(picks).reversals, 1);
  assert.equal(discovery(picks).question, 0);
  const receipt = {
    week: quiz.week,
    questionCount: quiz.questionCount,
    models: quiz.models,
    picks,
  };
  assert.deepEqual(unpack(pack(receipt)), JSON.parse(JSON.stringify(receipt)));
  picks[0].proof!.slug = "../bad";
  assert.equal(unpack(pack(receipt)), null);
});

test("비교가 없는 항목, 하락만 있는 주, 공동 상승을 구분한다", () => {
  const picks = perfect().picks;
  assert.equal(discovery(picks).compared, 0);
  picks[2] = { ...picks[2], rank: 4, previousRank: 1 };
  assert.equal(discovery(picks).delta, -3);
  picks[3].previousRank = 2;
  picks[5].previousRank = 2;
  const d = discovery(picks);
  assert.deepEqual(
    [d.focus, d.ties, d.before, d.now, d.compared],
    [3, 2, 1, 2, 3],
  );
});
test("전 조합의 상승 수를 직접 세어 비교하고 누락 주차에서는 생략한다", () => {
  const { questions, matrices } = fixture();
  const quiz = prepare(matrices, questions);
  quiz.choices.forEach((row) =>
    row.forEach((p) => (p.previousRank = p.rank === 1 ? 2 : p.rank)),
  );
  const picks = quiz.choices.map((row) => row.find((p) => p.rank === 2)!);
  const lift = liftBaseline(quiz.choices, picks);
  assert.deepEqual(lift, { more: 4 ** 7 - 3 ** 7, total: 4 ** 7 });
  assert.deepEqual(unpack(pack({ ...quiz, picks, lift }))?.lift, lift);
  assert.equal(
    liftBaseline(
      quiz.choices,
      quiz.choices.map((row) => row.find((p) => p.rank === 1)!),
    )?.more,
    0,
  );
  delete quiz.choices[2][1].previousRank;
  assert.equal(liftBaseline(quiz.choices, picks), undefined);
});
test("예측은 바로 전주의 같은 분야와 항목만 확인하고 미집계는 오답 처리하지 않는다", () => {
  const { questions, matrices } = fixture();
  const quiz = prepare(matrices, questions);
  const saved = {
    ...quiz.choices[0].find((p) => p.rank === 1)!,
    week: priorWeek(quiz.week),
    topic: 0,
  };
  assert.match(settle(quiz, saved)!, /1위 유지 예측 적중/);
  assert.match(settle(quiz, { ...saved, rank: 3 })!, /상승 예측 적중/);
  assert.match(settle(quiz, { ...saved, topic: 1 })!, /확인할 수 없/);
  assert.equal(settle(quiz, { ...saved, week: quiz.week }), null);
});

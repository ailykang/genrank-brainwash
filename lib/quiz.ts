export const topics = [
  ["services-restaurant-brands", "외식", "오늘 점심, 어디서 먹을까요?"],
  ["products-baby-toys", "장난감", "아이에게 선물한다면?"],
  ["content-film-korean", "한국 영화", "오늘 밤 다시 볼 영화는?"],
  ["services-financial-banks", "은행", "월급이 들어올 통장은?"],
  ["places-study-cafes", "스터디카페", "집중하러 어디로 갈까요?"],
  ["software-ecommerce-platforms", "이커머스", "내 가게를 열고 싶은 곳은?"],
  ["products-electronics-audio", "오디오", "출근길에 음악을 듣는다면?"],
] as const;

// Public reference questions for each theme, independent of weekly answer counts.
// Never use these editorial links as proof of a recommendation.
export const topicQuestions = [
  ["restaurant-brands-best-general-3", "햄버거 프랜차이즈"],
  ["toy-brands-trusted-parents-ko", "부모가 신뢰하는 장난감"],
  ["korean-films-all-time-ko", "역대 한국 영화"],
  ["financial-banks-best-general", "주거래 은행"],
  ["study-cafes-best-general", "스터디카페 프랜차이즈"],
  [
    "e-commerce-platforms-easiest-beginners-launching-first-store-ko",
    "처음 여는 온라인 스토어",
  ],
  ["electronics-audio-best-general", "무선 이어폰"],
] as const;

export const source = "https://www.genrank.com/ko-kr";

export type Proof = {
  slug: string;
  text: string;
  first: number;
  hits: number;
  valid: number;
  leaderFirst: number;
};

export function validProof(v: unknown): v is Proof {
  const p = v as Proof;
  return (
    !!p &&
    validText(p.slug) &&
    !/[\\/?#]/.test(p.slug) &&
    p.slug !== "." &&
    p.slug !== ".." &&
    validText(p.text) &&
    [p.first, p.hits, p.valid, p.leaderFirst].every(validCount) &&
    p.hits > 0 &&
    p.first <= p.hits &&
    p.hits <= p.valid &&
    p.leaderFirst <= p.valid &&
    p.valid <= 6
  );
}

export type Choice = {
  name: string;
  slug: string;
  rank: number;
  affinity: number[];
  mentions?: number;
  topName?: string;
  topMentions?: number;
  unknown?: boolean;
  previousRank?: number;
  proof?: Proof;
};

export type Quiz = {
  week: string;
  models: string[];
  choices: Choice[][];
  // The larger window is used only to settle a saved prediction next week.
  tracking?: { slug: string; rank: number }[][];
  questionCount: number;
};

export type Receipt = {
  week: string;
  models: string[];
  picks: Choice[];
  questionCount?: number;
  lift?: { more: number; total: number };
  selected?: number;
  replay?: Replay;
};

type Rival = Pick<Choice, "slug" | "name" | "rank" | "previousRank">;
export type Replay = {
  pairs: ReturnType<typeof crossings>;
  index: number;
  past: boolean;
};

export const day = 86400000;

function koreanDay(now: Date) {
  return new Date(Math.floor((now.getTime() + 9 * 3600000) / day) * day);
}

export function sunday(now = new Date()) {
  const date = koreanDay(now);
  return new Date(+date - date.getUTCDay() * day).toISOString().slice(0, 10);
}

export function priorWeek(week: string) {
  return new Date(Date.parse(week) - 7 * day).toISOString().slice(0, 10);
}

export function weekName(week: string) {
  // GenRank의 일요일 시작일에 해당하는 월요일의 ISO 주차
  const thu = new Date(Date.parse(week) + 4 * day);
  const year = thu.getUTCFullYear();
  const num = Math.floor((+thu - Date.UTC(year, 0, 1)) / (7 * day)) + 1;
  return year + "-" + String(num).padStart(2, "0") + "주";
}

export function calendar(now: Date, origin: string, watch = false) {
  const date = koreanDay(now);
  const monday = new Date(+date + ((8 - date.getUTCDay()) % 7 || 7) * day);
  const stamp = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Taste//AI Test//KO",
    "BEGIN:VEVENT",
    "UID:" + stamp(monday) + "@" + new URL(origin).hostname,
    "DTSTAMP:" + stamp(now),
    "DTSTART:" + stamp(monday),
    "DTEND:" + stamp(new Date(+monday + 600000)),
    watch
      ? "SUMMARY:내가 예측한 AI 추천 순위 확인"
      : "SUMMARY:AI 취향 판독기 다시 하기",
    "URL:" + origin + (watch ? "/?watch=1" : "/"),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export type Tier = {
  level: "high" | "mid" | "low";
  title: string;
  subtitle: string;
};

export function tierOf(total: number): Tier {
  if (total >= 80) {
    return {
      level: "high",
      title: "AI가 당신을 베꼈습니다",
      subtitle:
        "검색 안 해도 이미 정답을 고르셨네요. 당신 취향이 곧 스탠다드입니다.",
    };
  }
  if (total >= 62) {
    return {
      level: "mid",
      title: "AI가 슬쩍 참고하는 사람",
      subtitle: "기본기는 스탠다드, 가끔 AI도 예상 못 하는 한 방이 있네요.",
    };
  }
  return {
    level: "low",
    title: "AI가 아직 못 따라온 최강자",
    subtitle:
      "분야 대표와 다른 선택이 눈에 띄어요. 내 선택이 등장한 질문을 확인해 보세요.",
  };
}

export function score({ models, picks }: Receipt) {
  const avg = (values: number[]) =>
    Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  const matches = models
    .map((name, i) => ({ name, value: avg(picks.map((p) => p.affinity[i])) }))
    .sort((a, b) => b.value - a.value);
  const rankScore = (rank: number) =>
    rank >= 1 ? Math.max(0, 110 - 10 * rank) : 0;
  const total = avg(
    picks.map((p) => 0.35 * rankScore(p.rank) + 0.65 * avg(p.affinity)),
  );
  const best = matches[0],
    last = matches[matches.length - 1];
  const tier = tierOf(total);
  return {
    total,
    best,
    last,
    title: tier.title,
    subtitle: tier.subtitle,
    level: tier.level,
  };
}

// 내 선택의 전주 대비 순위 변화를 한 줄로 요약한다.
export function trendLine(picks: Choice[], prior = "지난주") {
  let up = 0,
    down = 0,
    same = 0,
    none = 0;
  for (const p of picks) {
    if (p.unknown || !p.rank || !p.previousRank) none++;
    else if (p.previousRank > p.rank) up++;
    else if (p.previousRank < p.rank) down++;
    else same++;
  }
  return (
    "내 선택 " +
    picks.length +
    "개 중 " +
    prior +
    "보다 오른 항목 " +
    up +
    "개 · 내린 항목 " +
    down +
    "개" +
    (same ? " · 그대로 " + same + "개" : "") +
    (none ? " (비교 자료 없음 " + none + "개)" : "")
  );
}

const validText = (x: unknown): x is string =>
  typeof x === "string" &&
  x.length > 0 &&
  x.length <= 180 &&
  !/[\x00-\x1f]/.test(x);

const validCount = (x: unknown): x is number =>
  typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 1000000;

export function pack(r: Receipt): string {
  const hasStats = r.picks.some(
    (p) =>
      typeof p.mentions === "number" ||
      typeof p.topMentions === "number" ||
      typeof p.topName === "string" ||
      p.unknown === true ||
      p.rank === 0,
  );
  const data = hasStats
    ? [
        2,
        r.week,
        r.models,
        r.picks.map((p) => [
          p.name,
          p.slug,
          p.rank,
          p.affinity,
          p.mentions ?? 0,
          p.topName ?? p.name,
          p.topMentions ?? p.mentions ?? 0,
          ...(p.proof
            ? [p.previousRank ?? null, p.proof]
            : p.previousRank
              ? [p.previousRank]
              : []),
        ]),
        r.questionCount ?? 0,
        ...(r.replay
          ? [
              r.lift ?? null,
              r.selected ?? null,
              [
                r.replay.index,
                r.replay.past,
                r.replay.pairs.map(({ i, other: o }) => [
                  i,
                  o.name,
                  o.slug,
                  o.rank,
                  o.previousRank,
                ]),
              ],
            ]
          : r.selected !== undefined
            ? [r.lift ?? null, r.selected]
            : r.lift
              ? [r.lift]
              : []),
      ]
    : [
        1,
        r.week,
        r.models,
        r.picks.map((p) => [p.name, p.slug, p.rank, p.affinity]),
      ];
  const packed = btoa(
    Array.from(new TextEncoder().encode(JSON.stringify(data)), (n) =>
      String.fromCharCode(n),
    ).join(""),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  if (packed.length > 5000 && r.replay && r.replay.pairs.length > 1) {
    const { pairs, index, past } = r.replay;
    return pack({ ...r, replay: { pairs: [pairs[index]], index: 0, past } });
  }
  if (packed.length > 5000 && r.picks.some((p) => p.proof)) {
    // Keep the strongest question in exceptionally long legacy URLs.
    const saved = r.picks.filter((p) => p.proof).length;
    const focus = r.selected ?? discovery(r.picks).question;
    return pack({
      ...r,
      selected: saved > 1 ? r.selected : undefined,
      picks: r.picks.map((p, i) =>
        saved > 1 && i === focus ? p : { ...p, proof: undefined },
      ),
    });
  }
  return packed;
}

export function unpack(input: string): Receipt | null {
  if (!/^[a-zA-Z0-9_-]{1,5000}$/.test(input)) return null;
  try {
    const bytes = Uint8Array.from(
      atob(input.replaceAll("-", "+").replaceAll("_", "/")),
      (c) => c.charCodeAt(0),
    );
    const parsed = JSON.parse(
      new TextDecoder("utf8", { fatal: true }).decode(bytes),
    );
    if (!Array.isArray(parsed)) return null;
    const [
      v,
      week,
      models,
      items,
      questionCount,
      packedLift,
      selection,
      replayData,
    ] = parsed;
    const selected = selection === null && replayData ? undefined : selection;
    const lift = packedLift ?? undefined;
    if (
      lift !== undefined &&
      (v !== 2 ||
        !validCount(lift?.total) ||
        !validCount(lift?.more) ||
        lift.more >= lift.total ||
        lift.total > 4 ** topics.length)
    )
      return null;
    if (
      (v !== 1 && v !== 2) ||
      typeof week !== "string" ||
      !/^20\d\d-\d\d-\d\d$/.test(week) ||
      new Date(week).toISOString().slice(0, 10) !== week ||
      new Date(week).getUTCDay() !== 0 ||
      !Array.isArray(models) ||
      models.length !== 6 ||
      !models.every(validText) ||
      !Array.isArray(items) ||
      items.length !== topics.length
    )
      return null;
    const picks: Choice[] = items.map((entry: unknown) => {
      if (!Array.isArray(entry)) throw Error();
      const [name, slug, rank, affinity, mentions, topName, topMentions] =
        entry;
      const isUnknownV2 = v === 2 && rank === 0 && slug === "";
      const validSlug =
        isUnknownV2 ||
        (validText(slug) &&
          slug !== "." &&
          slug !== ".." &&
          !/[\\/?#]/.test(slug));
      const validRank =
        Number.isInteger(rank) &&
        (isUnknownV2 || (rank >= 1 && rank <= (v === 2 ? 1000 : 10)));
      if (
        !validText(name) ||
        !validSlug ||
        !validRank ||
        !Array.isArray(affinity) ||
        affinity.length !== 6 ||
        !affinity.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)
      )
        throw Error();
      if (v === 2) {
        if (
          !validCount(mentions) ||
          !validText(topName) ||
          !validCount(topMentions)
        )
          throw Error();
        const prev = entry[7];
        const proof = entry[8];
        if (proof !== undefined && (!validProof(proof) || isUnknownV2))
          throw Error();
        if (
          prev !== undefined &&
          !(prev === null && proof) &&
          (!validCount(prev) || !prev || isUnknownV2)
        )
          throw Error();
        return isUnknownV2
          ? {
              name,
              slug: "",
              rank: 0,
              affinity,
              mentions,
              topName,
              topMentions,
              unknown: true,
            }
          : {
              name,
              slug,
              rank,
              affinity,
              mentions,
              topName,
              topMentions,
              ...(prev ? { previousRank: prev } : {}),
              ...(proof ? { proof } : {}),
            };
      }
      return { name, slug, rank, affinity };
    });
    const replay =
      replayData === undefined ? undefined : readReplay(replayData, picks);
    if (replayData !== undefined && (!replay || v !== 2 || !questionCount))
      return null;
    if (v === 2 && questionCount !== undefined) {
      if (
        !validCount(questionCount) ||
        (selected !== undefined &&
          (!validCount(selected) || !picks[selected]?.proof))
      )
        return null;
      return questionCount > 0
        ? {
            week,
            models,
            picks,
            questionCount,
            ...(lift ? { lift } : {}),
            ...(selected !== undefined ? { selected } : {}),
            ...(replay ? { replay } : {}),
          }
        : { week, models, picks };
    }
    return { week, models, picks };
  } catch {
    return null;
  }
}

/** Hold today's choices fixed across editions. Never count a missing rank as a fall. */
export function discovery(picks: Choice[]) {
  const rows = picks
    .map((p, i) => ({ p, i, delta: (p.previousRank ?? p.rank) - p.rank }))
    .filter(({ p }) => !p.unknown && p.rank > 0);
  const compared = rows.filter(({ p }) => !!p.previousRank);
  const movement = [...compared].sort(
    (a, b) =>
      Number(b.delta > 0) - Number(a.delta > 0) ||
      Math.abs(b.delta) - Math.abs(a.delta) ||
      a.p.rank - b.p.rank,
  );
  const proofRows = rows.filter(({ p }) => !!p.proof);
  const advantage = (p: Choice) =>
    p.rank > 1 && p.proof ? p.proof.first - p.proof.leaderFirst : 0;
  const reversals = proofRows.filter(({ p }) => advantage(p) > 0);
  const best = [...(reversals.length ? reversals : proofRows)].sort(
    (a, b) =>
      advantage(b.p) - advantage(a.p) ||
      b.p.proof!.hits / b.p.proof!.valid - a.p.proof!.hits / a.p.proof!.valid ||
      b.delta - a.delta,
  );
  const focus = movement[0] ?? best[0] ?? rows[0];
  const delta = focus?.delta ?? 0;
  return {
    focus: focus?.i ?? 0,
    delta,
    ties: movement.filter((row) => row.delta === delta).length,
    compared: compared.length,
    before: compared.filter(({ p }) => p.previousRank === 1).length,
    now: compared.filter(({ p }) => p.rank === 1).length,
    question: best[0]?.i ?? -1,
    reversals: reversals.length,
  };
}

// Only compare two choices from the same topic and with both weeks observed.
export function crossings(choices: Rival[][], picks: Choice[]) {
  return picks
    .flatMap((pick, i) => {
      const old = pick.previousRank;
      if (!old || !pick.rank || !pick.slug) return [];
      return choices[i].flatMap((other) => {
        if (
          !other.previousRank ||
          !other.rank ||
          !other.slug ||
          other.slug === pick.slug
        )
          return [];
        const before = other.previousRank - old;
        const after = other.rank - pick.rank;
        return before * after < 0 ? [{ i, pick, other, before, after }] : [];
      });
    })
    .sort(
      (a, b) => Math.abs(b.before - b.after) - Math.abs(a.before - a.after),
    );
}

// Keep only actual reversals. Neither a shared link nor a later measurement
// should change the saved week's order or pull another week's data into it.
export function replayFor(
  choices: Rival[][],
  picks: Choice[],
): Replay | undefined {
  const pairs = crossings(choices, picks);
  return pairs.length ? { pairs, index: 0, past: false } : undefined;
}

function readReplay(raw: unknown, picks: Choice[]): Replay | undefined {
  if (!Array.isArray(raw) || raw.length !== 3) return;
  const [index, past, rows] = raw;
  if (
    !Array.isArray(rows) ||
    rows.length > 3 * topics.length ||
    !validCount(index) ||
    index >= rows.length ||
    typeof past !== "boolean"
  )
    return;
  const groups: Rival[][] = picks.map(() => []);
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 5) return;
    const [i, name, slug, rank, previousRank] = row;
    if (
      !validCount(i) ||
      !groups[i] ||
      groups[i].length >= 3 ||
      !validText(name) ||
      !validText(slug) ||
      /[\\/?#]/.test(slug) ||
      slug === "." ||
      slug === ".." ||
      groups[i].some((o) => o.slug === slug) ||
      !validCount(rank) ||
      !rank ||
      rank > 10 ||
      !validCount(previousRank) ||
      !previousRank
    )
      return;
    groups[i].push({ name, slug, rank, previousRank });
  }
  const pairs = crossings(groups, picks);
  if (pairs.length !== rows.length) return;
  return { pairs, index, past };
}

// Older links carry only the picks. Enrich them only when the edition,
// topic and measured ranks all match a known snapshot.
export function restoreReceipt(receipt: Receipt, quiz: Quiz): Receipt {
  if (
    receipt.week !== quiz.week ||
    receipt.questionCount !== quiz.questionCount ||
    receipt.models.some((m, i) => m !== quiz.models[i])
  )
    return receipt;
  const stored = receipt.picks.map((p, i) =>
    quiz.choices[i].find(
      (o) =>
        o.slug === p.slug &&
        o.name === p.name &&
        o.rank === p.rank &&
        o.previousRank === p.previousRank &&
        o.topName === p.topName &&
        o.mentions === p.mentions &&
        o.topMentions === p.topMentions,
    ),
  );
  if (stored.some((o) => !o)) return receipt;
  const picks = receipt.picks.map((p, i) =>
    p.proof ? p : { ...p, proof: stored[i]?.proof },
  );
  return {
    ...receipt,
    picks,
    replay: receipt.replay ?? replayFor(quiz.choices, picks),
  };
}

export type Prediction = Pick<Choice, "slug" | "name" | "rank"> & {
  topic: number;
  week: string;
};

export function settle(quiz: Quiz, bet: Prediction) {
  if (
    bet?.week !== priorWeek(quiz.week) ||
    !Number.isInteger(bet.topic) ||
    !topics[bet.topic] ||
    !validText(bet.slug) ||
    !validText(bet.name) ||
    !Number.isInteger(bet.rank) ||
    bet.rank < 1 ||
    bet.rank > 10
  )
    return null;
  const rows = quiz.tracking?.[bet.topic] ?? quiz.choices[bet.topic];
  const rank = rows.find((row) => row.slug === bet.slug)?.rank;
  if (!rank) return bet.name + " · 이번 주 집계에서 순위를 확인할 수 없어요.";
  const win = bet.rank === 1 ? rank === 1 : rank < bet.rank;
  return (
    bet.name +
    " " +
    bet.rank +
    "위 → " +
    rank +
    "위 · " +
    (bet.rank === 1 ? "1위 유지" : "상승") +
    " 예측" +
    (win ? " 적중!" : "과 달랐어요.")
  );
}

// Coefficient k counts the possible seven-choice sets with exactly k risers.
// Any missing comparison would distort the baseline, so omit it in that case.
export function liftBaseline(choices: Choice[][], picks: Choice[]) {
  if (
    choices.length !== topics.length ||
    picks.length !== topics.length ||
    choices.some(
      (row, i) =>
        row.length !== 4 ||
        !row.includes(picks[i]) ||
        row.some((p) => !p.previousRank || !p.rank || p.unknown),
    )
  )
    return undefined;
  const up = (p: Choice) => p.previousRank! > p.rank;
  let counts = [1];
  for (const row of choices) {
    const gains = row.filter(up).length;
    const next = Array(counts.length + 1).fill(0);
    counts.forEach((n, k) => {
      next[k] += n * (row.length - gains);
      next[k + 1] += n * gains;
    });
    counts = next;
  }
  return {
    more: counts.slice(picks.filter(up).length + 1).reduce((a, b) => a + b, 0),
    total: counts.reduce((a, b) => a + b, 0),
  };
}

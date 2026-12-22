export const topics = [
  ["services-restaurant-brands", "외식", "오늘 점심, 어디서 먹을까요?"],
  ["products-baby-toys", "장난감", "아이에게 선물한다면?"],
  ["content-film-korean", "한국 영화", "오늘 밤 다시 볼 영화는?"],
  ["services-financial-banks", "은행", "월급이 들어올 통장은?"],
  ["places-study-cafes", "스터디카페", "집중하러 어디로 갈까요?"],
  ["software-ecommerce-platforms", "이커머스", "내 가게를 열고 싶은 곳은?"],
  ["products-electronics-audio", "오디오", "출근길에 음악을 듣는다면?"],
] as const;

export const source = "https://www.genrank.com/ko-kr";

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
};

export type Quiz = {
  week: string;
  models: string[];
  choices: Choice[][];
  questionCount: number;
};

export type Receipt = {
  week: string;
  models: string[];
  picks: Choice[];
  questionCount?: number;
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

export function calendar(now: Date, origin: string) {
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
    "SUMMARY:AI 취향 판독기 다시 하기",
    "URL:" + origin + "/",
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
      subtitle:
        "기본기는 스탠다드, 가끔 AI도 예상 못 하는 한 방이 있네요.",
    };
  }
  return {
    level: "low",
    title: "AI가 아직 못 따라온 최강자",
    subtitle: "AI도 예측 못 하는 1% 취향. 대체 불가능 판정.",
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
  let up = 0, down = 0, same = 0, none = 0;
  for (const p of picks) {
    if (p.unknown || !p.rank || !p.previousRank) none++;
    else if (p.previousRank > p.rank) up++;
    else if (p.previousRank < p.rank) down++;
    else same++;
  }
  return "내 선택 " + picks.length + "개 중 " + prior + "보다 오른 항목 " + up +
    "개 · 내린 항목 " + down + "개" + (same ? " · 그대로 " + same + "개" : "") +
    (none ? " (비교 자료 없음 " + none + "개)" : "");
}

const validText = (x: unknown): x is string =>
  typeof x === "string" &&
  x.length > 0 &&
  x.length <= 180 &&
  !/[\x00-\x1f]/.test(x);

const validCount = (x: unknown): x is number =>
  typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 1000000;

export function pack(r: Receipt) {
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
          ...(p.previousRank ? [p.previousRank] : []),
        ]),
        r.questionCount ?? 0,
      ]
    : [
        1,
        r.week,
        r.models,
        r.picks.map((p) => [p.name, p.slug, p.rank, p.affinity]),
      ];
  return btoa(
    Array.from(new TextEncoder().encode(JSON.stringify(data)), (n) =>
      String.fromCharCode(n),
    ).join(""),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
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
    const [v, week, models, items, questionCount] = parsed;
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
        if(prev !== undefined && (!validCount(prev) || !prev || isUnknownV2)) throw Error();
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
          : { name, slug, rank, affinity, mentions, topName, topMentions, ...(prev ? {previousRank:prev} : {}) };
      }
      return { name, slug, rank, affinity };
    });
    if (v === 2 && questionCount !== undefined) {
      if (!validCount(questionCount)) return null;
      return questionCount > 0
        ? { week, models, picks, questionCount }
        : { week, models, picks };
    }
    return { week, models, picks };
  } catch {
    return null;
  }
}

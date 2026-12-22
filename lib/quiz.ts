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
};
export type Quiz = { week: string; models: string[]; choices: Choice[][] };
export type Receipt = { week: string; models: string[]; picks: Choice[] };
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
    "SUMMARY:AI 세뇌 테스트 다시 하기",
    "URL:" + origin + "/",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
export function score({ models, picks }: Receipt) {
  const avg = (values: number[]) =>
    Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  const matches = models
    .map((name, i) => ({ name, value: avg(picks.map((p) => p.affinity[i])) }))
    .sort((a, b) => b.value - a.value);
  const total = avg(
    picks.map((p) => 0.35 * (110 - 10 * p.rank) + 0.65 * avg(p.affinity)),
  );
  const best = matches[0],
    last = matches[matches.length - 1];
  const title =
    best.value >= 85
      ? "거의 AI 그 자체"
      : best.value >= 65
        ? "알고리즘과 단짝"
        : best.value >= 45
          ? "은근히 닮은 취향"
          : "취향은 마이웨이";
  return { total, best, last, title };
}
const validText = (x: unknown): x is string =>
  typeof x === "string" &&
  x.length > 0 &&
  x.length <= 180 &&
  !/[\x00-\x1f]/.test(x);
export function pack(r: Receipt) {
  const data = [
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
    const [v, week, models, items] = JSON.parse(
      new TextDecoder("utf8", { fatal: true }).decode(bytes),
    );
    if (
      v !== 1 ||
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
    const picks = items.map(([name, slug, rank, affinity]) => {
      if (
        !validText(name) ||
        !validText(slug) ||
        slug === "." ||
        slug === ".." ||
        /[\\/?#]/.test(slug) ||
        !Number.isInteger(rank) ||
        rank < 1 ||
        rank > 10 ||
        !Array.isArray(affinity) ||
        affinity.length !== 6 ||
        !affinity.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)
      )
        throw Error();
      return { name, slug, rank, affinity };
    });
    return { week, models, picks };
  } catch {
    return null;
  }
}

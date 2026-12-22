"use client";
import { useEffect, useState, useRef } from "react";
import {
  calendar,
  replayFor,
  discovery,
  liftBaseline,
  settle,
  pack,
  priorWeek,
  score,
  sunday,
  source,
  topics,
  topicQuestions,
  trendLine,
  weekName,
  type Choice,
  type Quiz,
  type Receipt,
  type Replay,
} from "@/lib/quiz";
import type { FallbackReason } from "@/lib/quiz-cache";
import { Frame, Barcode } from "./frame";
import { Dust } from "./motion";
import { SplitHelmet } from "./split-helmet";

const historyKey = (week: string) => "taste.v1." + week;

export function Test({
  quiz,
  first,
  skipIntro = false,
  fallbackReason,
  retryAt,
}: {
  quiz: Quiz;
  first: number;
  skipIntro?: boolean;
  fallbackReason?: FallbackReason;
  retryAt?: number;
}) {
  const [answers, setAnswers] = useState<Choice[]>([]);
  const [recap, setRecap] = useState("");
  useEffect(() => {
    try {
      const prior = localStorage.getItem(watchKey(priorWeek(quiz.week)));
      if (prior) setRecap(settle(quiz, JSON.parse(prior)) ?? "");
      else {
        const saved = localStorage.getItem(watchKey(quiz.week));
        if (saved)
          setRecap(
            JSON.parse(saved).name +
              " · 다음 측정이 나오면 이 기기에서 예측 결과를 알려드려요.",
          );
      }
    } catch {
      /* browsing without storage remains possible */
    }
  }, [quiz]);
  const n = answers.length;
  const hasProof = quiz.choices.some((group) =>
    group.some((pick) => pick.proof),
  );
  const index = (first + n) % topics.length;
  const [, name, prompt] = topics[index];
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (n > 0) heading.current?.focus({ preventScroll: true });
  }, [n]);

  function focusFirstQuestion() {
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
    });
  }

  if (n === topics.length) {
    const picks = topics.map(
      (_, i) => answers[(i - first + topics.length) % topics.length],
    );
    return (
      <Report
        fallbackReason={fallbackReason}
        retryAt={retryAt}
        receipt={{
          week: quiz.week,
          models: quiz.models,
          picks,
          questionCount: quiz.questionCount,
          lift: liftBaseline(quiz.choices, picks),
          replay: replayFor(quiz.choices, picks),
        }}
      />
    );
  }

  return (
    <>
      <Dust />
      <SplitHelmet
        hasProof={hasProof}
        weekLabel={weekName(quiz.week) + (fallbackReason ? " 저장본" : "")}
        skip={skipIntro || first > 0 || n > 0}
        onOpen={focusFirstQuestion}
      >
        <Frame
          week={quiz.week}
          questionCount={quiz.questionCount}
          hasProof={hasProof}
          saved={!!fallbackReason}
        >
          {recap && !n && (
            <div className="recap" role="status">
              내 예측　{recap}
            </div>
          )}
          <DataNote
            reason={fallbackReason}
            week={quiz.week}
            retryAt={retryAt}
          />
          <div className="ticket quiz">
            <div className="quizHead">
              <b>
                <span className="square" /> {name}
              </b>
              <span>
                <strong>{n + 1}</strong> / {topics.length}
              </span>
            </div>
            <div
              className="progress"
              role="progressbar"
              aria-label="테스트 진행률"
              aria-valuenow={n + 1}
              aria-valuemin={1}
              aria-valuemax={topics.length}
            >
              {topics.map(([key], j) => (
                <i key={key} className={j <= n ? "on" : ""} />
              ))}
            </div>
            <div className="quizBody" key={index}>
              <h2 tabIndex={-1} ref={heading} aria-live="polite">
                {prompt}
              </h2>
              <div className="options">
                {quiz.choices[index].map((choice, i) => (
                  <button
                    type="button"
                    className="option"
                    key={choice.slug}
                    onClick={() => setAnswers(answers.concat(choice))}
                  >
                    <b aria-hidden="true">{"ABCD"[i]}</b>
                    <span>{choice.name}</span>
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 20 20"
                      aria-hidden="true"
                    >
                      <path
                        d="M7 4l6 6-6 6"
                        stroke="currentColor"
                        strokeWidth="2"
                        fill="none"
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </div>
            <div className="quizSource">
              <a
                href={source + "/c/" + topics[index][0]}
                target="_blank"
                rel="noopener noreferrer"
              >
                {weekName(quiz.week)} {name} · 후보 출처 ↗
              </a>
              <ReferenceLink index={index} />
            </div>
            <div className="tear">
              <button
                type="button"
                className="back"
                disabled={!n}
                onClick={() => setAnswers(answers.slice(0, -1))}
              >
                ← 이전
              </button>
              <Barcode />
            </div>
          </div>
          <details className="leaders" style={{ marginTop: 16 }}>
            <summary>{weekName(quiz.week)} · 일곱 분야의 1위 보기</summary>
            {quiz.choices.map((list, i) => {
              const top = list.find((c) => c.rank === 1);
              const topLabel = top?.name || list[0].topName;
              return (
                <p key={i} style={{ marginBlock: 10 }}>
                  <a
                    href={source + "/c/" + topics[i][0]}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {topics[i][1]} 1위 ↗
                  </a>
                  {" · "}
                  {top?.slug ? (
                    <a
                      href={source + "/e/" + encodeURIComponent(top.slug)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {topLabel} ↗
                    </a>
                  ) : (
                    topLabel
                  )}
                </p>
              );
            })}
          </details>
        </Frame>
      </SplitHelmet>
    </>
  );
}

function download(blob: Blob, filename: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}

function gapLabel(p: Choice) {
  if (p.unknown || !p.rank) return null;
  if (typeof p.mentions !== "number" || typeof p.topMentions !== "number") {
    return null;
  }

  const leader = p.topName ? `1위(${p.topName})` : "1위";
  return `${leader} ${p.topMentions}건 vs 내 선택 ${p.mentions}건`;
}

const watchKey = (week: string) => "taste.watch." + week;

function DataNote({
  reason,
  week,
  retryAt,
}: {
  reason?: FallbackReason;
  week: string;
  retryAt?: number;
}) {
  if (!reason) return null;
  const label = {
    slow: "응답이 늦어져",
    empty: "새 측정이 아직 끝나지 않아",
    quota: "조회 한도(429)에 도달해",
    error: "GenRank 데이터를 갱신하지 못해",
  }[reason];
  return (
    <p className="dataNote" role="status">
      {label} {weekName(week)} 저장본을 사용합니다.{" "}
      {retryAt ? (
        <time dateTime={new Date(retryAt).toISOString()}>
          {new Date(retryAt + 9 * 3600000)
            .toISOString()
            .slice(5, 16)
            .replace("T", " ")
            .replace("-", "/")}{" "}
          (한국 시간) 이후 재조회
        </time>
      ) : (
        <a href="">다시 확인 ↻</a>
      )}
    </p>
  );
}

function ReferenceLink({ index }: { index: number }) {
  const [slug, label] = topicQuestions[index];
  return (
    <a
      className="proofLink reference"
      href={source + "/q/" + slug}
      target="_blank"
      rel="noopener noreferrer"
    >
      분야 관련 질문 · {label} ↗
    </a>
  );
}

function ProofLink({
  pick,
  compact = false,
}: {
  pick: Choice;
  compact?: boolean;
}) {
  const q = pick.proof;
  if (!q) return null;
  return (
    <a
      className="proofLink"
      href={source + "/q/" + encodeURIComponent(q.slug)}
      target="_blank"
      rel="noopener noreferrer"
    >
      {compact ? "질문 원문 · " : ""}
      {q.text} ↗
    </a>
  );
}

function Discovery({
  receipt,
  selected,
  choose,
}: {
  receipt: Receipt;
  selected: number;
  choose: (index: number) => void;
}) {
  const { picks, week } = receipt;
  const d = discovery(picks);
  const p = picks[d.focus];
  const item = picks[selected];
  const q = item?.proof;
  const reversal = q && item.rank > 1 && q.first > q.leaderFirst;
  const rise = d.delta > 0;
  const intro = !d.compared
    ? "내가 고른 일곱 가지"
    : d.delta === 0
      ? "변동 없이 자리를 지킨 선택"
      : (d.ties > 1 ? "공동 " : "") +
        (rise ? "가장 많이 오른 선택" : "가장 많이 내려간 선택");
  const proofs = picks.map((v, i) => ({ v, i })).filter(({ v }) => v.proof);
  return (
    <div className="verdict">
      <div className="findingLabel">
        {intro}　·　{weekName(week)}
      </div>
      <h2 tabIndex={-1}>
        {d.compared ? (
          <>
            {p.slug ? (
              <a
                href={source + "/e/" + encodeURIComponent(p.slug)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {p.name} ↗
              </a>
            ) : (
              p.name
            )}
            <span className="shift">
              <span>{p.previousRank}위</span> → <b>{p.rank}위</b>
            </span>
          </>
        ) : (
          <>분야 1위를 고른 장면 {picks.filter((v) => v.rank === 1).length}개</>
        )}
      </h2>
      <p className="tasteLine">AI 추천을 보기 전, 내가 먼저 고른 취향</p>
      {d.compared > 0 && (
        <p className="held">
          내 선택 {d.compared}개 중 분야 1위{" "}
          <b>
            전주 {d.before}개 → {d.now}개
          </b>
        </p>
      )}
      <p className="bestLine">{trendLine(picks, "전주")}</p>
      {receipt.lift && (
        <details className="combo">
          <summary>
            나보다 상승 항목이 많은 조합　
            <b>
              {receipt.lift.more.toLocaleString("ko-KR")} /{" "}
              {receipt.lift.total.toLocaleString("ko-KR")}
            </b>
          </summary>
          <p>
            일곱 분야에서 네 보기 중 하나씩 고르는 모든 조합을 한 번씩 셌어요.
            전주 대비 순위가 오른 항목 수만 비교하며 동률은 제외해요. 실제
            참여자 통계와는 무관합니다.
          </p>
        </details>
      )}
      {!q && (
        <p className="noProof">
          이 기록에 남아 있는 분야 순위를 비교했어요. 아래의 관련 질문은 해당
          분야를 살펴보기 위한 참고 링크예요.
        </p>
      )}
      {q && (
        <section className="evidence" aria-label="질문별 발견">
          <strong>
            {reversal
              ? "첫 추천에서 분야 1위를 앞선 선택 " + d.reversals + "개"
              : "내 선택이 등장한 질문"}{" "}
            · {weekName(week)}
          </strong>
          <ProofLink pick={item} />
          <p>
            <b>{item.name}</b> · {topics[selected][1]} {item.rank}위
          </p>
          <p>
            정상 답변 {q.valid}건 중 {q.hits}건에 등장했고 {q.first}건에서 첫
            추천을 받았어요.
            {item.rank !== 1 && (
              <>
                {" "}
                분야 1위 {item.topName}의 첫 추천은 {q.leaderFirst}건이에요.
              </>
            )}
          </p>
          {proofs.length > 1 && (
            <div className="switches" aria-label="내 선택별 질문 바꾸기">
              {proofs.map(({ i }) => (
                <button
                  key={i}
                  type="button"
                  aria-pressed={selected === i}
                  onClick={() => choose(i)}
                >
                  {topics[i][1]}
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function Crossings({
  replay,
  change,
}: {
  replay: Replay;
  change: (r: Replay) => void;
}) {
  const { pairs, index, past } = replay;
  const { i, pick, other, before, after } = pairs[index];
  const gap = past ? before : after;
  return (
    <section className="crossing">
      <strong>내 선택과 순서가 뒤바뀐 보기</strong>
      <div className="crossBar">
        <a
          href={source + "/c/" + topics[i][0]}
          target="_blank"
          rel="noopener noreferrer"
        >
          {topics[i][1]} ↗
        </a>
        <button
          type="button"
          onClick={() => change({ ...replay, past: !past })}
        >
          {past ? "이번 주 보기 →" : "← 전주로 돌리기"}
        </button>
      </div>
      <p aria-live="polite">
        <b>
          {pick.name} {past ? pick.previousRank : pick.rank}위
        </b>{" "}
        ·{" "}
        <a
          href={source + "/e/" + encodeURIComponent(other.slug)}
          target="_blank"
          rel="noopener noreferrer"
        >
          {other.name} {past ? other.previousRank : other.rank}위 ↗
        </a>
        <br />
        {past ? "전주" : "이번 주"}에는 내 선택이 {Math.abs(gap)}계단{" "}
        {gap > 0 ? "앞섰어요." : "뒤졌어요."}
      </p>
      {pairs.length > 1 && (
        <button
          type="button"
          className="nextPair"
          onClick={() => {
            change({ pairs, index: (index + 1) % pairs.length, past: false });
          }}
        >
          다른 두 보기 비교하기　{index + 1} / {pairs.length} →
        </button>
      )}
    </section>
  );
}

function Forecast({
  receipt,
  remind,
}: {
  receipt: Receipt;
  remind: () => void;
}) {
  const { week, picks } = receipt;
  const [index, setIndex] = useState(discovery(picks).focus);
  const [message, setMessage] = useState("");
  const pick = picks[index];
  if (week !== sunday() || !pick?.slug) return null;
  function save() {
    const { slug, name, rank } = pick;
    try {
      localStorage.setItem(
        watchKey(week),
        JSON.stringify({ week, topic: index, slug, name, rank }),
      );
      setMessage(
        name +
          " · " +
          (rank === 1 ? "1위 유지" : "상승") +
          " 예측 저장 완료. 다음 주 이 브라우저에서 확인하세요.",
      );
    } catch {
      setMessage("이 브라우저에서는 예측을 저장할 수 없어요.");
    }
  }
  return (
    <section className="forecast">
      <label htmlFor="watch">다음 주 순위를 예측해 보세요</label>
      <div>
        <select
          id="watch"
          value={index}
          onChange={(e) => {
            setIndex(+e.target.value);
            setMessage("");
          }}
        >
          {picks.map(
            (p, i) =>
              p.slug && (
                <option key={i} value={i}>
                  {p.name} · {p.rank}위
                </option>
              ),
          )}
        </select>
        <button type="button" onClick={save}>
          {pick.rank === 1 ? "1위 유지" : "상승"} 예측 저장
        </button>
      </div>
      <p aria-live="polite">
        {message || "한 가지를 저장하면 다음 주에 실제 순위로 확인해요."}
      </p>
      <button type="button" className="calendar" onClick={remind}>
        ＋ 다음 주 월요일 캘린더에 추가
      </button>
    </section>
  );
}

export function Report({
  receipt,
  shared = false,
  fallbackReason,
  retryAt,
}: {
  receipt: Receipt;
  shared?: boolean;
  fallbackReason?: FallbackReason;
  retryAt?: number;
}) {
  const { week, picks, questionCount } = receipt;
  const archived = week < sunday();
  const { total } = score(receipt);
  const [selected, choose] = useState(
    receipt.selected ?? discovery(picks).question,
  );
  const [replay, setReplay] = useState(receipt.replay);
  const output = {
    ...receipt,
    replay,
    selected: selected >= 0 ? selected : undefined,
  };
  const [notice, setNotice] = useState("");
  const [fallback, setFallback] = useState("");
  const [comparison, setComparison] = useState("");

  useEffect(() => {
    window.scrollTo(0, 0);
    if (!shared)
      document
        .querySelector<HTMLElement>(".verdict h2")
        ?.focus({ preventScroll: true });
    if (shared) return;
    if (archived) {
      setComparison(
        weekName(week) +
          " 저장본 기준 " +
          total +
          "점 · 이번 주 기록에는 반영되지 않아요.",
      );
      return;
    }
    try {
      const past = localStorage.getItem(historyKey(priorWeek(week)));
      localStorage.setItem(historyKey(week), String(total));
      setComparison(
        past !== null && /^([0-9]{1,2}|100)$/.test(past)
          ? "지난주 " + past + "점 → 이번 주 " + total + "점"
          : "이번 주 " + total + "점 기록 완료 · 다음 주에 비교해 보세요.",
      );
    } catch {
      setComparison("이 브라우저에서 기록을 저장할 수 없어요.");
    }
  }, [shared, week, total, archived]);

  async function copy() {
    const url = location.origin + "/?r=" + pack(output);
    try {
      await navigator.clipboard.writeText(url);
      setNotice("결과 링크를 복사했어요.");
    } catch {
      setFallback(url);
      setNotice("아래 주소를 선택해 복사해 주세요.");
    }
  }

  async function save() {
    try {
      const { draw } = await import("./draw");
      download(await draw(output), "AI취향판독카드-" + week + ".png");
      setNotice("판독 카드 PNG를 저장했어요.");
    } catch {
      setNotice("이미지를 만들 수 없어요. 링크로 공유해 주세요.");
    }
  }

  function remind() {
    download(
      new Blob([calendar(new Date(), location.origin, true)], {
        type: "text/calendar;charset=utf-8",
      }),
      "다음주-AI취향판독기.ics",
    );
    setNotice("받은 파일을 열어 월요일 오전 9시 일정을 추가하세요.");
  }

  return (
    <Frame
      week={week}
      questionCount={questionCount}
      hasProof={picks.some((pick) => pick.proof)}
      saved={!!fallbackReason}
      report
    >
      <article className="ticket result">
        <div className="quizHead">
          <b>
            <span className="square" />
            {shared ? "공유받은 판독 카드" : "나의 주간 취향 기록"}
          </b>
          <Barcode />
        </div>

        <DataNote reason={fallbackReason} week={week} retryAt={retryAt} />
        <Discovery
          receipt={receipt}
          selected={selected}
          choose={(i) => {
            choose(i);
            setFallback("");
            setNotice("");
          }}
        />
        <div className="actions">
          <button type="button" className="action primary" onClick={save}>
            이미지 저장
          </button>
          <button type="button" className="action" onClick={copy}>
            링크 복사
          </button>
        </div>

        <div role="status">{notice}</div>
        {fallback && (
          <input
            className="copy"
            readOnly
            aria-label="공유 주소"
            value={fallback}
            onFocus={(e) => e.target.select()}
          />
        )}

        {archived && !shared && (
          <button type="button" className="calendar" onClick={remind}>
            ＋ 다음 주 월요일 캘린더에 추가
          </button>
        )}
        {replay && (
          <Crossings
            replay={replay}
            change={(next) => {
              setReplay(next);
              setFallback("");
              setNotice("");
            }}
          />
        )}
        {!shared && <Forecast receipt={receipt} remind={remind} />}
        <nav className="resultTopNav" aria-label="결과 상단 빠른 이동">
          <a href="/" className="topNavBtn">
            ↻ {shared ? "나도 테스트" : "다시 테스트"}
          </a>
          <a href="#other-topics" className="topNavBtn">
            다른 분야 보기 ↓
          </a>
        </nav>
        <div className="listHeader">
          <b>일곱 장면의 근거</b> {weekName(week)} · 최근 4주 집계
        </div>
        <div className="items">
          {picks.map((p, i) => {
            const gap = gapLabel(p);
            const isUnknown = p.unknown || p.rank === 0 || !p.slug;
            return (
              <div
                className={"item" + (isUnknown ? " unknownItem" : "")}
                key={topics[i][0]}
              >
                <div className="itemTop">
                  <a
                    className="itemCat"
                    href={source + "/c/" + topics[i][0]}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {topics[i][1]} ↗
                  </a>
                  {isUnknown ? (
                    <span className="itemPick itemUnknownName">{p.name}</span>
                  ) : (
                    <a
                      className="itemPick"
                      href={source + "/e/" + encodeURIComponent(p.slug)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {p.name} <span>↗</span>
                    </a>
                  )}
                  <b
                    className={
                      "itemRank" +
                      (p.rank === 1 ? " hit" : isUnknown ? " rare" : "")
                    }
                  >
                    {isUnknown ? "기록" : p.rank + "위"}
                  </b>
                </div>
                {!isUnknown && (
                  <p className="itemGap trend">
                    {p.previousRank
                      ? (archived ? "전주 " : "지난주 ") +
                        p.previousRank +
                        "위 → " +
                        (archived ? weekName(week) : "이번 주") +
                        " " +
                        p.rank +
                        "위"
                      : (archived ? weekName(week) : "이번 주") +
                        " " +
                        p.rank +
                        "위 · 전주 비교 자료 없음"}
                  </p>
                )}
                {p.proof ? (
                  <ProofLink pick={p} compact />
                ) : (
                  <ReferenceLink index={i} />
                )}
                {gap && (
                  <p className={"itemGap" + (isUnknown ? " rareGap" : "")}>
                    {gap}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="credit">
          <a href={source} target="_blank" rel="noopener noreferrer">
            출처: GenRank.com ↗
          </a>{" "}
          · {weekName(week)} 측정
        </div>

        <p className="secondaryScore">
          AI 판독 지수　<b>{total}점</b> / 100
        </p>
        {!shared && <p className="history">{comparison}</p>}

        <details className="formula">
          <summary>AI 판독 지수와 언급 건수는 어떻게 계산하나요?</summary>
          <p>
            보기는 분야별 상위 4개입니다. 선택한 항목의 순위 점수 35%와 6개 AI의
            평균 추천 점수 65%를 합쳐 7개 분야 평균을 냅니다. 순위 점수는 1위
            100점에서 한 계단마다 10점씩 줄어듭니다. 추천 점수는 AI별 상위 10개
            중 최댓값을 기준으로 환산한 4주 언급률 70%와 해당 주 첫 추천 횟수
            30%입니다. 첫 추천이 없으면 언급률만 씁니다.
          </p>
          <p>
            문항별 언급 건수는 GenRank.com 최근 4주 매트릭스의 6개 AI 합산 실측
            언급 횟수이며, 1위 항목과 내 선택의 실제 격차를 보여줍니다. 재미로
            보는 취향 지표입니다. 전주와 이번 주의 4주 집계는 3주가 겹칩니다.
          </p>
          <p>
            질문은 선택한 항목이 실제 추천된 정상 답변에서 찾습니다. 분야
            1위보다 첫 추천이 많은 질문을 우선하고, 차이가 같으면 첫 추천 수와
            등장 수 순으로 고릅니다. 질문별 수치는 해당 주 답변 기준이며 분야
            순위와 집계 기간이 다릅니다.
          </p>
        </details>

        <div className="resultBottomNav">
          <a className="action primary" href="/">
            ↻ {shared ? "나도 테스트하기" : "다시 테스트"}
          </a>
          <a
            className="action"
            href={source}
            target="_blank"
            rel="noopener noreferrer"
          >
            GenRank.com 순위 ↗
          </a>
        </div>

        <section
          id="other-topics"
          className="otherTopics"
          aria-label="다른 분야 보기"
        >
          <p className="otherTopicsTitle">다른 분야부터 바로 시작하기</p>
          <nav className="topicChips">
            {topics.map(([key, topicName]) => (
              <a href={"/quiz/" + key} key={key} className="topicChip">
                {topicName} →
              </a>
            ))}
          </nav>
        </section>
      </article>
    </Frame>
  );
}

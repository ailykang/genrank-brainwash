"use client";
import { useEffect, useState, useRef } from "react";
import {
  calendar,
  pack,
  priorWeek,
  score,
  source,
  topics,
  weekName,
  type Choice,
  type Quiz,
  type Receipt,
} from "@/lib/quiz";
import { Frame, Barcode } from "./frame";
import { SplitHelmet } from "./split-helmet";

const historyKey = (week: string) => "taste.v1." + week;

export function Test({
  quiz,
  first,
  skipIntro = false,
}: {
  quiz: Quiz;
  first: number;
  skipIntro?: boolean;
}) {
  const [answers, setAnswers] = useState<Choice[]>([]);
  const [customOpen, setCustomOpen] = useState(false);
  const [customQuery, setCustomQuery] = useState("");
  const [customBusy, setCustomBusy] = useState(false);
  const [customError, setCustomError] = useState("");
  const n = answers.length;
  const index = (first + n) % topics.length;
  const [categoryKey, name, prompt] = topics[index];
  const heading = useRef<HTMLHeadingElement>(null);
  const customInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setCustomOpen(false);
    setCustomQuery("");
    setCustomError("");
    setCustomBusy(false);
    if (n > 0) heading.current?.focus({ preventScroll: true });
  }, [n]);

  function focusFirstQuestion() {
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
    });
  }

  async function submitCustom(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = customQuery.trim();
    if (!trimmed || customBusy) return;
    setCustomBusy(true);
    setCustomError("");
    try {
      const res = await fetch("/api/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: categoryKey, query: trimmed }),
      });
      if (!res.ok) {
        setCustomError(
          res.status === 429
            ? "잠시 후 다시 시도해 주세요."
            : "조회에 실패했습니다. 다시 입력하거나 위 보기를 선택해 주세요.",
        );
        return;
      }
      const data = (await res.json()) as { found: boolean; choice: Choice };
      setAnswers((prev) => prev.concat(data.choice));
    } catch {
      setCustomError("네트워크 오류로 조회할 수 없어요. 다시 시도해 주세요.");
    } finally {
      setCustomBusy(false);
    }
  }

  if (n === topics.length) {
    const picks = topics.map(
      (_, i) => answers[(i - first + topics.length) % topics.length],
    );
    return (
      <Report
        receipt={{
          week: quiz.week,
          models: quiz.models,
          picks,
          questionCount: quiz.questionCount,
        }}
      />
    );
  }

  const metaLine = `${weekName(quiz.week)} · 질문 ${quiz.questionCount}개 · 분야 7개 · AI 6곳`;
  void metaLine;

  return (
    <SplitHelmet
      skip={skipIntro || first > 0 || n > 0}
      onOpen={focusFirstQuestion}
    >
      <Frame week={quiz.week} questionCount={quiz.questionCount}>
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
                  disabled={customBusy}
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

              {!customOpen ? (
                <button
                  type="button"
                  className="option customToggle"
                  onClick={() => {
                    setCustomOpen(true);
                    requestAnimationFrame(() => customInput.current?.focus());
                  }}
                >
                  <b aria-hidden="true">+</b>
                  <span>이 중엔 없어요 · 직접 입력</span>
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
              ) : (
                <form className="customForm" onSubmit={submitCustom}>
                  <label className="customLabel" htmlFor="custom-brand-input">
                    원하는 {name} 브랜드를 직접 입력하면 GenRank 6개 AI
                    실데이터에서 바로 조회합니다
                  </label>
                  <div className="customRow">
                    <input
                      id="custom-brand-input"
                      ref={customInput}
                      type="text"
                      className="customInput"
                      value={customQuery}
                      onChange={(e) => setCustomQuery(e.target.value)}
                      placeholder="예: 나만의 최애 브랜드 입력"
                      maxLength={60}
                      disabled={customBusy}
                      required
                    />
                    <button
                      type="submit"
                      className="customSubmit"
                      disabled={customBusy || !customQuery.trim()}
                    >
                      {customBusy ? "조회 중..." : "조회"}
                    </button>
                  </div>
                  {customError && (
                    <p className="customError" role="alert">
                      {customError}
                    </p>
                  )}
                </form>
              )}
            </div>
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
      </Frame>
    </SplitHelmet>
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
  if (p.unknown || p.rank === 0) {
    const leader =
      p.topName && typeof p.topMentions === "number"
        ? ` · 1위(${p.topName}) ${p.topMentions}건 vs 내 선택 0건`
        : "";
    return `AI 6곳이 아예 모르는 1% 취향!${leader}`;
  }
  if (typeof p.mentions !== "number" || typeof p.topMentions !== "number") {
    return null;
  }
  if (p.rank === 1) {
    return `AI 1위 적중 · ${p.mentions}건 언급`;
  }
  const leader = p.topName ? `1위(${p.topName})` : "1위";
  return `${leader} ${p.topMentions}건 vs 내 선택 ${p.mentions}건`;
}

export function Report({
  receipt,
  shared = false,
}: {
  receipt: Receipt;
  shared?: boolean;
}) {
  const { week, picks, questionCount } = receipt;
  const { best, last, total, title, subtitle, level } = score(receipt);
  const [notice, setNotice] = useState("");
  const [fallback, setFallback] = useState("");
  const [comparison, setComparison] = useState("");

  useEffect(() => {
    window.scrollTo(0, 0);
    if (shared) return;
    try {
      const past = localStorage.getItem(historyKey(priorWeek(week)));
      localStorage.setItem(historyKey(week), String(total));
      setComparison(
        past !== null && /^([0-9]{1,2}|100)$/.test(past)
          ? "지난주 " + past + "% → 이번 주 " + total + "%"
          : "이번 주 " + total + "% 기록 완료 · 다음 주에 비교해 보세요.",
      );
    } catch {
      setComparison("이 브라우저에서 기록을 저장할 수 없어요.");
    }
  }, [shared, week, total]);

  async function copy() {
    const url = location.origin + "/?r=" + pack(receipt);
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
      download(await draw(receipt), "AI취향판독카드-" + week + ".png");
      setNotice("판독 카드 PNG를 저장했어요.");
    } catch {
      setNotice("이미지를 만들 수 없어요. 링크로 공유해 주세요.");
    }
  }

  function remind() {
    download(
      new Blob([calendar(new Date(), location.origin)], {
        type: "text/calendar;charset=utf-8",
      }),
      "다음주-AI취향판독기.ics",
    );
    setNotice("받은 파일을 열어 월요일 오전 9시 일정을 추가하세요.");
  }

  return (
    <Frame week={week} questionCount={questionCount} report>
      <article className={"ticket result tier-" + level}>
        <div className="quizHead">
          <b>
            <span className="square" />
            {shared ? "공유받은 판독 카드" : "나의 인간 판독 카드"}
          </b>
          <Barcode />
        </div>

        <nav className="resultTopNav" aria-label="결과 상단 빠른 이동">
          <a href="/" className="topNavBtn">
            ↻ {shared ? "나도 테스트" : "다시 테스트"}
          </a>
          <a href="#other-topics" className="topNavBtn">
            다른 분야 보기 ↓
          </a>
        </nav>

        <div className="verdict">
          <h2>AI 동조율</h2>
          <strong>
            {total}
            <small>%</small>
          </strong>
          <h3>{title}</h3>
          <p className="tierSub">{subtitle}</p>
          <p className="bestLine">
            가장 통하는 AI는 <b>{best.name}</b> ({best.value}% 일치)
          </p>
        </div>

        <div className="matches">
          <div>
            가장 비슷한 AI
            <b>
              {best.name} <span>{best.value}%</span>
            </b>
          </div>
          <div>
            가장 다른 AI
            <b>
              {last.name} <span>{last.value}%</span>
            </b>
          </div>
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
                    {isUnknown ? "0건" : p.rank + "위"}
                  </b>
                </div>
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

        {!shared && <p className="history">{comparison}</p>}

        <button type="button" className="calendar" onClick={remind}>
          ＋ 다음 주 월요일 캘린더에 추가
        </button>

        <details className="formula">
          <summary>동조율과 언급 건수는 어떻게 계산하나요?</summary>
          <p>
            분야별 상위 10개 중 선택한 항목의 순위 점수 35%와 6개 AI 평균 일치도
            65%를 합쳐 7개 분야 평균을 냅니다. 순위 점수는 1위 100점에서 한
            계단마다 10점씩 줄어듭니다.
          </p>
          <p>
            문항별 언급 건수는 GenRank.com 최근 4주 매트릭스의 6개 AI 합산 실측
            언급 횟수이며, 1위 항목과 내 선택의 실제 격차를 보여줍니다. 재미로
            보는 취향 지표입니다.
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

"use client";
import { useEffect, useState, useRef } from "react";
import {
  calendar,
  pack,
  priorWeek,
  score,
  sunday,
  source,
  topics,
  trendLine,
  weekName,
  type Choice,
  type Quiz,
  type Receipt,
} from "@/lib/quiz";
import { Frame, Barcode } from "./frame";
import { Dust } from "./motion";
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
  const n = answers.length;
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
        receipt={{
          week: quiz.week,
          models: quiz.models,
          picks,
          questionCount: quiz.questionCount,
        }}
      />
    );
  }



  return (
    <><Dust/><SplitHelmet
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
        <details className="leaders" style={{marginTop:16}}>
          <summary>{weekName(quiz.week)} · 일곱 분야의 1위 보기</summary>
          {quiz.choices.map((list,i)=>{
            const top = list.find((c) => c.rank === 1);
            const topLabel = top?.name || list[0].topName;
            return (
              <p key={i} style={{marginBlock:10}}>
                <a href={source+"/c/"+topics[i][0]} target="_blank" rel="noopener noreferrer">
                  {topics[i][1]} 1위 ↗
                </a>
                {" · "}
                {top?.slug ? (
                  <a href={source+"/e/"+encodeURIComponent(top.slug)} target="_blank" rel="noopener noreferrer">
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
    </SplitHelmet></>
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

export function Report({
  receipt,
  shared = false,
}: {
  receipt: Receipt;
  shared?: boolean;
}) {
  const { week, picks, questionCount } = receipt;
  const archived = week < sunday();
  const { total, title, subtitle, level } = score(receipt);
  const [notice, setNotice] = useState("");
  const [fallback, setFallback] = useState("");
  const [comparison, setComparison] = useState("");

  useEffect(() => {
    window.scrollTo(0, 0);
    if (shared) return;
    if (archived) {
      setComparison(weekName(week) + " 저장본 기준 " + total + "% · 이번 주 기록에는 반영되지 않아요.");
      return;
    }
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
  }, [shared, week, total, archived]);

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
          <h2>AI 판독 지수</h2>
          <strong>
            {total}
            <small>%</small>
          </strong>
          <h3>{title}</h3>
          <p className="tierSub">{subtitle}</p>
          <p className="bestLine">
            {trendLine(picks, archived ? "전주" : "지난주")}
          </p>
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
                {!isUnknown && <p className="itemGap trend">{p.previousRank ?
                  (archived ? "전주 " : "지난주 ")+p.previousRank+"위 → "+(archived ? weekName(week) : "이번 주")+" "+p.rank+"위" :
                  (archived ? weekName(week) : "이번 주")+" "+p.rank+"위 · 전주 비교 자료 없음"}</p>}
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
          <summary>AI 판독 지수와 언급 건수는 어떻게 계산하나요?</summary>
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

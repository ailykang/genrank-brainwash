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

const pad = (n: number) => String(n).padStart(2, "0");
const historyKey = (week: string) => "taste.v1." + week;
export function Test({ quiz, first }: { quiz: Quiz; first: number }) {
  const [answers, setAnswers] = useState<Choice[]>([]);
  const n = answers.length;
  const index = (first + n) % topics.length;
  const [, name, prompt] = topics[index];
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (n > 0) heading.current?.focus({ preventScroll: true });
  }, [n]);
  if (n === topics.length) {
    const picks = topics.map(
      (_, i) => answers[(i - first + topics.length) % topics.length],
    );
    return <Report receipt={{ week: quiz.week, models: quiz.models, picks }} />;
  }
  return (
    <Frame week={quiz.week}>
      <div className="ticket quiz">
        <div className="quizHead">
          <b>
            <span className="square" /> {name}
          </b>
          <span>
            <strong>{pad(n + 1)}</strong> / 07
          </span>
        </div>
        <div className="progress" aria-hidden="true">
          {topics.map(([key], j) => (
            <i key={key} className={j <= n ? "on" : ""} />
          ))}
        </div>
        <h2 tabIndex={-1} ref={heading} aria-live="polite">
          {prompt}
        </h2>
        <div className="options" key={index}>
          {quiz.choices[index].map((choice, i) => (
            <button
              className="option"
              key={choice.slug}
              onClick={() => setAnswers(answers.concat(choice))}
            >
              <b aria-hidden="true">{"ABCD"[i]}</b>
              <span>{choice.name}</span>
              <svg
                width="20"
                height="20"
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
        <div className="tear">
          <button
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

export function Report({
  receipt,
  shared = false,
}: {
  receipt: Receipt;
  shared?: boolean;
}) {
  const { week, picks } = receipt;
  const { best, last, total, title } = score(receipt);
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
      setNotice("영수증 링크를 복사했어요.");
    } catch {
      setFallback(url);
      setNotice("아래 주소를 선택해 복사해 주세요.");
    }
  }
  async function save() {
    try {
      const { draw } = await import("./draw");
      download(await draw(receipt), "취향영수증-" + week + ".png");
      setNotice("영수증 PNG를 만들었어요.");
    } catch {
      setNotice("이미지를 만들 수 없어요. 링크로 공유해 주세요.");
    }
  }
  function remind() {
    download(
      new Blob([calendar(new Date(), location.origin)], {
        type: "text/calendar;charset=utf-8",
      }),
      "다음주-취향테스트.ics",
    );
    setNotice("받은 파일을 열어 월요일 오전 9시 일정을 추가하세요.");
  }
  return (
    <Frame week={week} report>
      <article className="ticket result">
        <div className="quizHead">
          <b>
            <span className="square" />
            {shared ? "공유받은 취향 영수증" : "나의 취향 영수증"}
          </b>
          <Barcode />
        </div>
        <div className="verdict">
          <h2>AI 동조율</h2>
          <strong>
            {total}
            <small>%</small>
          </strong>
          <h3>{title}</h3>
          <p>
            당신의 취향은 <b>{best.name}</b>와 {best.value}% 일치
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
          {picks.map((p, i) => (
            <div className="item" key={topics[i][0]}>
              <a
                href={source + "/c/" + topics[i][0]}
                target="_blank"
                rel="noreferrer"
              >
                {topics[i][1]}
              </a>
              <a
                href={source + "/e/" + encodeURIComponent(p.slug)}
                target="_blank"
                rel="noreferrer"
              >
                {p.name} <span>↗</span>
              </a>
              <b>{p.rank}위</b>
            </div>
          ))}
        </div>
        <div className="credit">
          <a href={source} target="_blank" rel="noreferrer">
            출처: GenRank.com
          </a>{" "}
          · {weekName(week)} 측정
        </div>
        <div className="actions">
          <button className="action primary" onClick={save}>
            이미지 저장
          </button>
          <button className="action" onClick={copy}>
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
        <button className="calendar" onClick={remind}>
          ＋ 다음 주 월요일 캘린더에 추가
        </button>
        <details className="formula">
          <summary>동조율은 어떻게 계산하나요?</summary>
          <p>
            분야별 상위 10개 중 선택한 항목의 순위 점수 35%와 여섯 AI의 평균
            일치도 65%를 합쳐 일곱 분야를 평균해요. 순위 점수는 1위 100점에서 한
            계단마다 10점씩 내려가요.
          </p>
          <p>
            각 AI의 일치도는 분야 내 최댓값 대비 최근 4주 언급 비율 70%와 이번
            주 첫 추천 횟수 30%예요. 첫 추천이 없으면 언급만 반영해요. 재미로
            보는 취향 지표입니다.
          </p>
        </details>
        <a className="restart" href="/">
          {shared ? "나도 테스트하기" : "다시 테스트하기"} →
        </a>
      </article>
    </Frame>
  );
}

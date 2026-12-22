import { source, sunday, topics, weekName } from "@/lib/quiz";

export function Frame({
  week,
  questionCount,
  children,
  report = false,
  saved = false,
  hasProof = false,
}: {
  children: React.ReactNode;
  week?: string;
  questionCount?: number;
  report?: boolean;
  saved?: boolean;
  hasProof?: boolean;
}) {
  const archived = week && week < sunday();
  const wk = week ? weekName(week) : "이번 주";
  return (
    <main>
      <header>
        <a href="/" className="brand">
          <img
            src="/icon.png"
            style={{
              width: 28,
              height: 28,
              objectFit: "cover",
              borderRadius: 7,
            }}
            width="28"
            height="28"
            alt=""
          />{" "}
          AI 취향 판독기
        </a>
        <div className="headerRight">
          <span className="edition">
            {week ? (
              <time dateTime={week}>
                {wk} {archived || saved ? "저장본" : "실측"}
              </time>
            ) : (
              "주간 실데이터 테스트"
            )}
          </span>
          <a
            href={source}
            target="_blank"
            rel="noopener noreferrer"
            className="sourceBadge"
          >
            출처: GenRank.com ↗
          </a>
        </div>
      </header>

      <div className={"layout" + (report ? " report" : "")}>
        <section className="intro">
          <div>
            <div className="eyebrow">
              AI 취향 판독기 <i /> {wk}
            </div>
            <h1>
              {report ? (
                <>
                  내가 고른 일곱 가지,
                  <br />한 주 사이의 변화
                </>
              ) : !hasProof ? (
                <>
                  내 취향 일곱 가지,
                  <br />한 주 새 얼마나 올랐을까?
                </>
              ) : (
                <>
                  내 취향이 1순위가 되는
                  <br />
                  질문은 뭘까?
                </>
              )}
            </h1>
            <p className="lead">
              {!hasProof
                ? report
                  ? "내 선택은 그대로 두고 지난주와 이번 주의 AI 추천 순위를 비교했어요. 각 순위는 직전 4주를 합산한 값이에요."
                  : "점심부터 영화까지, 일곱 장면에서 하나씩 골라 보세요. 내 선택 중 어떤 것이 AI 추천 순위에서 가장 많이 움직였는지 알려드려요."
                : report
                  ? "같은 선택을 두 주의 순위에 대입했어요. 분야 순위는 최근 4주를 합산하고, 질문별 첫 추천은 해당 주의 답변만 셉니다."
                  : "친구와 이번 주 취향을 나눌 때, 하루의 일곱 장면에서 하나씩 골라 보세요. 내 선택이 어떤 질문에서 추천됐고 순위가 얼마나 움직였는지 찾아드려요."}
            </p>
            <div className="metaRow" aria-label="데이터 집계 기준">
              {typeof questionCount === "number" && questionCount > 0 && (
                <span>질문 {questionCount}개</span>
              )}
              <span>분야 {topics.length}개</span>
              <span>AI 6곳</span>
              <span>{wk} 한국 지수</span>
            </div>
          </div>
        </section>
        <section className="stage">{children}</section>
      </div>

      <footer>
        <a href={source} target="_blank" rel="noopener noreferrer">
          출처: GenRank.com ↗ · {wk} 한국 지수
        </a>
        <details>
          <summary>분야별로 시작하기</summary>
          <nav>
            {topics.map(([key, name]) => (
              <a href={"/quiz/" + key} key={key}>
                {name}
              </a>
            ))}
          </nav>
        </details>
      </footer>
    </main>
  );
}

export function Notice({ text }: { text: string }) {
  return (
    <Frame>
      <div className="ticket notice" role="alert">
        <h2>{text}</h2>
        <a className="action primary" href="/">
          다시 시작하기
        </a>
      </div>
    </Frame>
  );
}

export function Barcode() {
  return (
    <svg
      aria-hidden="true"
      className="barcode"
      viewBox="0 0 123 23"
      fill="currentColor"
    >
      {Array.from({ length: 40 }, (_, i) => (
        <rect
          key={i}
          x={i * 3}
          y="0"
          width={[1, 2.5, 1.5, 0.5, 2][(i * i + i * 3 + Math.floor(i / 3)) % 5]}
          height="23"
        />
      ))}
    </svg>
  );
}

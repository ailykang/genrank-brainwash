import { source, sunday, topics, weekName } from "@/lib/quiz";

export function Frame({
  week,
  questionCount,
  children,
  report = false,
}: {
  children: React.ReactNode;
  week?: string;
  questionCount?: number;
  report?: boolean;
}) {
  const archived = week && week < sunday();
  const wk = week ? weekName(week) : "이번 주";
  return (
    <main>
      <header>
        <a href="/" className="brand">
          <img src="/icon.png" style={{width:28,height:28,objectFit:"cover",borderRadius:7}} width="28" height="28" alt="" /> AI 취향 판독기
        </a>
        <div className="headerRight">
          <span className="edition">
            {week ? (
              <time dateTime={week}>{wk} {archived ? "저장본" : "실측"}</time>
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
              AI가 당신을 베꼈을까,
              <br />
              아직 못 따라왔을까?
            </h1>
            <p className="lead">출근길 음악부터 잠들기 전 영화까지, 하루의 일곱 장면.</p>
            <p className="lead">
              {archived ? wk : "이번 주"} 6개 AI(ChatGPT·Claude·Gemini·네이버 AI 등)의 실제 1위와
              내 선택을 맞붙여 보는 테스트{" "}
              <span className="leadMeta">
                (GenRank.com {wk} 실데이터 기반)
              </span>
            </p>
            <p className="lead">
              다음 주 순위가 바뀌면 내 판독 지수도 바뀌어요. 결과 링크를 저장해
              다음 주와 비교해 보세요.
            </p>
            <div className="metaRow" aria-label="데이터 집계 기준">
              {typeof questionCount === "number" && questionCount > 0 && (
                <span>질문 {questionCount}개</span>
              )}
              <span>분야 {topics.length}개</span>
              <span>AI 6곳</span>
              <a
                href={source}
                target="_blank"
                rel="noopener noreferrer"
                className="metaLink"
              >
                출처: GenRank.com ↗
              </a>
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

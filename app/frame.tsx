import { source, topics, weekName } from "@/lib/quiz";

export function Frame({
  week,
  children,
  report = false,
}: {
  children: React.ReactNode;
  week?: string;
  report?: boolean;
}) {
  return (
    <main>
      <header>
        <a href="/" className="brand">
          <img src="/icon.svg" width="31" height="31" alt="" /> 취향연구소
        </a>
        <span className="edition">
          {week ? (
            <time dateTime={week}>{weekName(week)} 측정</time>
          ) : (
            "주간 취향 테스트"
          )}
        </span>
      </header>
      <div className={"layout" + (report ? " report" : "")}>
        <section className="intro">
          <div>
            <div className="eyebrow">
              취향 실험 <i /> 제 01 호
            </div>
            <h1>AI 세뇌 테스트</h1>
            <p>당신의 취향, AI와 얼마나 닮았나요?</p>
          </div>
          <img
            src="/robot.svg"
            className="robot"
            width="364"
            height="286"
            alt=""
          />
        </section>
        <section className="stage">{children}</section>
      </div>
      <footer>
        <a href={source} target="_blank" rel="noreferrer">
          출처: GenRank.com ↗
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

import { loadQuiz } from "@/lib/data";
import { restoreReceipt, unpack } from "@/lib/quiz";
import bundled from "@/lib/quiz-fallback.json";
import { Test, Report } from "./test";
import { Notice } from "./frame";

export async function Start({
  shared,
  first = 0,
  skipIntro = false,
}: {
  shared?: string;
  first?: number;
  skipIntro?: boolean;
}) {
  if (shared !== undefined) {
    const receipt = unpack(shared);
    return receipt ? (
      <Report receipt={restoreReceipt(receipt, bundled)} shared />
    ) : (
      <Notice text="결과 링크가 잘렸거나 올바르지 않아요." />
    );
  }
  const data = await loadQuiz();
  if (data.quiz)
    return (
      <Test
        quiz={data.quiz}
        fallbackReason={data.fallbackReason}
        retryAt={data.retryAt}
        first={first}
        skipIntro={skipIntro}
      />
    );
  const copy = {
    empty:
      "아직 일곱 분야의 측정이 끝나지 않았어요. 잠시 후 다시 확인해 주세요.",
    slow: "데이터를 받는 데 시간이 걸려요. 다시 시도해 주세요.",
    quota: "이번 조회 한도에 도달했어요. 잠시 후 다시 시도해 주세요.",
    error: "GenRank에서 이번 주 데이터를 받지 못했어요.",
  };
  return <Notice text={copy[data.error]} />;
}

import { notFound } from "next/navigation";
import { topics } from "@/lib/quiz";
import { Start } from "../../start";

type Props = { params: Promise<{ key: string }> };
export const dynamic = "force-dynamic";
function lookup(key: string) {
  const i = topics.findIndex((t) => t[0] === key);
  if (i < 0) notFound();
  return i;
}
export async function generateMetadata({ params }: Props) {
  const { key } = await params;
  const [, topic, prompt] = topics[lookup(key)];
  const title = topic + " 취향 편 | AI 취향 판독기";
  const description =
    prompt +
    " " +
    topic +
    "부터 일곱 가지를 골라 내 취향이 추천된 실제 질문과 한 주간의 순위 변화를 확인하세요.";
  return {
    title,
    description,
    alternates: { canonical: "/quiz/" + key },
    openGraph: {
      title,
      description,
      locale: "ko_KR",
      images: [{ url: "/og/" + key + ".png?v=2", width: 1200, height: 630 }],
    },
  };
}
export default async function Category({ params }: Props) {
  return <Start first={lookup((await params).key)} skipIntro />;
}

import type { Metadata } from "next";
import "@fontsource-variable/noto-sans-kr";
import "./style.css";

const host = "https://genrank-brainwash.vercel.app";
export const metadata: Metadata = {
  metadataBase: new URL(host),
  title: "AI 취향 판독기 | 내 취향이 1순위가 되는 질문은 뭘까?",
  description:
    "일곱 가지를 골라 내 취향이 추천된 실제 질문과 전주 대비 순위 변화를 찾고, 다음 주 순위를 예측해 보세요. GenRank.com 한국 지수 기반.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "AI 취향 판독기 | 내 취향이 1순위가 되는 질문은 뭘까?",
    description:
      "일곱 가지를 골라 내 취향이 추천된 실제 질문과 전주 대비 순위 변화를 찾고, 다음 주 순위를 예측해 보세요. GenRank.com 한국 지수 기반.",
    locale: "ko_KR",
    type: "website",
    images: [{ url: "/og/main.png?v=2", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}

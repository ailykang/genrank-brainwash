import type { Metadata } from "next";
import "@fontsource-variable/noto-sans-kr";
import "./style.css";

const host = "https://genrank-brainwash.vercel.app";
export const metadata: Metadata = {
  metadataBase: new URL(host),
  title: "AI 취향 판독기 | 내 취향 일곱 가지, 한 주 새 얼마나 올랐을까?",
  description:
    "일곱 가지를 골라 전주와 순서가 뒤바뀐 보기와 관련 질문을 찾고, 다음 주 순위를 예측해 보세요. GenRank.com 한국 지수 기반.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "AI 취향 판독기 | 내 취향 일곱 가지, 한 주 새 얼마나 올랐을까?",
    description:
      "일곱 가지를 골라 전주와 순서가 뒤바뀐 보기와 관련 질문을 찾고, 다음 주 순위를 예측해 보세요. GenRank.com 한국 지수 기반.",
    locale: "ko_KR",
    type: "website",
    images: [{ url: "/og/main.png?v=3", width: 1200, height: 630 }],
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

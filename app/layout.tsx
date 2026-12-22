import type { Metadata } from "next";
import "@fontsource-variable/noto-sans-kr";
import "./style.css";

const host = "https://genrank-brainwash.vercel.app";
export const metadata: Metadata = {
  metadataBase: new URL(host),
  title: "AI 세뇌 테스트 | 당신의 취향, AI와 얼마나 닮았나요?",
  description:
    "일곱 가지 선택으로 알아보는 나의 AI 동조율. 가장 비슷한 AI를 찾고 이번 주의 취향 영수증을 받아 보세요.",
  alternates: { canonical: "/" },
  openGraph: {
    locale: "ko_KR",
    type: "website",
    images: [{ url: "/og/main.png", width: 1200, height: 630 }],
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

import type { Metadata } from "next";
import "@fontsource-variable/noto-sans-kr";
import "./style.css";

const host = "https://genrank-brainwash.vercel.app";
export const metadata: Metadata = {
  metadataBase: new URL(host),
  title: "AI 취향 판독기 | AI가 당신을 베꼈을까, 아직 못 따라왔을까?",
  description:
    "이번 주 6개 AI의 실제 1위와 내 선택 7개를 맞붙여 보는 AI 취향 판독기. GenRank.com 실데이터 기반으로 나의 AI 동조율 카드를 받아 보세요.",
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

import type { Metadata } from "next";
import "@fontsource-variable/noto-sans-kr";
import "./style.css";

const host = "https://genrank-brainwash.vercel.app";
export const metadata: Metadata = {
  metadataBase: new URL(host),
  title: "AI 취향 판독기 | AI가 당신을 베꼈을까, 아직 못 따라왔을까?",
  description: "출근길 음악부터 잠들기 전 영화까지, 하루의 선택 일곱 장면을 GenRank.com의 이번 주 분야별 1위와 비교하세요.",
  alternates: { canonical: "/" },
  openGraph: { title: "AI 취향 판독기 | AI가 당신을 베꼈을까, 아직 못 따라왔을까?",
    description: "출근길 음악부터 잠들기 전 영화까지, 하루의 선택 일곱 장면을 GenRank.com의 이번 주 분야별 1위와 비교하세요.",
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

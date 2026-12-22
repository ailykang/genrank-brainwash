"use client";
import { useState, useEffect } from "react";
import { Frame } from "./frame";

export default function Loading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 4500);
    return () => clearTimeout(id);
  }, []);
  return (
    <Frame>
      <div className="ticket notice" role="status">
        <div className="loader" />
        <h2>
          {slow
            ? "응답이 평소보다 늦어요. 잠시만 기다려 주세요."
            : "GenRank.com 이번 주 실데이터를 불러오는 중"}
        </h2>
        {slow && <a href="/">다시 불러오기</a>}
      </div>
    </Frame>
  );
}

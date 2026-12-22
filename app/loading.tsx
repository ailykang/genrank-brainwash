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
        {slow && <h2>응답이 늦어지고 있어요.</h2>}
        {slow && <a href="/">다시 불러오기</a>}
      </div>
    </Frame>
  );
}

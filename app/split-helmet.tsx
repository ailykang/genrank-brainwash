"use client";
import { useEffect, useRef, useState } from "react";

/**
 * 풀스크린(100svh) 3D 하드 메탈 사이버 바이저 반반 헬멧 오프닝.
 * - 진입 시(scroll=0): 딥 블랙(#0D0E12/#0B0C10) 전체 화면에 3D 반반 헬멧만 단독 노출
 * - 좌반쪽(helmet-left.png): 브러시드 실버 크롬 아머 (AI)
 * - 우반쪽(helmet-right.png): 매트 블랙 + 샴페인 골드 아머 (HUMAN)
 * - 스크롤/스와이프/터치 시 좌(-100%)·우(+100%) 화면 밖으로 완전히 갈라지며 본문 공개
 */
export function SplitHelmet({
  skip = false,
  onOpen,
  children,
}: {
  skip?: boolean;
  onOpen?: () => void;
  children: React.ReactNode;
}) {
  const [opened, setOpened] = useState(skip);
  const [progress, setProgress] = useState(skip ? 1 : 0);
  const notified = useRef(skip);
  const virtualScroll = useRef(0);
  const touchStartY = useRef<number | null>(null);

  function openNow() {
    setOpened(true);
    setProgress(1);
    if (!notified.current) {
      notified.current = true;
      onOpen?.();
    }
  }

  useEffect(() => {
    if (skip) {
      setOpened(true);
      setProgress(1);
      notified.current = true;
      return;
    }

    // 브라우저 스크롤 복원으로 인한 마운트 직후 조기 닫힘 방지
    if (window.scrollY > 0) {
      window.scrollTo(0, 0);
    }
    const armedAt = performance.now() + 400;
    const OPEN_DELTA = 80;
    const VISUAL_RANGE = 160;
    let baseScrollY = window.scrollY;

    const applyDelta = (delta: number) => {
      if (notified.current || performance.now() < armedAt) return;
      virtualScroll.current = Math.max(
        0,
        Math.min(VISUAL_RANGE, virtualScroll.current + delta),
      );
      setProgress(virtualScroll.current / VISUAL_RANGE);
      if (virtualScroll.current >= OPEN_DELTA) openNow();
    };

    const onWheel = (e: WheelEvent) => {
      if (notified.current) return;
      if (performance.now() < armedAt) {
        if (e.deltaY > 0) e.preventDefault();
        return;
      }
      if (e.deltaY > 0) {
        e.preventDefault();
        applyDelta(e.deltaY);
      } else if (e.deltaY < 0 && virtualScroll.current > 0) {
        virtualScroll.current = Math.max(0, virtualScroll.current + e.deltaY);
        setProgress(virtualScroll.current / VISUAL_RANGE);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (notified.current) return;
      touchStartY.current = e.touches[0]?.clientY ?? null;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (
        notified.current ||
        touchStartY.current === null ||
        performance.now() < armedAt
      )
        return;
      const y = e.touches[0]?.clientY ?? touchStartY.current;
      const dy = touchStartY.current - y;
      touchStartY.current = y;
      if (dy > 0) {
        applyDelta(dy * 1.15);
      }
    };

    const onScroll = () => {
      if (notified.current) return;
      if (performance.now() < armedAt) {
        baseScrollY = window.scrollY;
        return;
      }
      const delta = window.scrollY - baseScrollY;
      if (delta >= OPEN_DELTA) {
        window.scrollTo(0, 0);
        openNow();
      } else if (delta > 0) {
        setProgress((prev) => Math.max(prev, Math.min(0.49, delta / VISUAL_RANGE)));
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (notified.current) return;
      if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        openNow();
      }
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [skip]);

  const ratio = opened ? 1 : progress;
  const leftStyle = opened
    ? undefined
    : {
        transform: `translate3d(${(-100 * ratio).toFixed(2)}%, 0, 0)`,
      };
  const rightStyle = opened
    ? undefined
    : {
        transform: `translate3d(${(100 * ratio).toFixed(2)}%, 0, 0)`,
      };
  const fadeStyle = opened
    ? undefined
    : {
        opacity: Number(Math.max(0, 1 - ratio * 1.8).toFixed(3)),
      };
  const pageStyle = opened
    ? undefined
    : {
        transform: `scale(${(0.96 + 0.04 * ratio).toFixed(3)})`,
        opacity: Number((0.18 + 0.82 * ratio).toFixed(3)),
      };

  return (
    <>
      <div
        className={"pageReveal" + (opened ? " isOpen" : "")}
        style={pageStyle}
        aria-hidden={!opened ? true : undefined}
      >
        {children}
      </div>

      {!skip && (
        <div
          className={"helmetCurtain" + (opened ? " isOpen" : "")}
          aria-hidden={opened}
        >
          {/* 좌반쪽 풀스크린 패널: 3D 브러시드 실버 크롬 아머 (AI) */}
          <div
            className="helmetPanel left"
            style={leftStyle}
            onClick={openNow}
          >
            <img
              src="/helmet-left.png"
              alt=""
              width={512}
              height={1024}
              className="helmetHalfImg left"
              draggable={false}
              decoding="sync"
              fetchPriority="high"
            />
          </div>

          {/* 우반쪽 풀스크린 패널: 3D 매트 블랙 + 샴페인 골드 아머 (HUMAN) */}
          <div
            className="helmetPanel right"
            style={rightStyle}
            onClick={openNow}
          >
            <img
              src="/helmet-right.png"
              alt=""
              width={512}
              height={1024}
              className="helmetHalfImg right"
              draggable={false}
              decoding="sync"
              fetchPriority="high"
            />
          </div>

          {/* 중앙 분할선 */}
          <span className="helmetSeam" style={fadeStyle} aria-hidden="true" />

          {/* 하단 단일 투명 힌트/터치 트리거 (위·아래 잡텍스트 없음) */}
          <div className="helmetDock" style={fadeStyle}>
            <button
              type="button"
              className="helmetButton"
              onClick={openNow}
              tabIndex={opened ? -1 : 0}
            >
              <span className="helmetArrow" aria-hidden="true">
                ↓
              </span>{" "}
              스크롤 · 터치해서 열기
            </button>
          </div>
        </div>
      )}
    </>
  );
}

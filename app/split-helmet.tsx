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
  // 슬라이드 시간. 모션 축소 설정이면 0ms로 바로 연다(인트로 화면 자체는 유지)
  const [motionMs, setMotionMs] = useState(800);

  function openNow() {
    setOpened(true);
    setProgress(1);
    if (!notified.current) {
      notified.current = true;
      onOpen?.();
    }
  }

  useEffect(() => {
    setMotionMs(
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 800,
    );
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
  const slide = `transform ${motionMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;
  const leftStyle = {
    transform: `translateX(${(-100 * ratio).toFixed(2)}%)`,
    transition: slide,
  };
  const rightStyle = {
    transform: `translateX(${(100 * ratio).toFixed(2)}%)`,
    transition: slide,
  };
  // 헬멧 크기: 모바일은 기존과 같고, 1440px 이상 PC에서는 커진다
  const helmetImgStyle = { width: "min(49vw, clamp(310px, 30vw, 520px))" };
  // 틈 뒤에서 떠오르는 제목: 실버→샴페인 골드 그라데이션, 무지개 네온 없음
  const titleDelay = motionMs ? 200 : 0;
  const titleStyle: React.CSSProperties = {
    position: "absolute",
    left: "50%",
    top: "50%",
    margin: 0,
    whiteSpace: "nowrap",
    pointerEvents: "none",
    fontSize: "clamp(22px, 3.2vw, 44px)",
    fontWeight: 700,
    letterSpacing: "0.08em",
    background: "linear-gradient(180deg, #f7f3ea 0%, #e6c98a 50%, #b8925a 100%)",
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    color: "transparent",
    filter:
      "drop-shadow(0 0 12px rgba(228, 184, 95, 0.4)) drop-shadow(0 0 2px rgba(232, 238, 248, 0.5))",
    opacity: opened ? 1 : 0,
    transform: `translate(-50%, -50%) scale(${opened ? 1 : 0.94})`,
    transition: `opacity ${motionMs}ms ease ${titleDelay}ms, transform ${motionMs}ms cubic-bezier(0.22, 1, 0.36, 1) ${titleDelay}ms`,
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
          // 슬라이드가 끝난 뒤에만 가려서(visibility) 이벤트·화면을 막는다
          style={{ transition: `visibility 0s linear ${opened ? motionMs : 0}ms` }}
        >
          {/* 패널 아래에 깔린 제목: 패널이 벌어질 때 틈 뒤에서 드러난다 */}
          <p aria-hidden="true" style={titleStyle}>
            AI 취향 판독기
          </p>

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
              style={helmetImgStyle}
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
              style={helmetImgStyle}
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

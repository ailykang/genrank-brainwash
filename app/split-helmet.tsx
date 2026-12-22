"use client";
import { Pulse } from "./motion";
import { useEffect, useRef, useState } from "react";

/**
 * 풀스크린(100svh) 3D 하드 메탈 사이버 바이저 반반 헬멧 오프닝.
 * - 진입 시(scroll=0): 딥 블랙(#0D0E12) 전체 화면에 3D 반반 헬멧만 단독 노출
 * - 좌반쪽(helmet-left.png): 브러시드 실버 크롬 아머 (AI)
 * - 우반쪽(helmet-right.png): 매트 블랙 + 샴페인 골드 아머 (HUMAN)
 * - 열림(클릭·터치·충분한 스크롤): 좌우 패널이 800ms 갈라지고, 검은 배경 위에 타이틀이 내려앉는다
 * - 타이틀 정지 후 350ms 페이드아웃, 그 뒤에만 숨김. 재생 중 다시 탭하면 즉시 스킵
 * - prefers-reduced-motion이어도 같은 타이밍으로 연다(인트로 유지)
 */

const PANEL_MS = 800;
const TITLE_IN_DELAY_MS = 300; // 패널이 벌어지기 시작하는 시점에 타이틀 등장
const TITLE_DROP_MS = 500; // scale(1.28) → scale(1)
const FADE_START_MS = 1700; // 300 + 500 + 900(정지)
const FADE_MS = 350;
const HIDE_AT_MS = FADE_START_MS + FADE_MS; // 2050ms, 전체 약 2.0초 오프닝

export function SplitHelmet({
  skip = false,
  onOpen,
  children,
  weekLabel,
  hasProof,
}: {
  skip?: boolean;
  weekLabel: string;
  hasProof: boolean;
  onOpen?: () => void;
  children: React.ReactNode;
}) {
  const [opened, setOpened] = useState(skip);
  const [progress, setProgress] = useState(skip ? 1 : 0);
  const [fading, setFading] = useState(false);
  const [done, setDone] = useState(skip);
  // 서버 HTML에는 숨김 속성·흐림을 넣지 않고, 마운트 후 열리기 전에만 적용한다.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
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

  // 열린 뒤 타이밍: 정지 → 페이드 → 숨김
  useEffect(() => {
    if (!opened || skip) return;
    const fadeT = setTimeout(() => setFading(true), FADE_START_MS);
    const hideT = setTimeout(() => setDone(true), HIDE_AT_MS);
    return () => {
      clearTimeout(fadeT);
      clearTimeout(hideT);
    };
  }, [opened, skip]);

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
        setProgress((prev) =>
          Math.max(prev, Math.min(0.49, delta / VISUAL_RANGE)),
        );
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
  const slide = `transform ${PANEL_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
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

  // 건너뛰기: 열기와 동시에 오버레이를 끄고 메인 설문지를 보인다
  const skipIntro = (e: React.MouseEvent) => {
    e.stopPropagation();
    openNow();
    setDone(true);
  };

  // 오버레이: 재생 중에는 검은 배경을 유지, 페이드 후 숨김, 재생 중 탭은 즉시 스킵
  const curtainStyle: React.CSSProperties = done
    ? { visibility: "hidden", pointerEvents: "none", transition: "none" }
    : {
        background: "#0D0E12",
        opacity: fading ? 0 : 1,
        visibility: "visible",
        pointerEvents: "auto",
        transition: `opacity ${FADE_MS}ms ease`,
      };

  // 제목: 패널 위에 떠서 scale(1.28)→1로 내려앉고 정지한다
  const titleStyle: React.CSSProperties = {
    position: "absolute",
    left: "50%",
    top: "50%",
    margin: 0,
    zIndex: 3,
    whiteSpace: "nowrap",
    pointerEvents: "none",
    fontSize: "clamp(30px, 5.2vw, 72px)",
    fontWeight: 700,
    letterSpacing: "0.08em",
    background:
      "linear-gradient(180deg, #f7f3ea 0%, #e6c98a 50%, #b8925a 100%)",
    WebkitBackgroundClip: "text",
    backgroundClip: "text",
    color: "transparent",
    filter:
      "drop-shadow(0 0 12px rgba(228, 184, 95, 0.4)) drop-shadow(0 0 2px rgba(232, 238, 248, 0.5))",
    opacity: opened ? 1 : 0,
    transform: `translate(-50%, -50%) scale(${opened ? 1 : 1.28})`,
    transition: opened
      ? `opacity 300ms ease ${TITLE_IN_DELAY_MS}ms, transform ${TITLE_DROP_MS}ms cubic-bezier(0.22, 1, 0.36, 1) ${TITLE_IN_DELAY_MS}ms`
      : "none",
  };
  const fadeStyle = opened
    ? undefined
    : {
        opacity: Number(Math.max(0, 1 - ratio * 1.8).toFixed(3)),
      };
  const pageStyle =
    opened || !mounted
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
        inert={mounted && !opened ? true : undefined}
      >
        {children}
      </div>

      <noscript>
        <style>{".helmetCurtain { display: none }"}</style>
      </noscript>
      {!skip && (
        <div
          className={"helmetCurtain" + (opened ? " isOpen" : "")}
          aria-hidden={opened}
          style={curtainStyle}
          onClick={() => {
            // 이미 재생 중인 상태에서의 탭만 스킵 (첫 탭은 여는 동작)
            if (opened && !done) setDone(true);
          }}
        >
          {/* 좌반쪽 풀스크린 패널: 3D 브러시드 실버 크롬 아머 (AI) */}
          <div className="helmetPanel left" style={leftStyle} onClick={openNow}>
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

          {/* 중앙 제목: 틈 중앙에서 내려앉아 정지한 뒤 함께 사라진다 */}
          <p aria-hidden="true" style={titleStyle}>
            AI 취향 판독기
          </p>

          {/* 중앙 분할선 */}
          {opened && !done && <Pulse />}
          <span className="helmetSeam" style={fadeStyle} aria-hidden="true" />

          <div className="helmetCaption" style={fadeStyle}>
            <span>AI 취향 판독기　/　{weekLabel}</span>
            <p>
              {hasProof
                ? "내 취향 7개, 어떤 질문에서 AI의 첫 추천이 됐을까?"
                : "내 취향 7개, 한 주 새 AI 추천 순위가 얼마나 바뀌었을까?"}
            </p>
          </div>
          {/* 힌트는 건너뛰기 버튼 위로 한 칸 올린다 */}
          <div className="helmetDock" style={{ ...fadeStyle, bottom: 84 }}>
            <button
              type="button"
              className="helmetButton"
              onClick={openNow}
              tabIndex={opened ? -1 : 0}
            >
              <span className="helmetArrow" aria-hidden="true">
                ↓
              </span>{" "}
              내 취향 7개 고르기
            </button>
          </div>

          {/* 건너뛰기: 초기 화면과 재생 중 모두 하단 중앙에 보인다 */}
          <button
            type="button"
            onClick={skipIntro}
            style={{
              position: "absolute",
              left: "50%",
              bottom: 30,
              transform: "translateX(-50%)",
              zIndex: 4,
              minHeight: 40,
              padding: "7px 20px",
              borderRadius: 999,
              border: "1px solid rgba(205, 214, 228, 0.42)",
              background: "rgba(11, 12, 16, 0.55)",
              color: "#dfe6f1",
              fontSize: 13,
              fontWeight: 650,
              letterSpacing: "0.04em",
              cursor: "pointer",
              backdropFilter: "blur(8px)",
            }}
          >
            건너뛰기
          </button>
        </div>
      )}
    </>
  );
}

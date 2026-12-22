"use client";
import { useEffect, useRef, useState } from "react";

/**
 * 풀스크린(100svh) 자체 제작 오리지널 반반 바이저 헬멧 오프닝.
 * - 진입 시(scroll=0): 딥 블랙(#0B0C10) 전체 화면에 대형 오리지널 반반 헬멧만 단독 노출
 * - 좌반쪽: 브러시드 실버 크롬 (AI)
 * - 우반쪽: 매트 옵시디언 블랙 + 샴페인 골드 (HUMAN)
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
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      openNow();
      return;
    }

    const THRESHOLD = 220;
    const applyDelta = (delta: number) => {
      if (notified.current) return;
      virtualScroll.current = Math.max(
        0,
        Math.min(THRESHOLD, virtualScroll.current + delta),
      );
      const p = virtualScroll.current / THRESHOLD;
      setProgress(p);
      if (p >= 0.48) openNow();
    };

    const onWheel = (e: WheelEvent) => {
      if (notified.current) return;
      if (e.deltaY > 0) {
        e.preventDefault();
        applyDelta(e.deltaY);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (notified.current) return;
      touchStartY.current = e.touches[0]?.clientY ?? null;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (notified.current || touchStartY.current === null) return;
      const y = e.touches[0]?.clientY ?? touchStartY.current;
      const dy = touchStartY.current - y;
      touchStartY.current = y;
      if (dy > 0) {
        applyDelta(dy * 1.6);
      }
    };

    const onScroll = () => {
      if (notified.current) return;
      const p = Math.min(1, Math.max(0, window.scrollY / 140));
      if (p > 0) {
        setProgress((prev) => Math.max(prev, p));
        if (p >= 0.45) {
          window.scrollTo(0, 0);
          openNow();
        }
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
          {/* 좌반쪽 풀스크린 패널: 브러시드 실버 크롬 (AI) */}
          <div
            className="helmetPanel left"
            style={leftStyle}
            onClick={openNow}
          >
            <svg
              viewBox="0 0 240 420"
              className="helmetHalfSvg left"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="fsAiChrome" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#F8FAFF" />
                  <stop offset="34%" stopColor="#C8D1DF" />
                  <stop offset="70%" stopColor="#7C8698" />
                  <stop offset="100%" stopColor="#353C48" />
                </linearGradient>
                <linearGradient id="fsAiRim" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
                  <stop offset="50%" stopColor="#A9B5C9" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#586375" stopOpacity="0.7" />
                </linearGradient>
                <linearGradient id="fsAiVisor" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#1A212D" />
                  <stop offset="68%" stopColor="#0C1018" />
                  <stop offset="100%" stopColor="#232D3F" />
                </linearGradient>
              </defs>
              {/* 오리지널 기하학 풀스케일 좌반쪽 쉘 */}
              <path
                d="M239 24 C150 24 68 82 40 170 L28 242 C24 322 92 396 239 396 Z"
                fill="url(#fsAiChrome)"
                stroke="url(#fsAiRim)"
                strokeWidth="2"
              />
              {/* 상단 크롬 패널 절개선 */}
              <path
                d="M239 54 C166 54 96 102 68 172"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.52"
                strokeWidth="1.5"
              />
              <path
                d="M239 86 C182 86 126 122 98 174"
                fill="none"
                stroke="#181F2B"
                strokeOpacity="0.25"
                strokeWidth="1.2"
              />
              {/* 하단 턱 라인 패널 */}
              <path
                d="M239 362 C136 362 78 320 58 256"
                fill="none"
                stroke="#141923"
                strokeOpacity="0.45"
                strokeWidth="1.5"
              />
              {/* 각진 크롬 AI 바이저 */}
              <path
                d="M52 174 L239 166 L239 234 L66 226 Z"
                fill="url(#fsAiVisor)"
                stroke="#DCE4F2"
                strokeWidth="1.8"
              />
              {/* 바이저 내부 스캔 라인 */}
              <line
                x1="82"
                y1="200"
                x2="224"
                y2="200"
                stroke="#D4E1F5"
                strokeWidth="3"
                strokeDasharray="24 10 6 10"
              />
              <line
                x1="108"
                y1="214"
                x2="224"
                y2="214"
                stroke="#7B8BA6"
                strokeWidth="1.2"
                strokeOpacity="0.6"
              />
              {/* 하단 벤트 슬롯 */}
              <rect x="164" y="294" width="56" height="6" rx="3" fill="#202632" />
              <rect x="184" y="310" width="36" height="4" rx="2" fill="#323B4C" />
              <text
                x="218"
                y="128"
                textAnchor="end"
                fill="#141922"
                fontSize="16"
                fontWeight="800"
                fontFamily="Consolas, monospace"
                letterSpacing="2.5"
              >
                AI
              </text>
            </svg>
          </div>

          {/* 우반쪽 풀스크린 패널: 매트 옵시디언 블랙 + 샴페인 골드 (HUMAN) */}
          <div
            className="helmetPanel right"
            style={rightStyle}
            onClick={openNow}
          >
            <svg
              viewBox="240 0 240 420"
              className="helmetHalfSvg right"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="fsHumanMatte" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#292D38" />
                  <stop offset="48%" stopColor="#14171E" />
                  <stop offset="100%" stopColor="#08090D" />
                </linearGradient>
                <linearGradient id="fsHumanGold" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#F7E1A6" />
                  <stop offset="52%" stopColor="#D9AA52" />
                  <stop offset="100%" stopColor="#8D6520" />
                </linearGradient>
              </defs>
              {/* 오리지널 기하학 풀스케일 우반쪽 쉘 */}
              <path
                d="M241 24 C330 24 412 82 440 170 L452 242 C456 322 388 396 241 396 Z"
                fill="url(#fsHumanMatte)"
                stroke="#D9AA52"
                strokeWidth="2"
              />
              {/* 샴페인 골드 하이라이트 라인 */}
              <path
                d="M241 54 C314 54 384 102 412 172"
                fill="none"
                stroke="#F2D28B"
                strokeOpacity="0.5"
                strokeWidth="1.5"
              />
              <path
                d="M241 362 C344 362 402 320 422 256"
                fill="none"
                stroke="#D9AA52"
                strokeOpacity="0.38"
                strokeWidth="1.5"
              />
              {/* 샴페인 골드 바이저 */}
              <path
                d="M241 166 L428 174 L414 226 L241 234 Z"
                fill="url(#fsHumanGold)"
                stroke="#F7E1A6"
                strokeWidth="1.8"
              />
              {/* 휴먼 펄스 파형 */}
              <path
                d="M256 200 L296 200 L312 182 L330 218 L348 190 L364 200 L402 200"
                fill="none"
                stroke="#0F1117"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* 하단 골드 슬롯 */}
              <rect x="260" y="294" width="56" height="6" rx="3" fill="#D9AA52" />
              <rect
                x="260"
                y="310"
                width="36"
                height="4"
                rx="2"
                fill="#8D6520"
              />
              <text
                x="262"
                y="128"
                textAnchor="start"
                fill="#F0CE82"
                fontSize="16"
                fontWeight="800"
                fontFamily="Consolas, monospace"
                letterSpacing="2"
              >
                HUMAN
              </text>
            </svg>
          </div>

          {/* 중앙 메탈릭 분할선 */}
          <span className="helmetSeam" style={fadeStyle} aria-hidden="true" />

          {/* 하단 단일 투명 힌트/터치 트리거 (타이틀·설명 박스 없음) */}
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
              스크롤 또는 터치해서 열기
            </button>
          </div>
        </div>
      )}
    </>
  );
}

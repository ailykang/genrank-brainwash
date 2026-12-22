"use client";
import { useEffect, useRef, useState } from "react";

/**
 * 자체 제작 오리지널 반반 바이저/로봇 헤드 SVG + 스크롤/탭 스플릿 인트로.
 * - 좌반쪽: 브러시드 실버 크롬 (AI)
 * - 우반쪽: 매트 옵시디언 블랙 + 샴페인 골드 (인간)
 * - 스크롤 또는 버튼 탭 시 좌(-55%)/우(+55%)로 부드럽게 갈라지며 내부 설문지 노출.
 */
export function SplitHelmet({
  skip = false,
  meta,
  onOpen,
  children,
}: {
  skip?: boolean;
  meta: string;
  onOpen?: () => void;
  children: React.ReactNode;
}) {
  const [opened, setOpened] = useState(skip);
  const [progress, setProgress] = useState(skip ? 1 : 0);
  const notified = useRef(skip);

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
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const p = Math.min(1, Math.max(0, window.scrollY / 140));
        setProgress(p);
        if (p >= 0.72) openNow();
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [skip]);

  const ratio = opened ? 1 : progress;
  const leftStyle = opened
    ? undefined
    : {
        transform: `translate3d(${(-55 * ratio).toFixed(2)}%, 0, 0)`,
        opacity: Number((1 - ratio * 0.85).toFixed(3)),
      };
  const rightStyle = opened
    ? undefined
    : {
        transform: `translate3d(${(55 * ratio).toFixed(2)}%, 0, 0)`,
        opacity: Number((1 - ratio * 0.85).toFixed(3)),
      };
  const contentStyle = opened
    ? undefined
    : {
        transform: `scale(${(0.95 + 0.05 * ratio).toFixed(3)})`,
        opacity: Number((0.22 + 0.78 * ratio).toFixed(3)),
      };

  return (
    <div className={"helmetStage" + (opened ? " isOpen" : "")}>
      <div
        className="helmetInner"
        style={contentStyle}
        aria-hidden={!opened ? true : undefined}
      >
        {children}
      </div>

      <div
        className={"helmetGate" + (opened ? " isOpen" : "")}
        aria-hidden={opened}
      >
        <div className="helmetSplit" aria-hidden="true">
          {/* 좌반쪽: 브러시드 실버 크롬 (AI 측면) */}
          <div className="helmetHalf left" style={leftStyle}>
            <svg viewBox="0 0 180 240" className="helmetSvg">
              <defs>
                <linearGradient id="aiChrome" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#F5F7FB" />
                  <stop offset="38%" stopColor="#C1C9D6" />
                  <stop offset="72%" stopColor="#7C8594" />
                  <stop offset="100%" stopColor="#3B424E" />
                </linearGradient>
                <linearGradient id="aiVisor" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#1B222D" />
                  <stop offset="70%" stopColor="#0E131B" />
                  <stop offset="100%" stopColor="#263142" />
                </linearGradient>
              </defs>
              {/* 오리지널 기하학 좌반쪽 쉘 */}
              <path
                d="M179 18 C118 18 62 56 44 114 L38 156 C38 194 84 222 179 222 Z"
                fill="url(#aiChrome)"
                stroke="#E8EEF8"
                strokeWidth="1.5"
              />
              {/* 내부 브러시드 패널 라인 */}
              <path
                d="M179 38 C128 38 82 68 64 114"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
              <path
                d="M179 204 C112 204 72 184 58 156"
                fill="none"
                stroke="#11151D"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
              {/* 각진 크롬 바이저 슬릿 */}
              <path
                d="M54 112 L179 108 L179 144 L62 140 Z"
                fill="url(#aiVisor)"
                stroke="#D8E1EF"
                strokeWidth="1.2"
              />
              {/* 바이저 내부 스캔 눈금 */}
              <line
                x1="76"
                y1="126"
                x2="168"
                y2="126"
                stroke="#C8D6EA"
                strokeWidth="2"
                strokeDasharray="14 6 4 6"
              />
              <rect x="136" y="170" width="32" height="4" rx="2" fill="#232934" />
              <text
                x="166"
                y="74"
                textAnchor="end"
                fill="#181D26"
                fontSize="11"
                fontWeight="800"
                fontFamily="Consolas, monospace"
                letterSpacing="1.6"
              >
                AI
              </text>
            </svg>
          </div>

          {/* 중앙 광택 분할선 */}
          <span
            className="helmetSeam"
            style={
              opened
                ? undefined
                : { opacity: Number((1 - ratio).toFixed(3)) }
            }
          />

          {/* 우반쪽: 매트 옵시디언 블랙 + 샴페인 골드 (인간 측면) */}
          <div className="helmetHalf right" style={rightStyle}>
            <svg viewBox="180 0 180 240" className="helmetSvg">
              <defs>
                <linearGradient id="humanMatte" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#262933" />
                  <stop offset="52%" stopColor="#14161C" />
                  <stop offset="100%" stopColor="#090A0E" />
                </linearGradient>
                <linearGradient id="humanGold" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#F5DC9B" />
                  <stop offset="55%" stopColor="#D6A954" />
                  <stop offset="100%" stopColor="#8E6723" />
                </linearGradient>
              </defs>
              {/* 오리지널 기하학 우반쪽 쉘 */}
              <path
                d="M181 18 C242 18 298 56 316 114 L322 156 C322 194 276 222 181 222 Z"
                fill="url(#humanMatte)"
                stroke="#D6A954"
                strokeWidth="1.5"
              />
              {/* 샴페인 골드 외곽 라인 */}
              <path
                d="M181 38 C232 38 278 68 296 114"
                fill="none"
                stroke="#E8C67A"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
              <path
                d="M181 204 C248 204 288 184 302 156"
                fill="none"
                stroke="#D6A954"
                strokeOpacity="0.35"
                strokeWidth="1.2"
              />
              {/* 따뜻한 아크 바이저 */}
              <path
                d="M181 108 L306 112 L298 140 L181 144 Z"
                fill="url(#humanGold)"
                stroke="#F5DC9B"
                strokeWidth="1.2"
              />
              {/* 휴먼 펄스 라인 */}
              <path
                d="M192 126 L220 126 L230 117 L241 135 L252 122 L262 126 L288 126"
                fill="none"
                stroke="#111318"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect x="192" y="170" width="32" height="4" rx="2" fill="#D6A954" />
              <text
                x="194"
                y="74"
                textAnchor="start"
                fill="#E8C67A"
                fontSize="11"
                fontWeight="800"
                fontFamily="Consolas, monospace"
                letterSpacing="1.4"
              >
                HUMAN
              </text>
            </svg>
          </div>
        </div>

        <div className="helmetCta">
          <p className="helmetMeta">{meta}</p>
          <button
            type="button"
            className="helmetButton"
            onClick={openNow}
            tabIndex={opened ? -1 : 0}
          >
            터치해서 바로 시작
          </button>
          <span className="helmetHint">↓ 스크롤해서 헬멧 열기</span>
        </div>
      </div>
    </div>
  );
}

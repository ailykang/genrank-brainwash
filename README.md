# AI 취향 판독기 — AI가 당신을 베꼈을까, 아직 못 따라왔을까?

[테스트 시작하기](https://genrank-brainwash.vercel.app) · [GenRank.com 한국 지수](https://www.genrank.com/ko-kr)

이번 주 6개 AI(ChatGPT·Claude·Gemini·구글 AI 개요·네이버 AI 브리핑·네이버 AI탭)의 실제 1위와 내 선택 7개를 맞붙여 보는 **AI 취향 판독기**입니다. 풀스크린 스플릿 헬멧이 좌·우로 갈라지면 바로 7문항이 시작되며, 결과는 다크 크롬 텔레메트리 카드 PNG와 공유 링크로 저장할 수 있습니다.

## 화면

Chrome에서 GenRank.com 한국 지수 실데이터 응답으로 검증한 화면입니다.

| 풀스크린 헬멧 인트로 (390×844) | 갈라진 직후 첫 문항 (390×844) | 인간 판독 카드 (390×844) |
| --- | --- | --- |
| ![풀스크린 스플릿 헬멧](docs/mobile-intro.png) | ![첫 문항과 4개 선택지](docs/mobile.png) | ![결과 티어와 실제 언급 격차 카드](docs/receipt.png) |

![1440픽셀 데스크톱 두 단 구성](docs/desktop.png)

## 실행

Node.js 24와 npm, [GenRank API 키](https://www.genrank.com/api-key)가 필요합니다.

1. `npm ci`로 패키지를 설치합니다.
2. `.env.example`을 `.env.local`로 복사하고 서버 변수 `GENRANK_API_KEY`에 본인 키를 설정합니다.
3. `npm run dev`를 실행하고 `http://localhost:3000`을 엽니다.

```sh
npm test
npm run typecheck
npm run build
npm run test:browser
```

## 데이터와 계산

[공식 API 문서](https://www.genrank.com/api/v2/docs.md)의 한국어 전국 지수(`https://www.genrank.com/api/v2`)를 사용합니다. 한국 시간 일요일에 새 주차로 전환하고 6시간 단위로 캐시합니다.

| 경로 | 쓰임 |
| --- | --- |
| `GET /categories/{key}/questions?language=ko` | 주차별 전국 활성 질문 수 및 목록 |
| `GET /categories/{key}/matrix?language=ko&limit=10` | 최근 4주 분야 순위, 6개 AI 합산 실제 언급 건수 및 1위 대비 격차 |
| `GET /questions/results?language=ko&slugs=...` | 같은 주차 정상 답변에서 1순위 추천 집계 |

- **3단 판정 티어**:
  - **80% 이상**: `AI가 당신을 베꼈습니다` — 검색 안 해도 이미 정답을 고르셨네요. 당신 취향이 곧 스탠다드입니다.
  - **62~79%**: `AI가 슬쩍 참고하는 사람` — 기본기는 스탠다드, 가끔 AI도 예상 못 하는 한 방이 있네요.
  - **61% 이하**: `AI가 아직 못 따라온 최강자` — AI도 예측 못 하는 1% 취향. 대체 불가능 판정.
- **문항별 실데이터 근거**: 7개 항목마다 내 선택의 실제 AI 순위와 1위 대비 언급 건수 격차(`1위 XX건 vs 내 선택 YY건`), 그리고 `GenRank.com` 카테고리·항목 원문 직링크를 제공합니다.
- **주차 기록 & 공유**: `localStorage` 주차별 비교, 다음 주 월요일 `.ics` 캘린더 일정, `?r=` 공유 링크(기존 v1 링크 하위 호환 유지) 및 1080×1512 PNG 저장을 지원합니다.

## 디자인 기준

| 요소 | 값 |
| --- | --- |
| 톤 | 레트로-퓨처 다크 크롬 (자체 제작 오리지널 반반 바이저 PNG와 심박 파형 SVG 스플릿 인트로) |
| 글꼴 | Noto Sans KR Variable, 수치·메타 배지는 Consolas / 고정폭 대체 글꼴 |
| 색상 | 바탕 `#0B0C10`, 카드 `#13161E`, 크롬 텍스트 `#EDF1F8`, 샴페인 골드 `#E4B85F`, 보더 `#272E3D` |
| 모션·접근성 | 패널 이동과 페이드 전환, `overflow-x: clip`, `prefers-reduced-motion` 존중, 390×844 가로 넘침 0px |

## 설계 결정 및 의도적 제외 사항

- 일곱 장면에서 나의 선택을 먼저 기록합니다. 답을 유도하지 않도록 브랜드 검색과 서비스별 비교 지도는 제공하지 않습니다.
- 첫 HTML의 접힌 목록에는 측정 주와 분야별 1위를 넣습니다. /categories/{key}/rankings의 previous_rank는 분야, 항목 ID, 현재 순위, 발행일이 맞고 이전 발행일이 정확히 7일 전인 경우에만 사용합니다. 순위는 4주 집계라 전주와 집계 기간이 겹칩니다.
- 기계와 사람의 대비를 헬멧과 심박 파형으로 표현합니다. 휠과 터치에 파형이 반응하고 건너뛰기로 즉시 문항을 엽니다. 입자 5,000개가 2.4초간 모이면 프레임 요청을 멈춥니다. 동작 줄이기에서는 입자와 파형은 정지하고 사용자가 직접 여는 패널 전환은 유지합니다.

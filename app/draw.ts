import {
  discovery,
  score,
  topics,
  trendLine,
  weekName,
  type Receipt,
} from "@/lib/quiz";

export async function draw(receipt: Receipt): Promise<Blob> {
  const { total } = score(receipt);
  const info = discovery(receipt.picks);
  const pick = receipt.picks[info.focus];
  const item = receipt.picks[receipt.selected ?? info.question];
  await document.fonts.ready;

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1512;
  const c = canvas.getContext("2d");
  if (!c) throw Error();
  c.scale(2, 2);

  // 다프트 펑크 감성 레트로-퓨처 다크 크롬 팔레트 (무지개 네온 배제)
  const bg = "#0B0C10";
  const panel = "#13161E";
  const chrome = "#ECEFF6";
  const silver = "#9BA5B7";
  const gold = "#E4B85F";
  const line = "#2B3140";

  c.fillStyle = bg;
  c.fillRect(0, 0, 540, 756);

  // 외곽 크롬 카드 프레임
  c.fillStyle = panel;
  c.strokeStyle = "#343B4D";
  c.lineWidth = 1.5;
  c.fillRect(22, 22, 496, 712);
  c.strokeRect(22, 22, 496, 712);

  // 상단 듀오톤 메탈 바 (좌 실버 · 우 샴페인 골드)
  c.fillStyle = "#C9D2E2";
  c.fillRect(22, 22, 248, 4);
  c.fillStyle = gold;
  c.fillRect(270, 22, 248, 4);

  function text(
    label: string,
    x: number,
    y: number,
    size: number,
    weight = 700,
    color = chrome,
    align: CanvasTextAlign = "center",
    max = 432,
  ) {
    c!.fillStyle = color;
    c!.textAlign = align;
    c!.font = weight + " " + size + 'px "Noto Sans KR Variable", sans-serif';
    c!.fillText(label, x, y, max);
  }

  function rule(y: number) {
    c!.setLineDash([4, 4]);
    c!.strokeStyle = line;
    c!.lineWidth = 1;
    c!.beginPath();
    c!.moveTo(48, y);
    c!.lineTo(492, y);
    c!.stroke();
    c!.setLineDash([]);
  }

  text("AI 취향 판독기", 48, 66, 20, 900, chrome, "left");
  text("GENRANK · " + weekName(receipt.week), 492, 66, 13, 700, gold, "right");
  rule(84);

  text(
    !info.compared
      ? "일곱 장면의 취향 기록"
      : info.delta > 0
        ? "내 선택 중 가장 크게 상승"
        : info.delta < 0
          ? "내 선택 중 가장 크게 하락"
          : "변동 없이 지킨 순위",
    270,
    113,
    14,
    700,
    silver,
  );
  text(pick.name, 270, 149, 28, 900);
  text(
    (pick.previousRank ? "전주 " + pick.previousRank + "위 → " : "") +
      (pick.rank ? pick.rank + "위" : "순위 미집계"),
    270,
    183,
    27,
    850,
    gold,
  );
  text("AI 추천을 보기 전, 내가 먼저 고른 취향", 270, 207, 13, 600, silver);
  if (item?.proof) {
    text(item.proof.text, 270, 232, 17, 750);
    text(
      item.name +
        " · 정상 답변 " +
        item.proof.valid +
        "건 중 첫 추천 " +
        item.proof.first +
        "건, 등장 " +
        item.proof.hits +
        "건",
      270,
      261,
      14,
      500,
      silver,
    );
  } else {
    text(
      receipt.lift
        ? "상승 항목이 더 많은 조합 " +
            receipt.lift.more.toLocaleString("ko-KR") +
            " / " +
            receipt.lift.total.toLocaleString("ko-KR")
        : "같은 선택으로 비교한 분야 1위 수",
      270,
      232,
      15,
      700,
    );
    text(
      info.compared
        ? "전주 " +
            info.before +
            "개 → " +
            info.now +
            "개 · 비교 가능 " +
            info.compared +
            "개"
        : "전주 비교 자료 없음",
      270,
      260,
      14,
      500,
      silver,
    );
  }
  rule(286);
  text(
    trendLine(receipt.picks, "전주"),
    270,
    313,
    14,
    700,
    chrome,
    "center",
    440,
  );
  rule(330);

  receipt.picks.forEach((p, i) => {
    const y = 362 + i * 44;
    const isUnknown = p.unknown || p.rank === 0;
    text(topics[i][1], 48, y, 13, 600, silver, "left", 80);
    text(p.name, 134, y, 15, 700, chrome, "left", 286);
    text(
      isUnknown ? "기록" : p.rank + "위",
      492,
      y,
      15,
      800,
      p.rank === 1 || isUnknown ? gold : chrome,
      "right",
    );
    if (isUnknown) {
      text("내 선택 기록", 134, y + 17, 11, 700, gold, "left", 358);
    } else if (
      typeof p.mentions === "number" &&
      typeof p.topMentions === "number"
    ) {
      const gap =
        (p.previousRank ? "전주 " + p.previousRank + "위 · " : "") +
        "1위 " +
        p.topMentions +
        "건 vs 내 선택 " +
        p.mentions +
        "건";
      text(gap, 134, y + 17, 11, 500, "#8B95A8", "left", 358);
    }
  });

  rule(664);
  text(
    "출처: GenRank.com  ·  " +
      weekName(receipt.week) +
      "  ·  판독 지수 " +
      total +
      "점",
    270,
    691,
    13,
    600,
    silver,
  );
  c.fillStyle = "#5B6478";
  for (let i = 0; i < 52; i++) {
    c.fillRect(166 + 4 * i, 704, [1, 3, 1, 2, 2][i % 5], 16);
  }

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error())),
      "image/png",
    ),
  );
}

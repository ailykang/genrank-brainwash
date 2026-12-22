import { score, topics, weekName, type Receipt } from "@/lib/quiz";

export async function draw(receipt: Receipt): Promise<Blob> {
  const { total, title, subtitle, best, last } = score(receipt);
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

  text("AI 동조율", 270, 118, 15, 700, silver);
  text(total + "%", 270, 200, 84, 900, gold);
  text(title, 270, 240, 24, 900, chrome);
  text(subtitle, 270, 267, 13, 500, silver, "center", 440);

  rule(286);
  text("가장 비슷한 AI  " + best.name + " " + best.value + "%", 156, 313, 14, 700, chrome, "center", 210);
  text("가장 다른 AI  " + last.name + " " + last.value + "%", 384, 313, 14, 700, silver, "center", 210);
  rule(330);

  receipt.picks.forEach((p, i) => {
    const y = 362 + i * 44;
    const isUnknown = p.unknown || p.rank === 0;
    text(topics[i][1], 48, y, 13, 600, silver, "left", 80);
    text(p.name, 134, y, 15, 700, chrome, "left", 286);
    text(
      isUnknown ? "0건" : p.rank + "위",
      492,
      y,
      15,
      800,
      p.rank === 1 || isUnknown ? gold : chrome,
      "right",
    );
    if (isUnknown) {
      text("AI 6곳이 아예 모르는 1% 취향!", 134, y + 17, 11, 700, gold, "left", 358);
    } else if (
      typeof p.mentions === "number" &&
      typeof p.topMentions === "number"
    ) {
      const gap =
        p.rank === 1
          ? "AI 1위 적중 · " + p.mentions + "건 언급"
          : "1위 " + p.topMentions + "건 vs 내 선택 " + p.mentions + "건";
      text(gap, 134, y + 17, 11, 500, "#8B95A8", "left", 358);
    }
  });

  rule(664);
  text("출처: GenRank.com  ·  " + weekName(receipt.week) + " 실데이터", 270, 691, 13, 600, silver);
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

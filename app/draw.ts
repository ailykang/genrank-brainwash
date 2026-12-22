import { score, topics, weekName, type Receipt } from "@/lib/quiz";
export async function draw(receipt: Receipt): Promise<Blob> {
  const { total, title, best, last } = score(receipt);
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1512;
  const c = canvas.getContext("2d");
  if (!c) throw Error();
  c.scale(2, 2);
  const ink = "#1d1d19",
    red = "#d93919";
  c.fillStyle = "#eceae2";
  c.fillRect(0, 0, 540, 756);
  c.fillStyle = "#fffef8";
  c.fillRect(24, 24, 492, 708);
  c.fillStyle = "#eceae2";
  for (let x = 24; x <= 516; x += 12)
    for (const y of [24, 732]) {
      c.beginPath();
      c.arc(x, y, 4, 0, Math.PI * 2);
      c.fill();
    }
  function text(
    label: string,
    x: number,
    y: number,
    size: number,
    weight = 700,
    color = ink,
    align: CanvasTextAlign = "center",
    max = 414,
  ) {
    c!.fillStyle = color;
    c!.textAlign = align;
    c!.font = weight + " " + size + 'px "Noto Sans KR Variable", sans-serif';
    c!.fillText(label, x, y, max);
  }
  function rule(y: number) {
    c!.setLineDash([5, 4]);
    c!.strokeStyle = "#99958d";
    c!.beginPath();
    c!.moveTo(54, y);
    c!.lineTo(486, y);
    c!.stroke();
  }
  text("AI 세뇌 테스트", 54, 72, 22, 900, ink, "left");
  text("취향 영수증", 486, 72, 15, 700, ink, "right");
  rule(92);
  text("AI 동조율", 270, 133, 19);
  text(total + "%", 270, 225, 95, 900, red);
  text(title, 270, 267, 26, 900);
  text(
    "가장 비슷한 AI    " + best.name + "    " + best.value + "%",
    270,
    307,
    17,
  );
  text(
    "가장 다른 AI    " + last.name + "    " + last.value + "%",
    270,
    335,
    17,
  );
  rule(357);
  receipt.picks.forEach((p, i) => {
    const y = 392 + i * 35;
    text(topics[i][1], 54, y, 14, 500, "#625e55", "left", 84);
    text(p.name, 155, y, 16, 700, ink, "left", 267);
    text(p.rank + "위", 486, y, 16, 700, ink, "right");
  });
  rule(628);
  text(
    "출처: GenRank.com   ·   " + weekName(receipt.week) + " 측정",
    270,
    661,
    15,
    600,
  );
  for (let i = 0; i < 52; i++)
    c.fillRect(166 + 4 * i, 679, [1, 3, 1, 2, 2][i % 5], 22);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error())),
      "image/png",
    ),
  );
}

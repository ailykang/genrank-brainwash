import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { topics } from "../lib/quiz";

async function render() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1200, height: 630 },
    });
    await mkdir(".artifacts", { recursive: true });
    const html = ".artifacts/og.html";
    await writeFile(
      html,
      `<!doctype html><html lang="ko"><meta charset="utf-8">
    <link rel="stylesheet" href="../node_modules/@fontsource-variable/noto-sans-kr/index.css">
    <style>
    *{box-sizing:border-box;margin:0}
    body{font-family:"Noto Sans KR Variable",sans-serif;background:#0d0e12;color:#eff1f6;position:relative;
    height:630px;overflow:hidden;word-break:keep-all}
    img{position:absolute;right:2px;top:0;width:570px;height:630px;object-fit:cover}
    main{position:absolute;left:68px;width:630px;top:66px;height:498px;display:flex;flex-direction:column}
    header{display:flex;align-items:center;font-weight:800;font-size:27px;letter-spacing:-1.2px}
    header:before{content:'';width:40px;height:5px;background:linear-gradient(to right,#dbe0ea 50%,#e2bc79 50%);margin-right:14px}
    section{margin:auto 0}
    b{font-size:24px;color:#e9c477;font-weight:700;letter-spacing:.02em}
    h1{font-size:62px;line-height:1.25;font-weight:900;letter-spacing:-3px;margin:17px 0 22px;text-wrap:balance;white-space:pre-line}
    p{font-size:25px;letter-spacing:-1px;color:#c4ccd9}
    footer{font-size:19px;color:#abb5c4;letter-spacing:.04em;font-weight:550}
    </style><body><img src="../public/helmet-full.png" alt=""><main><header>AI 취향 판독기</header>
    <section><b></b><h1></h1><p>AI 추천 순위의 변화를 확인하고 다음 주를 예측해 보세요</p></section>
    <footer>GENRANK.COM　 /　 한국 주간 지수</footer></main></body></html>`,
    );
    await page.goto(pathToFileURL(resolve(html)).href);
    for (const [key, topic, prompt] of [
      [
        "main",
        "주간 취향 기록",
        "내 취향 일곱 가지,\n한 주 새 얼마나 올랐을까?",
      ],
      ...topics,
    ]) {
      await page.evaluate(
        ([name, text]) => {
          document.querySelector("b")!.textContent = name;
          document.querySelector("h1")!.textContent = text;
        },
        [topic + (key === "main" ? "" : " 편"), prompt],
      );
      await page.evaluate(async () => {
        await document.fonts.ready;
        await document.images[0].decode();
      });
      await page.screenshot({ path: "public/og/" + key + ".png" });
    }
  } finally {
    await browser.close();
  }
}
render().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

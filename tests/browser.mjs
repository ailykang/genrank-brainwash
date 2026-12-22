import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

const live = process.argv[2];
const url = live || "http://127.0.0.1:3417";
const out = live ? ".artifacts/live" : ".artifacts/local";
const og = "public/og/main.png",
  original = await fs.readFile(og);
assert.equal(original.readUInt32BE(16), 1200);
assert.equal(original.readUInt32BE(20), 630);
await fs.mkdir(out, { recursive: true });
await fs.mkdir(".artifacts", { recursive: true });
let server, browser;
try {
  if (!live) {
    server = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "-p",
        "3417",
        "-H",
        "127.0.0.1",
      ],
      { windowsHide: true, stdio: ["ignore", "pipe", "inherit"] },
    );
    server.stdout.on("data", (d) => process.stdout.write(d));
    for (let i = 0; i < 50; i++) {
      if (server.exitCode !== null) throw Error("서버 시작 실패");
      if (
        await fetch(url + "/icon.png")
          .then((r) => r.ok)
          .catch(() => false)
      )
        break;
      await delay(300);
    }
  }
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    headless: true,
  });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    permissions: ["clipboard-read", "clipboard-write"],
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
  });
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message.slice(0, 160)));

  const response = await page.goto(url, {
    waitUntil: "domcontentloaded",
    timeout: 70000,
  });
  assert.equal(response.status(), 200);
  const html = await response.text();
  console.log(
    "첫 HTML",
    html.length,
    "문항",
    html.includes("오늘 점심"),
    "색인 허용",
    !/noindex/i.test(html),
    "키 없음",
    !html.includes("grk_"),
  );
  assert.ok(html.includes("오늘 점심") && !/noindex|grk_/i.test(html));
  assert.ok(!html.includes("이번 주 취향 테스트 준비 중"));
  assert.ok(html.includes("AI 취향 판독기"), "새 서비스명 누락");
  assert.ok(!html.includes("세뇌"), "옛 명칭(세뇌) 잔존");

  assert.ok(
    !html.includes("실데이터를 불러오는 중") && !html.includes("동조율 카드"),
  );
  assert.equal(
    (html.match(/class="leaders"[\s\S]*?<\/details>/)?.[0].match(/<a /g) || [])
      .length,
    14,
  );
  const staticPage = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  await staticPage.goto(url);
  assert.equal(await staticPage.locator(".quiz h2").isVisible(), true);
  assert.equal(await staticPage.locator(".helmetCurtain").isVisible(), false);
  assert.equal(await staticPage.locator(".quiz .option:visible").count(), 4);
  assert.equal(
    await staticPage
      .locator("[aria-hidden=true] .quiz, [hidden] .quiz")
      .count(),
    0,
  );
  await staticPage.close();
  async function capture(name, fullPage = true) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: out + "/" + name + ".png", fullPage });
  }
  async function fits() {
    const ok = await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    );
    assert.ok(ok, "가로 넘침 발생");
  }

  // 1. 풀스크린(100svh) 3D 스플릿 헬멧 닫힘 상태 390x844 확인 및 뷰포트 캡처
  await page.locator(".helmetCurtain").waitFor({ timeout: 15000 });
  const helmetLoaded = await page.evaluate(async () => {
    const imgs = Array.from(document.querySelectorAll(".helmetHalfImg"));
    if (imgs.length !== 2) return false;
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((res) => {
              img.addEventListener("load", res, { once: true });
              img.addEventListener("error", res, { once: true });
            }),
      ),
    );
    return imgs.every(
      (img) => img.naturalWidth === 512 && img.naturalHeight === 1024,
    );
  });
  assert.ok(helmetLoaded, "3D 헬멧 좌/우 PNG 로드 실패");
  const curtainBox = await page.locator(".helmetCurtain").boundingBox();
  assert.ok(
    curtainBox && curtainBox.width >= 389 && curtainBox.height >= 840,
    "풀스크린 헬멧이 100svh 전체를 채우지 않음",
  );
  const btnBox = await page.locator(".helmetButton").boundingBox();
  assert.ok(
    btnBox && btnBox.y + btnBox.height <= 844,
    "열기 힌트 버튼이 첫 화면 아래로 벗어남",
  );
  await fits();
  const skip = await page
    .getByRole("button", { name: "건너뛰기" })
    .boundingBox();
  assert.ok(skip && btnBox.y + btnBox.height <= skip.y);
  assert.ok(await page.locator(".helmetCaption p").isVisible());
  assert.match(await page.locator(".helmetButton").innerText(), /내 취향 7개/);
  await capture("mobile-intro", false);

  // 2. 헬멧 터치 → 좌(-100%)/우(+100%) 갈라짐 + 본문/1번 문항 포커스 + 가로 넘침 0 확인
  await page.locator(".helmetButton").click();
  await delay(2200);
  await page.locator(".helmetCurtain").waitFor({ state: "hidden" });
  assert.ok(await page.locator(".brand").evaluate((b) => b.clientHeight <= 33));
  assert.ok(
    await page.locator(".brand img").evaluate((img) => img.naturalWidth > 0),
  );
  await fits();
  await page.locator(".option").first().waitFor({ timeout: 10000 });
  const focusedQ1 = await page.evaluate(() =>
    document.activeElement?.matches(".quiz h2"),
  );
  assert.ok(focusedQ1, "헬멧 열기 후 1번 문항 포커스 누락");
  assert.equal(
    await page.locator(".progress").getAttribute("aria-valuenow"),
    "1",
  );
  await capture("mobile", true);

  const week = await page.locator(".edition").innerText();
  console.log("주차 배지:", week);

  for (let i = 0; i < 7; i++) {
    const answers = page.locator(".option:not(.customToggle)");
    assert.equal(await answers.count(), 4);
    assert.equal(await page.locator(".customToggle").count(), 0);
    assert.equal(
      await page.locator(".progress").getAttribute("aria-valuenow"),
      String(i + 1),
    );
    await fits();
    if (i === 1) {
      await page.locator(".back").click();
      assert.equal(
        await page.locator(".quiz h2").innerText(),
        "오늘 점심, 어디서 먹을까요?",
      );
      assert.equal(
        await page.locator(".progress").getAttribute("aria-valuenow"),
        "1",
      );
      await answers.nth(1).click();
    }
    await answers.nth([1, 2, 3, 1, 2, 0, 3][i]).click();
  }
  await page.locator(".history").filter({ hasText: "점" }).waitFor();
  await delay(500);
  await fits();
  // 결과 상단/하단 다음 행동 확인 (막다른 길 0건)
  assert.equal(await page.locator(".resultTopNav a").count(), 2);
  assert.equal(await page.locator("#other-topics .topicChip").count(), 7);
  await capture("receipt");

  const facts = await page.locator(".trend").allInnerTexts();
  assert.equal(facts.length, 7);
  console.log("전주 비교", facts.filter((x) => x.includes("→")).length);
  const currentWeek = await page
    .locator(".edition time")
    .getAttribute("datetime");
  assert.match(currentWeek, /^\d{4}-\d\d-\d\d$/);
  const retry = page.locator(".dataNote time");
  if (await retry.count()) {
    assert.ok(
      Number.isFinite(Date.parse(await retry.getAttribute("datetime"))),
    );
    console.log("한도 안내", await retry.innerText());
  }
  const weekBefore = new Date(Date.parse(currentWeek) - 604800000)
    .toISOString()
    .slice(0, 10);
  const receipt = await page.locator(".verdict").innerText();
  assert.ok(receipt.includes("AI 추천을 보기 전, 내가 먼저 고른 취향"));
  console.log(
    "결과:",
    receipt.replaceAll("\n", " | "),
    "|",
    await page.locator(".history").innerText(),
  );

  // 7개 문항별 카테고리 + 브랜드 직링크(14개) + 언급 건수 격차 + rel/target 확인
  assert.equal(await page.locator(".items a.proofLink").count(), 7);
  assert.equal(await page.locator('.items a[href*="/q/"]').count(), 7);
  const cross = page.locator(".crossing");
  if (await cross.count()) {
    const now = await cross.locator("p").innerText();
    await cross.locator(".crossBar button").click();
    const past = await cross.locator("p").innerText();
    assert.notEqual(now.includes("앞섰어요"), past.includes("앞섰어요"));
    console.log("순서 역전", past, now);
    await cross.locator(".crossBar button").click();
    assert.equal(await cross.locator("p").innerText(), now);
    if (await cross.locator(".nextPair").count()) {
      await cross.locator(".nextPair").click();
      assert.notEqual(await cross.locator("p").innerText(), now);
    }
    await fits();
  }
  const linksBox = await page.locator(".actions").boundingBox();
  assert.ok(
    linksBox && linksBox.y + linksBox.height <= 844,
    "공유 버튼이 첫 화면 아래에 있습니다",
  );
  assert.equal(
    await page.locator(".items a.itemPick, .items a.itemCat").count(),
    14,
  );
  const selected = page.locator(".switches button");
  if (currentWeek === "2026-12-20") {
    assert.equal(await selected.count(), 7);
    assert.equal(await cross.count(), 1);
    assert.equal(await page.locator(".noProof").count(), 0);
  }
  for (const tab of await selected.all()) {
    await tab.click();
    const href = await page
      .locator(".evidence .proofLink")
      .getAttribute("href");
    const item = page
      .locator(".item")
      .filter({
        has: page
          .locator(".itemCat")
          .filter({ hasText: await tab.innerText() }),
      });
    assert.equal(await item.locator("a.proofLink").getAttribute("href"), href);
    assert.match(
      await page.locator(".evidence").innerText(),
      /정상 답변 \d건 중 \d건/,
    );
  }
  if ((await selected.count()) > 1) {
    const alt = page.locator(".switches button[aria-pressed=false]").first();
    const name = await alt.textContent();
    await alt.click();
    assert.equal(
      await page.locator(".switches button[aria-pressed=true]").textContent(),
      name,
    );
    assert.ok(
      (
        await page.locator(".evidence .proofLink").getAttribute("href")
      ).includes("/q/"),
    );
  }
  if (await page.locator(".forecast").count()) {
    await page.locator(".forecast div button").click();
    await page
      .locator(".forecast p")
      .filter({ hasText: "예측 저장 완료" })
      .waitFor({ timeout: 4000 });
  }
  assert.equal(await page.locator(".itemGap:not(.trend)").count(), 7);
  const itemLinks = await page
    .locator(".items a.itemPick, .items a.itemCat")
    .evaluateAll((ns) =>
      ns.map((n) => ({
        href: n.getAttribute("href") || "",
        target: n.getAttribute("target") || "",
        rel: n.getAttribute("rel") || "",
      })),
    );
  for (let idx = 0; idx < itemLinks.length; idx++) {
    const link = itemLinks[idx];
    const expectedPrefix =
      idx % 2 === 0
        ? "https://www.genrank.com/ko-kr/c/"
        : "https://www.genrank.com/ko-kr/e/";
    assert.ok(
      link.href.startsWith(expectedPrefix) &&
        link.href.length > expectedPrefix.length,
      "직링크 형식 오류: " + link.href,
    );
    assert.equal(link.target, "_blank");
    assert.equal(link.rel, "noopener noreferrer");
    if (live && process.env.CHECK_EXTERNAL === "1") {
      const res = await context.request.get(link.href, { timeout: 20000 });
      console.log(res.status(), link.href);
      assert.equal(res.status(), 200);
      assert.equal(new URL(res.url()).hostname, "www.genrank.com");
      await res.dispose();
    }
  }
  console.log(
    "GenRank.com 직링크 14건(카테고리 7 + 브랜드 7) URL/보안속성 검증 통과",
  );

  for (const [button, ext] of [
    ["이미지 저장", "png"],
    ["캘린더에 추가", "ics"],
  ]) {
    const pending = page.waitForEvent("download", { timeout: 15000 });
    await page.getByText(button, { exact: false }).click();
    const filename = ".artifacts/result." + ext;
    await (await pending).saveAs(filename);
    const bytes = await fs.readFile(filename);
    if (ext === "png") {
      assert.equal(bytes.readUInt32BE(16), 1080);
      assert.equal(bytes.readUInt32BE(20), 1512);
    } else assert.ok(bytes.toString().includes("DTSTART:"));
    console.log(ext, bytes.length);
  }

  // 지난주 기록 비교 + 링크 복사/복원 확인
  await page.evaluate(
    (old) => localStorage.setItem("taste.v1." + old, "63"),
    weekBefore,
  );
  await page.goto(url);
  await page.getByRole("button", { name: "건너뛰기" }).click();
  for (const i of [1, 2, 3, 1, 2, 0, 3])
    await page.locator(".option").nth(i).click();
  await page
    .locator(".history")
    .filter({ hasText: /지난주 63점|저장본 기준/ })
    .waitFor({ timeout: 5000 });
  console.log("지난주 비교 확인");

  if ((await selected.count()) > 1) await selected.last().click();
  if (await cross.count()) await cross.locator(".crossBar button").click();
  const sharedVerdict = await page.locator(".verdict").innerText();
  const sharedPair = await cross.allInnerTexts();
  await page.getByText("링크 복사").click();
  await page.getByText("결과 링크를 복사했어요.").waitFor();
  const share = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(share.startsWith(url + "/?r="));
  await page.evaluate(() => localStorage.clear());
  await page.goto(share);
  assert.equal(await page.locator(".verdict").innerText(), sharedVerdict);
  assert.deepEqual(await cross.allInnerTexts(), sharedPair);
  if (sharedPair.length) {
    await cross.locator(".crossBar button").click();
    assert.notDeepEqual(await cross.allInnerTexts(), sharedPair);
    await cross.locator(".crossBar button").click();
    assert.deepEqual(await cross.allInnerTexts(), sharedPair);
    console.log("받은 링크의 질문과 전주 화면 복원 및 양방향 전환 통과");
  }
  assert.deepEqual(await page.locator(".trend").allInnerTexts(), facts);
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  console.log("공유 복원 및 기록 분리 통과", share.length);

  if (!live) {
    // Isolated round trip for a prior saved result with question evidence.
    // Never send synthetic values to a remote service.
    const data = JSON.parse(
      Buffer.from(share.split("?r=")[1], "base64url").toString(),
    );
    for (const [i, p] of data[3].entries()) {
      p[7] = p[7] || null;
      p[8] = {
        slug: "test-" + i,
        text: "테스트 질문 " + i,
        first: 2,
        hits: 3,
        valid: 6,
        leaderFirst: p[2] === 1 ? 2 : 1,
      };
    }
    await page.goto(
      url + "/?r=" + Buffer.from(JSON.stringify(data)).toString("base64url"),
    );
    await page.locator(".switches button").first().waitFor();
    assert.equal(await page.locator(".switches button").count(), 7);
    await page.locator(".switches button").last().click();
    assert.equal(
      await page.locator(".evidence .proofLink").getAttribute("href"),
      "https://www.genrank.com/ko-kr/q/test-6",
    );
    assert.ok(
      (await page.locator(".evidence").innerText()).includes("6건 중 3건"),
    );
    await page.getByText("링크 복사", { exact: true }).click();
    await page.getByText("결과 링크를 복사했어요.").waitFor();
    await page.goto(await page.evaluate(() => navigator.clipboard.readText()));
    await page.locator(".evidence").waitFor();
    assert.equal(
      await page.locator(".evidence .proofLink").getAttribute("href"),
      "https://www.genrank.com/ko-kr/q/test-6",
    );
    await fits();
    const shareButtons = await page.locator(".actions").boundingBox();
    assert.ok(shareButtons && shareButtons.y + shareButtons.height <= 844);
    await capture("question-ui", false);
  }

  await page.goto(url + "/?r=broken");
  await page.getByText("결과 링크가 잘렸거나", { exact: false }).waitFor();

  // 데스크톱 1440x960 확인 (헬멧 열림 후 두 단 구성 캡처)
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto(url);
  await page.locator(".helmetButton").waitFor();
  await fits();
  await page.locator(".helmetButton").click();
  await delay(2200);
  await page.locator(".helmetCurtain").waitFor({ state: "hidden" });
  assert.ok(await page.locator(".brand").evaluate((b) => b.clientHeight <= 33));
  assert.ok(
    await page.locator(".brand img").evaluate((img) => img.naturalWidth > 0),
  );
  await fits();
  await capture("desktop", true);

  const links = await page
    .locator("footer nav a")
    .evaluateAll((ns) => ns.map((n) => n.href));

  assert.deepEqual(await fs.readFile(og), original);
  const titles = new Set(),
    images = new Set();
  for (const link of links) {
    const res = await page.goto(link);
    assert.equal(res.status(), 200);
    await page.locator(".option").first().waitFor();
    const img = await page
      .locator('meta[property="og:image"]')
      .first()
      .getAttribute("content");
    const title = await page.title();
    titles.add(title);
    assert.ok(img.includes("/og/" + link.split("/").at(-1) + ".png"));
    images.add(img);
    assert.equal(
      await page.locator('meta[property="og:title"]').getAttribute("content"),
      title,
    );
    assert.ok(
      (
        await page.locator('meta[name="description"]').getAttribute("content")
      ).includes(await page.locator(".quiz h2").innerText()),
    );
    if (live) assert.equal((await context.request.get(img)).status(), 200);
  }
  assert.equal(titles.size, 7);
  assert.equal(images.size, 7);
  assert.deepEqual(problems, []);
  console.log("분야별 주소 7개 통과 · 브라우저 오류 0");
} finally {
  await browser?.close();
  if (server && server.exitCode === null) {
    const done = once(server, "exit");
    server.kill();
    await done;
  }
}

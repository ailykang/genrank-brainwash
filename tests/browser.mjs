import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

const live = process.argv[2];
const url = live || "http://127.0.0.1:3417";
const out = live ? ".artifacts/live" : "docs";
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
        await fetch(url + "/icon.svg")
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
    return imgs.every((img) => img.naturalWidth === 512 && img.naturalHeight === 1024);
  });
  assert.ok(helmetLoaded, "3D 헬멧 좌/우 PNG 로드 실패");
  const curtainBox = await page.locator(".helmetCurtain").boundingBox();
  assert.ok(
    curtainBox && curtainBox.width >= 389 && curtainBox.height >= 840,
    "풀스크린 헬멧이 100svh 전체를 채우지 않음",
  );
  const btnBox = await page.locator(".helmetButton").boundingBox();
  assert.ok(btnBox && btnBox.y + btnBox.height <= 844, "열기 힌트 버튼이 첫 화면 아래로 벗어남");
  await fits();
  await capture("mobile-intro", false);

  // 2. 헬멧 터치 → 좌(-100%)/우(+100%) 갈라짐 + 본문/1번 문항 포커스 + 가로 넘침 0 확인
  await page.locator(".helmetButton").click();
  await delay(850);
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
    assert.equal(await page.locator(".customToggle").count(), 1);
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
  await page.locator(".history").filter({ hasText: "%" }).waitFor();
  await fits();
  // 결과 상단/하단 다음 행동 확인 (막다른 길 0건)
  assert.equal(await page.locator(".resultTopNav a").count(), 2);
  assert.equal(await page.locator("#other-topics .topicChip").count(), 7);
  await capture("receipt");

  const currentWeek = await page.locator("time").getAttribute("datetime");
  const weekBefore = new Date(Date.parse(currentWeek) - 604800000)
    .toISOString()
    .slice(0, 10);
  const receipt = await page.locator(".verdict").innerText();
  console.log(
    "결과:",
    receipt.replaceAll("\n", " | "),
    "|",
    await page.locator(".history").innerText(),
  );

  // 7개 문항별 카테고리 + 브랜드 직링크(14개) + 언급 건수 격차 + rel/target 확인
  assert.equal(await page.locator(".items a").count(), 14);
  assert.equal(await page.locator(".itemGap").count(), 7);
  const itemLinks = await page.locator(".items a").evaluateAll((ns) =>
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
      link.href.startsWith(expectedPrefix) && link.href.length > expectedPrefix.length,
      "직링크 형식 오류: " + link.href,
    );
    assert.equal(link.target, "_blank");
    assert.equal(link.rel, "noopener noreferrer");
  }
  console.log("GenRank.com 직링크 14건(카테고리 7 + 브랜드 7) URL/보안속성 검증 통과");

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
  await page.locator(".helmetButton").click();
  await delay(400);
  for (const i of [1, 2, 3, 1, 2, 0, 3])
    await page.locator(".option").nth(i).click();
  await page
    .locator(".history")
    .filter({ hasText: "지난주 63%" })
    .waitFor({ timeout: 5000 });
  console.log("지난주 비교 확인");

  await page.getByText("링크 복사").click();
  await page.getByText("결과 링크를 복사했어요.").waitFor();
  const share = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(share.startsWith(url + "/?r="));
  await page.evaluate(() => localStorage.clear());
  await page.goto(share);
  assert.equal(await page.locator(".verdict").innerText(), receipt);
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  console.log("공유 복원 및 기록 분리 통과", share.length);

  await page.goto(url + "/?r=broken");
  await page.getByText("영수증 링크가 잘렸거나", { exact: false }).waitFor();

  // 직접 입력(0건 미등재 브랜드) 실제 API 조회 및 "AI 6곳이 아예 모르는 1% 취향!" 검증
  await page.goto(url + "/quiz/services-restaurant-brands");
  await page.locator(".customToggle").click();
  await page.locator(".customInput").fill("우주최강미등재맛집999");
  await page.locator(".customSubmit").click();
  await page
    .locator(".progress")
    .filter({ has: page.locator("i.on") })
    .waitFor();
  await page.waitForFunction(
    () =>
      document.querySelector(".progress")?.getAttribute("aria-valuenow") === "2",
    undefined,
    { timeout: 20000 },
  );
  for (let i = 1; i < 7; i++) {
    await page.locator(".option:not(.customToggle)").first().click();
  }
  await page
    .locator(".rareGap")
    .filter({ hasText: "AI 6곳이 아예 모르는 1% 취향!" })
    .waitFor({ timeout: 10000 });
  await fits();
  console.log("직접 입력 0건 케이스 통과: AI 6곳이 아예 모르는 1% 취향!");

  // 데스크톱 1440x960 확인 (헬멧 열림 후 두 단 구성 캡처)
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto(url);
  await page.locator(".helmetButton").waitFor();
  await fits();
  await page.locator(".helmetButton").click();
  await delay(850);
  await fits();
  await capture("desktop", true);

  const links = await page
    .locator("footer nav a")
    .evaluateAll((ns) => ns.map((n) => n.href));

  if (!live) {
    await fs.mkdir("public/og", { recursive: true });
    const items = await page
      .locator("footer nav a")
      .evaluateAll((nodes) =>
        nodes.map((n) => [
          n.href.split("/").pop(),
          n.textContent.trim() + " 편",
        ]),
      );
    assert.equal(new Set(items.map(([, name]) => name)).size, 7);
    await page.setViewportSize({ width: 1200, height: 630 });
    await page.addStyleTag({
      content: `
        main{width:1200px;padding:38px 64px;min-height:630px}
        footer,.headerRight,.helmetCurtain{display:none!important}
        header{padding:0 0 18px}
        .brand{font-size:24px}
        .layout{grid-template-columns:1.15fr 0.85fr;padding:22px 0 0;gap:36px}
        h1{font-size:48px;margin:12px 0}
        .lead{font-size:18px}
        .ticket{padding:22px 22px 16px}
        .quiz h2{margin:16px 0 14px;font-size:23px}
        .option{min-height:50px;padding:8px 12px;font-size:15px}
        .tear{display:none}
      `,
    });
    for (const [key, name] of [
      ["main", "AI 취향 판독기 · 이번 주 실측"],
      ...items,
    ]) {
      await page
        .locator(".eyebrow")
        .evaluate((e, v) => (e.textContent = v), name);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: "public/og/" + key + ".png" });
    }
  }

  const titles = new Set();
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
    assert.ok(img.includes("/og/"));
    if (live) assert.equal((await context.request.get(img)).status(), 200);
  }
  assert.equal(titles.size, 7);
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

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
        await fetch(url + "/robot.svg")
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
  await page.locator(".option").first().waitFor({ timeout: 15000 });
  async function capture(name) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: out + "/" + name + ".png", fullPage: true });
  }
  async function fits() {
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await capture("mobile");
  const week = await page.locator(".edition").innerText();
  console.log(
    week,
    "첫 화면 보기 하단",
    await page
      .locator(".option")
      .last()
      .evaluate((e) => e.getBoundingClientRect().bottom),
  );

  for (let i = 0; i < 7; i++) {
    const answers = page.locator(".option");
    assert.equal(await answers.count(), 4);
    await fits();
    if (i === 1) {
      await page.locator(".back").click();
      assert.equal(
        await page.locator("h2").innerText(),
        "오늘 점심, 어디서 먹을까요?",
      );
      await answers.nth(1).click();
    }
    await answers.nth([1, 2, 3, 1, 2, 0, 3][i]).click();
  }
  await page.locator(".history").filter({ hasText: "%" }).waitFor();
  await fits();
  await capture("receipt");
  const currentWeek = await page.locator("time").getAttribute("datetime");
  const weekBefore = new Date(Date.parse(currentWeek) - 604800000)
    .toISOString()
    .slice(0, 10);
  const receipt = await page.locator(".verdict").innerText();
  console.log(
    receipt.replaceAll("\n", " "),
    await page.locator(".history").innerText(),
  );
  assert.equal(await page.locator(".items a").count(), 14);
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
  await page.evaluate(
    (old) => localStorage.setItem("taste.v1." + old, "63"),
    weekBefore,
  );
  await page.goto(url);
  for (const i of [1, 2, 3, 1, 2, 0, 3])
    await page.locator(".option").nth(i).click();
  await page
    .locator(".history")
    .filter({ hasText: "지난주 63%" })
    .waitFor({ timeout: 5000 });
  console.log("지난주 비교 확인");
  await page.getByText("링크 복사").click();
  await page.getByText("영수증 링크를 복사했어요.").waitFor();
  const share = await page.evaluate(() => navigator.clipboard.readText());
  assert.ok(share.startsWith(url + "/?r="));
  await page.evaluate(() => localStorage.clear());
  await page.goto(share);
  assert.equal(await page.locator(".verdict").innerText(), receipt);
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  console.log("공유 복원 및 기록 분리 통과", share.length);
  await page.goto(url + "/?r=broken");
  await page.getByText("영수증 링크가 잘렸거나", { exact: false }).waitFor();
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto(url);
  await page.locator(".option").first().waitFor();
  await fits();
  await capture("desktop");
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
   main{width:1200px;padding:45px 70px}
   .stage,footer,.edition{display:none}
   header{padding:0 0 26px}
   .brand{font-size:29px}
   .layout{display:block;padding:0}
   .intro{display:flex;align-items:center;height:466px;justify-content:space-between}
   .eyebrow{font-size:26px}
   .robot{width:430px;margin:6px 0 0}
   h1{font-size:92px;margin:20px 0}
   .intro p{font-size:31px}
  `,
    });
    for (const [key, name] of [
      ["main", "일곱 번의 선택, 나의 AI 동조율"],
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

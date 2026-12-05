import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const base = process.env.KCY_BASE_URL ?? "http://127.0.0.1:3111";
const output = process.env.KCY_SCREENSHOTS ?? "docs/screenshots";
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const name = (page, role, label) => page.getByRole(role, { name: label, exact: true });
const result = [];
async function hiddenMarkers(page, label, shot) {
  await page.getByRole("dialog").waitFor();
  assert.equal(await page.locator(".object-dot,.place-marker").count(), 0, label);
  assert.equal(await page.locator(".toast:visible").count(), 0, label);
  assert.equal(await page.locator(".app-shell[inert]").count(), 1, label);
  for (let n = 0; n < 8; n++) await page.keyboard.press(n % 3 ? "Tab" : "Shift+Tab");
  assert(
    await page.evaluate(() => Boolean(document.activeElement.closest('[role="dialog"]'))),
    label,
  );
  if (shot) await page.screenshot({ path: output + "/" + shot });
  result.push(label);
}
async function close(page, label = "Закрыть") {
  await name(page.getByRole("dialog"), "button", label).click();
  assert.equal(await page.locator(".app-shell[inert]").count(), 0);
}
async function fillBank(page, words) {
  for (const word of words)
    await name(page.locator(".word-bank .token-pool"), "button", word)
      .filter({ visible: true })
      .and(page.locator("button:enabled"))
      .first()
      .click();
  await name(page, "button", "Проверить").click();
}
async function context(viewport, mobile = false) {
  const ctx = await browser.newContext({
    viewport,
    hasTouch: mobile,
    isMobile: mobile,
    baseURL: base,
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(18000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return { ctx, page, errors };
}
try {
  const desktop = await context({ width: 1440, height: 900 });
  const { page } = desktop;
  await page.goto("/");
  await page.locator("canvas").first().waitFor();
  await page.screenshot({ path: output + "/after-home.png" });
  await page.getByRole("button", { name: /Начать приключение/ }).click();
  await hiddenMarkers(page, "Домашний экран и окно персонажа");
  await page.getByRole("textbox").fill("");
  await page.getByRole("button", { name: /Пойдём/ }).click();
  await page.locator("canvas[data-player]").waitFor();
  await page.keyboard.down("KeyW");
  await name(page, "button", "Карта города").click();
  await hiddenMarkers(page, "Карта в городе возле дома", "after-map.png");
  const canvas = page.locator("canvas");
  const pose = await canvas.getAttribute("data-player");
  const camera = await canvas.getAttribute("data-camera");
  await page.keyboard.up("KeyW");
  await page.mouse.move(600, 370);
  await page.mouse.down();
  await page.mouse.move(650, 400, { steps: 5 });
  await page.mouse.up();
  assert.equal(await canvas.getAttribute("data-player"), pose);
  assert.equal(await canvas.getAttribute("data-camera"), camera);
  await close(page);
  assert.equal(
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")),
    "Карта города",
  );
  await name(page, "button", "Как играть").first().click();
  await hiddenMarkers(page, "Справка в городе");
  await close(page);
  await page.keyboard.press("KeyE");
  await page.locator(".object-dot").first().waitFor();
  await name(page, "button", "Карта города").click();
  await hiddenMarkers(page, "Карта внутри дома");
  await close(page);
  await page.locator(".object-dot").first().click();
  await hiddenMarkers(page, "Карточка слова возле предмета", "after-word-card.png");
  await close(page);
  await page.keyboard.press("Escape");
  await hiddenMarkers(page, "Настройки внутри дома");
  await close(page);
  await name(page.locator(".interior-actions"), "button", "Урок").click();
  await hiddenMarkers(page, "Урок внутри дома");
  await close(page);
  await page.locator(".interior-actions").getByRole("button", { name: /Айжан/ }).click();
  await hiddenMarkers(page, "Меню разговоров возле персонажа");
  await page.getByRole("button", { name: /Первое знакомство/ }).click();
  await hiddenMarkers(page, "Разговор без наложения меток", "after-dialogue.png");
  const check = name(page, "button", "Проверить");
  assert(await check.isDisabled());
  const poolOrder = await page
    .locator("[data-tile]")
    .evaluateAll((nodes) => nodes.map((node) => node.dataset.tile));
  await fillBank(page, ["Кош"]);
  await page.locator(".feedback.incorrect").waitFor();
  await page.locator(".sentence-answer button").click();
  assert.deepEqual(
    await page
      .locator("[data-tile]")
      .evaluateAll((nodes) => nodes.map((node) => node.dataset.tile)),
    poolOrder,
  );
  await fillBank(page, ["Саламатсызбы!"]);
  await name(page, "button", "Дальше").click();
  await page
    .locator(".word-bank")
    .getByRole("button", { name: "", exact: true })
    .waitFor();
  await fillBank(page, ["Менин", "атым", ""]);
  await name(page, "button", "Дальше").click();
  await fillBank(page, ["Мен", "дагы!", "Рахмат."]);
  await name(page, "button", "Дальше").click();
  await page.locator(".completion").waitFor();
  await close(page);
  await page.locator(".object-dot").first().waitFor();
  await name(page, "button", "Карта города").click();
  await page
    .locator(".map-locations")
    .getByRole("button", { name: /Ошский базар/ })
    .click();
  await page.waitForFunction(() => {
    const raw = document.querySelector("canvas")?.dataset.player;
    if (!raw) return false;
    const [x, z] = JSON.parse(raw);
    return Math.hypot(x - -31, z - 40) > 3;
  });
  result.push("Исходная карта запускает маршрут к Ошскому базару");
  assert.deepEqual(desktop.errors, []);
  await desktop.ctx.close();

  const mobile = await context({ width: 390, height: 844 }, true);
  await mobile.page.goto("/game");
  await mobile.page.locator("canvas[data-player]").waitFor();
  const start = await mobile.page.locator("canvas").getAttribute("data-player");
  const dpad = name(mobile.page, "button", "→");
  await dpad.waitFor();
  // CDP dispatch provides real touch input and exercises pointer capture.
  const cdp = await mobile.ctx.newCDPSession(mobile.page);
  const button = await dpad.boundingBox();
  const point = { x: button.x + button.width / 2, y: button.y + button.height / 2 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
  await mobile.page.waitForTimeout(1400);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  assert.notEqual(await mobile.page.locator("canvas").getAttribute("data-player"), start);
  await name(mobile.page, "button", "Карта города").click();
  await hiddenMarkers(mobile.page, "Карта и касания, телефон 390 × 844", "phone-map.png");
  await close(mobile.page);
  await mobile.page.setViewportSize({ width: 844, height: 390 });
  await name(mobile.page, "button", "→").waitFor();
  await mobile.page.screenshot({ path: output + "/phone-city-landscape.png" });
  result.push("Сенсорные кнопки доступны после разворота экрана 844 × 390");
  await mobile.page.goto("/lessons/ru/plus-community-park");
  await mobile.page.getByRole("dialog").waitFor();
  assert(
    await mobile.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  );
  await mobile.page.screenshot({ path: output + "/phone-lesson.png" });
  assert.deepEqual(mobile.errors, []);
  await mobile.ctx.close();

  const text = await browser.newPage({ baseURL: base });
  for (const [lang, label] of [
    ["ru", "Руководитель проекта"],
    ["en", "Project Supervisor"],
    ["ky", "Долбоордун жетекчиси"],
  ]) {
    await text.goto("/about?lang=" + lang);
    await text.getByText(label, { exact: true }).waitFor();
    assert.equal(await text.getByText("Акунова Эльнура Жаныбековна", { exact: true }).count(), 1);
  }
  await text.goto("/lessons/en");
  for (const level of ["A1", "A2", "B1"]) {
    await name(text, "button", level).click();
    const first = text.locator(".lesson-card").first();
    await first.waitFor();
    assert((await first.locator(".tag").innerText()) === level);
  }
  assert.equal(await text.locator(".level-locked").count(), 3);
  result.push("Уроки A1, A2 и B1, три закрытых уровня, титры на трёх языках");
  await text.close();
  writeFileSync(
    output + "/browser-results.json",
    JSON.stringify({ version: browser.version(), result }, null, 2) + "\n",
  );
  console.log(result);
} finally {
  await browser.close();
}

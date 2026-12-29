import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(4000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("http://127.0.0.1:5249/utmkit/");
  for (const label of [
    "Quick tour",
    "Next",
    "Next",
    "Finish",
    "Filipino",
    "Gabay",
    "Susunod",
  ]) {
    await p.getByRole("button", { name: label, exact: true }).first().click();
  }
  assert.equal(await p.locator("html").getAttribute("lang"), "fil");
  await p.keyboard.press("Escape");
  await p.getByRole("button", { name: "English", exact: true }).click();
  assert.equal(await p.locator("html").getAttribute("lang"), "en");
  await p.waitForSelector(".qrbox img");
  const btn = (name) => p.getByRole("button", { name, exact: true }).first();
  async function layout(width) {
    await p.setViewportSize({ width, height: 940 });
    await p.evaluate(() => document.fonts.ready);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      String(width),
    );
  }
  async function check() {
    const { violations } = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      violations.map((v) => [
        v.id,
        v.nodes[0].target,
        v.nodes[0].failureSummary,
      ]),
      [],
    );
  }
  for (const w of [1360, 820, 390, 320]) await layout(w);
  for (const theme of ["Light mode", "Dark mode"]) {
    await check();
    await btn(theme).click();
  }
  await btn("Meta dynamic").click();
  await btn("Copy parameters").click();
  assert.match(
    await p.evaluate(() => navigator.clipboard.readText()),
    /utm_source=\{\{site_source_name\}\}/,
  );
  await p.getByText("Compare links").click();
  await p.getByText("Original destination").waitFor();
  await layout(320);
  await btn("Google").click();
  await p.getByText("Campaign naming", { exact: true }).click();
  await btn("Save pattern").click();
  await btn("Use campaign name").click();
  assert.equal(
    await p.locator("input[name=utm_campaign]").inputValue(),
    "PH_GIFT_SALES_BROAD_20270101",
  );
  await layout(320);
  await check();
  await btn("Templates").click();
  await p.getByPlaceholder("Template name").fill("Trial");
  await btn("Save").click();
  const [file] = await Promise.all([
    p.waitForEvent("download"),
    btn("Export JSON").click(),
  ]);
  const template = await readFile(await file.path());
  await btn("Delete Trial").click();
  await p.locator("dialog input[type=file]").setInputFiles({
    name: "templates.json",
    mimeType: "application/json",
    buffer: template,
  });
  await btn("Trial").click();
  await btn("Validate").click();
  await p
    .locator("textarea")
    .fill("https://example.org?utm_sorce=x&utm_term=x&utm_term=y");
  await p.getByText("Duplicate utm_term").waitFor();
  await p.getByText(/Did you mean utm_source/).waitFor();
  await btn("Bulk CSV").click();
  await p.locator("main input[type=file]").setInputFiles({
    name: "input.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "url,medium,campaign\nhttps://example.org/?utm_source=meta&utm_source=google,social,launch",
    ),
  });
  await p.getByText(/0 of 1 links ready/).waitFor();
  await btn("Edit row").click();
  await layout(320);
  await check();
  await p
    .getByLabel("Destination URL")
    .fill("https://example.org/?utm_source=meta");
  await btn("Save row").click();
  await p.getByText(/1 of 1 links ready/).waitFor();
  const [csv] = await Promise.all([
    p.waitForEvent("download"),
    btn("Export results").click(),
  ]);
  assert.match(
    await readFile(await csv.path(), "utf8"),
    /utm_source=meta&utm_medium=social&utm_campaign=launch/,
  );
  assert.deepEqual(errors, []);
  console.log("Browser workflow checks passed");
} finally {
  await browser.close();
}

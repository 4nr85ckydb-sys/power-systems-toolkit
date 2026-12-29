// Optional end-to-end test. Run with Node.js and Playwright installed.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { join } = require("node:path");
const { readFile } = require("node:fs/promises");

(async () => {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(4500);
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    const start = process.argv[2] || pathToFileURL(join(__dirname, "index.html")).href;
    await page.goto(start);
    const checkWidth = async () =>
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    for (const width of [1440, 1024, 390, 320]) {
      await page.setViewportSize({ width, height: 950 });
      await checkWidth();
      if (width === 1440 && process.env.PREVIEW)
        await page.screenshot({ path: process.env.PREVIEW });
      assert.match(await page.innerText("#metrics"), /13.39/);
      assert.equal(await page.locator("[data-bus]").count(), 14);
      assert.equal(await page.locator("[data-line]").count(), 20);
      await page.click("text=Load sweep");
      assert.equal(await page.locator("tr").count(), 6);
      assert.match(await page.innerText("#results"), /13.393/);
      await page.fill("#p", "-1");
      assert(await page.isDisabled("#export"));
      await page.fill("#p", "51");
      await page.click(".settings .primary");
      assert.match(await page.innerText("#metrics"), /262.20/);
      await page.click("#faults");
      await page.selectOption("#type", "LL");
      await page.click(".settings .primary");
      await page.click("text=Phasors");
      assert.equal(await page.locator("tr").count(), 7);
      await checkWidth();
      const downloaded = page.waitForEvent("download");
      await page.click("#export");
      const file = await downloaded;
      assert.match(await readFile(await file.path(), "utf8"), /4,LL,Negative/);
      await page.click("#reset");
      await page.click("#guide");
      await page.click("#close");
      await page.click('a[href="calculators.html"]');
      await page.click('a[href="#radial"]');
      await page.waitForSelector('a[href="#radial"][aria-current]');
      assert.match(await page.innerText("#answer"), /8\.31/);
      await checkWidth();
      await page.click(".return");
      console.log(width, "passed");
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();

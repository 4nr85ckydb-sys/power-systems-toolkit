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
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    const start = process.argv[2] || pathToFileURL(join(__dirname, "index.html")).href;
    await page.goto(start);
    const excel = async (selector, id) => {
      const pending = page.waitForEvent("download");
      await page.click(selector);
      const file = await pending;
      assert.match(file.suggestedFilename(), /\.xlsx$/);
      const data = await readFile(await file.path());
      assert.equal(data.readUInt32LE(), 0x04034b50);
      assert(data.includes(Buffer.from("xl/worksheets/sheet2.xml")));
      if (process.env.REPORT_DIR)
        await file.saveAs(join(process.env.REPORT_DIR, id + ".xlsx"));
    };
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
      await excel("#xlsx", "flow");
      await page.fill("#p", "-1");
      assert(await page.isDisabled("#xlsx"));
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
      await excel("#xlsx", "fault");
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
      await excel("#xlsx", "radial");
      for (const [name, output, value, field, button, reset] of [
        ["cable", "#selection", /16 mm²/, "current", "#excel", "#example"],
        ["relay", "#overview", /101 samples/, "upPickup", "#export", "#reset"],
        ["iec", "#metrics", /21\.24/, "min_ka", "#iec-export", "#iec-reset"],
      ]) {
        await page.click('a[href="' + name + '.html"]');
        await page.waitForSelector(button + ":enabled");
        await checkWidth();
        assert.match(await page.innerText(output), value);
        await excel(button, name);
        if (name === "iec") {
          assert.equal(await page.getAttribute("#iec-verdict", "data-result"), "within");
          await page.fill('[name=refA]', "30");
          assert.equal(await page.getAttribute("#iec-verdict", "data-result"), "outside");
        }
        if (name === "relay") {
          assert.match(await page.innerText(output), /1 below target/);
          await page.fill("[name=upTms]", "0.21");
          assert.match(await page.innerText(output), /All 101/);
        }
        if (name === "cable") {
          await page.fill("[name=budget]", "3.31");
          assert.match(await page.innerText(output), /10 mm²/);
        }
        await page.fill('input[name="' + field + '"]', "-1");
        assert(await page.isDisabled(button));
        await page.click(reset);
        assert.match(await page.innerText(output), value);
        assert(await page.isEnabled(button));
      }
      await page.click(".return");
      await page.waitForSelector("#xlsx:enabled");
      console.log(width, "passed");
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();

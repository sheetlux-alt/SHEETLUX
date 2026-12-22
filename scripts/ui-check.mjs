// Layout smoke test. Run with the dev server on :3100.
//   node scripts/ui-check.mjs
import puppeteer from "puppeteer-core";
import fs from "node:fs";

const chrome = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
].find((p) => fs.existsSync(p));

const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
const pages = ["/", "/stores", "/login", "/register", "/help"];
const widths = [390, 768, 1280];

for (const width of widths) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
  for (const path of pages) {
    await page.goto(`http://localhost:3100${path}`, { waitUntil: "networkidle2", timeout: 45000 });
    const size = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      bodyScroll: document.body.scrollWidth,
    }));
    const overflow = size.scrollWidth > size.clientWidth + 1;
    console.log(
      `${width}px ${path.padEnd(12)} client=${size.clientWidth} scroll=${size.scrollWidth}` +
        (overflow ? "  <-- HORIZONTAL OVERFLOW" : ""),
    );
  }
  await page.close();
}

await browser.close();

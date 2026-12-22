// Screenshot helper for visual review. Dev server must run on :3100.
import puppeteer from "puppeteer-core";

const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage();

await page.setViewport({ width: 390, height: 900, deviceScaleFactor: 1 });
await page.goto("http://localhost:3100/", { waitUntil: "networkidle2" });
await page.screenshot({ path: "C:/Users/Nalla/AppData/Local/Temp/mobile-home.png" });

await page.setViewport({ width: 1440, height: 950 });
await page.goto("http://localhost:3100/", { waitUntil: "networkidle2" });
await page.screenshot({ path: "C:/Users/Nalla/AppData/Local/Temp/desktop-home.png" });

await browser.close();

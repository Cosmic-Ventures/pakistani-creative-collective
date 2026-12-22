// Run against a read-only local snapshot with an authorized member session.
// Supply a JSON array of approved slugs on stdin. Never submit forms or play media.
import puppeteer from "puppeteer-core";
import { readFileSync } from "node:fs";
const slugs = JSON.parse(readFileSync(0, "utf8"));
if (!Array.isArray(slugs) || !slugs.length || !slugs.every(s => /^[\w-]+$/.test(s))) throw Error("Expected profile slugs");
const browser = await puppeteer.launch({executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"});
const base = "http://127.0.0.1:3268";
const pending = slugs.slice();
const problems = [];
let checked = 0, samples = 0, photos = 0;
async function worker() {
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on("request", r => {
    const url = new URL(r.url());
    if (url.origin === base || url.protocol === "data:" || (r.resourceType() === "image" && url.protocol === "https:")) r.continue();
    else r.abort();
  });
  let slug;
  page.on("pageerror", e => problems.push([slug, e.message.slice(0,50)]));
  while ((slug = pending.pop())) {
    try {
      const res = await page.goto(base + "/directory/" + slug, {timeout:45000, waitUntil:"load"});
      if (!res.ok()) throw Error("HTTP " + res.status());
      await page.waitForSelector(".profile-identity", {timeout:12000});
      await page.evaluate(() => document.fonts.ready);
      await new Promise(resolve => setTimeout(resolve, 500));
      const count = await page.evaluate(() => Number(document.querySelector(".sample-controls span")?.textContent.split("/")[1] || document.querySelectorAll(".sample-panel").length));
      for (const width of [390,1320]) {
        await page.setViewport({width,height:844});
        for (let i = 0; i < Math.max(1,count); i++) {
          const result = await page.evaluate(async () => {
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
            let img = document.querySelector(".sample-panel img");
            if (img) await Promise.race([img.decode().catch(()=>{}),new Promise(r=>setTimeout(r,6500))]);
            await new Promise(resolve=>setTimeout(resolve,60));
            img = document.querySelector(".sample-panel img");
            const overflow = document.documentElement.scrollWidth > innerWidth ||
              [...document.querySelectorAll(".profile-intro,.profile-copy,.sample-panel,.sample-actions,.profile-hire")].some(el=>el.scrollWidth > el.clientWidth + 2);
            const spacing = [...document.querySelectorAll(".profile-copy p")].some(el =>
              !el.textContent.trim() || parseFloat(getComputedStyle(el).marginTop) > parseFloat(getComputedStyle(el).lineHeight) * .65);
            const photo = !!(img && img.naturalWidth > 1 && img.offsetWidth && img.offsetHeight);
            const linked = !!document.querySelector(".sample-panel a");
            return {overflow,spacing,photo,linked};
          });
          if (result.overflow || result.spacing) problems.push([slug,i+1,width,"layout"]);
          if (count && width === 390) {
            samples++;
            if (result.photo) photos++;
            else problems.push([slug,i+1,result.linked ? "no image" : "no link"]);
          }
          if (count > 1) {
            await page.$eval('[aria-label="Next work sample"]', el=>el.click());
            await page.waitForFunction(n=>Number(document.querySelector(".sample-controls span").textContent.split("/")[0])===n,{timeout:5000},(i+1)%count+1);
          }
        }
      }
      checked++;
      if (checked % 10 === 0) console.error(checked, "profiles checked");
    } catch(e) { problems.push([slug,e.message.slice(0,55)]); }
  }
  await page.close();
}
try {
  await Promise.all(Array.from({length:3},worker));
  console.log(JSON.stringify({checked,samples,photos,problems}));
  if (problems.some(row => !["no link","no image"].includes(row.at(-1)))) process.exitCode=1;
} finally {await browser.close()}

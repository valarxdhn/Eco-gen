// Local QA only. Arguments: directory with existing playwright-core, optional public Beeranal API capture.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {parseCsvRecords} from "../src/lib/csv.js";
import {filterSnapshot} from "../src/lib/sampleSnapshot.js";

const resolveModule=createRequire(import.meta.url);
const {chromium}=resolveModule(resolveModule.resolve("playwright-core",{paths:[process.argv[2] || process.cwd()]}));
const base="http://localhost:3193";
const archive=process.argv[3] && JSON.parse(readFileSync(process.argv[3],"utf8"));
const browser=await chromium.launch({channel:"chrome"});
try {
  const options={viewport:{width:320,height:850},serviceWorkers:"block"};
  const context=await browser.newContext(options);
  let sessions=0,staff=0;
  async function intercept(route){
    const req=route.request();
    const url=new URL(req.url());
    if(url.origin!==base || (req.method()!=="GET" && url.pathname!=="/api/ecogene-ai")) return route.abort();
    if(url.pathname==="/api/auth/session") sessions++;
    if(url.searchParams.get("scope")==="staff") staff++;
    if(archive && url.pathname==="/api/water-quality/samples" && url.searchParams.get("district")==="Yadgir"){
      const q=Object.fromEntries(url.searchParams);
      assert.equal(q.block,"WADAGERA");
      assert.equal(q.village,"BEERANAL");
      const args={...q,page:Number(q.page),limit:Number(q.limit),sampleSource:q.source};
      return route.fulfill({json:filterSnapshot(archive,args)});
    }
    return route.continue();
  }
  await context.route("**/*",intercept);
  const page=await context.newPage();
  page.setDefaultTimeout(12000);
  const navigate=async path=>{await page.goto(base+path);await page.waitForTimeout(650)};
  await navigate("/");
  const combo=page.locator("#area input[role=combobox]");
  await combo.fill("ಮೈಸೂರು");
  await combo.press("ArrowDown");
  assert.ok(await combo.getAttribute("aria-activedescendant"));
  await combo.press("Escape");
  assert.equal(await combo.inputValue(),"");
  await combo.fill("ಮೈಸೂರು");
  await combo.press("Enter");
  await page.getByText("Remember this place",{exact:false}).first().click();
  const tab=await context.newPage();
  await tab.goto(base);
  await tab.waitForFunction(()=>document.querySelector("#area select")?.value==="Mysuru");
  await tab.getByRole("button",{name:"Forget saved place"}).click();
  await tab.waitForFunction(()=>document.querySelector("#area select")?.value==="");
  await tab.reload();
  await tab.waitForTimeout(700);
  assert.equal(await tab.locator("#area select").first().inputValue(),"");
  await tab.close();
  console.log("Place search, keyboard and persistence passed");

  if(archive){
    assert.equal(archive.samples.length,19);
    await navigate("/water-quality?district=Yadgir&block=WADAGERA&village=BEERANAL");
    await page.getByText(/19 matching samples/).first().waitFor();
    await page.getByRole("button",{name:"Next",exact:true}).click();
    await page.waitForURL(/page=2/);
    await page.reload();
    await page.getByText(/Page 2/).first().waitFor();
    const [file]=await Promise.all([page.waitForEvent("download"),page.getByText(/All filtered samples/).click()]);
    const {rows}=parseCsvRecords(readFileSync(await file.path(),"utf8"));
    assert.equal(rows.length,316);
    assert.equal(new Set(rows.map(r=>r.sample_id)).size,19);
    assert.ok(rows.every(r=>r.village==="BEERANAL" && r.block==="WADAGERA" && r.district==="Yadgir"));
    assert.ok(rows.some(r=>r.date_conflict==="yes"));
    assert.ok(rows.some(r=>r.status==="missing value" && r.value===""));
    const href=await page.getByText("Public sample link").first().getAttribute("href");
    const other=await browser.newContext(options);
    await other.route("**/*",intercept);
    const shared=await other.newPage();
    await shared.goto(base+href);
    await shared.getByText(/1 matching sample/).first().waitFor();
    await shared.locator(".eco-language button").nth(1).click();
    await shared.waitForFunction(()=>document.documentElement.lang==="kn");
    assert.ok((await shared.locator("main").innerText()).includes(new URL(href,base).searchParams.get("sample")));
    await shared.evaluate(()=>{document.documentElement.style.fontSize="200%"});
    await shared.waitForTimeout(450);
    assert.equal(await shared.evaluate(()=>document.documentElement.scrollWidth),320);
    await other.close();
    console.log("Scope, filtered CSV, public link and Kannada text zoom passed");
  } else console.log("Skipped Beeranal replay. No public capture supplied.");

  await navigate("/brief");
  await page.locator("#brief-from").fill("2026-12-16");
  await page.locator("#brief-to").fill("2026-01-01");
  await page.getByText(/Choose an end date/).waitFor();
  assert.ok(!(await page.locator("main").innerText()).includes("Generated"));
  sessions=0;
  await navigate("/alerts");
  for(const name of ["active","resolved","all"]){
    await page.getByRole("button",{name:new RegExp("^"+name+"$","i")}).click();
    await page.waitForTimeout(400);
  }
  assert.equal(sessions,1);
  await navigate("/devices");
  assert.equal(staff,0);
  await navigate("/ai");
  await page.locator("textarea").fill("Is my drinking water safe?");
  await page.locator("main button[type=submit]").click();
  await page.getByRole("log").getByText(/Clear water can still/).waitFor();
  console.log("Brief, anonymous session and household guidance passed");
} finally {
  await browser.close();
}

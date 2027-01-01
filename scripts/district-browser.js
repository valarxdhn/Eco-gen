import {createRequire} from "node:module";
import {resolve} from "node:path";
import assert from "node:assert/strict";
import {districtRows} from "../src/lib/districtEvidence.js";
const {chromium}=createRequire(resolve(process.argv[2],"package.json"))("playwright-core");
const base="http://127.0.0.1:3193";
const browser=await chromium.launch({channel:"chrome"});
try{
 const p=await browser.newPage({serviceWorkers:"block",viewport:{width:1366,height:940}});
 const errors=[];
 p.setDefaultTimeout(6000);
 p.on("pageerror",e=>errors.push(e.message));
 await p.route("**/*",route=>route.request().url().startsWith(base)&&route.request().method()==="GET"?route.continue():route.abort());
 await p.goto(base+"/analytics?district=Bellary");
 const article=p.locator("[data-district]");
 const choose=name=>p.locator("main select").first().selectOption(name);
 await article.waitFor();
 assert.equal(await article.getAttribute("data-district"),"190");
 await p.waitForTimeout(600);
 for(const r of districtRows){
   await choose(r.name);
   await p.locator('[data-district="'+r.id+'"]').waitFor();
   const body=await article.innerText();
   assert.ok(body.includes(r.name)&&body.includes(r.progress.percentage.toFixed(1)+"%"));
   for(const count of [r.planned,r.achieved,r.tested,r.storage,r.visited,r.villages])assert.ok(body.includes(count.toLocaleString("en-IN")));
   if(r.facilities.length>3)await article.locator("summary").click();
   const expanded=await article.innerText();
   for(const lab of r.facilities)assert.ok(expanded.includes(lab));
   if(r.samples)assert.ok(body.includes(r.samples.example.sample_id));
   else assert.ok(body.includes("No eligible"));
   for(const kind of Object.values(r.ground||{}))assert.ok(body.includes(kind.last.station));
   const links=await article.locator('nav a').evaluateAll(as=>as.map(a=>a.href));
   assert.equal(links.length,4);
   links.forEach((url,i)=>assert.equal(i===1?new URL(url).pathname:new URL(url).searchParams.get("district"),i===1?"/districts/"+r.id:r.name));
 }
 console.log("31 district panels and 124 links checked");
 await choose("Ballari");
 await p.route("**/api/groundwater?summary=1*",r=>r.fulfill({status:503,body:""}));
 await p.reload();
 await article.waitFor();
 assert.equal(await article.getAttribute("data-district"),"190");
 await p.screenshot({path:"docs/ux-evidence/analytics-after.png",fullPage:true});
 await p.getByText("Compare all districts",{exact:true}).click();
 await p.getByText("Show chart",{exact:true}).click();
 await p.locator("main .recharts-surface").first().waitFor();
 assert.equal(await p.locator("main tbody tr").count(),31);
 await p.getByText("Compare all districts",{exact:true}).click();
 let calls=0;
 await p.route("**/api/water-quality/samples?*",async route=>{
   calls++;
   if(calls===1)await new Promise(done=>setTimeout(done,550));
   await route.fulfill({status:503,body:""}).catch(()=>{});
 });
 const labPanel=article.locator("section").filter({hasText:"Published lab results"});
 const check=labPanel.getByRole("button",{name:"Check published lab samples now"});
 const groundwater=article.locator("section").filter({hasText:"Historical groundwater"});
 await groundwater.getByText("Retry",{exact:true}).waitFor();
 assert.ok((await groundwater.innerText()).includes("Could not refresh totals"));
 await check.click();
 await choose("Mysuru");
 await p.waitForTimeout(800);
 assert.ok(!(await labPanel.innerText()).includes("Retry"));
 await check.click();
 await labPanel.getByText("Retry",{exact:true}).click();
 await labPanel.getByText("Retry",{exact:true}).waitFor();
 assert.equal(calls,3);
 await choose("Dakshina Kannada");
 for(const lang of ["en","kn"]){
   await p.locator(".eco-language button").nth(lang==="kn"?1:0).click();
   for(const width of [320,360,375,390,430,768,1024,1366,1920]){
     await p.setViewportSize({width,height:860});
     await p.waitForTimeout(120);
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),lang+width);
     if(lang==="kn"&&width===390){
       assert.ok((await article.innerText()).includes("ಅಂತರ್ಜಲ"));
       await p.screenshot({path:"docs/ux-evidence/analytics-kn.png",fullPage:true});
     }
   }
 }
 console.log("Reload, comparison, delayed failure, retry and bilingual layouts checked");
 await p.locator(".eco-language button").first().click();
 await choose("Ballari");
 for(const i of [0,1,2,3]){
   await article.locator("nav a").nth(i).click();
   await p.waitForURL(url=>!url.pathname.startsWith("/analytics"));
   await p.waitForTimeout(500);
   const values=await p.locator("main select").evaluateAll(xs=>xs.map(x=>x.value));
   console.log(p.url(),values.slice(0,3));
   if(i===1)assert.ok((await p.locator("main").innerText()).includes("Ballari"));
   else assert.ok(values.includes("Ballari"));
   await p.goBack();
   await article.waitFor();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}

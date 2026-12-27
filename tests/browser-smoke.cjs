const http=require("node:http");
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const {chromium}=require("playwright");

const repoRoot=path.join(__dirname,"..");
const root=path.join(repoRoot,"app");
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".json":"application/json",".webmanifest":"application/manifest+json"};
const user={id:"11111111-1111-4111-8111-111111111111",aud:"authenticated",role:"authenticated",email:"browser-test@example.invalid",app_metadata:{provider:"google",providers:["google"]},user_metadata:{full_name:"Browser Test",studyos_settings:{country:"India",timezone:"Asia/Kolkata",dateFormat:"DD/MM/YYYY"},studyos_onboarding_v1:{clock_completed:true,notification_prompt_completed:true}},created_at:"2026-10-20T00:00:00.000Z"};
const session={access_token:"browser-test-token",token_type:"bearer",expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,refresh_token:"browser-test-refresh",user};

(async()=>{
  const server=http.createServer((req,res)=>{
    const pathname=new URL(req.url,"http://127.0.0.1").pathname;
    const base=pathname==="/sw.js"?repoRoot:root;
    const relative=pathname==="/"?"index.html":pathname.replace(/^\//,"");
    const target=path.resolve(base,relative);
    if(!target.startsWith(base+path.sep)&&target!==path.join(base,"index.html")){res.writeHead(403);return res.end("Forbidden");}
    fs.readFile(target,(error,body)=>{
      if(error){res.writeHead(404);return res.end("Not found");}
      res.writeHead(200,{"content-type":mime[path.extname(target)]||"application/octet-stream","cache-control":"no-store"});
      res.end(body);
    });
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const address=server.address();
  const browser=await chromium.launch({headless:true});
  const page=await browser.newPage();
  const errors=[],writes=[];
  page.on("pageerror",error=>errors.push(error.stack||error.message));
  await page.addInitScript(({session})=>{
    localStorage.setItem("sb-oepeyvbtbjpvkmvsdxbw-auth-token",JSON.stringify(session));
    document.addEventListener("click",event=>{window.__lastClickPath=event.composedPath().filter(node=>node instanceof Element).map(node=>({tag:node.tagName,id:node.id,class:typeof node.className==="string"?node.className:"",section:node.dataset?.section??null,cookingJump:node.dataset?.cookingJump??null}))},true);
  },{session});
  await page.route("https://oepeyvbtbjpvkmvsdxbw.supabase.co/**",async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.pathname==="/auth/v1/user")return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(user)});
    if(url.pathname==="/rest/v1/studyos_user_state"){
      if(request.method()==="GET")return route.fulfill({status:200,contentType:"application/json",body:"[]"});
      if(request.method()==="POST"||request.method()==="PATCH"){
        writes.push({method:request.method(),url:request.url(),body:request.postData()});
        return route.fulfill({status:201,contentType:"application/json",body:""});
      }
    }
    return route.fulfill({status:200,contentType:"application/json",body:"{}"});
  });
  try{
    await page.goto("http://127.0.0.1:"+address.port+"/",{waitUntil:"networkidle",timeout:60000});
    await page.waitForFunction(()=>document.querySelector("#section-today")?.classList.contains("active"),{timeout:20000});
    assert.equal(await page.title(),"StudyOS");
    await page.evaluate(()=>showSection("deadlines"));
    await page.waitForFunction(()=>document.querySelector('[data-window-panel="deadlines"]')?.classList.contains("active"));
    await page.locator("#deadlineSubject").fill("Mathematics");
    await page.locator("#deadlineTitle").fill("Browser regression task");
    const due=await page.evaluate(()=>{const d=new Date();d.setDate(d.getDate()+3);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")});
    await page.locator("#deadlineDate").fill(due);
    await page.locator("#deadlineMinutes").fill("45");
    await page.locator("#addDeadline").click();
    await page.waitForFunction(()=>{const key="studyos-account:11111111-1111-4111-8111-111111111111:state";const value=JSON.parse(localStorage.getItem(key)||"{}");return value.deadlines?.some(item=>item.title==="Browser regression task")});
    await page.evaluate(()=>showSection("availability"));
    await page.waitForFunction(()=>document.body.dataset.page==="availability"&&document.querySelector('[data-window-panel="availability"]')?.classList.contains("active"));
    await page.evaluate(()=>{const original=window.showSection;window.__showSectionCalls=[];window.showSection=function(name){window.__showSectionCalls.push({name,stack:new Error().stack});return original(name)}});
    await page.locator("#availDay2").selectOption(String((new Date().getDay()+1)%7));
    await page.locator("#availStart2").fill("18:00");
    await page.locator("#availEnd2").fill("20:00");
    await page.locator("#addAvailability2").click();
    const capacityDiagnostic=await page.locator("#dailyStudyLimitMinutes").evaluate(el=>({page:document.body.dataset.page,section:document.querySelector("#section-planner")?.className,window:el.closest(".planner-window")?.className,clickPath:window.__lastClickPath,showSectionCalls:window.__showSectionCalls,form:el.closest("form")?.outerHTML.slice(0,500)||null,ancestors:(()=>{const a=[];for(let n=el;n&&a.length<7;n=n.parentElement)a.push({tag:n.tagName,id:n.id,class:n.className,display:getComputedStyle(n).display,visibility:getComputedStyle(n).visibility,rect:n.getBoundingClientRect().toJSON()});return a})()}));
    console.log("CAPACITY_DIAGNOSTIC",JSON.stringify(capacityDiagnostic));
    await page.locator("#dailyStudyLimitMinutes").fill("120");
    await page.locator("#saveDailyStudyLimit").click();
    await page.locator('[data-section="focus"]').first().click();
    await page.waitForFunction(()=>document.querySelector("#section-focus")?.classList.contains("active"));
    await page.locator("#focusPageStart").click();
    await page.waitForTimeout(150);
    await page.locator("#focusPageStart").click();
    await page.locator("#focusPageReset").click();
    await page.locator("#openPomodoro").click();
    await page.waitForFunction(()=>document.querySelector("#section-pomodoro")?.classList.contains("active"));
    await page.locator("#pomoStart").click();
    await page.waitForTimeout(150);
    await page.locator("#pomoPause").click();
    await page.locator("#pomoReset").click();
    const cssLoaded=await page.evaluate(()=>getComputedStyle(document.body).fontFamily);
    assert.ok(cssLoaded);
    await page.waitForTimeout(700);
    assert.ok(writes.some(write=>write.url.includes("studyos_user_state")),"account state should be synchronized");
    if(errors.length)console.error("BROWSER_ERRORS",JSON.stringify(errors,null,2));
    assert.deepEqual(errors,[],"browser runtime should have no uncaught exceptions");
    console.log(JSON.stringify({ok:true,nav:["today","deadlines","availability","focus","pomodoro"],accountWrites:writes.length,bodyFont:cssLoaded,pageErrors:errors},null,2));
  }finally{
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
})().catch(error=>{console.error(error);process.exitCode=1;});

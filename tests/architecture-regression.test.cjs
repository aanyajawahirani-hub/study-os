const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const read=relative=>fs.readFileSync(path.join(__dirname,"..",relative),"utf8");
const html=read("app/index.html");
const generator=read("app/js/planner/generation-and-views.js");
const ai=read("app/js/ai/academic-weapon-client.js");
const state=read("app/js/core/state-and-render.js");
const pending=read("app/js/planner/pending-and-history.js");

test("planner has one canonical plan generator and protected-interval implementation",()=>{
  assert.equal((generator.match(/\bfunction\s+generatePlan\s*\(/g)||[]).length,1);
  assert.equal((generator.match(/\bfunction\s+protectedIntervals\s*\(/g)||[]).length,1);
});

test("the scheduling core loads before state and planner code",()=>{
  const core=html.indexOf('src="./js/planner/scheduling-core.js"');
  const stateIndex=html.indexOf('src="./js/core/state-and-render.js"');
  const planner=html.indexOf('src="./js/planner/generation-and-views.js"');
  assert.ok(core>=0&&stateIndex>core&&planner>stateIndex);
});

test("availability is handled by one validated click handler",()=>{
  assert.equal((generator.match(/addAvailability2/g)||[]).length,1);
  assert.doesNotMatch(ai,/addAvailability2/);
  assert.match(html,/id="availDay2" required><option value="" selected disabled>/);
  assert.match(html,/id="availStart2" type="time" required/);
  assert.match(html,/id="availEnd2" type="time" required/);
});

test("planner does not fabricate a default study day or window",()=>{
  assert.doesNotMatch(generator,/06:00.*23:00/);
  assert.match(state,/dailyStudyLimitMinutes/);
});

test("rescheduling checks both Pomodoro spacing and daily study capacity",()=>{
  assert.match(pending,/pomodoroBreakMinutes/);
  assert.match(pending,/state\.dailyStudyLimitMinutes/);
  assert.match(pending,/freeWindowMinutes/);
});

test("static and generated app controls do not use inline event attributes",()=>{
  assert.doesNotMatch(html,/\bon(?:click|change|input)\s*=\s*["']/i);
  const walk=directory=>fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
    const full=path.join(directory,entry.name);
    return entry.isDirectory()?walk(full):entry.isFile()&&entry.name.endsWith(".js")?[full]:[];
  });
  for(const file of walk(path.join(__dirname,"..","app","js"))){
    const source=fs.readFileSync(file,"utf8");
    assert.doesNotMatch(source,/\bon(?:click|change|input)\s*=\s*["']/i,file);
  }
});

test("every local script referenced by the app exists",()=>{
  const scripts=[...html.matchAll(/<script[^>]+src=["']([^"']+)["'][^>]*><\/script>/gi)].map(match=>match[1]).filter(value=>value.startsWith("./"));
  assert.ok(scripts.length>0);
  for(const script of scripts)assert.equal(fs.existsSync(path.join(__dirname,"..","app",script.slice(2))),true,script);
});

test("CSS is externalized in the original cascade order",()=>{
  assert.doesNotMatch(html,/<\/?style\b/i);
  const links=[...html.matchAll(/<link[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi)].map(match=>match[1]);
  assert.deepEqual(links,["./css/base.css","./css/refinements.css","./css/overrides.css"]);
  for(const link of links){
    const css=fs.readFileSync(path.join(__dirname,"..","app",link.slice(2)),"utf8");
    assert.equal((css.match(/{/g)||[]).length,(css.match(/}/g)||[]).length,link);
    assert.doesNotMatch(css,/<\/?style\b/i,link);
  }
});

test("static HTML IDs are unique",()=>{
  const ids=[...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match=>match[1]);
  assert.equal(new Set(ids).size,ids.length);
});

test("AI clear-plan actions do not immediately regenerate the cleared plan",()=>{
  assert.match(ai,/actions\.some\(action=>action\.type==="clear_plan"\)/);
  assert.match(ai,/renderToday\(\);renderGeneratedPlan\(\)/);
});

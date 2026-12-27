const test=require("node:test");
const assert=require("node:assert/strict");
const core=require("../app/js/planner/scheduling-core.js");

const toMinutes=value=>{const [hours,minutes]=value.split(":").map(Number);return hours*60+minutes};
const formatTime=value=>String(Math.floor(value/60)).padStart(2,"0")+":"+String(value%60).padStart(2,"0");
const taskToken=task=>(task.subject+"-"+task.title).toLowerCase().replace(/[^a-z0-9]+/g,"-");

test("date arithmetic stays on the requested calendar date across year and leap-day boundaries",()=>{
  assert.equal(core.addDays("2026-12-31",1),"2027-01-01");
  assert.equal(core.addDays("2024-02-28",1),"2024-02-29");
  assert.equal(core.addDays("2024-03-01",-1),"2024-02-29");
  assert.equal(core.dayOfWeek("2027-01-01"),5);
  assert.throws(()=>core.addDays("2027-02-31",1),TypeError);
});

test("overlapping and adjacent study windows are merged before allocation",()=>{
  const result=core.mergeWindows([
    {start:"09:00",end:"10:00"},
    {start:"09:30",end:"11:00"},
    {start:"11:00",end:"12:00"},
    {start:"14:00",end:"15:00"}
  ],toMinutes,formatTime);
  assert.deepEqual(result,[{start:"09:00",end:"12:00"},{start:"14:00",end:"15:00"}]);
});

test("free slices exclude protected intervals without producing negative ranges",()=>{
  assert.deepEqual(core.freeSlices(540,720,[{start:600,end:630},{start:660,end:690}]),[[540,600],[630,660],[690,720]]);
  assert.deepEqual(core.freeSlices(540,600,[{start:500,end:620}]),[]);
});

test("recurring and one-off commitments only block their active dates and weekdays",()=>{
  const recurring={from:"2027-01-01",to:"2027-03-31",repeat:true,slots:[{days:[1,3],start:"16:00",end:"18:00"}]};
  assert.equal(core.commitmentActiveOnDay(recurring,"2027-01-04",1),true);
  assert.equal(core.commitmentActiveOnDay(recurring,"2027-01-05",2),false);
  assert.equal(core.commitmentActiveOnDay(recurring,"2027-04-05",1),false);
  assert.equal(core.commitmentActiveOnDay({date:"2027-01-04",day:1},"2027-01-04",1),true);
  assert.equal(core.commitmentActiveOnDay({date:"2027-01-04",day:1},"2027-01-05",2),false);
});

test("holiday and Sunday rules skip only dates that are actually unavailable",()=>{
  const vacations=[{start:"2027-01-04",end:"2027-01-06",scope:"personal"}];
  assert.equal(core.isDateUnavailable("2027-01-04",vacations,false),true);
  assert.equal(core.isDateUnavailable("2027-01-05",[],true),false);
  assert.equal(core.isDateUnavailable("2027-01-03",[],true),true);
  assert.equal(core.isDateUnavailable("2027-01-04",[{start:"2027-01-04",end:"2027-01-04",scope:"school"}],false),false);
});

test("daily allocation respects Pomodoro breaks and leaves insufficient workload visible",()=>{
  const result=core.allocateStudySessionsForDay({
    date:"2027-01-01",
    tasks:[{subject:"Math",title:"Practice",due:"2027-01-02",remaining:120}],
    windows:[{start:"09:00",end:"10:00"}],
    blocked:[],dailyBudget:45,sessionMinutes:25,breakMinutes:5,minBlockMinutes:15,
    toMinutes,formatTime,taskToken
  });
  assert.deepEqual(result.blocks.map(block=>[block.start,block.duration]),[["09:00",25],["09:30",20]]);
  assert.equal(result.blocks.reduce((sum,block)=>sum+block.duration,0),45);
  assert.equal(result.remaining[0].remaining,75);
});

test("a short remainder on an earlier deadline does not starve the next eligible task",()=>{
  const result=core.allocateStudySessionsForDay({
    date:"2027-01-01",
    tasks:[
      {subject:"Math",title:"Earlier task",due:"2027-01-02",remaining:35},
      {subject:"Science",title:"Later task",due:"2027-01-03",remaining:40}
    ],
    windows:[{start:"09:00",end:"11:00"}],
    blocked:[{start:570,end:600}],dailyBudget:60,sessionMinutes:25,breakMinutes:5,minBlockMinutes:15,
    toMinutes,formatTime,taskToken
  });
  assert.equal(result.blocks.some(block=>block.subject==="Math"),true);
  assert.equal(result.blocks.some(block=>block.subject==="Science"),true);
  assert.equal(result.remaining[0].remaining,10);
  assert.equal(result.blocks.reduce((sum,block)=>sum+block.duration,0)<=60,true);
  assert.equal(result.blocks.every(block=>{
    const start=toMinutes(block.start),end=start+block.duration;
    return !(start<600&&end>570);
  }),true);
});

test("tasks past their due date are not silently scheduled as if still on time",()=>{
  const result=core.allocateStudySessionsForDay({
    date:"2027-01-05",
    tasks:[{subject:"English",title:"Overdue",due:"2027-01-04",remaining:60}],
    windows:[{start:"09:00",end:"10:00"}],
    blocked:[],dailyBudget:60,sessionMinutes:25,breakMinutes:5,minBlockMinutes:15,
    toMinutes,formatTime,taskToken
  });
  assert.equal(result.blocks.length,0);
  assert.equal(result.remaining[0].remaining,60);
});

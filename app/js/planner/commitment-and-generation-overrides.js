
function commitmentActiveOnDay(x,key,dow){
  const from=x.from||x.date||"9999-12-31",to=x.to||x.date||from;
  if(key<from||key>to)return false;
  if(x.repeat){
    const slotDays=Array.isArray(x.slots)?x.slots.flatMap(s=>Array.isArray(s.days)?s.days:[]):[];
    if(slotDays.length)return slotDays.includes(Number(dow));
    if(x.day!==undefined&&x.day!==null)return Number(x.day)===Number(dow);
    return false;
  }
  return true;
}
function protectedIntervals(key,dow){
  const out=[];
  state.activities.filter(x=>x.mode!=="hours"&&x.start&&x.end&&commitmentActiveOnDay(x,key,dow)&&!commitmentCancelled(commitmentScope(x),key)).forEach(x=>{
    if(x.repeat&&Array.isArray(x.slots)&&x.slots.length){
      x.slots.filter(s=>Array.isArray(s.days)&&s.days.includes(Number(dow))&&s.start&&s.end).forEach(s=>out.push({start:mins(s.start),end:mins(s.end)}));
    }else out.push({start:mins(x.start),end:mins(x.end)});
  });
  state.extras.filter(x=>x.mode!=="hours"&&x.start&&x.end&&commitmentActiveOnDay(x,key,dow)&&!commitmentCancelled(commitmentScope(x),key)).forEach(x=>out.push({start:mins(x.start),end:mins(x.end)}));
  return out.filter(x=>x.end>x.start).sort((a,b)=>a.start-b.start);
}
function reservedMinutesForDay(key,dow){
  const a=state.activities.filter(x=>x.mode==="hours"&&commitmentActiveOnDay(x,key,dow)&&!commitmentCancelled(commitmentScope(x),key)).reduce((s,x)=>s+Number(x.hours||0)*60,0);
  const e=state.extras.filter(x=>x.mode==="hours"&&commitmentActiveOnDay(x,key,dow)&&!commitmentCancelled(commitmentScope(x),key)).reduce((s,x)=>s+Number(x.hours||0)*60,0);
  return Math.max(0,Math.round(a+e));
}
function generatePlan(){
  const missingTime=state.deadlines.filter(x=>x.due&&!estimateDeadlineMinutes(x));
  if(missingTime.length){alert("Add an approximate time required for each deadline before rebuilding your plan. AI suggestions are optional and never used automatically.");showSection("deadlines");return}
  const deadlines=[...state.deadlines.filter(x=>x.due),...buildExamTasks()].map(x=>({...x,minutes:estimateDeadlineMinutes(x)})).filter(x=>Number(x.minutes)>0).sort((a,b)=>a.due.localeCompare(b.due)||(a.dueTime||"99:99").localeCompare(b.dueTime||"99:99")||(a.priority==="high"?-1:1));
  let newPlan=[],remaining=deadlines.map(x=>({...x,remaining:x.minutes}));
  const start=todayKey(),end=deadlines.length?deadlines.reduce((m,x)=>x.due>m?x.due:m,start):start;
  for(let day=0;day<=180&&addDays(start,day)<=end;day++){
    const key=addDays(start,day),dow=new Date(key+"T12:00:00").getDay();if(isVacation(key))continue;
    const windows=studyWindowsForDay(dow),blocked=protectedIntervals(key,dow),availableMinutes=windows.reduce((s,w)=>s+Math.max(0,mins(w.end)-mins(w.start)),0),reserved=reservedMinutesForDay(key,dow);let dayBudget=Math.max(0,availableMinutes-reserved);
    for(const w of windows){
      const slices=freeSlices(mins(w.start),mins(w.end),blocked);
      for(const slice of slices){
        let cursor=slice[0],limit=Math.min(slice[1],cursor+dayBudget);
        while(cursor+15<=limit&&dayBudget>=15){
          const target=remaining.find(x=>x.remaining>0&&x.due>=key);if(!target)break;
          const block=Math.min(target.remaining,Math.min(90,limit-cursor,dayBudget));if(block<15)break;
          const id=key+"-"+cursor+"-"+Math.random().toString(36).slice(2,7);
          newPlan.push({id,date:key,start:timeStr(cursor),duration:block,subject:target.subject,task:target.title,kind:target.kind||"deadline"});
          target.remaining-=block;cursor+=block+5;dayBudget-=block+5;
        }
      }
    }
  }
  state.plan=newPlan;state.done=state.done.filter(id=>newPlan.some(x=>x.id===id));saveState();renderToday();renderGeneratedPlan();renderPlanner();renderFocusTasks();updateCookingExperience();
  const unresolved=remaining.filter(x=>x.remaining>0);$("planSummary").textContent=newPlan.length?newPlan.length+" blocks generated"+(unresolved.length?" · "+unresolved.length+" task(s) still need more hours":""):"Add a deadline to generate";
  if(unresolved.length)addMessage("assistant","Some work could not fit before the deadline. I kept the plan honest. Add more free study time, reduce the workload, or move a commitment.");
}

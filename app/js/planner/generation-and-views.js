function removeExtra(i){state.extras.splice(i,1);saveState();generatePlan();renderPlanner()}
function renderToday(){
  const key=todayKey(), rows=state.plan.filter(x=>x.date===key).sort((a,b)=>a.start.localeCompare(b.start));
  blocksEl.innerHTML=rows.length?rows.map(x=>'<button class="block '+(state.done.includes(x.id)?"done":"")+'" data-id="'+x.id+'"><time>'+x.start+'</time><span class="dot">'+(state.done.includes(x.id)?"✓":"")+'</span><span class="copy"><b>'+esc(x.subject)+'</b><p>'+esc(x.task)+'</p></span><span>'+x.duration+'m</span></button>').join(""):'<div class="insight"><b>No study blocks today.</b><br>Tell StudyOS when you can study and what is due, then rebuild the plan.</div>';
  rows.forEach(x=>{const el=document.querySelector('.block[data-id="'+x.id+'"]');if(el)el.addEventListener("click",()=>{state.done=state.done.includes(x.id)?state.done.filter(i=>i!==x.id):[...state.done,x.id];saveState();renderToday();renderProgress()})});
  countEl.textContent=rows.filter(x=>state.done.includes(x.id)).length;pctEl.textContent=rows.length?Math.round(rows.filter(x=>state.done.includes(x.id)).length/rows.length*100)+"%":"0%";
  plannedEl.textContent=rows.reduce((s,x)=>s+x.duration,0)+" min planned";
  const nextTask=rows.find(x=>!state.done.includes(x.id));
  nextEl.textContent=nextTask?("Next: "+nextTask.subject+" · "+nextTask.task):(rows.length?"Today is cleared.":"Add your constraints to generate a plan.");
  const nextTitle=$("nextTitle"),nextTime=$("nextTime");
  if(nextTitle)nextTitle.textContent=nextTask?(nextTask.subject+" · "+nextTask.task):(rows.length?"All planned blocks complete.":"Add your first study block.");
  if(nextTime)nextTime.textContent=nextTask?(nextTask.start+" · "+nextTask.duration+" MIN"):"YOUR FIRST SESSION";
  renderFocusTasks();renderFocusPage();
}
function buildExamTasks(){
  const tasks=[];
  state.exams.forEach(ex=>{
    const exam=new Date(ex.date+"T12:00:00");
    const finalDays=Math.max(0,Number(ex.finalDays)||0);
    const finalMins=Math.max(15,Number(ex.finalMinutes)||60);
    for(let i=0;i<finalDays;i++){const d=new Date(exam);d.setDate(d.getDate()-1-i);tasks.push({subject:ex.subject,title:"Final revision · "+ex.subject,due:iso(d),minutes:finalMins,priority:"high",kind:"final"});}
    const sampleMinutes=Math.max(30,Number(ex.sampleMinutes)||120),errorMinutes=Math.max(15,Number(ex.errorMinutes)||45),samples=Math.max(0,Number(ex.sampleCount)||0);
    for(let i=samples;i>=1;i--){const d=new Date(exam);d.setDate(d.getDate()-(finalDays+(samples-i)*2+2));tasks.push({subject:ex.subject,title:"Sample paper "+i+" · timed practice",due:iso(d),minutes:sampleMinutes,priority:"high",kind:"sample"});const e=new Date(d);e.setDate(e.getDate()+1);if(e<exam)tasks.push({subject:ex.subject,title:"Sample paper "+i+" · error analysis",due:iso(e),minutes:errorMinutes,priority:"high",kind:"errors"});}
    const pyqMinutes=Math.max(15,Number(ex.pyqMinutes)||60),pyqs=Math.max(0,Number(ex.pyqCount)||0);
    for(let i=pyqs;i>=1;i--){const d=new Date(exam);d.setDate(d.getDate()-(finalDays+samples*2+(pyqs-i)+3));tasks.push({subject:ex.subject,title:"PYQ "+i+" · past-paper practice",due:iso(d),minutes:pyqMinutes,priority:"high",kind:"pyq"});}
    const syllabusMinutes=Math.max(0,Number(ex.syllabusHours)||0)*60;
    if(syllabusMinutes>0){const d=new Date(exam);d.setDate(d.getDate()-(finalDays+samples*2+pyqs+4));tasks.push({subject:ex.subject,title:"Syllabus coverage · "+ex.subject,due:iso(d),minutes:syllabusMinutes,priority:"high",kind:"syllabus"});}
  });return tasks;
}
function protectedIntervals(key,dow){
  const out=[];
  state.activities.filter(x=>x.date===key&&!commitmentCancelled(commitmentScope(x),key)).forEach(x=>out.push({start:mins(x.start),end:mins(x.end)}));
  state.extras.filter(x=>Number(x.day)===dow&&!commitmentCancelled(commitmentScope(x),key)).forEach(x=>out.push({start:mins(x.start),end:mins(x.end)}));
  return out.filter(x=>x.end>x.start).sort((a,b)=>a.start-b.start);
}
function freeSlices(start,end,blocked){
  const slices=[];let cursor=start;
  blocked.forEach(b=>{if(b.start>cursor)slices.push([cursor,Math.min(b.start,end)]);cursor=Math.max(cursor,b.end)});
  if(cursor<end)slices.push([cursor,end]);
  return slices;
}
function estimateDeadlineMinutes(x){
  const n=Number(x.minutes);
  return Number.isFinite(n)&&n>0?n:null;
}
function studyWindowsForDay(dow){
  const preferred=state.availability.filter(x=>Number(x.day)===dow);
  if(preferred.length)return preferred;
  return [{start:"06:00",end:"23:00",derived:true}];
}
function generatePlan(){
  const missingTime=state.deadlines.filter(x=>x.due&&!estimateDeadlineMinutes(x));
  if(missingTime.length){
    alert("Add an approximate time required for each deadline before rebuilding your plan. StudyOS will not guess the workload.");
    showSection("deadlines");
    return;
  }
  const deadlines=[...state.deadlines.filter(x=>x.due),...buildExamTasks()].map(x=>({...x,minutes:estimateDeadlineMinutes(x)})).filter(x=>Number(x.minutes)>0).sort((a,b)=>a.due.localeCompare(b.due)||(a.priority==="high"?-1:1));
  let newPlan=[],remaining=deadlines.map(x=>({...x,remaining:x.minutes}));
  const start=todayKey(),end=deadlines.length?deadlines.reduce((m,x)=>x.due>m?x.due:m,start):start;
  for(let day=0;day<=180&&addDays(start,day)<=end;day++){
    const key=addDays(start,day),dow=new Date(key+"T12:00:00").getDay();if(isVacation(key))continue;
    for(const w of studyWindowsForDay(dow)){
      const slices=freeSlices(mins(w.start),mins(w.end),protectedIntervals(key,dow));
      for(const slice of slices){
        let cursor=slice[0],limit=slice[1];
        while(cursor+15<=limit){
          const target=remaining.find(x=>x.remaining>0&&x.due>=key);if(!target)break;
          const block=Math.min(target.remaining,Math.min(90,limit-cursor));if(block<15)break;
          const id=key+"-"+cursor+"-"+Math.random().toString(36).slice(2,7);
          newPlan.push({id,date:key,start:timeStr(cursor),duration:block,subject:target.subject,task:target.title,kind:target.kind||"deadline"});
          target.remaining-=block;cursor+=block+5;
        }
      }
    }
  }
  state.plan=newPlan;state.done=state.done.filter(id=>newPlan.some(x=>x.id===id));saveState();renderToday();renderGeneratedPlan();renderPlanner();renderFocusTasks();updateCookingExperience();
  const unresolved=remaining.filter(x=>x.remaining>0);$("planSummary").textContent=newPlan.length?newPlan.length+" blocks generated"+(unresolved.length?" · "+unresolved.length+" task(s) still need more hours":""):"Add a deadline to generate";
  if(unresolved.length)addMessage("assistant","Some work could not fit before the deadline. I kept the plan honest. Add more booked-free time, reduce the workload, or tell me what should move.");
}
function inRange(key,v){return key>=v.start&&key<=v.end}
function closureApplies(scope,key){return state.vacations.some(v=>inRange(key,v)&&(v.scope==="all"||v.scope===scope))}
function isVacation(key){return closureApplies("personal",key)||closureApplies("study",key)||(state.calendarRules.sundayBlocked&&new Date(key+"T12:00:00").getDay()===0)}
function commitmentCancelled(scope,key){return state.vacations.some(v=>inRange(key,v)&&(v.scope===scope||v.scope==="all"))}
function commitmentScope(x){return x.scope||"other"}
function renderGeneratedPlan(){
  const el=$("generatedPlan"),days={};
  state.plan.forEach(x=>(days[x.date]??=[]).push(x));
  const keys=Object.keys(days).sort();
  el.innerHTML=keys.length?keys.map(k=>'<div class="day-label">'+new Date(k+"T12:00:00").toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"short"}).toUpperCase()+'</div>'+days[k].sort((a,b)=>a.start.localeCompare(b.start)).map(x=>'<div class="timeline-block"><time>'+x.start+'</time><div><b>'+esc(x.subject)+'</b><p>'+esc(x.task)+'</p></div><span>'+x.duration+' min</span></div>').join("")).join(""):'<div class="insight"><b>The run is waiting.</b><br>Give StudyOS your deadlines and real study windows, then build it. No invented hours.</div>';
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
    const exam=new Date(ex.date+"T12:00:00Z");
    const finalDays=Math.max(0,Number(ex.finalDays)||0);
    const finalMins=Math.max(15,Number(ex.finalMinutes)||60);
    for(let i=0;i<finalDays;i++){const d=new Date(exam);d.setUTCDate(d.getDate()-1-i);tasks.push({subject:ex.subject,title:"Final revision · "+ex.subject,due:iso(d),minutes:finalMins,priority:"high",kind:"final"});}
    const sampleMinutes=Math.max(30,Number(ex.sampleMinutes)||120),errorMinutes=Math.max(15,Number(ex.errorMinutes)||45),samples=Math.max(0,Number(ex.sampleCount)||0);
    for(let i=samples;i>=1;i--){const d=new Date(exam);d.setUTCDate(d.getDate()-(finalDays+(samples-i)*2+2));tasks.push({subject:ex.subject,title:"Sample paper "+i+" · timed practice",due:iso(d),minutes:sampleMinutes,priority:"high",kind:"sample"});const e=new Date(d);e.setUTCDate(e.getDate()+1);if(e<exam)tasks.push({subject:ex.subject,title:"Sample paper "+i+" · error analysis",due:iso(e),minutes:errorMinutes,priority:"high",kind:"errors"});}
    const pyqMinutes=Math.max(15,Number(ex.pyqMinutes)||60),pyqs=Math.max(0,Number(ex.pyqCount)||0);
    for(let i=pyqs;i>=1;i--){const d=new Date(exam);d.setUTCDate(d.getDate()-(finalDays+samples*2+(pyqs-i)+3));tasks.push({subject:ex.subject,title:"PYQ "+i+" · past-paper practice",due:iso(d),minutes:pyqMinutes,priority:"high",kind:"pyq"});}
    const syllabusMinutes=Math.max(0,Number(ex.syllabusHours)||0)*60;
    if(syllabusMinutes>0){const d=new Date(exam);d.setUTCDate(d.getDate()-(finalDays+samples*2+pyqs+4));tasks.push({subject:ex.subject,title:"Syllabus coverage · "+ex.subject,due:iso(d),minutes:syllabusMinutes,priority:"high",kind:"syllabus"});}
  });return tasks;
}
function commitmentActiveOnDay(item,key,dow){
  const from=item.from||item.date||"9999-12-31";
  const to=item.to||item.date||from;
  if(key<from||key>to)return false;
  if(item.repeat&&Array.isArray(item.slots)&&item.slots.length)return item.slots.some(slot=>Array.isArray(slot.days)&&slot.days.includes(Number(dow)));
  if(item.day!==undefined&&item.day!==null)return Number(item.day)===Number(dow);
  return true;
}
function protectedIntervals(key,dow){
  const intervals=[];
  (state.activities||[]).forEach(item=>{
    if(item.mode==="hours"||!commitmentActiveOnDay(item,key,dow)||commitmentCancelled(commitmentScope(item),key))return;
    if(item.repeat&&Array.isArray(item.slots)&&item.slots.length){
      item.slots.filter(slot=>Array.isArray(slot.days)&&slot.days.includes(Number(dow))&&slot.start&&slot.end)
        .forEach(slot=>intervals.push({start:mins(slot.start),end:mins(slot.end)}));
    }else if(item.start&&item.end)intervals.push({start:mins(item.start),end:mins(item.end)});
  });
  (state.extras||[]).forEach(item=>{
    if(item.mode==="hours"||!item.start||!item.end||!commitmentActiveOnDay(item,key,dow)||commitmentCancelled(commitmentScope(item),key))return;
    intervals.push({start:mins(item.start),end:mins(item.end)});
  });
  return intervals.filter(x=>Number.isFinite(x.start)&&Number.isFinite(x.end)&&x.end>x.start)
    .sort((a,b)=>a.start-b.start)
    .reduce((merged,item)=>{
      const last=merged[merged.length-1];
      if(last&&item.start<=last.end)last.end=Math.max(last.end,item.end);
      else merged.push({...item});
      return merged;
    },[]);
}
function reservedMinutesForDay(key,dow){
  const academic=(state.activities||[]).filter(item=>item.mode==="hours"&&commitmentActiveOnDay(item,key,dow)&&!commitmentCancelled(commitmentScope(item),key))
    .reduce((sum,item)=>sum+Math.max(0,Number(item.hours)||0)*60,0);
  const other=(state.extras||[]).filter(item=>item.mode==="hours"&&commitmentActiveOnDay(item,key,dow)&&!commitmentCancelled(commitmentScope(item),key))
    .reduce((sum,item)=>sum+Math.max(0,Number(item.hours)||0)*60,0);
  return Math.max(0,Math.round(academic+other));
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
  const windows=(state.availability||[]).filter(x=>Number(x.day)===dow&&x.start&&x.end)
    .map(x=>({start:mins(x.start),end:mins(x.end)}))
    .filter(x=>Number.isFinite(x.start)&&Number.isFinite(x.end)&&x.end>x.start)
    .sort((a,b)=>a.start-b.start);
  const merged=windows.reduce((result,item)=>{
    const last=result[result.length-1];
    if(last&&item.start<=last.end)last.end=Math.max(last.end,item.end);
    else result.push({...item});
    return result;
  },[]);
  return merged.map(x=>({start:timeStr(x.start),end:timeStr(x.end)}));
}
const MAX_STUDY_BLOCK_MINUTES=90;
const MIN_STUDY_BLOCK_MINUTES=15;
function pomodoroSessionMinutes(){return Math.max(MIN_STUDY_BLOCK_MINUTES,Math.min(MAX_STUDY_BLOCK_MINUTES,Number(window.studyOSPomodoro?.work)||25));}
function pomodoroBreakMinutes(){return Math.max(0,Math.min(60,Number(window.studyOSPomodoro?.break)||5));}
function openAvailabilitySetup(message){
  alert(message);
  showSection("availability");
}
function syncDailyStudyCapacityInput(){
  const input=$("dailyStudyLimitMinutes");
  if(input)input.value=state.dailyStudyLimitMinutes??"";
}
function saveDailyStudyCapacity(){
  const input=$("dailyStudyLimitMinutes");
  const value=Number(input?.value);
  if(!Number.isInteger(value)||value<15||value>720){
    alert("Enter a daily study capacity between 15 and 720 minutes.");
    input?.focus();
    return false;
  }
  state.dailyStudyLimitMinutes=value;
  state.plannerConfirmedSignature="";
  saveState();
  renderPlanner();
  alert("Daily study capacity saved.");
  return true;
}
function addStudyAvailability(){
  const dayValue=$("availDay2")?.value??"";
  const day=dayValue===""?NaN:Number(dayValue);
  const start=$("availStart2")?.value||"";
  const end=$("availEnd2")?.value||"";
  if(!Number.isInteger(day)||day<0||day>6||!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)||mins(end)<=mins(start)){
    alert("Choose a valid day and a study window with an end time after its start time.");
    return;
  }
  if(state.availability.some(item=>Number(item.day)===day&&item.start===start&&item.end===end)){
    alert("That study window is already saved.");
    return;
  }
  state.availability.push({day,start,end});
  state.plannerConfirmedSignature="";
  saveState();
  renderPlanner();
  alert("Study window saved. Add your remaining commitments and daily capacity, then build your plan when everything is ready.");
}
$("saveDailyStudyLimit")?.addEventListener("click",saveDailyStudyCapacity);
$("addAvailability2")?.addEventListener("click",addStudyAvailability);
syncDailyStudyCapacityInput();
function plannerConstraintSummary(){
 const windows=(state.availability||[]).map(x=>DAYS[Number(x.day)]+" "+x.start+"–"+x.end).join("\n")||"None recorded";
 const classes=(state.activities||[]).map(item=>{
  const range=item.from||item.date||"date missing";
  const through=item.to&&item.to!==range?" to "+item.to:"";
  const schedule=item.repeat&&Array.isArray(item.slots)&&item.slots.length
   ?item.slots.map(slot=>(slot.days||[]).map(day=>DAYS[Number(day)]).join("/")+" "+(slot.start||"time missing")+"–"+(slot.end||"time missing")).join("; ")
   :(item.start||"time missing")+"–"+(item.end||"time missing");
  return (item.title||"Class/tuition")+" · "+range+through+" · "+schedule;
 }).join("\n")||"None recorded";
 const other=(state.extras||[]).map(item=>{
  const schedule=item.mode==="hours"?(Number(item.hours)||0)+" hours/day":(item.start||"time missing")+"–"+(item.end||"time missing");
  return (item.title||"Commitment")+" · "+(item.from||"date missing")+" to "+(item.to||item.from||"date missing")+" · "+(DAYS[Number(item.day)]||"day not set")+" · "+schedule;
 }).join("\n")||"None recorded";
 const exceptions=(state.vacations||[]).map(item=>(item.start||"date missing")+" to "+(item.end||item.start||"date missing")).join("\n")||"None recorded";
 const exams=(state.exams||[]).map(item=>(item.subject||"Exam")+" · "+(item.date||"date missing")).join("\n")||"None recorded";
 const timezone=userSettings?.timezone||"Asia/Kolkata";
 const signature=JSON.stringify({availability:state.availability,activities:state.activities,extras:state.extras,vacations:state.vacations,exams:state.exams,calendarRules:state.calendarRules,dailyStudyLimitMinutes:state.dailyStudyLimitMinutes,timezone});
 return {signature,message:"Before I schedule, confirm these constraints:\n\nStudy windows:\n"+windows+"\n\nSchool, tuition and class commitments:\n"+classes+"\n\nOther commitments:\n"+other+"\n\nUnavailable dates / holidays:\n"+exceptions+"\n\nExams:\n"+exams+"\n\nSunday blocked: "+(state.calendarRules?.sundayBlocked?"Yes":"No")+"\nMaximum daily study capacity: "+state.dailyStudyLimitMinutes+" minutes\nAccount timezone: "+timezone+"\n\nCancel to edit anything missing or incorrect."};
}
function generatePlan(){
  if(!(state.availability||[]).length){openAvailabilitySetup("Before scheduling, add your genuine study windows and daily capacity. Also record school, tuition and class timings, recurring weekly commitments, and one-off commitments in their planner sections. If a category does not apply, leave it empty. StudyOS will not assume free time.");return {ok:false,reason:"missing-availability"};}
  if(!Number.isInteger(state.dailyStudyLimitMinutes)||state.dailyStudyLimitMinutes<15){openAvailabilitySetup("Set your maximum total study time per day. Also review school, tuition and class timings, recurring weekly commitments, and one-off commitments before building the plan.");return {ok:false,reason:"missing-daily-capacity"};}
  const setup=plannerConstraintSummary();
  if(state.plannerConfirmedSignature!==setup.signature){if(!confirm(setup.message))return {ok:false,reason:"constraints-not-confirmed"};state.plannerConfirmedSignature=setup.signature;saveState();}
  const missingTime=(state.deadlines||[]).filter(item=>item.due&&!estimateDeadlineMinutes(item));
  if(missingTime.length){
    alert("Add an approximate total workload for each deadline before rebuilding. StudyOS will not turn that workload into daily availability.");
    showSection("deadlines");
    return {ok:false,reason:"missing-workload"};
  }
  const today=todayKey();
  const previous=Array.isArray(state.plan)?state.plan:[];
  const completed=previous.filter(item=>state.done.includes(item.id));
  const preserved=previous.filter(item=>item.date<today||state.done.includes(item.id));
  const preservedIds=new Set(preserved.map(item=>item.id));
  const completedMinutes=new Map();
  completed.forEach(item=>{
    const key=(item.subject||"")+"\u0000"+(item.task||"");
    completedMinutes.set(key,(completedMinutes.get(key)||0)+Math.max(0,Number(item.duration)||0));
  });
  const tasks=[...(state.deadlines||[]).filter(item=>item.due),...buildExamTasks()]
    .map(item=>({...item,minutes:estimateDeadlineMinutes(item)}))
    .filter(item=>Number(item.minutes)>0)
    .sort((a,b)=>{
      const dateOrder=String(a.due).localeCompare(String(b.due));if(dateOrder)return dateOrder;
      const timeOrder=String(a.dueTime||"99:99").localeCompare(String(b.dueTime||"99:99"));if(timeOrder)return timeOrder;
      const priority={high:0,medium:1,low:2};return (priority[a.priority]??1)-(priority[b.priority]??1);
    });
  const remaining=tasks.map(item=>{
    const key=(item.subject||"")+"\u0000"+(item.title||"");
    const done=Math.min(Number(item.minutes)||0,completedMinutes.get(key)||0);
    if(done)completedMinutes.set(key,Math.max(0,(completedMinutes.get(key)||0)-done));
    return {...item,remaining:Math.max(0,(Number(item.minutes)||0)-done)};
  });
  const end=tasks.length?tasks.reduce((latest,item)=>item.due>latest?item.due:latest,today):today;
  const generated=[];
  const nowParts=zonedParts(),currentMinutes=Number(nowParts.hour)*60+Number(nowParts.minute)+1;
  const taskToken=item=>(String(item.subject||"")+"-"+String(item.title||"")).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,32)||"study";
  for(let offset=0;offset<=180;offset++){
    const key=addDays(today,offset);if(key>end)break;
    const dow=new Date(key+"T12:00:00Z").getUTCDay();if(isVacation(key))continue;
    let windows=studyWindowsForDay(dow);
    if(key===today)windows=windows.map(window=>({start:timeStr(Math.max(mins(window.start),currentMinutes)),end:window.end})).filter(window=>mins(window.end)>mins(window.start));
    const blocked=protectedIntervals(key,dow);
    const totalWindowMinutes=windows.reduce((sum,window)=>sum+Math.max(0,mins(window.end)-mins(window.start)),0);
    let dailyBudget=Math.min(state.dailyStudyLimitMinutes,Math.max(0,totalWindowMinutes-reservedMinutesForDay(key,dow)));
    for(const window of windows){
      if(dailyBudget<MIN_STUDY_BLOCK_MINUTES)break;
      const slices=freeSlices(mins(window.start),mins(window.end),blocked);
      for(const slice of slices){
        let cursor=slice[0],limit=slice[1];
        while(cursor+MIN_STUDY_BLOCK_MINUTES<=limit&&dailyBudget>=MIN_STUDY_BLOCK_MINUTES){
          const target=remaining.find(item=>item.remaining>0&&item.due>=key);if(!target)break;
          const duration=Math.min(target.remaining,pomodoroSessionMinutes(),limit-cursor,dailyBudget);
          if(duration<MIN_STUDY_BLOCK_MINUTES)break;
          const id=key+"-"+timeStr(cursor)+"-"+taskToken(target);
          const block={id,date:key,start:timeStr(cursor),duration,subject:target.subject,task:target.title,kind:target.kind||"deadline"};
          if(!preservedIds.has(id))generated.push(block);
          target.remaining-=duration;cursor+=duration+pomodoroBreakMinutes();
          dailyBudget=Math.max(0,dailyBudget-duration);
        }
      }
    }
  }
  state.plan=[...preserved,...generated.filter(item=>!preservedIds.has(item.id))];
  state.done=[...new Set([...state.done.filter(id=>preservedIds.has(id)),...completed.map(item=>item.id)])].filter(id=>state.plan.some(item=>item.id===id));
  saveState();renderToday();renderGeneratedPlan();renderPlanner();renderFocusTasks();updateCookingExperience();
  const unresolved=remaining.filter(item=>item.remaining>0),activeCount=generated.length,summary=$("planSummary");
  if(summary)summary.textContent=activeCount?activeCount+" new blocks generated"+(unresolved.length?" · "+unresolved.length+" task(s) still need more time":""):"No new study blocks could be placed";
  if(unresolved.length)addMessage("assistant","Some work could not fit before the deadline. StudyOS kept the remaining workload visible instead of inventing available time.");
  return {ok:true,generated:activeCount,unresolved:unresolved.map(item=>({subject:item.subject,title:item.title,minutes:item.remaining}))};
}
function inRange(key,v){return key>=v.start&&key<=v.end}
function closureApplies(scope,key){return state.vacations.some(v=>inRange(key,v)&&(v.scope==="all"||v.scope===scope))}
function isVacation(key){return closureApplies("personal",key)||closureApplies("study",key)||(state.calendarRules.sundayBlocked&&new Date(key+"T12:00:00Z").getUTCDay()===0)}
function commitmentCancelled(scope,key){return state.vacations.some(v=>inRange(key,v)&&(v.scope===scope||v.scope==="all"))}
function commitmentScope(x){return x.scope||"other"}
function renderGeneratedPlan(){
  const el=$("generatedPlan"),today=todayKey(),days={};
  (state.plan||[]).filter(item=>item.date>=today).forEach(item=>(days[item.date]??=[]).push(item));
  const keys=Object.keys(days).sort();
  if(el)el.innerHTML=keys.length?keys.map(key=>'<div class="day-label">'+new Date(key+"T12:00:00Z").toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"short",timeZone:"UTC"}).toUpperCase()+'</div>'+days[key].sort((a,b)=>a.start.localeCompare(b.start)).map(item=>'<div class="timeline-block"><time>'+esc(item.start)+'</time><div><b>'+esc(item.subject)+'</b><p>'+esc(item.task)+'</p></div><span>'+item.duration+' min</span></div>').join("")).join(""):'<div class="insight"><b>No upcoming study sessions are scheduled.</b><br>There are no blocks dated today or later in the generated plan. Your unfinished work is listed below.</div>';
  if(typeof window.renderPlannerHistory==="function")window.renderPlannerHistory();
}
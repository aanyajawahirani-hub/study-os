const $=id=>document.getElementById(id);
const blocksEl=$("blocks"),countEl=$("count"),pctEl=$("pct"),nextEl=$("next"),plannedEl=$("planned"),slotsEl=$("slots"),notifyBtn=$("notify"),timerEl=$("timer"),focusTimerEl=$("focusTimer"),focusHeaderStateEl=$("focusHeaderState"),focusStateEl=$("focusState"),focusActionEl=$("focusAction");
const DAYS=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const COUNTRY_ZONES={"India":"Asia/Kolkata","United States":"America/New_York","United Kingdom":"Europe/London","Australia":"Australia/Sydney","Singapore":"Asia/Singapore","United Arab Emirates":"Asia/Dubai","Canada":"America/Toronto","Japan":"Asia/Tokyo","Germany":"Europe/Berlin","France":"Europe/Paris","Brazil":"America/Sao_Paulo","China":"Asia/Shanghai","South Korea":"Asia/Seoul","New Zealand":"Pacific/Auckland","South Africa":"Africa/Johannesburg","Nepal":"Asia/Kathmandu","Bangladesh":"Asia/Dhaka","Sri Lanka":"Asia/Colombo","Malaysia":"Asia/Kuala_Lumpur","Indonesia":"Asia/Jakarta","Thailand":"Asia/Bangkok"};
const COUNTRY_DATE_FORMAT={"India":"DD/MM/YYYY","United States":"MM/DD/YYYY","United Kingdom":"DD/MM/YYYY","Australia":"DD/MM/YYYY","Singapore":"DD/MM/YYYY","United Arab Emirates":"DD/MM/YYYY","Canada":"MM/DD/YYYY","Japan":"YYYY/MM/DD","Germany":"DD/MM/YYYY","France":"DD/MM/YYYY","Brazil":"DD/MM/YYYY","China":"YYYY/MM/DD","South Korea":"YYYY/MM/DD","New Zealand":"DD/MM/YYYY","South Africa":"DD/MM/YYYY","Nepal":"DD/MM/YYYY","Bangladesh":"DD/MM/YYYY","Sri Lanka":"DD/MM/YYYY","Malaysia":"DD/MM/YYYY","Indonesia":"DD/MM/YYYY","Thailand":"DD/MM/YYYY"};
const TIMEZONE_LIST=(()=>{try{return Array.from(new Set(["Asia/Kolkata",...Intl.supportedValuesOf("timeZone").filter(z=>!z.startsWith("Etc/")&&!z.startsWith("Indian/")&&z!=="Asia/Calcutta")])).sort();}catch(e){return ["Asia/Kolkata","Asia/Dubai","Asia/Singapore","Asia/Tokyo","Australia/Sydney","Europe/London","Europe/Paris","Europe/Berlin","America/New_York","America/Chicago","America/Denver","America/Los_Angeles","Pacific/Auckland"];}})();
let settingsKey="studyos-settings";
const ONBOARDING_META_KEY="studyos_onboarding_v1";
const ONBOARDING_ROLLOUT_AT="2026-11-26T08:00:00.000Z";
let userSettings=null;
window.studyOSNewAccount=false;
window.studyOSOnboarding={};
window.studyOSSaveMetadata=async function(patch){
  const client=window.studyOSSupabase;
  if(!client)throw new Error("Your StudyOS account connection is not ready.");
  const {data,error:getError}=await client.auth.getUser();
  if(getError)throw getError;
  if(!data?.user)throw new Error("No signed-in StudyOS user was found.");
  const current=data.user.user_metadata||{};
  const merged={...current,...patch};
  if(patch[ONBOARDING_META_KEY]){
    merged[ONBOARDING_META_KEY]={...(current[ONBOARDING_META_KEY]||{}),...patch[ONBOARDING_META_KEY]};
  }
  const {data:updated,error}=await client.auth.updateUser({data:merged});
  if(error)throw error;
  return updated?.user;
};
function zonedParts(){
  const parts=new Intl.DateTimeFormat("en-US",{timeZone:userSettings?.timezone||"Asia/Kolkata",weekday:"long",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date());
  return Object.fromEntries(parts.filter(p=>p.type!=="literal").map(p=>[p.type,p.value]));
}
function accountTodayKey(){const p=zonedParts();return p.year+"-"+p.month+"-"+p.day}
function greetingForHour(h){
  if(h<5)return ["Good night.","How can I help you wind things down?"];
  if(h<12)return ["Good morning.","What are we working on today?"];
  if(h<17)return ["Good afternoon.","What would you like to get done today?"];
  if(h<21)return ["Good evening.","What’s still on your list today?"];
  return ["Good night.","What would you like to wrap up before tomorrow?"];
}
function updateClockAndGreeting(){
  const p=zonedParts();
  const g=$("greeting"),prompt=$("greetingPrompt"),msg=greetingForHour(Number(p.hour));
  const firstName=window.studyOSProfile?.firstName||window.studyOSAuthUser?.firstName||String(window.studyOSAuthUser?.name||"").trim().split(/\s+/)[0];
  if(g)g.textContent=firstName?"Welcome, "+firstName+".":msg[0];
  if(prompt)prompt.textContent=msg[1];
  const tz=$("timezoneLabel");
  if(tz)tz.textContent=(userSettings?.timezone||"Asia/Kolkata").replace(/_/g," ").replace(/\//g," / ").toUpperCase();
  const d=$("date");
  if(d){
    const zone=userSettings?.timezone||"Asia/Kolkata";
    const p=zonedParts();
    const longDate=new Intl.DateTimeFormat("en-US",{timeZone:zone,weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(new Date());
    d.textContent=longDate.toUpperCase();
  }
}

const todayKey=()=>accountTodayKey();
let state=window.studyOSDefaultPlannerState?window.studyOSDefaultPlannerState():{deadlines:[],availability:[],activities:[],extras:[],vacations:[],exams:[],plan:[],done:[],times:[],focusSessions:[],examMeta:{},focusSound:"deep"};
state.examMeta=state.examMeta||{};state.focusSpotifyUrl=state.focusSpotifyUrl||state.spotifyFocusLink||"";delete state.spotifyFocusLink;state.focusSound=state.focusSound||"deep";
state.deadlines=Array.isArray(state.deadlines)?state.deadlines:[];
state.deadlines=state.deadlines.map(x=>({...x,dueTime:x.dueTime||""}));
state.availability=Array.isArray(state.availability)?state.availability:[];
state.activities=Array.isArray(state.activities)?state.activities:[];
state.activities=state.activities.map(x=>({...x,from:x.from||x.date||"",to:x.to||x.date||"",mode:x.mode||"exact",hours:Number(x.hours)||0,day:x.day!==undefined?Number(x.day):new Date((x.date||todayKey())+"T12:00:00").getDay()}));
state.extras=Array.isArray(state.extras)?state.extras:[];
state.extras=state.extras.map(x=>({...x,from:x.from||x.date||todayKey(),to:x.to||x.date||"9999-12-31",mode:x.mode||"exact",hours:Number(x.hours)||0}));
state.vacations=Array.isArray(state.vacations)?state.vacations:[];
state.calendarRules=state.calendarRules||{sundayBlocked:false};
state.dailyStudyLimitMinutes=Number.isInteger(state.dailyStudyLimitMinutes)&&state.dailyStudyLimitMinutes>=15&&state.dailyStudyLimitMinutes<=720?state.dailyStudyLimitMinutes:null;
state.exams=Array.isArray(state.exams)?state.exams:[];
state.plan=Array.isArray(state.plan)?state.plan:[];
state.done=Array.isArray(state.done)?state.done:[];state.pendingReviewed=Array.isArray(state.pendingReviewed)?state.pendingReviewed:[];
state.times=Array.isArray(state.times)?state.times:[];
state.focusSessions=Array.isArray(state.focusSessions)?state.focusSessions:[];
let times=state.times||[];
function hydratePlannerState(raw){
  const defaults=window.studyOSDefaultPlannerState?window.studyOSDefaultPlannerState():{};
  state={...defaults,...(raw&&typeof raw==="object"?raw:{})};
  state.examMeta=state.examMeta||{};state.focusSpotifyUrl=state.focusSpotifyUrl||state.spotifyFocusLink||"";delete state.spotifyFocusLink;state.focusSound=state.focusSound||"deep";
  state.deadlines=Array.isArray(state.deadlines)?state.deadlines.map(x=>({...x,dueTime:x.dueTime||""})):[];
  state.availability=Array.isArray(state.availability)?state.availability:[];
  state.activities=Array.isArray(state.activities)?state.activities.map(x=>({...x,from:x.from||x.date||"",to:x.to||x.date||"",mode:x.mode||"exact",hours:Number(x.hours)||0,day:x.day!==undefined?Number(x.day):new Date((x.date||todayKey())+"T12:00:00").getDay()})):[];
  state.extras=Array.isArray(state.extras)?state.extras.map(x=>({...x,from:x.from||x.date||todayKey(),to:x.to||x.date||"9999-12-31",mode:x.mode||"exact",hours:Number(x.hours)||0})):[];
  state.vacations=Array.isArray(state.vacations)?state.vacations:[];
  state.calendarRules=state.calendarRules||{sundayBlocked:false};
  state.dailyStudyLimitMinutes=Number.isInteger(state.dailyStudyLimitMinutes)&&state.dailyStudyLimitMinutes>=15&&state.dailyStudyLimitMinutes<=720?state.dailyStudyLimitMinutes:null;
  state.exams=Array.isArray(state.exams)?state.exams:[];
  state.plan=Array.isArray(state.plan)?state.plan:[];
  state.done=Array.isArray(state.done)?state.done:[];state.pendingReviewed=Array.isArray(state.pendingReviewed)?state.pendingReviewed:[];
  state.times=Array.isArray(state.times)?state.times:[];
  state.focusSessions=Array.isArray(state.focusSessions)?state.focusSessions:[];
  times=state.times;
  window.studyOSCurrentState=state;
  return state;
}
function saveState(){window.studyOSCurrentState=state;return window.studyOSPersistAccountState?.(state,userSettings)??Promise.resolve(false)}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[c]))}
function iso(d){return d.toISOString().slice(0,10)}
function addDays(s,n){return window.StudyOSSchedulingCore.addDays(s,n)}
function mins(t){const [h,m]=String(t).split(":").map(Number);return h*60+m}
function timeStr(n){return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")}
updateClockAndGreeting(); setInterval(updateClockAndGreeting,30000);

function renderFocusTasks(){
  const meta=$("focusMeta"); if(!meta)return;
  const rows=state.plan.filter(x=>x.date===todayKey()).sort((a,b)=>a.start.localeCompare(b.start));
  meta.textContent=rows.length?(rows.length+" planned block"+(rows.length===1?"":"s")+" today"):"No planned blocks today";
}

function renderPlanner(){
  const dc=$("deadlineCount"),dl=$("deadlineList"),al=$("availabilityList2"),vl=$("vacationList2"),el=$("examList2"),act=$("activityList"),ext=$("extraList");
  if(dc)dc.textContent=state.deadlines.length+" saved";
  if(dl)dl.innerHTML=state.deadlines.length?state.deadlines.map((x,i)=>'<div class="data-row"><div><b>'+esc(x.subject)+' · '+esc(x.title)+'</b><small>'+esc(x.due)+(x.dueTime?' · due '+esc(x.dueTime):'')+' · '+x.minutes+' min required · '+esc(x.priority)+'</small></div><div class="row-actions"><button class="edit-btn" type="button" data-planner-action="edit-deadline" data-index="'+i+'">EDIT</button><button class="remove-btn" type="button" data-planner-action="remove-deadline" data-index="'+i+'">×</button></div></div>').join(""):'<div class="insight">No deadlines yet.</div>';
  if(al)al.innerHTML=state.availability.length?state.availability.map((x,i)=>'<div class="data-row"><div><b>'+DAYS[Number(x.day)]+'</b><small>'+esc(x.start)+' → '+esc(x.end)+'</small></div><button class="remove-btn" data-planner-action="remove-availability" data-index="'+i+'">×</button></div>').join(""):'<div class="insight">No study windows yet.</div>';
  if(vl)vl.innerHTML=state.vacations.length?state.vacations.map((x,i)=>'<div class="data-row"><div><b>Protected day</b><small>'+esc(x.start)+' → '+esc(x.end)+'</small></div><button class="remove-btn" data-planner-action="remove-vacation" data-index="'+i+'">×</button></div>').join(""):'<div class="insight">No exceptions yet.</div>';
  if(el)el.innerHTML=state.exams.length?state.exams.map((x,i)=>'<div class="data-row"><div><b>'+esc(x.subject)+'</b><small>Exam '+esc(x.date)+' · '+x.pyqCount+' PYQs · '+x.sampleCount+' sample papers · '+x.finalDays+' final days</small></div><button class="remove-btn" data-planner-action="remove-exam" data-index="'+i+'">×</button></div>').join(""):'<div class="insight">No exam plans yet.</div>';
  if(act)act.innerHTML=state.activities.length?state.activities.map((x,i)=>'<div class="data-row"><div><b>'+esc(x.title)+'</b><small>'+esc(x.subject||"All subjects")+(x.teacher?' · '+esc(x.teacher):'')+' · '+esc(x.from||x.date)+' → '+esc(x.to||x.date)+' · '+(x.repeat&&Array.isArray(x.slots)?esc(x.slots.map(s=>(s.days||[]).map(d=>DAYS[d]).join("/")).join(" + "))+" · "+esc(x.start)+" → "+esc(x.end):esc(x.start)+" → "+esc(x.end))+(x.location?' · '+esc(x.location):'')+(x.meetingLink?' · online':'')+'</small></div><button class="remove-btn" data-planner-action="remove-activity" data-index="'+i+'">×</button></div>').join(""):'<div class="insight">No academic commitments yet.</div>';
  if(ext)ext.innerHTML=state.extras.length?state.extras.map((x,i)=>'<div class="data-row"><div><b>'+esc(x.title)+'</b><small>'+esc(x.from)+' → '+esc(x.to)+' · '+DAYS[Number(x.day)]+' · '+(x.mode==="hours"?esc(x.hours)+" h/day · no fixed time":esc(x.start)+" → "+esc(x.end))+(x.note?' · '+esc(x.note):'')+'</small></div><button class="remove-btn" data-planner-action="remove-extra" data-index="'+i+'">×</button></div>').join(""):'<div class="insight">No other commitments yet.</div>';
  const a2=$("availabilityList"); if(a2)a2.innerHTML=al?al.innerHTML:""; updateCookingExperience();
}
function updateCookingExperience(){
  const hero=$("cookingHero");if(!hero)return;
  const workCount=state.deadlines.length+state.exams.length;
  const commitmentCount=state.activities.length+state.extras.length;
  const inputCount=workCount+state.availability.length+commitmentCount+state.vacations.length;
  const today=todayKey();
  const plannedMinutes=state.plan.filter(x=>x.date>=today&&!state.done.includes(x.id)).reduce((s,x)=>s+Number(x.duration||0),0);
  const completedMinutes=state.plan.filter(x=>state.done.includes(x.id)).reduce((s,x)=>s+Number(x.duration||0),0);
  const allocatedMinutes=plannedMinutes+completedMinutes;
  const upcomingBlocks=state.plan.filter(x=>x.date>=today&&!state.done.includes(x.id));
  const requiredMinutes=state.deadlines.reduce((s,x)=>s+estimateDeadlineMinutes(x),0)+buildExamTasks().reduce((s,x)=>s+Number(x.minutes||0),0);
  const complete=requiredMinutes>0&&allocatedMinutes>=requiredMinutes&&state.plan.length>0;
  let stage="cooked",label="01 / COOKED",message="Add deadlines and availability to get started.",button="START WITH DEADLINES",next="01 / INPUT",core="COOKED",detail="NO INPUTS YET";
  if(workCount>0&&!upcomingBlocks.length&&complete){stage="cooked";label="05 / WORK COVERED";message="Your saved workload is covered. Review history or add new work.";button="REVIEW COMPLETED WORK";next="05 / REVIEW";core="COMPLETE";detail=completedMinutes+" MIN COMPLETED";}
  else if(workCount>0&&!upcomingBlocks.length){stage="locked";label="03 / READY TO PLAN";message=state.availability.length&&Number.isInteger(state.dailyStudyLimitMinutes)?"Availability and daily capacity saved. Review commitments, then build your plan.":"Add study windows, daily capacity and your commitments before planning.";button="BUILD THE RUN";next="03 / BUILD";core="READY TO PLAN";detail=state.availability.length?(state.availability.length+" STUDY WINDOWS"):"STUDY WINDOWS REQUIRED";}
  else if(upcomingBlocks.length){stage="cooking";label="04 / COOKING";message=complete?"Your required workload is covered.":"Your plan is built from your saved availability."+ (requiredMinutes>allocatedMinutes?" Some workload remains unscheduled.":"");button="OPEN THE RUN";next="04 / RUN";core="COOKING";detail=upcomingBlocks.length+" UPCOMING BLOCKS BUILT";}
  const meter=Math.min(100,Math.round((allocatedMinutes/Math.max(requiredMinutes||1,1))*100));
  hero.dataset.state=stage;
  $("cookingStateLabel").textContent=label;$("cookingMessage").textContent=message;$("cookingPrimaryAction").textContent=button;$("cookingStats").textContent=inputCount+" inputs · "+plannedMinutes+" planned min · "+completedMinutes+" completed min";
  $("cookingMeter").textContent=String(meter).padStart(2,"0")+"%";
  $("cookingCoreState").textContent=core;$("cookingCoreDetail").textContent=detail;$("cookingNext").textContent=next;
  $("cookingExamCount").textContent=String(state.exams.length).padStart(2,"0");
  $("cookingDeadlineCount").textContent=String(state.deadlines.length).padStart(2,"0");
  $("cookingCommitmentCount").textContent=String(commitmentCount).padStart(2,"0");
  $("cookingAvailabilityCount").textContent=state.availability.length?String(state.availability.length).padStart(2,"0"):"AUTO";
  const primary=$("cookingPrimaryAction");
  if(primary){primary.dataset.stage=stage;primary.dataset.complete=String(complete);}
}
document.addEventListener("click",event=>{
  const button=event.target.closest("[data-planner-action]");
  if(!button)return;
  const index=Number(button.dataset.index);
  if(!Number.isInteger(index)||index<0)return;
  switch(button.dataset.plannerAction){
    case "edit-deadline":window.editDeadline?.(index);break;
    case "remove-deadline":removeDeadline(index);break;
    case "remove-availability":removeAvailability(index);break;
    case "remove-vacation":removeVacation(index);break;
    case "remove-exam":removeExam(index);break;
    case "remove-activity":removeActivity(index);break;
    case "remove-extra":removeExtra(index);break;
  }
});
$("cookingPrimaryAction")?.addEventListener("click",()=>{
  const button=$("cookingPrimaryAction"),stage=button?.dataset.stage,complete=button?.dataset.complete==="true";
  if(stage==="cooked"){showSection(complete?"plan":"deadlines");return}
  if(stage==="locked"){const result=generatePlan();if(result?.ok)showSection("plan");updateCookingExperience();return}
  showSection("plan");
});


function removeDeadline(i){state.deadlines.splice(i,1);saveState();generatePlan();renderPlanner()}
function removeAvailability(i){state.availability.splice(i,1);saveState();generatePlan();renderPlanner()}
function removeVacation(i){state.vacations.splice(i,1);saveState();generatePlan();renderPlanner()}
function removeExam(i){state.exams.splice(i,1);saveState();generatePlan();renderPlanner()}
function removeActivity(i){state.activities.splice(i,1);saveState();generatePlan();renderPlanner()}
function removeExtra(i){state.extras.splice(i,1);saveState();generatePlan();renderPlanner()}
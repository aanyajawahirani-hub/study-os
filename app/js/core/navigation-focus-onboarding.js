function renderProgress(){const el=$("progressStats"),sessions=Number(localStorage.getItem("studyos-focus-count")||0);el.innerHTML='<div class="insight"><b>'+state.done.length+'</b><br>blocks completed</div><div class="insight"><b>'+sessions+'</b><br>focus sessions</div><div class="insight"><b>'+times.length+'</b><br>reminder slots</div>'}
const PLANNER_PAGE_MAP={plan:null,ai:null,deadlines:"deadlines",availability:"availability",activities:"activities",extras:"extras",exams:"exams",exceptions:"exceptions"};
function showSection(name){
  const plannerPages=Object.prototype.hasOwnProperty.call(PLANNER_PAGE_MAP,name);
  const sectionName=plannerPages?"planner":name;
  document.body.dataset.section=sectionName;
  document.body.dataset.page=name;
  document.querySelectorAll(".section").forEach(s=>s.classList.remove("active"));
  const target=$("section-"+sectionName);
  if(target)target.classList.add("active");
  document.querySelectorAll("[data-section]").forEach(b=>b.classList.toggle("active",b.dataset.section===name));
  document.querySelectorAll(".planner-window").forEach(w=>w.classList.remove("active"));
  if(plannerPages&&PLANNER_PAGE_MAP[name]){
    const w=document.querySelector('[data-window-panel="'+PLANNER_PAGE_MAP[name]+'"]');
    if(w)w.classList.add("active");
  }
  if(name==="reminders")renderReminderSection();
  if(name==="progress")renderProgress();
  if(name==="account")window.renderStudyOSAccount?.();
  if(plannerPages)renderPlanner();
  if(name==="focus")renderFocusPage();if(name==="pomodoro")syncPomodoro();
}
document.querySelectorAll("[data-section]").forEach(b=>b.addEventListener("click",()=>showSection(b.dataset.section)));document.getElementById("sidebarToggle")?.addEventListener("click",()=>{
  document.body.classList.toggle("sidebar-collapsed");
  const collapsed=document.body.classList.contains("sidebar-collapsed");
  const btn=document.getElementById("sidebarToggle");
  if(btn){btn.querySelector("b").textContent=collapsed?"OPEN SIDEBAR":"CLOSE SIDEBAR";btn.querySelector("span").textContent=collapsed?"→":"←";btn.setAttribute("aria-label",collapsed?"Open sidebar":"Collapse sidebar")}
});
document.getElementById("contentMenuToggle")?.addEventListener("click",()=>document.body.classList.remove("sidebar-collapsed"));


if("serviceWorker"in navigator)navigator.serviceWorker.register("/sw.js");

function openSetup(){
  const modal=$("setupModal"),countryEl=$("setupCountry"),timezoneEl=$("setupTimezone"),formatEl=$("setupDateFormat");
  if(!modal||!countryEl||!timezoneEl||!formatEl)return;
  modal.classList.add("open");
  const country=userSettings?.country||"India";
  const selected=userSettings?.timezone||COUNTRY_ZONES[country]||"Asia/Kolkata";
  countryEl.value=COUNTRY_ZONES[country]?country:"India";
  countryEl.dataset.validValue=countryEl.value;
  timezoneEl.value=selected;
  timezoneEl.dataset.validValue=selected;
  formatEl.value=userSettings?.dateFormat||COUNTRY_DATE_FORMAT[country]||"DD/MM/YYYY";
}
$("openClockSettings")?.addEventListener("click",openSetup);
$("setupCountry")?.addEventListener("change",()=>{
  const countryEl=$("setupCountry"),timezoneEl=$("setupTimezone"),formatEl=$("setupDateFormat"),country=countryEl.value;
  if(!COUNTRY_ZONES[country])return;
  countryEl.dataset.validValue=country;
  timezoneEl.value=COUNTRY_ZONES[country];
  timezoneEl.dataset.validValue=timezoneEl.value;
  formatEl.value=COUNTRY_DATE_FORMAT[country]||"DD/MM/YYYY";
});
$("setupTimezone")?.addEventListener("change",()=>{
  const timezoneEl=$("setupTimezone");
  const timezone=timezoneEl.value.trim();
  if(TIMEZONE_LIST.includes(timezone)){
    timezoneEl.dataset.validValue=timezone;
    timezoneEl.setCustomValidity("");
  }
});
// Clock settings are saved by the isolated handler beside the modal so this control remains functional even if another StudyOS module fails.
/* Clock setup is intentionally not a startup gate. The guided tutorial opens it when the user clicks the highlighted settings control. */ $("setupModal")?.classList.remove("open"); document.body.classList.remove("setup-first","setup-gate");
const focus={seconds:25*60,running:false,mode:25,breakMinutes:5,interval:null};
let focusTaskIndex=0;
function fmt(s){return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")}
function syncFocus(){timerEl.textContent=fmt(focus.seconds);$("focusPageTimer")&&( $("focusPageTimer").textContent=fmt(focus.seconds));focusTimerEl.textContent=fmt(focus.seconds);focusHeaderStateEl.textContent=focus.running?"FOCUS SESSION IN PROGRESS":"Ready when you are.";focusStateEl.textContent=focus.running?"FOCUS SESSION IN PROGRESS":"Ready when you are.";focusActionEl.textContent=focus.running?"PAUSE":"START FOCUS";$("focusPageStart")&&($("focusPageStart").textContent=focus.running?"PAUSE":"START FOCUS");document.querySelectorAll("[data-focus]").forEach(b=>b.classList.toggle("active",Number(b.dataset.focus)===focus.mode));document.querySelectorAll("[data-break]").forEach(b=>b.classList.toggle("active",Number(b.dataset.break)===focus.breakMinutes))}
function setFocus(min){focus.mode=min;focus.seconds=min*60;focus.running=false;clearInterval(focus.interval);if($("customFocusMinutes"))$("customFocusMinutes").value="";if($("customFocusMinutesPage"))$("customFocusMinutesPage").value="";syncFocus()}
function setCustomFocus(){const n=Math.max(5,Math.min(180,Number($("customFocusMinutes").value)||25));focus.mode=Math.round(n/5)*5;focus.seconds=focus.mode*60;focus.running=false;syncFocus()}
function openFocus(){ $("focusModal").classList.add("open");syncFocus() }
function closeFocus(){ $("focusModal").classList.remove("open") }
function finishFocusSession(){focus.running=false;clearInterval(focus.interval);localStorage.setItem("studyos-focus-count",String(Number(localStorage.getItem("studyos-focus-count")||0)+1));state.focusSessions.unshift({date:todayKey(),duration:focus.mode,task:focusTaskTitle()});state.focusSessions=state.focusSessions.slice(0,20);saveState();renderFocusHistory();startCompletionAlert();syncFocus();renderProgress();}
function startCompletionAlert(){window.focusNeedsAttention=true;document.title="FOCUS COMPLETE · STUDYOS";if("serviceWorker"in navigator)navigator.serviceWorker.ready.then(r=>r.showNotification("Focus session complete",{body:"Your session is done. Return to StudyOS to dismiss the alert.",tag:"studyos-focus-complete"}));beepUntilReturn();}
function beepUntilReturn(){if(window.focusBeepTimer)clearInterval(window.focusBeepTimer);const beep=()=>{if(document.visibilityState==="visible"){try{const ac=new (window.AudioContext||window.webkitAudioContext)(),o=ac.createOscillator(),g=ac.createGain();o.frequency.value=880;g.gain.value=.04;o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.18)}catch(e){}}};beep();window.focusBeepTimer=setInterval(beep,1300);}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&window.focusNeedsAttention){window.focusNeedsAttention=false;document.title="StudyOS";if(window.focusBeepTimer)clearInterval(window.focusBeepTimer)}});
function toggleFocus(){if(focus.running){focus.running=false;clearInterval(focus.interval);stopSound();syncFocus();return}focus.running=true;startFocusSound();clearInterval(focus.interval);focus.interval=setInterval(()=>{focus.seconds--;syncFocus();if(focus.seconds<=0){finishFocusSession()}},1000);syncFocus()}
function resetFocus(){focus.running=false;clearInterval(focus.interval);focus.seconds=focus.mode*60;syncFocus()}
document.querySelectorAll("[data-focus]").forEach(b=>b.addEventListener("click",()=>setFocus(Number(b.dataset.focus))));
document.querySelectorAll("[data-break]").forEach(b=>b.addEventListener("click",()=>{focus.breakMinutes=Number(b.dataset.break);syncFocus()}));
$("customFocusMinutes")?.addEventListener("change",setCustomFocus);

function focusTasks(){return state.plan.filter(x=>x.date===todayKey()).sort((a,b)=>a.start.localeCompare(b.start)).filter(x=>!state.done.includes(x.id))}
function focusTaskTitle(){const t=focusTasks()[focusTaskIndex];return t?t.subject+" · "+t.task:"Open focus session"}
function renderFocusPage(){
  const rows=focusTasks(); if(focusTaskIndex>=rows.length)focusTaskIndex=0;
  const t=rows[focusTaskIndex],el=$("focusCurrentTask");
  if(el)el.innerHTML=t?"<b>"+esc(t.subject)+" · "+esc(t.task)+"</b><small>"+esc(t.start)+" · "+t.duration+" min planned</small>":"<b>No unfinished task for today.</b><small>Generate a plan or complete your current blocks to give Focus a target.</small>";
  renderFocusHistory();
}
function renderFocusHistory(){
  const el=$("focusHistory");if(!el)return;
  const rows=state.focusSessions||[];$("focusSessionCount").textContent=rows.length;
  el.innerHTML=rows.length?rows.slice(0,6).map(x=>'<div class="focus-history-row"><b>'+esc(x.task)+'</b><span>'+x.duration+' min · '+esc(x.date)+'</span></div>').join(""):'<div class="insight">No completed focus sessions yet.</div>';
}
document.querySelectorAll("[data-page-focus]").forEach(b=>b.addEventListener("click",()=>{setFocus(Number(b.dataset.pageFocus));renderFocusPage()}));
$("focusPageStart")?.addEventListener("click",()=>toggleFocus());$("customFocusMinutesPage")?.addEventListener("change",()=>{const n=Math.max(5,Math.min(180,Number($("customFocusMinutesPage").value)||25));setFocus(Math.round(n/5)*5)});$("openPomodoro")?.addEventListener("click",()=>showSection("pomodoro"));
$("focusPageReset")?.addEventListener("click",()=>resetFocus());
$("focusPagePrev")?.addEventListener("click",()=>{const n=focusTasks().length;focusTaskIndex=n?((focusTaskIndex-1+n)%n):0;renderFocusPage()});
$("focusPageNext")?.addEventListener("click",()=>{const n=focusTasks().length;focusTaskIndex=n?((focusTaskIndex+1)%n):0;renderFocusPage()});
document.querySelectorAll("[data-sound]").forEach(b=>b.addEventListener("click",()=>setSound(b.dataset.sound)));
$("soundVolume")?.addEventListener("input",e=>setSoundVolume(Number(e.target.value)));
let audioCtx=null,soundNodes=[],soundGain=null,currentSound="";
function stopSound(){if(focusAudio){focusAudio.pause();focusAudio.currentTime=0}soundNodes.forEach(n=>{try{n.stop()}catch(e){}});soundNodes.forEach(n=>{try{n.disconnect()}catch(e){}});soundNodes=[];currentSound="";$("focusSoundStatus")&&($("focusSoundStatus").textContent=focus.running?"READY":"NOT PLAYING")}
let focusAudio=null;
function startFocusSound(){stopSound();if(state.focusSound==="silence"){$("focusSoundStatus").textContent="SILENT";return}if(focusAudio){focusAudio.currentTime=0;focusAudio.loop=true;focusAudio.volume=.5;focusAudio.play().catch(()=>{});$("focusSoundStatus").textContent="LOCAL SOUND";return}$("focusSoundStatus").textContent="SELECTED · STARTED";}
// StudyOS intentionally does not play generated placeholder audio. Sound choices are preferences; playback is started by the focus session via Spotify or a connected sound source.
function setSoundVolume(v){if(soundGain)soundGain.gain.value=v}

document.body.dataset.section="today";$("sundayBlocked").checked=!!state.calendarRules.sundayBlocked;initPlannerWindows();renderToday();renderPlanner();renderProgress();renderGeneratedPlan();renderReminderSection();renderFocusPage();renderFocusHistory();renderHolidayLists();syncFocus();syncPomodoro();syncReminders();
const cookingStage=$("cookingStage"),workStack=$("workStack");
if(cookingStage&&workStack&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
  cookingStage.addEventListener("pointermove",e=>{
    const r=cookingStage.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
    workStack.style.transform="rotateX("+(10-y*12)+"deg) rotateY("+(-15+x*18)+"deg)";
  });
  cookingStage.addEventListener("pointerleave",()=>{workStack.style.transform=""});
}
document.querySelectorAll("[data-cooking-jump]").forEach(b=>b.addEventListener("click",()=>showSection(b.dataset.cookingJump)));

// StudyOS UX reliability + schedule model
(function(){
  // Activity / commitment mode controls
  function setMode(selector,mode){
    document.querySelectorAll(selector).forEach(b=>b.classList.toggle("active",b.dataset.activityTime===mode||b.dataset.extraTime===mode));
  }
  document.querySelectorAll("[data-activity-time]").forEach(b=>b.addEventListener("click",()=>{
    const mode=b.dataset.activityTime;setMode("[data-activity-time]",mode);
    const exact=mode==="exact";document.querySelectorAll(".exact-time-field").forEach(x=>x.hidden=!exact);$("activityHours").closest(".field-stack").hidden=exact;
    $("activityTimeHint").textContent=exact?"StudyOS will protect this exact interval.":"StudyOS will reserve the hours as capacity, without inventing a clock time.";
  }));
  document.querySelectorAll("[data-extra-time]").forEach(b=>b.addEventListener("click",()=>{
    const mode=b.dataset.extraTime;document.querySelectorAll("[data-extra-time]").forEach(x=>x.classList.toggle("active",x.dataset.extraTime===mode));
    const exact=mode==="exact";document.querySelectorAll(".exact-extra-field").forEach(x=>x.hidden=!exact);$("extraHours").closest(".field-stack").hidden=exact;
  }));
  document.querySelectorAll("[data-activity-mode]").forEach(b=>b.addEventListener("click",()=>{
    document.querySelectorAll("[data-activity-mode]").forEach(x=>x.classList.toggle("active",x.dataset.activityMode===b.dataset.activityMode));
  }));
  // All native date/time fields open their picker from the whole field, not just the tiny calendar/clock affordance.
  document.addEventListener("click",e=>{
    const input=e.target.closest('input[type="date"],input[type="time"],input[type="datetime-local"],input[type="month"]');
    if(!input)return;
    try{if(typeof input.showPicker==="function")input.showPicker()}catch(_){}
  },true);
  // Cooking CTA is a real navigation/action, even if its visual state was previously stale.
  $("cookingPrimaryAction")?.addEventListener("click",()=>{
    const missing=state.deadlines.some(x=>!estimateDeadlineMinutes(x));
    if(!state.deadlines.length){showSection("deadlines");return}
    if(missing){showSection("deadlines");return}
    generatePlan();
    showSection("plan");
  });
  document.querySelectorAll("[data-focus-sound]").forEach(b=>b.addEventListener("click",()=>{state.focusSound=b.dataset.focusSound;saveState();document.querySelectorAll("[data-focus-sound]").forEach(x=>x.classList.toggle("active",x===b));$("focusSoundStatus").textContent=b.dataset.focusSound==="silence"?"SILENT":"SELECTED";}));
  // Deadline AI estimate is opt-in. It does not alter the required time until the user chooses to use it.
  $("askDeadlineAI")?.addEventListener("click",async()=>{
    const subject=$("deadlineSubject").value.trim(),title=$("deadlineTitle").value.trim(),due=$("deadlineDate").value;
    if(!subject||!title||!due){$("deadlineEstimate").textContent="Add subject, task and deadline date first.";return}
    $("deadlineEstimate").textContent="Thinking · rough estimate only…";
    try{
      const r=await fetch("/api/ai",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({message:"Give only a rough approximate study workload in minutes for this task. Do not modify planner state. Task: "+subject+" · "+title+" · due "+due,context:{deadlines:[],availability:state.availability},mode:"estimate_deadline"})});
      const data=await r.json();const n=Number(data.estimateMinutes||data.actions?.[0]?.minutes||0);
      $("deadlineEstimate").innerHTML=n>0?("ROUGH AI SUGGESTION · "+n+" MIN <button type=\"button\" class=\"btn use-ai-estimate\" id=\"useDeadlineEstimate\">USE THIS</button>"):"AI did not return an estimate.";
      $("useDeadlineEstimate")?.addEventListener("click",()=>{$("deadlineMinutes").value=Math.max(15,Math.round(n/15)*15);$("deadlineEstimate").textContent="AI suggestion placed in the required field. You can edit it.";});
    }catch(e){$("deadlineEstimate").textContent="AI unavailable. Enter your own approximate time. StudyOS will not guess."}
  });
  // First-run guidance is keyed to the Supabase account, never to this browser.
  const notif=$("notificationModal");
  $("notificationSkip")?.addEventListener("click",async()=>{
    notif?.classList.remove("open");
    const completed={...(window.studyOSOnboarding||{}),notification_prompt_completed:true,notifications_enabled:false};
    window.studyOSOnboarding=completed;
    try{await window.studyOSSaveMetadata({[ONBOARDING_META_KEY]:completed});}
    catch(error){console.warn("Could not save notification onboarding choice:",error);}
  });
  (async()=>{
    const signedIn=await window.studyOSAuthReady;
    if(!signedIn||!window.studyOSSupabase)return;
    try{
      const {data,error}=await window.studyOSSupabase.auth.getUser();
      if(error)throw error;
      const account=data?.user;
      if(!account)return;
      const createdAt=Date.parse(account.created_at||"");
      const isNewAccount=Number.isFinite(createdAt)&&createdAt>=Date.parse(ONBOARDING_ROLLOUT_AT);
      window.studyOSNewAccount=isNewAccount;
      const metadata=account.user_metadata||{};
      const onboarding=metadata[ONBOARDING_META_KEY]||{};
      window.studyOSOnboarding=onboarding;
      const accountSettings=metadata.studyos_settings;
      if(accountSettings&&accountSettings.timezone&&accountSettings.dateFormat){
        userSettings=accountSettings;
        localStorage.setItem(settingsKey,JSON.stringify(accountSettings));
      }else if(isNewAccount){
        userSettings=null;
        localStorage.removeItem(settingsKey);
      }
      if(typeof updateClockAndGreeting==="function")updateClockAndGreeting();
      if(!isNewAccount)return;
      if(!onboarding.clock_completed||!accountSettings){
        openSetup();
        return;
      }
      if(!onboarding.notification_prompt_completed){
        notif?.classList.add("open");
      }
    }catch(error){
      console.error("StudyOS account onboarding could not be loaded:",error);
    }
  })();
  const originalShowSection=showSection;
  showSection=function(name){
    originalShowSection(name);
    if(name==="ai"){
      $("plannerPageTitle").innerHTML="YOUR <em>ACADEMIC WEAPON.</em>";
      $("plannerPageLede").textContent="Your AI assistant can read the planner state, reason about changes, and take approved actions inside StudyOS.";
    }else if(name==="plan"){
      $("plannerPageTitle").textContent="Your actual study plan.";
      $("plannerPageLede").textContent="StudyOS works around the life you actually have. Add the inputs it needs, then let the engine place the work.";
    }
  };
  // Account onboarding above is the only authority for first-run clock and notification guidance.
const focus={seconds:25*60,running:false,mode:25,breakMinutes:5,interval:null};
let focusTaskIndex=0;
function fmt(s){return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")}
function syncFocus(){if(window.studyOSPomodoro)focus.breakMinutes=Number(window.studyOSPomodoro.break)||focus.breakMinutes;const time=fmt(focus.seconds),status=focus.running?"FOCUS SESSION IN PROGRESS":"Ready when you are.";if(timerEl)timerEl.textContent=time;if($("focusPageTimer"))$("focusPageTimer").textContent=time;if(focusTimerEl)focusTimerEl.textContent=time;if(focusHeaderStateEl)focusHeaderStateEl.textContent=status;if(focusStateEl)focusStateEl.textContent=status;if(focusActionEl)focusActionEl.textContent=focus.running?"PAUSE":"START FOCUS";if($("focusPageStart"))$("focusPageStart").textContent=focus.running?"PAUSE":"START FOCUS";document.querySelectorAll("[data-focus]").forEach(b=>b.classList.toggle("active",Number(b.dataset.focus)===focus.mode));document.querySelectorAll("[data-break]").forEach(b=>b.classList.toggle("active",Number(b.dataset.break)===focus.breakMinutes))}
function setFocus(min){focus.mode=min;focus.seconds=min*60;focus.running=false;clearInterval(focus.interval);if($("customFocusMinutes"))$("customFocusMinutes").value="";if($("customFocusMinutesPage"))$("customFocusMinutesPage").value="";syncFocus()}
function setCustomFocus(){const n=Math.max(5,Math.min(180,Number($("customFocusMinutes").value)||25));focus.mode=Math.round(n/5)*5;focus.seconds=focus.mode*60;focus.running=false;syncFocus()}
function openFocus(){ $("focusModal").classList.add("open");syncFocus() }
function closeFocus(){ $("focusModal").classList.remove("open") }
function finishFocusSession(){focus.running=false;clearInterval(focus.interval);const focusCountKey=(window.studyOSAccountCacheKey||"studyos-account-guest")+":focus-count";localStorage.setItem(focusCountKey,String(Number(localStorage.getItem(focusCountKey)||0)+1));state.focusSessions.unshift({date:todayKey(),duration:focus.mode,task:focusTaskTitle()});state.focusSessions=state.focusSessions.slice(0,20);saveState();renderFocusHistory();startCompletionAlert();syncFocus();renderProgress();}
function startCompletionAlert(){const visible=document.visibilityState==="visible";window.focusNeedsAttention=!visible;document.title=visible?"StudyOS":"FOCUS COMPLETE · STUDYOS";if("serviceWorker"in navigator)navigator.serviceWorker.ready.then(r=>r.showNotification("Focus session complete",{body:"Your session is done. Return to StudyOS to dismiss the alert.",tag:"studyos-focus-complete"})).catch(()=>{});playCompletionBeep();}
function playCompletionBeep(){try{const ac=new (window.AudioContext||window.webkitAudioContext)(),o=ac.createOscillator(),g=ac.createGain();o.frequency.value=880;g.gain.value=.04;o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.18)}catch(_){}}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&window.focusNeedsAttention){window.focusNeedsAttention=false;document.title="StudyOS"}});
function toggleFocus(){if(focus.running){focus.running=false;clearInterval(focus.interval);stopSound();syncFocus();return}focus.running=true;startFocusSound();clearInterval(focus.interval);focus.interval=setInterval(()=>{focus.seconds--;syncFocus();if(focus.seconds<=0){finishFocusSession()}},1000);syncFocus()}
function resetFocus(){focus.running=false;clearInterval(focus.interval);focus.seconds=focus.mode*60;syncFocus()}
document.querySelectorAll("[data-focus]").forEach(b=>b.addEventListener("click",()=>setFocus(Number(b.dataset.focus))));
document.querySelectorAll("[data-focus-open]").forEach(b=>b.addEventListener("click",openFocus));
document.querySelectorAll("[data-focus-close]").forEach(b=>b.addEventListener("click",closeFocus));
document.querySelectorAll("[data-focus-reset]").forEach(b=>b.addEventListener("click",resetFocus));
document.querySelectorAll("[data-focus-toggle]").forEach(b=>b.addEventListener("click",toggleFocus));
document.querySelectorAll("[data-break]").forEach(b=>b.addEventListener("click",()=>{focus.breakMinutes=Number(b.dataset.break);if(window.studyOSPomodoro){window.studyOSPomodoro.break=focus.breakMinutes;const input=$("pomoBreak");if(input)input.value=String(focus.breakMinutes);window.syncPomodoro?.()}else syncFocus()}));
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
$("focusPageStart")?.addEventListener("click",()=>{if(focus.running)toggleFocus();else if(typeof openFocusSoundSetup==="function")openFocusSoundSetup();else toggleFocus()});$("customFocusMinutesPage")?.addEventListener("change",()=>{const n=Math.max(5,Math.min(180,Number($("customFocusMinutesPage").value)||25));setFocus(Math.round(n/5)*5)});$("openPomodoro")?.addEventListener("click",()=>showSection("pomodoro"));
$("focusPageReset")?.addEventListener("click",()=>resetFocus());
$("focusPagePrev")?.addEventListener("click",()=>{const n=focusTasks().length;focusTaskIndex=n?((focusTaskIndex-1+n)%n):0;renderFocusPage()});
$("focusPageNext")?.addEventListener("click",()=>{const n=focusTasks().length;focusTaskIndex=n?((focusTaskIndex+1)%n):0;renderFocusPage()});
let focusAudio=null,focusAudioUrl="";
function stopSound(){if(focusAudio){focusAudio.pause();focusAudio.currentTime=0}}
function setStudyOSFocusAudioFile(file){
  if(!file)return false;
  if(!file.type.startsWith("audio/")){alert("Choose an audio file.");return false}
  stopSound();
  if(focusAudioUrl)URL.revokeObjectURL(focusAudioUrl);
  focusAudioUrl=URL.createObjectURL(file);
  focusAudio=focusAudio||new Audio();focusAudio.src=focusAudioUrl;
  $("focusAudioName").textContent=file.name;$("focusSoundStatus").textContent="LOCAL SOUND READY";
  state.focusSound="local";saveState();return true;
}
window.setStudyOSFocusAudioFile=setStudyOSFocusAudioFile;
function startFocusSound(){
  stopSound();
  if(state.focusSound==="silence"){$("focusSoundStatus").textContent="SILENT";return}
  if(state.focusSound==="spotify"){
    const link=state.focusSpotifyUrl||"";
    if(/^https?:\/\/(open\.)?spotify\.com\//i.test(link)){window.open(link,"_blank","noopener,noreferrer");$("focusSoundStatus").textContent="SPOTIFY OPENED";}
    else $("focusSoundStatus").textContent="ADD A SPOTIFY LINK";
    return;
  }
  if(state.focusSound==="local"){
    if(!focusAudio){$("focusSoundStatus").textContent="RESELECT LOCAL AUDIO";return}
    focusAudio.currentTime=0;focusAudio.loop=true;focusAudio.volume=.5;focusAudio.play().catch(()=>{});$("focusSoundStatus").textContent="LOCAL SOUND";return;
  }
  $("focusSoundStatus").textContent="NO SOUND SOURCE CONNECTED";
}
window.addEventListener("beforeunload",()=>{stopSound();if(focusAudioUrl)URL.revokeObjectURL(focusAudioUrl)});
// StudyOS intentionally does not play generated placeholder audio. Sound choices are preferences; playback is started by the focus session via Spotify or a connected sound source.



document.querySelectorAll("[data-focus-sound]").forEach(b=>b.addEventListener("click",()=>{state.focusSound=b.dataset.focusSound;saveState();document.querySelectorAll("[data-focus-sound]").forEach(x=>x.classList.toggle("active",x===b));$("focusSoundStatus").textContent=b.dataset.focusSound==="silence"?"SILENT":"SELECTED";}));
$("focusAudioFile")?.addEventListener("change",e=>{
  const file=e.target.files?.[0];if(!file)return;
  setStudyOSFocusAudioFile(file);
});

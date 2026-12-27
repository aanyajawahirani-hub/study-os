
(function(){
  const $f=id=>document.getElementById(id);

  /* Clock onboarding is now handled by the guided tutorial below. */

  /* Academic commitment: ONCE vs REPEATING is now functional. */
  document.querySelectorAll("[data-activity-mode]").forEach(b=>b.addEventListener("click",()=>{
    document.querySelectorAll("[data-activity-mode]").forEach(x=>x.classList.toggle("active",x===b));
    const repeat=b.dataset.activityMode==="repeating";
    const day=$f("activityDay");
    if(day)day.hidden=!repeat;
  }));
  /* Exact time vs hours-only is explicit and never validates the hidden mode. */
  document.querySelectorAll("[data-activity-time]").forEach(b=>b.addEventListener("click",()=>{
    document.querySelectorAll("[data-activity-time]").forEach(x=>x.classList.toggle("active",x===b));
    const exact=b.dataset.activityTime==="exact";
    document.querySelectorAll(".exact-time-field").forEach(x=>x.hidden=!exact);
    const hours=$f("activityHours");
    if(hours?.closest(".hours-field"))hours.closest(".hours-field").hidden=exact;
    const hint=$f("activityTimeHint");
    if(hint)hint.textContent=exact?"Exact interval is protected on the calendar.":"No clock time required. StudyOS reserves only the hours-per-active-day.";
  }));
  document.querySelectorAll("[data-extra-time]").forEach(b=>b.addEventListener("click",()=>{
    document.querySelectorAll("[data-extra-time]").forEach(x=>x.classList.toggle("active",x===b));
    const exact=b.dataset.extraTime==="exact";
    document.querySelectorAll(".exact-extra-field").forEach(x=>x.hidden=!exact);
    const hours=$f("extraHours");
    if(hours?.closest(".hours-extra-field"))hours.closest(".hours-extra-field").hidden=exact;
  }));

  /* Academic commitments are handled by the canonical Add Classes builder above. */

  const addExtra=$f("addExtra");
  if(addExtra) addExtra.onclick=function(){
    const title=$f("extraTitle").value.trim(),scope=$f("extraScope").value,from=$f("extraFrom").value,to=$f("extraTo").value;
    const day=Number($f("extraDay").value),start=$f("extraStart").value,end=$f("extraEnd").value;
    const hours=Number($f("extraHours").value),note=$f("extraNote").value.trim();
    const mode=document.querySelector("[data-extra-time].active")?.dataset.extraTime||"exact";
    if(!title)return alert("Add the commitment name.");
    if(!from||!to||to<from)return alert("Choose a valid FROM and TO date.");
    if(mode==="exact"&&(!start||!end||mins(end)<=mins(start)))return alert("Choose a valid exact start and end time.");
    if(mode==="hours"&&(!Number.isFinite(hours)||hours<=0))return alert("Add the hours to dedicate per active day.");
    state.extras.push({title,scope,from,to,day,start:mode==="exact"?start:"",end:mode==="exact"?end:"",hours:mode==="hours"?hours:0,mode,note});
    saveState();generatePlan();renderPlanner();
    ["extraTitle","extraFrom","extraTo","extraStart","extraEnd","extraHours","extraNote"].forEach(id=>{const el=$f(id);if(el)el.value=""});
  };

  /* Focus is usable without signup. Authentication remains optional. */
  /* Better sound labels, plus a real Spotify hand-off instead of pretending the browser can play arbitrary Spotify URLs. */
  const spotifyBtn=$f("openSpotifyLink");
  spotifyBtn?.addEventListener("click",()=>{
    const value=$f("spotifyLink")?.value.trim();
    if(!value||!/^https?:\/\/(open\.)?spotify\.com\//i.test(value))return alert("Paste a Spotify track, album, or playlist link.");
    window.open(value,"_blank","noopener,noreferrer");
  });
  $f("focusAudioFile")?.addEventListener("change",e=>{
    const f=e.target.files?.[0]; if(!f)return;
    focusAudio=focusAudio||new Audio();
    focusAudio.src=URL.createObjectURL(f);
    $f("focusAudioName").textContent=f.name;
    $f("focusSoundStatus").textContent="READY · START FOCUS TO PLAY";
  });

  /* Date/time whole-field interaction. */
  document.addEventListener("click",e=>{
    const input=e.target.closest('input[type="date"],input[type="time"],input[type="datetime-local"],input[type="month"]');
    if(!input)return;
    try{input.showPicker?.()}catch(_){}
  },true);

  /* Clock and notification onboarding are handled once per authenticated account above. */

  /* Feature controls remain usable without an account. Auth is optional. */
  /* Make the Academic Weapon feel like an actual command surface. */
  const aiTitle=$f("plannerPageTitle");
  if(aiTitle)aiTitle.innerHTML="YOUR <em>ACADEMIC WEAPON.</em>";
  const aiLede=$f("plannerPageLede");
  if(aiLede)aiLede.textContent="Let’s make your new schedule so that you actually cook in your exams. Ask me to change your schedule directly instead of doing it manually. Let me know when you have holidays or miss a deadline, and I’ll reschedule around them.";

  /* Exam metadata is visibly mandatory in the manual flow, while uploads remain optional. */
  $f("prepareExamSubjects")?.addEventListener("click",()=>{
    if(!$f("examStandard").value)return alert("Choose your standard / class first.");
    if(!$f("examBoard").value)return alert("Choose your board of education first.");
    if(!Number($f("examSubjectCount").value))return alert("Add the number of subjects first.");
  });

  /* Stronger Sunday copy without changing the planner's AI identity. */
  const sunday=$f("sundayBlocked");
  const sundayLabel=sunday?.closest("label")?.querySelector("span");
  if(sundayLabel)sundayLabel.textContent="KEEP SUNDAYS FREE FOR SCHOOL";
})();

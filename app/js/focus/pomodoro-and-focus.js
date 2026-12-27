
(function(){
  const $=id=>document.getElementById(id);

  const saveSetup=$("saveSetup");
  if(saveSetup)saveSetup.type="button";

  const cooking=$("cookingPrimaryAction");
  if(cooking)cooking.onclick=function(){
    if(typeof state==="undefined")return;
    if(!state.deadlines.length){showSection("deadlines");setTimeout(()=>$("deadlineSubject")?.focus(),60);return}
    const missing=state.deadlines.some(x=>!Number(x.minutes)||Number(x.minutes)<=0);
    if(missing){showSection("deadlines");return}
    generatePlan();showSection("plan");
  };

  document.querySelectorAll("[data-page-focus]").forEach(b=>b.addEventListener("click",function(){
    if(typeof setFocus==="function"){setFocus(Number(this.dataset.pageFocus));if(typeof renderFocusPage==="function")renderFocusPage();arguments[0]?.stopImmediatePropagation()}
  },true));
  $("focusPageStart")?.addEventListener("click",e=>{if(typeof openFocusSoundSetup==="function"){openFocusSoundSetup()}e.stopImmediatePropagation()},true);
  $("focusPageReset")?.addEventListener("click",e=>{if(typeof resetFocus==="function")resetFocus();e.stopImmediatePropagation()},true);
  $("focusPagePrev")?.addEventListener("click",e=>{if(typeof focusTasks==="function"){const n=focusTasks().length;if(typeof focusTaskIndex!=="undefined")focusTaskIndex=n?((focusTaskIndex-1+n)%n):0;if(typeof renderFocusPage==="function")renderFocusPage()}e.stopImmediatePropagation()},true);
  $("focusPageNext")?.addEventListener("click",e=>{if(typeof focusTasks==="function"){const n=focusTasks().length;if(typeof focusTaskIndex!=="undefined")focusTaskIndex=n?((focusTaskIndex+1)%n):0;if(typeof renderFocusPage==="function")renderFocusPage()}e.stopImmediatePropagation()},true);
  document.querySelectorAll("[data-focus-sound]").forEach(b=>b.addEventListener("click",function(e){if(typeof state!=="undefined"){state.focusSound=this.dataset.focusSound;if(typeof saveState==="function")saveState();$("focusSoundStatus")&&($("focusSoundStatus").textContent=this.dataset.focusSound==="silence"?"SILENT":"SELECTED")}e.stopImmediatePropagation()},true));

  function workloadMinutes(){
    const n=Number($("deadlineMinutes")?.value);
    if(!Number.isFinite(n)||n<=0)return 0;
    return $("deadlineUnit")?.value==="hours"?Math.round(n*60):Math.round(n);
  }
  window.editDeadline=function(i){
    const x=state.deadlines?.[i];if(!x)return;
    $("deadlineSubject").value=x.subject||"";
    $("deadlineTitle").value=x.title||"";
    $("deadlineDate").value=x.due||"";
    if($("deadlineTime"))$("deadlineTime").value=x.dueTime||"";
    const m=Number(x.minutes)||0;
    if($("deadlineUnit"))$("deadlineUnit").value=m>=60&&m%60===0?"hours":"minutes";
    if($("deadlineMinutes"))$("deadlineMinutes").value=m>=60&&m%60===0?m/60:m;
    if($("deadlinePriority"))$("deadlinePriority").value=x.priority||"medium";
    const add=$("addDeadline");if(add){add.dataset.editIndex=String(i);add.textContent="SAVE DEADLINE CHANGES"}
    $("deadlineSubject")?.focus();
  };
  const addDeadline=$("addDeadline");
  if(addDeadline)addDeadline.onclick=function(){
    const subject=$("deadlineSubject")?.value.trim(),title=$("deadlineTitle")?.value.trim(),due=$("deadlineDate")?.value;
    const minutes=workloadMinutes(),dueTime=$("deadlineTime")?.value||"",priority=$("deadlinePriority")?.value||"medium";
    if(!subject||!title||!due||minutes<15){alert("Add the subject, deadline date, and a time required of at least 15 minutes.");return}
    const item={subject,title,due,dueTime,minutes,priority};
    const idx=addDeadline.dataset.editIndex;
    if(idx!==undefined){state.deadlines[Number(idx)]=item;delete addDeadline.dataset.editIndex;addDeadline.textContent="ADD DEADLINE"}else state.deadlines.push(item);
    ["deadlineSubject","deadlineTitle","deadlineDate","deadlineTime","deadlineMinutes"].forEach(id=>{if($(id))$(id).value=""});
    if($("deadlineUnit"))$("deadlineUnit").value="minutes";
    saveState();generatePlan();renderPlanner();
  };

  function bindHoliday(modeId,startId,endId,scope){
    const mode=$(modeId),start=$(startId),end=$(endId);if(!mode||!start||!end)return ()=>{};
    function sync(){const single=mode.value==="single";end.hidden=single;end.classList.toggle("is-single",single);end.required=!single}
    mode.addEventListener("change",sync);sync();
    return function(){
      const a=start.value,b=mode.value==="single"?start.value:end.value;
      if(!a||!b||b<a){alert(mode.value==="single"?"Choose the day off.":"Choose a valid FROM and TO date.");return}
      state.vacations.push({start:a,end:b,scope});saveState();generatePlan();renderPlanner();renderHolidayLists();start.value="";if(mode.value==="range")end.value="";
    };
  }
  const holidayFns=[["schoolHolidayMode","schoolHolidayStart","schoolHolidayEnd","school"],["tuitionHolidayMode","tuitionHolidayStart","tuitionHolidayEnd","tuition"],["personalHolidayMode","vacStart2","vacEnd2","personal"]];
  const handlers={};
  holidayFns.forEach(x=>{handlers[x[0]]=bindHoliday(x[0],x[1],x[2],x[3]);});
  $("addSchoolHoliday")&&($("addSchoolHoliday").onclick=()=>handlers.schoolHolidayMode?.());
  $("addTuitionHoliday")&&($("addTuitionHoliday").onclick=()=>handlers.tuitionHolidayMode?.());
  $("addPersonalHoliday")&&($("addPersonalHoliday").onclick=()=>handlers.personalHolidayMode?.());
  $("addExtraHoliday")&&($("addExtraHoliday").onclick=()=>{
    const f=bindHoliday("extraHolidayMode","extraHolidayStart","extraHolidayEnd",$("extraHolidayScope")?.value||"other");f();
  });

  function wireExamFiles(id,nameId){
    const input=$(id),name=$(nameId);if(!input)return;
    input.addEventListener("change",function(){
      const files=[...this.files];
      if(files.length>20){alert("You can select up to 20 files here.");this.value="";if(name)name.textContent="Not uploaded";return}
      if(name)name.textContent=files.length?files.length+" file"+(files.length===1?"":"s")+" selected":"Not uploaded";
      const status=$("examFileStatus");if(status)status.textContent=files.length?files.length+" file"+(files.length===1?"":"s")+" selected":"No files selected";
    },true);
  }
  wireExamFiles("examTimetableFile","examTimetableName");wireExamFiles("examSyllabusFile","examSyllabusName");

  const build=$("buildExamSeason");
  if(build)build.addEventListener("click",function(){
    if(typeof state==="undefined")return;
    state.examMeta=state.examMeta||{};
    state.examMeta.timetableFiles=[...( $("examTimetableFile")?.files||[] )].slice(0,20).map(f=>f.name);
    state.examMeta.syllabusFiles=[...( $("examSyllabusFile")?.files||[] )].slice(0,20).map(f=>f.name);
    saveState();
  },true);

  document.querySelectorAll(".scout-label").forEach(x=>x.textContent="Add with Your Academic Weapon");
  $("scheduleScoutInput")&&($("scheduleScoutInput").placeholder="Tell Your Academic Weapon: history every tuesday 2pm with Ms. Rao");

  const examStyle=document.createElement("style");
  examStyle.textContent=".exam-engine{padding:21px!important}.exam-engine .upload-grid{gap:12px!important}.exam-engine .manual-adjust{padding:15px!important}.exam-engine .exam-subject-rows{gap:9px!important}.exam-engine .exam-subject-row{padding:11px!important}";
  document.head.appendChild(examStyle);

  const sidebar=$("appSidebar");if(sidebar){sidebar.style.overflowY="auto";sidebar.style.overflowX="hidden";sidebar.style.paddingBottom="150px"}

  $("sendChat")?.addEventListener("click",function(e){if(typeof sendChat==="function")sendChat();e.stopImmediatePropagation()},true);
})();


(function(){
  const $=id=>document.getElementById(id);

  const saveSetup=$("saveSetup");
  if(saveSetup)saveSetup.type="button";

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

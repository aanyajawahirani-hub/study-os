
(function(){
  const $=id=>document.getElementById(id);

  const saveSetup=$("saveSetup");
  if(saveSetup)saveSetup.type="button";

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

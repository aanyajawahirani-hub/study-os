
(function(){
  const $=id=>document.getElementById(id);

  document.querySelectorAll(".scout-label").forEach(x=>x.textContent="Add with Your Academic Weapon");
  $("scheduleScoutInput")&&($("scheduleScoutInput").placeholder="Tell Your Academic Weapon: history every tuesday 2pm with Ms. Rao");

  const examStyle=document.createElement("style");
  examStyle.textContent=".exam-engine{padding:21px!important}.exam-engine .upload-grid{gap:12px!important}.exam-engine .manual-adjust{padding:15px!important}.exam-engine .exam-subject-rows{gap:9px!important}.exam-engine .exam-subject-row{padding:11px!important}";
  document.head.appendChild(examStyle);

  const sidebar=$("appSidebar");if(sidebar){sidebar.style.overflowY="auto";sidebar.style.overflowX="hidden";sidebar.style.paddingBottom="150px"}

})();

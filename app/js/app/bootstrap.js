(async function(){
  const accountData=await window.studyOSAccountDataReady;
  if(!accountData)throw new Error("StudyOS account data did not initialize.");
  settingsKey=window.studyOSAccountCacheKey+":settings";
  userSettings=window.studyOSInitialSettings||null;
  hydratePlannerState(window.studyOSInitialState);
  window.loadStudyOSAccountSubjects?.();
  if(window.studyOSNeedsInitialSync)saveState();
  updateClockAndGreeting();
  if("serviceWorker"in navigator)navigator.serviceWorker.register("/sw.js");
  document.body.dataset.section="today";document.body.dataset.page="today";
  $("sundayBlocked").checked=!!state.calendarRules.sundayBlocked;
  renderToday();renderPlanner();renderProgress();renderGeneratedPlan();
  renderReminderSection();renderFocusPage();renderFocusHistory();renderHolidayLists();
  syncFocus();syncPomodoro();syncReminders();
  const cookingStage=$("cookingStage"),workStack=$("workStack");
  if(cookingStage&&workStack&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
    cookingStage.addEventListener("pointermove",event=>{
      const rect=cookingStage.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width-.5,y=(event.clientY-rect.top)/rect.height-.5;
      workStack.style.transform="rotateX("+(10-y*12)+"deg) rotateY("+(-15+x*18)+"deg)";
    });
    cookingStage.addEventListener("pointerleave",()=>{workStack.style.transform=""});
  }
  document.querySelectorAll("[data-cooking-jump]").forEach(button=>button.addEventListener("click",()=>showSection(button.dataset.cookingJump)));
})();

(function(){
  const $=id=>document.getElementById(id),host=document.querySelector(".generated-panel");
  if(!host)return;
  let pending=$("studyos-pending-panel"),history=$("studyos-plan-history");
  if(!pending){pending=document.createElement("section");pending.id="studyos-pending-panel";pending.className="panel";pending.innerHTML='<div class="head"><b>UNFINISHED WORK</b><span id="pendingPlanCount">0 blocks</span></div><details class="plan-pending-disclosure" open><summary><span>REVIEW UNFINISHED WORK</span><small>Choose what to reschedule or keep pending</small></summary><div id="pendingPlanList"></div></details>';host.insertAdjacentElement("afterend",pending)}
  if(!history){history=document.createElement("section");history.id="studyos-plan-history";history.className="panel";history.innerHTML='<details class="plan-history-disclosure"><summary><span><b>COMPLETED HISTORY</b><small id="planHistoryCount">0 completed blocks</small></span><span class="pending-group-action">VIEW HISTORY</span></summary><div id="planHistoryList" class="plan-history-list"></div></details>';pending.insertAdjacentElement("afterend",history)}
  window.renderPlannerHistory=function(){
    const today=todayKey();
    const old=(state.plan||[]).filter(item=>item.date<today&&!state.done.includes(item.id)).sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start));
    const completed=(state.plan||[]).filter(item=>item.date<today&&state.done.includes(item.id)).sort((a,b)=>b.date.localeCompare(a.date)||a.start.localeCompare(b.start));
    const pl=$("pendingPlanList"),pc=$("pendingPlanCount");if(pc)pc.textContent=old.length+" unfinished block"+(old.length===1?"":"s");
    if(pl){
      const groups=new Map();old.forEach(item=>{const key=(item.subject||"")+"\\u0000"+(item.task||"");if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item)});
      pl.innerHTML=old.length?[...groups.entries()].map(([key,items])=>{
        const first=items[0],total=items.reduce((sum,item)=>sum+Number(item.duration||0),0);
        return '<details class="plan-pending-group"><summary><span><b>'+esc(first.subject)+' · '+esc(first.task)+'</b><small>'+items.length+' unfinished block'+(items.length===1?'':'s')+' · '+total+' min total</small></span><span class="pending-group-action">REVIEW</span></summary><div class="plan-pending-items">'+items.map(item=>{
          const reviewed=state.pendingReviewed.includes(item.id);
          return '<div class="plan-status-row"><div class="plan-status-main"><b>'+new Date(item.date+"T12:00:00Z").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"})+' · '+esc(item.start)+'</b><small>'+Number(item.duration||0)+' min · '+(reviewed?'Kept pending':'Pending')+'</small></div><div class="plan-status-actions"><button type="button" data-open-reschedule="'+esc(item.id)+'">RESCHEDULE</button><button type="button" data-keep-pending="'+esc(item.id)+'" '+(reviewed?'hidden':'')+'>KEEP PENDING</button><button type="button" data-review-pending="'+esc(item.id)+'" '+(reviewed?'':'hidden')+'>REVIEW AGAIN</button><div data-reschedule-controls="'+esc(item.id)+'" hidden><input type="date" min="'+today+'" value="'+today+'" aria-label="Choose a new date for '+esc(item.task)+'" data-pending-date="'+esc(item.id)+'"><button type="button" data-reschedule-plan="'+esc(item.id)+'">CONFIRM</button></div></div></div>';
        }).join("")+'</div></details>';
      }).join(""):'<div class="plan-status-empty">Nothing pending from previous days. Unfinished work stays here until you decide what to do.</div>';
    }
    const hl=$("planHistoryList"),hc=$("planHistoryCount");if(hc)hc.textContent=completed.length+" completed block"+(completed.length===1?"":"s");
    if(hl)hl.innerHTML=completed.length?completed.map(item=>'<div class="plan-status-row"><div class="plan-status-main"><b>'+esc(item.subject)+' · '+esc(item.task)+'</b><small>'+new Date(item.date+"T12:00:00Z").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"})+' · '+esc(item.start)+' · '+Number(item.duration||0)+' min · Completed</small></div></div>').join(""):'<div class="plan-status-empty">Completed blocks from previous days will be kept here.</div>';
    const summary=$("planSummary"),upcoming=(state.plan||[]).filter(item=>item.date>=today);if(summary)summary.textContent=upcoming.length+" upcoming blocks · "+old.length+" unfinished";
  };
  document.addEventListener("click",function(e){
    const open=e.target.closest("[data-open-reschedule]");
    if(open){
      const id=open.dataset.openReschedule,controls=document.querySelector('[data-reschedule-controls="'+CSS.escape(id)+'"]');
      if(controls)controls.hidden=false;open.hidden=true;return;
    }
    const keep=e.target.closest("[data-keep-pending]");
    if(keep){
      const id=keep.dataset.keepPending;
      state.pendingReviewed=[...new Set([...(state.pendingReviewed||[]),id])];
      saveState();window.renderPlannerHistory();return;
    }
    const review=e.target.closest("[data-review-pending]");
    if(review){
      const id=review.dataset.reviewPending;
      state.pendingReviewed=(state.pendingReviewed||[]).filter(value=>value!==id);
      saveState();window.renderPlannerHistory();return;
    }
    const confirm=e.target.closest("[data-reschedule-plan]");if(!confirm)return;
    const id=confirm.dataset.reschedulePlan,item=(state.plan||[]).find(value=>value.id===id);
    const input=document.querySelector('[data-pending-date="'+CSS.escape(id)+'"]'),date=input?.value||"";
    if(!item||!date||date<todayKey()){alert("Choose today or a future date.");return}
    const deadline=(state.deadlines||[]).find(value=>value.subject===item.subject&&value.title===item.task);
    if(deadline?.due&&date>deadline.due){alert("That date is after this task's deadline. Choose an earlier date.");return}
    const day=window.StudyOSSchedulingCore.dayOfWeek(date);
    if(isVacation(date)){alert("That date is marked as unavailable. Choose another date.");return}
    const start=mins(item.start),end=start+Number(item.duration||0);
    if(date===todayKey()){const now=zonedParts(),currentMinutes=Number(now.hour)*60+Number(now.minute)+1;if(start<currentMinutes){alert("That study time has already passed today. Choose a future date.");return}}
    const windows=studyWindowsForDay(day),insideWindow=windows.some(window=>start>=mins(window.start)&&end<=mins(window.end));
    if(!insideWindow){alert("That time is outside your saved study windows. Choose another date with an available window.");return}
    const blocked=protectedIntervals(date,day);
    if(blocked.some(interval=>start<interval.end&&end>interval.start)){alert("That time overlaps with a class or another commitment. Choose another date.");return}
    const otherBlocks=(state.plan||[]).filter(value=>value.id!==id&&value.date===date);
    const breakMinutes=typeof pomodoroBreakMinutes==="function"?pomodoroBreakMinutes():5;
    if(otherBlocks.some(value=>{
      const otherStart=mins(value.start),otherEnd=otherStart+Number(value.duration||0);
      return start<otherEnd+breakMinutes&&end+breakMinutes>otherStart;
    })){alert("Leave your Pomodoro break between study blocks. Choose another date.");return}
    if(!Number.isInteger(state.dailyStudyLimitMinutes)||state.dailyStudyLimitMinutes<15){alert("Set your maximum daily study capacity before rescheduling.");showSection("availability");return}
    const freeWindowMinutes=windows.reduce((sum,window)=>sum+freeSlices(mins(window.start),mins(window.end),blocked).reduce((minutes,slice)=>minutes+Math.max(0,slice[1]-slice[0]),0),0);
    const reserved=reservedMinutesForDay(date,day);
    const availableCapacity=Math.min(state.dailyStudyLimitMinutes,Math.max(0,freeWindowMinutes-reserved));
    const alreadyPlanned=otherBlocks.reduce((sum,value)=>sum+Number(value.duration||0),0);
    if(alreadyPlanned+Number(item.duration||0)>availableCapacity){alert("There isn't enough free study capacity within your daily limit on that date. Choose another date.");return}
    item.date=date;
    state.pendingReviewed=(state.pendingReviewed||[]).filter(value=>value!==id);
    saveState();window.renderGeneratedPlan();renderToday();renderFocusTasks();
    if(typeof renderFocusPage==="function")renderFocusPage();
  });
  window.renderPlannerHistory();
})();
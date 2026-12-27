
(function(){
  const $f=id=>document.getElementById(id);

  const saveSetup=$f("saveSetup"), setupModal=$f("setupModal");
  if(saveSetup)saveSetup.type="button";

  window.editDeadline=function(i){
    const x=state.deadlines?.[i]; if(!x)return;
    $f("deadlineSubject").value=x.subject||"";
    $f("deadlineTitle").value=x.title||"";
    $f("deadlineDate").value=x.due||"";
    if($f("deadlineTime"))$f("deadlineTime").value=x.dueTime||"";
    $f("deadlineMinutes").value=Number(x.minutes)||"";
    $f("deadlinePriority").value=x.priority||"medium";
    const add=$f("addDeadline");
    if(add){add.dataset.editIndex=String(i);add.textContent="SAVE DEADLINE CHANGES";}
    $f("deadlineSubject")?.focus();
  };

  const addDeadline=$f("addDeadline");
  if(addDeadline){
    addDeadline.onclick=function(){
      const subject=$f("deadlineSubject").value.trim(), title=$f("deadlineTitle").value.trim();
      const due=$f("deadlineDate").value, dueTime=$f("deadlineTime")?.value||"";
      const minutes=Number($f("deadlineMinutes").value), priority=$f("deadlinePriority").value;
      if(!subject||!title||!due||!Number.isFinite(minutes)||minutes<15){
        alert("Add the subject, deadline date, and approximate time required in minutes (15+). Deadline time is optional.");
        return;
      }
      const editIndex=addDeadline.dataset.editIndex;
      const item={subject,title,due,dueTime,minutes,priority};
      if(editIndex!==undefined){state.deadlines[Number(editIndex)]=item;delete addDeadline.dataset.editIndex;addDeadline.textContent="ADD DEADLINE";}
      else state.deadlines.push(item);
      ["deadlineSubject","deadlineTitle","deadlineDate","deadlineTime","deadlineMinutes"].forEach(id=>{const el=$f(id);if(el)el.value=""});
      $f("deadlineEstimate").textContent="Ask Academic Weapon if you want a rough estimate.";
      saveState();generatePlan();renderPlanner();
    };
  }

  let nativeTimeProxy=null,nativeTimeCallback=null;
  function ensureNativeTimeProxy(){
    if(nativeTimeProxy)return nativeTimeProxy;
    nativeTimeProxy=document.createElement("input");
    nativeTimeProxy.type="time";nativeTimeProxy.id="nativeTimeProxy";nativeTimeProxy.tabIndex=-1;
    nativeTimeProxy.style.cssText="position:fixed;left:-10000px;top:-10000px;width:1px;height:1px;opacity:0;pointer-events:none";
    document.body.appendChild(nativeTimeProxy);
    nativeTimeProxy.addEventListener("change",function(){const value=nativeTimeProxy.value;if(nativeTimeCallback)nativeTimeCallback(value);nativeTimeCallback=null});
    return nativeTimeProxy;
  }
  function openNativeTime(callback,current){
    const p=ensureNativeTimeProxy();p.value=current||"";nativeTimeCallback=callback;
    try{p.showPicker?.()}catch(_){p.focus();p.click()}
  }
  function prettyTime(v){
    if(!v)return "Select time";
    const [h,m]=v.split(":").map(Number);
    return new Intl.DateTimeFormat("en-US",{hour:"numeric",minute:"2-digit"}).format(new Date(2000,0,1,h,m));
  }
  document.addEventListener("click",function(e){
    const button=e.target.closest("#activityStartButton,#activityEndButton,[data-slot-time]");
    if(!button)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(button.id==="activityStartButton"){
      openNativeTime(v=>{$f("activityStart").value=v;$f("activityStartButton").textContent=prettyTime(v)},$f("activityStart").value);
    }else if(button.id==="activityEndButton"){
      openNativeTime(v=>{$f("activityEnd").value=v;$f("activityEndButton").textContent=prettyTime(v)},$f("activityEnd").value);
    }else{
      const i=Number(button.dataset.slotTime),part=button.dataset.slotPart;
      const current=(typeof slots!=="undefined"&&slots[i])?slots[i][part]:"";
      openNativeTime(v=>{if(typeof slots!=="undefined"&&slots[i]){slots[i][part]=v;if(typeof renderSlots==="function")renderSlots()}},current);
    }
  },true);

  const style=document.createElement("style");
  style.textContent=".exam-engine{padding:17px!important}.exam-guide-title{font-size:clamp(27px,3.2vw,42px)!important;margin:12px 0 8px!important}.exam-lede{margin-top:6px!important}.upload-grid{gap:10px!important}.upload-card{padding:14px!important}.manual-adjust{gap:8px!important;padding:13px!important}.exam-material-note{margin-top:12px!important;padding:11px!important}.exam-subject-rows{gap:8px!important;margin-top:12px!important}.exam-bulk{padding:12px!important;margin-top:12px!important}.exam-build-btn{margin-top:13px!important}.row-actions{display:flex;align-items:center;gap:8px}.edit-btn{border:1px solid var(--ink);background:transparent;color:var(--ink);padding:7px 9px;font-size:8px;font-weight:800;cursor:pointer}.edit-btn:hover{background:var(--surface2)}";
  document.head.appendChild(style);
})();

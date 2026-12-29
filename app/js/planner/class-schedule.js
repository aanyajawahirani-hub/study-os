
(function(){
  const $=id=>document.getElementById(id);
  const DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  const defaultSubjects=[
    ["ALL","all"],["English","english"],["Mathematics","mathematics"],["Science","science"],["SST","sst"],
    ["Chemistry","chemistry"],["Physics","physics"],["Biology","biology"],["History","history"],["Geography","geography"],["Hindi","hindi"],["Computer Science","computer-science"]
  ];
  let subjectList=defaultSubjects.slice();
  function loadAccountSubjects(){
    let saved=Array.isArray(state.customSubjects)?state.customSubjects:null;
    if(!saved||!saved.length){
      try{
        const legacyScoped=JSON.parse(localStorage.getItem((window.studyOSAccountCacheKey||"studyos-account-guest")+":subjects")||"null");
        if(Array.isArray(legacyScoped)&&legacyScoped.length){
          saved=legacyScoped.slice();
          state.customSubjects=saved.slice();
          saveState();
        }
      }catch(_){}
    }
    if(Array.isArray(saved)&&saved.length)subjectList=saved.slice();
    renderSubjects();
  }
  window.loadStudyOSAccountSubjects=loadAccountSubjects;
  let selectedSubject="";
  let selectedWhere="inperson";
  let selectedRange="none";
  let whenMode="once";
  let slots=[{days:[],start:"",end:""}];
  let pickerTarget=null;
  let pickerMode="hour";
  let pickerTime={hour:1,minute:30,ampm:"PM"};

  function openModal(){const m=$("classScheduleModal");if(!m)return;m.classList.add("open");m.setAttribute("aria-hidden","false");resetForm();setTimeout(()=>$("activityTitle")?.focus(),80)}
  function closeModal(){const m=$("classScheduleModal");m?.classList.remove("open");m?.setAttribute("aria-hidden","true");$("timePickerBackdrop")?.classList.remove("open")}
  function resetForm(){
    $("activityTitle").value="";$("activityTeacher").value="";$("activitySubject").value="";selectedSubject="";$("activitySubjectTrigger").textContent="Select Subject";
    $("activityOnceDate").value="";$("activityStart").value="";$("activityEnd").value="";$("activityStartButton").textContent="Select time";$("activityEndButton").textContent="Select time";
    $("activityFrom").value="";$("activityTo").value="";$("activityLocation").value="";$("activityMeetingLink").value="";
    selectedWhere="inperson";selectedRange="none";whenMode="once";slots=[{days:[],start:"",end:""}];
    document.querySelectorAll("[data-class-when]").forEach(b=>b.classList.toggle("active",b.dataset.classWhen==="once"));
    document.querySelectorAll("[data-class-range]").forEach(b=>b.classList.toggle("active",b.dataset.classRange==="none"));
    document.querySelectorAll("[data-class-where]").forEach(b=>b.classList.toggle("active",b.dataset.classWhere==="inperson"));
    $("repeatingScheduleFields").hidden=true;$("onceScheduleFields").hidden=false;$("classRangePanel").classList.remove("open");
    renderSlots();renderSubjects();
  }
  function renderSubjects(){
    const menu=$("activitySubjectMenu");if(!menu)return;
    menu.innerHTML=subjectList.map(([label,value])=>'<button class="subject-option" type="button" data-subject="'+escAttr(value)+'"><span class="subject-dot"></span>'+esc(label)+'</button>').join("")+
      '<button class="subject-menu-footer" id="addNewSubject" type="button">＋ Add new subject</button>';
  }
  function esc(v){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));}
  function escAttr(v){return esc(v).replace(/"/g,"&quot;")}
  function renderSlots(){
    const box=$("timeSlots");if(!box)return;
    box.innerHTML=slots.map((slot,i)=>'<div class="sub-card time-slot-card" data-slot-index="'+i+'"><div class="slot-head"><span>TIME SLOT '+(i+1)+'</span>'+(slots.length>1?'<button class="remove-slot" data-remove-slot="'+i+'" type="button">REMOVE</button>':'')+'</div><label class="class-field-label">SELECT DAYS <em>*</em></label><div class="days-row">'+[1,2,3,4,5,6,0].map(d=>'<button class="day-chip '+(slot.days.includes(d)?"active":"")+'" data-slot-day="'+d+'" type="button">'+DAYS[d]+'</button>').join("")+'</div><div class="field-row"><div><label class="class-field-label">START</label><button class="class-input time-display" data-slot-time="'+i+'" data-slot-part="start" type="button">'+(slot.start?formatTime(slot.start):"Select time")+'</button></div><div><label class="class-field-label">END</label><button class="class-input time-display" data-slot-time="'+i+'" data-slot-part="end" type="button">'+(slot.end?formatTime(slot.end):"Select time")+'</button></div></div></div>').join("");
  }
  function formatTime(v){const [h,m]=v.split(":").map(Number);return new Intl.DateTimeFormat("en-US",{hour:"numeric",minute:"2-digit"}).format(new Date(2000,0,1,h,m))}
  function openTimePicker(target){
    pickerTarget=target;pickerMode="hour";
    const current=target?.value||"";
    if(current){const [h,m]=current.split(":").map(Number);pickerTime={hour:((h+11)%12)+1,minute:m,ampm:h>=12?"PM":"AM"}}
    else pickerTime={hour:1,minute:30,ampm:"PM"};
    $("pickerHour").textContent=pickerTime.hour;$("pickerMinute").textContent=String(pickerTime.minute).padStart(2,"0");
    $("pickerHour").classList.add("active");$("pickerMinute").classList.remove("active");
    $("timePickerBackdrop").classList.add("open");renderClock();
  }
  function closePicker(){$("timePickerBackdrop").classList.remove("open");pickerTarget=null}
  function renderClock(){
    const face=$("clockFace"),hand=$("clockHand");face.querySelectorAll(".clock-number").forEach(x=>x.remove());
    const isHour=pickerMode==="hour",count=isHour?12:12;
    for(let n=1;n<=count;n++){
      const val=isHour?n:n===12?0:(n*5)%60;
      const angle=(n%12)*30;
      const b=document.createElement("button");b.type="button";b.className="clock-number";b.textContent=isHour?n:String(val).padStart(2,"0");
      b.style.setProperty("--angle",angle+"deg");b.style.setProperty("--radius","42%");
      const selected=isHour?pickerTime.hour===n:pickerTime.minute===val;
      if(selected)b.classList.add("selected");
      b.onclick=()=>selectClockValue(val,n);
      face.appendChild(b);
    }
    const value=isHour?pickerTime.hour:Math.round(pickerTime.minute/5)%12;
    const deg=(value%12)*30;
    hand.style.transform="translate(-50%,-100%) rotate("+deg+"deg)";
    $("pickerAM").classList.toggle("active",pickerTime.ampm==="AM");$("pickerPM").classList.toggle("active",pickerTime.ampm==="PM");
  }
  function selectClockValue(val,n){
    if(pickerMode==="hour"){pickerTime.hour=n;pickerMode="minute";$("pickerHour").classList.remove("active");$("pickerMinute").classList.add("active")}
    else pickerTime.minute=val;
    $("pickerHour").textContent=pickerTime.hour;$("pickerMinute").textContent=String(pickerTime.minute).padStart(2,"0");renderClock();
  }
  function pickerTo24(){let h=pickerTime.hour%12;if(pickerTime.ampm==="PM")h+=12;return String(h).padStart(2,"0")+":"+String(pickerTime.minute).padStart(2,"0")}
  function savePickedTime(){
    const v=pickerTo24();if(!pickerTarget)return;
    if(pickerTarget.el)pickerTarget.el.value=v;
    if(pickerTarget.button)pickerTarget.button.textContent=formatTime(v);
    if(pickerTarget.slot!==undefined){slots[pickerTarget.slot][pickerTarget.part]=v;renderSlots()}
    closePicker();
  }
  $("pickerHour").onclick=()=>{pickerMode="hour";renderClock()};$("pickerMinute").onclick=()=>{pickerMode="minute";renderClock()};
  $("pickerAM").onclick=()=>{pickerTime.ampm="AM";renderClock()};$("pickerPM").onclick=()=>{pickerTime.ampm="PM";renderClock()};
  $("cancelTimePicker").onclick=closePicker;$("confirmTimePicker").onclick=savePickedTime;
  $("timePickerBackdrop").addEventListener("click",e=>{if(e.target.id==="timePickerBackdrop")closePicker()});
  $("activityStartButton").onclick=()=>openTimePicker({el:$("activityStart"),button:$("activityStartButton")});
  $("activityEndButton").onclick=()=>openTimePicker({el:$("activityEnd"),button:$("activityEndButton")});
  $("timeSlots").addEventListener("click",e=>{
    const day=e.target.closest("[data-slot-day]"),time=e.target.closest("[data-slot-time]"),remove=e.target.closest("[data-remove-slot]");
    if(day){const i=Number(day.closest("[data-slot-index]").dataset.slotIndex),d=Number(day.dataset.slotDay),arr=slots[i].days;slots[i].days=arr.includes(d)?arr.filter(x=>x!==d):[...arr,d];renderSlots()}
    if(time){openTimePicker({slot:Number(time.dataset.slotTime),part:time.dataset.slotPart})}
    if(remove){slots.splice(Number(remove.dataset.removeSlot),1);renderSlots()}
  });
  $("addTimeSlot").onclick=()=>{slots.push({days:[],start:"",end:""});renderSlots()};
  document.querySelectorAll("[data-class-when]").forEach(b=>b.onclick=()=>{
    whenMode=b.dataset.classWhen;document.querySelectorAll("[data-class-when]").forEach(x=>x.classList.toggle("active",x===b));
    $("onceScheduleFields").hidden=whenMode!=="once";$("repeatingScheduleFields").hidden=whenMode!=="repeating";renderSlots();
  });
  document.querySelectorAll("[data-class-range]").forEach(b=>b.onclick=()=>{
    selectedRange=b.dataset.classRange;document.querySelectorAll("[data-class-range]").forEach(x=>x.classList.toggle("active",x===b));$("classRangePanel").classList.toggle("open",selectedRange!=="none");
  });
  document.querySelectorAll("[data-class-where]").forEach(b=>b.onclick=()=>{
    selectedWhere=b.dataset.classWhere;document.querySelectorAll("[data-class-where]").forEach(x=>x.classList.toggle("active",x===b));$("whereOnlineField").classList.toggle("open",selectedWhere==="online");$("whereLocationField").style.display=selectedWhere==="online"?"none":"block";
  });
  $("activitySubjectTrigger").onclick=()=>{$("activitySubjectMenu").hidden=!$("activitySubjectMenu").hidden};
  $("activitySubjectMenu").addEventListener("click",e=>{
    const b=e.target.closest("[data-subject]");
    if(b){selectedSubject=b.dataset.subject;$("activitySubject").value=selectedSubject;$("activitySubjectTrigger").textContent=b.textContent.trim();$("activitySubjectMenu").hidden=true;return}
    if(e.target.closest("#addNewSubject")){const name=prompt("Subject name");if(name?.trim()){const n=name.trim();const value=n.toLowerCase().replace(/[^a-z0-9]+/g,"-");subjectList.push([n,value]);state.customSubjects=subjectList.slice();saveState();selectedSubject=value;$("activitySubject").value=value;$("activitySubjectTrigger").textContent=n;$("activitySubjectMenu").hidden=true;renderSubjects()}}
  });
  document.addEventListener("click",e=>{if(!e.target.closest(".subject-picker"))$("activitySubjectMenu")?.setAttribute("hidden","")});
  $("openAddClass")?.addEventListener("click",openModal);$("closeClassSchedule")?.addEventListener("click",closeModal);$("cancelClassSchedule")?.addEventListener("click",closeModal);
  function parseScout(text){
    const t=text.toLowerCase();const title=(text.match(/^(.*?)\s+(?:every|on|at)\b/i)||[])[1]?.trim()||"";
    const time=(text.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i)||[]);const dayMap={sunday:0,monday:1,tuesday:2,wednesday:3,thursday:4,friday:5,saturday:6};
    const days=Object.keys(dayMap).filter(d=>t.includes(d)).map(d=>dayMap[d]);
    if(title)$("activityTitle").value=title;
    const found=subjectList.find(([n])=>title.toLowerCase().includes(n.toLowerCase()));if(found){selectedSubject=found[1];$("activitySubject").value=found[1];$("activitySubjectTrigger").textContent=found[0]}
    if(days.length){whenMode="repeating";document.querySelector('[data-class-when="repeating"]').click();slots[0].days=days}
    if(time[1]&&days.length){
      const h=Number(time[1]),m=Number(time[2]||0),ampm=(time[3]||"").toUpperCase();
      if(!ampm){slots[0].start="";slots[0].end="";alert("I found a time without AM/PM. Please choose the correct start time and end time manually.");}
      else if(h<1||h>12||m>59){slots[0].start="";slots[0].end="";alert("That time looks invalid. Please enter a valid time manually.");}
      else{slots[0].start=String((h%12)+(ampm==="PM"?12:0)).padStart(2,"0")+":"+String(m).padStart(2,"0");slots[0].end="";}
    }
    renderSlots();
  }
  $("scheduleScoutSend")?.addEventListener("click",()=>parseScout($("scheduleScoutInput").value.trim()));
  $("scheduleScoutInput")?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();parseScout(e.currentTarget.value.trim())}});
  $("addActivity").onclick=function(){
    const title=$("activityTitle").value.trim(),subject=$("activitySubject").value.trim(),teacher=$("activityTeacher").value.trim(),location=$("activityLocation").value.trim(),meetingLink=$("activityMeetingLink").value.trim();
    if(!title||!subject)return alert("Add the class name and choose a subject.");
    let from="",to="",day=null,start="",end="";
    let activeSlots=[];
    if(whenMode==="once"){
      const date=$("activityOnceDate").value;if(!date)return alert("Choose a date.");
      start=$("activityStart").value;end=$("activityEnd").value;
      if(!start||!end||mins(end)<=mins(start))return alert("Choose valid start and end times.");
      if(selectedRange==="manual"){
        from=$("activityFrom").value;to=$("activityTo").value;
        if(!from||!to||to<from)return alert("Choose a valid manual date range.");
      }else if(selectedRange==="term"){
        from=date;to=addDays(date,120);
      }else{
        from=date;to=date;
      }
    }else{
      activeSlots=slots.filter(s=>s.days.length&&s.start&&s.end&&mins(s.end)>mins(s.start));
      if(!activeSlots.length)return alert("Add at least one complete repeating time slot.");
      day=activeSlots[0].days[0];start=activeSlots[0].start;end=activeSlots[0].end;
      if(selectedRange==="term"){from=todayKey();to=addDays(from,120)}
      else if(selectedRange==="manual"){from=$("activityFrom").value;to=$("activityTo").value;if(!from||!to||to<from)return alert("Choose a valid manual date range.")}
      else{from=todayKey();to="9999-12-31"}
    }
    const item={title,subject,teacher,scope:title.toLowerCase().includes("school")?"school":"tuition",from,to,day,start,end,mode:"exact",location,meetingLink,repeat:whenMode==="repeating",range:selectedRange,slots:whenMode==="repeating"?activeSlots:[]};
    state.activities.push(item);saveState();generatePlan();renderPlanner();closeModal();
  };
  
  renderSlots();renderSubjects();
})();

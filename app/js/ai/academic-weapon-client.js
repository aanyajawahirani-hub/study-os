async function estimateDeadlineWithAI(deadline){
  try{
    const r=await fetch("/api/ai",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({message:"Estimate the approximate study minutes for this deadline. Do not create or change anything else. Deadline: "+JSON.stringify(deadline),context:{deadlines:[deadline]},mode:"estimate_deadline"})});
    const data=await r.json();const estimate=Number(data.estimateMinutes||data.actions?.[0]?.minutes||0);
    if(estimate>0){deadline.minutes=Math.min(2000,Math.round(estimate/15)*15);saveState();renderPlanner();generatePlan();$("deadlineEstimate")&&($("deadlineEstimate").textContent=deadline.minutes+" min estimated by AI");}
  }catch(e){$("deadlineEstimate")&&($("deadlineEstimate").textContent="Estimate will be refined by StudyOS as you work.");}
}
function addMessage(role,text){const c=$("chat"),d=document.createElement("div");d.className="message "+role;d.textContent=text;c.appendChild(d);c.scrollTop=c.scrollHeight}
async function sendChat(extra){
  const input=$("chatInput"),msg=(extra||input.value).trim();if(!msg&&!pendingAttachment)return;
  if(!extra)input.value="";addMessage("user",msg||"I uploaded my schedule.");
  const payload={message:msg,context:{deadlines:state.deadlines,availability:state.availability,activities:state.activities,extras:state.extras,vacations:state.vacations,exams:state.exams},attachment:pendingAttachment||null};
  pendingAttachment=null;$("fileStatus").textContent="Nothing attached";
  try{
    const r=await fetch("/api/ai",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
    const data=await r.json();
    if(!r.ok)throw new Error(data.error||"AI request failed");
    applyActions(data.actions||[]);
    addMessage("assistant",data.reply||"Done. I updated your planner.");
    generatePlan();renderPlanner();
  }catch(e){addMessage("assistant","I could not reach the planner AI right now. You can still add deadlines and study windows manually, and StudyOS will generate the plan locally.");}
}
function applyActions(actions){
  actions.forEach(a=>{
    if(a.type==="add_deadline"&&a.subject&&a.title&&a.due)state.deadlines.push({subject:a.subject.slice(0,80),title:a.title.slice(0,120),due:a.due,dueTime:a.dueTime||"",minutes:Number(a.minutes)>0?Math.min(2000,Number(a.minutes)):null,priority:["high","medium","low"].includes(a.priority)?a.priority:"medium"});
    if(a.type==="update_deadline"&&a.match){const x=state.deadlines.find(x=>(x.subject+" "+x.title).toLowerCase().includes(String(a.match).toLowerCase()));if(x){if(a.subject)x.subject=String(a.subject).slice(0,80);if(a.title)x.title=String(a.title).slice(0,120);if(a.due)x.due=a.due;if(a.minutes!==undefined)x.minutes=Number(a.minutes)>0?Math.min(2000,Number(a.minutes)):null;if(a.priority)x.priority=["high","medium","low"].includes(a.priority)?a.priority:x.priority;}}
    if(a.type==="remove_deadline"&&a.match)state.deadlines=state.deadlines.filter(x=>!(x.subject+" "+x.title).toLowerCase().includes(String(a.match).toLowerCase()));
    if(a.type==="set_availability"&&a.day!==undefined&&a.start&&a.end){state.availability=state.availability.filter(x=>!(Number(x.day)===Number(a.day)&&x.start===a.start&&x.end===a.end));state.availability.push({day:Number(a.day),start:a.start,end:a.end})}
    if(a.type==="remove_availability"&&a.day!==undefined)state.availability=state.availability.filter(x=>Number(x.day)!==Number(a.day));
    if(a.type==="set_vacation"&&a.start&&a.end)state.vacations.push({start:a.start,end:a.end,scope:a.scope||"personal"});
    if(a.type==="remove_vacation"&&a.match)state.vacations=state.vacations.filter(x=>!(x.start+" "+x.end+" "+x.scope).toLowerCase().includes(String(a.match).toLowerCase()));
    if(a.type==="add_activity"&&a.title&&a.date&&a.start&&a.end)state.activities.push({title:String(a.title).slice(0,100),scope:a.scope||"other",date:a.date,start:a.start,end:a.end,location:String(a.location||"").slice(0,120)});
    if(a.type==="remove_activity"&&a.match)state.activities=state.activities.filter(x=>!(x.title+" "+x.date).toLowerCase().includes(String(a.match).toLowerCase()));
    if(a.type==="add_extra"&&a.title&&a.start&&a.end&&a.day!==undefined)state.extras.push({title:String(a.title).slice(0,100),scope:a.scope||"other",day:Number(a.day),start:a.start,end:a.end,note:String(a.note||"").slice(0,120)});
    if(a.type==="remove_extra"&&a.match)state.extras=state.extras.filter(x=>!(x.title+" "+x.day).toLowerCase().includes(String(a.match).toLowerCase()));
    if(a.type==="set_calendar_rule"&&a.sundayBlocked!==undefined){state.calendarRules.sundayBlocked=!!a.sundayBlocked}
    if(a.type==="add_exam"&&a.subject&&a.date)state.exams.push({subject:String(a.subject).slice(0,80),date:a.date,syllabusHours:Math.max(0,Number(a.syllabusHours)||0),pyqCount:Math.max(0,Number(a.pyqCount)||0),pyqMinutes:Math.max(15,Number(a.pyqMinutes)||60),sampleCount:Math.max(0,Number(a.sampleCount)||0),sampleMinutes:Math.max(30,Number(a.sampleMinutes)||120),errorMinutes:Math.max(15,Number(a.errorMinutes)||45),finalDays:Math.max(0,Number(a.finalDays)||0),finalMinutes:Math.max(15,Number(a.finalMinutes)||60)});
    if(a.type==="update_exam"&&a.match){const x=state.exams.find(x=>(x.subject+" "+x.date).toLowerCase().includes(String(a.match).toLowerCase()));if(x){if(a.subject)x.subject=String(a.subject).slice(0,80);if(a.date)x.date=a.date;if(a.pyqCount!==undefined)x.pyqCount=Math.max(0,Number(a.pyqCount)||0);if(a.sampleCount!==undefined)x.sampleCount=Math.max(0,Number(a.sampleCount)||0);if(a.finalDays!==undefined)x.finalDays=Math.max(0,Number(a.finalDays)||0);}}
    if(a.type==="remove_exam"&&a.match)state.exams=state.exams.filter(x=>!(x.subject+" "+x.date).toLowerCase().includes(String(a.match).toLowerCase()));
    if(a.type==="clear_plan")state.plan=[];
    if(a.type==="clear_vacations")state.vacations=[];
  });saveState();
}
let pendingAttachment=null;
$("scheduleFile")?.addEventListener("change",async e=>{
  const f=e.target.files[0];if(!f)return;
  if(f.size>6500000){$("fileStatus").textContent="File too large";return}
  $("fileStatus").textContent=f.name;
  if(f.type.startsWith("image/")){const r=new FileReader();r.onload=()=>{pendingAttachment={type:"image",mime:f.type,data:r.result};};r.readAsDataURL(f)}
  else {const text=await f.text();pendingAttachment={type:"text",mime:"text/plain",data:text.slice(0,50000)}}
});
$("sendChat").onclick=()=>sendChat();
$("chatInput")?.addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.metaKey||e.ctrlKey)){e.preventDefault();sendChat()}});
$("addDeadline").onclick=()=>{const subject=$("deadlineSubject").value.trim(),title=$("deadlineTitle").value.trim(),due=$("deadlineDate").value,dueTime=$("deadlineTime")?.value||"",minutes=Number($("deadlineMinutes").value),priority=$("deadlinePriority").value;if(!subject||!title||!due||!Number.isFinite(minutes)||minutes<15)return alert("Add the subject, deadline date, and approximate time required (15+ minutes). Deadline time is optional.");state.deadlines.push({subject,title,due,dueTime,minutes,priority});["deadlineSubject","deadlineTitle","deadlineDate","deadlineTime","deadlineMinutes"].forEach(id=>{const el=$(id);if(el)el.value=""});$("deadlineEstimate").textContent="Ask Academic Weapon if you want a rough estimate.";saveState();generatePlan();renderPlanner()};
$("addAvailability2").onclick=()=>{const day=Number($("availDay2").value),start=$("availStart2").value,end=$("availEnd2").value;if(!start||!end||mins(end)<=mins(start))return alert("Choose a valid study window.");state.availability.push({day,start,end});saveState();generatePlan();renderPlanner()};
$("addExtra").onclick=()=>{const title=$("extraTitle").value.trim(),scope=$("extraScope").value,from=$("extraFrom").value,to=$("extraTo").value,day=Number($("extraDay").value),start=$("extraStart").value,end=$("extraEnd").value,hours=Number($("extraHours").value),note=$("extraNote").value.trim(),mode=document.querySelector("[data-extra-time].active")?.dataset.extraTime||"exact";if(!title||!from||!to||to<from)return alert("Add the commitment and a valid FROM / TO date.");if(mode==="exact"&&(!start||!end||mins(end)<=mins(start)))return alert("Choose a valid exact start and end time.");if(mode==="hours"&&(!Number.isFinite(hours)||hours<=0))return alert("Add the hours you need to dedicate per active day.");state.extras.push({title,scope,from,to,day,start:mode==="exact"?start:"",end:mode==="exact"?end:"",hours:mode==="hours"?hours:0,mode,note});saveState();generatePlan();renderPlanner();["extraTitle","extraFrom","extraTo","extraStart","extraEnd","extraHours","extraNote"].forEach(id=>{const el=$(id);if(el)el.value=""})};
$("prepareExamSubjects").onclick=prepareExamSubjects;
$("applyBulkExamPractice").onclick=()=>{document.querySelectorAll(".exam-subject-row").forEach(row=>{const p=row.querySelector(".exam-pyq"),s=row.querySelector(".exam-sample");if($("bulkPyqCount").value!=="")p.value=$("bulkPyqCount").value;if($("bulkSampleCount").value!=="")s.value=$("bulkSampleCount").value})};
$("buildExamSeason").onclick=buildExamSeason;
$("examTimetableFile").onchange=e=>{$("examTimetableName").textContent=e.target.files[0]?.name||"Not uploaded";$("examFileStatus").textContent=(e.target.files[0]?.name||"Timetable not uploaded")+" · add/adjust subjects manually below."};
$("examSyllabusFile").onchange=e=>{$("examSyllabusName").textContent=e.target.files[0]?.name||"Not uploaded";$("examFileStatus").textContent=(e.target.files[0]?.name||"Syllabus not uploaded")+" · add/adjust subjects manually below."};
function prepareExamSubjects(){
  const n=Math.max(1,Math.min(30,Number($("examSubjectCount").value)||0));if(!n)return alert("Add the number of subjects first.");
  const box=$("examSubjectRows");box.innerHTML="";
  for(let i=0;i<n;i++){const row=document.createElement("div");row.className="exam-subject-row";row.innerHTML='<input class="subject-name" placeholder="Subject '+(i+1)+'"><label class="field-stack"><span>EXAM DATE</span><input class="exam-date" type="date"></label><label class="field-stack"><span>SYLLABUS HOURS</span><input class="exam-syllabus-hours" type="number" min="0" step="0.25" placeholder="e.g. 8"></label><label class="field-stack"><span>PYQs</span><input class="exam-pyq" type="number" min="0" placeholder="Count"></label><label class="field-stack"><span>SAMPLE PAPERS</span><input class="exam-sample" type="number" min="0" placeholder="Count"></label><label class="field-stack"><span>FINAL REVISION DAYS</span><input class="exam-final-days" type="number" min="0" max="7" value="2"></label>';box.appendChild(row)}
  $("examBulkPractice").hidden=false;
}
function buildExamSeason(){
  const rows=[...document.querySelectorAll(".exam-subject-row")].map(r=>({subject:r.querySelector(".subject-name").value.trim(),date:r.querySelector(".exam-date").value,syllabusHours:Number(r.querySelector(".exam-syllabus-hours")?.value)||0,pyqCount:Number(r.querySelector(".exam-pyq").value)||0,sampleCount:Number(r.querySelector(".exam-sample").value)||0,finalDays:Number(r.querySelector(".exam-final-days").value)||0})).filter(x=>x.subject&&x.date);
  if(!rows.length)return alert("Add at least one subject and exam date.");
  state.examMeta={standard:$("examStandard").value,board:$("examBoard").value,subjectCount:rows.length,timetable:$("examTimetableFile").files[0]?.name||"",syllabus:$("examSyllabusFile").files[0]?.name||""};
  state.exams=rows.map(x=>({subject:x.subject,date:x.date,syllabusHours:x.syllabusHours,pyqCount:x.pyqCount,pyqMinutes:60,sampleCount:x.sampleCount,sampleMinutes:120,errorMinutes:45,finalDays:x.finalDays,finalMinutes:60}));
  saveState();generatePlan();renderPlanner();
}
function addHoliday(startId,endId,scope,listId){const start=$(startId).value,end=$(endId).value;if(!start||!end||end<start)return alert("Choose valid dates.");state.vacations.push({start,end,scope});saveState();generatePlan();renderPlanner();renderHolidayLists()}
$("addSchoolHoliday").onclick=()=>addHoliday("schoolHolidayStart","schoolHolidayEnd","school","schoolHolidayList");
$("addTuitionHoliday").onclick=()=>addHoliday("tuitionHolidayStart","tuitionHolidayEnd","tuition","tuitionHolidayList");
$("addExtraHoliday").onclick=()=>addHoliday("extraHolidayStart","extraHolidayEnd",$("extraHolidayScope").value,"extraHolidayList");
$("addPersonalHoliday").onclick=()=>addHoliday("vacStart2","vacEnd2","personal","personalHolidayList");
$("sundayBlocked").onchange=()=>{state.calendarRules.sundayBlocked=$("sundayBlocked").checked;saveState();generatePlan();renderPlanner()};
function renderHolidayLists(){[["school","schoolHolidayList"],["tuition","tuitionHolidayList"],["club","extraHolidayList"],["sport","extraHolidayList"],["robotics","extraHolidayList"],["competition","extraHolidayList"],["other","extraHolidayList"],["personal","personalHolidayList"]].forEach(([scope,id])=>{const el=$(id);if(!el)return;const rows=state.vacations.filter(v=>v.scope===scope);el.innerHTML=rows.map(v=>'<div class="data-row"><div><b>'+esc(v.start)+' → '+esc(v.end)+'</b><small>'+esc(v.scope)+'</small></div></div>').join("")||'<div class="insight">Nothing marked yet.</div>'})}

$("generatePlan").onclick=generatePlan;

function renderReminderSection(){const target=$("reminderSectionSlots");target.innerHTML=times.length?times.map((t,i)=>'<label class="slot"><input type="time" value="'+t+'" onchange="saveTime('+i+',this.value)"><span>Reminder '+(i+1)+'</span></label>').join(""):'<div class="insight">No reminder slots yet.</div>'}
function saveTime(i,v){times[i]=v;state.times=times;saveState();syncReminders()}
async function syncReminders(){try{const authHeaders=await studyOSApiHeaders();await fetch("/api/reminders",{method:"POST",headers:{...authHeaders,"content-type":"application/json"},body:JSON.stringify({times,labels:state.plan.map(x=>x.subject+" · "+x.task),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||"Asia/Kolkata"})})}catch(e){console.warn("StudyOS reminders could not be synced:",e)}}
function renderProgress(){const el=$("progressStats"),sessions=Number(localStorage.getItem("studyos-focus-count")||0);el.innerHTML='<div class="insight"><b>'+state.done.length+'</b><br>blocks completed</div><div class="insight"><b>'+sessions+'</b><br>focus sessions</div><div class="insight"><b>'+times.length+'</b><br>reminder slots</div>'}
async function estimateDeadlineWithAI(deadline){
  const status=$("deadlineEstimate");
  if(status)status.textContent="Thinking · rough estimate only…";
  try{
    const headers=await window.studyOSApiHeaders();
    const context={deadlines:state.deadlines,availability:state.availability,activities:state.activities,extras:state.extras,vacations:state.vacations,exams:state.exams,calendarRules:state.calendarRules,timezone:userSettings?.timezone||"Asia/Kolkata"};
    const response=await fetch("/api/ai",{method:"POST",headers:{...headers,"content-type":"application/json"},body:JSON.stringify({message:"Estimate only the total study workload in minutes. Do not change planner data. Task: "+JSON.stringify(deadline),context,mode:"estimate_deadline"})});
    const data=await response.json();if(!response.ok)throw new Error(data.error||"Estimate request failed");
    const minutes=Number(data.estimateMinutes);
    if(!Number.isFinite(minutes)||minutes<15||minutes>2000){if(status)status.textContent="AI did not return a usable estimate. Enter your own workload.";return null}
    const suggestion=Math.max(15,Math.min(2000,Math.round(minutes/15)*15));
    if(status)status.innerHTML="ROUGH AI SUGGESTION · "+suggestion+" MIN <button type=\"button\" class=\"btn use-ai-estimate\" id=\"useDeadlineEstimate\">USE THIS</button>";
    $("useDeadlineEstimate")?.addEventListener("click",()=>{
      const field=$("deadlineMinutes");if(field)field.value=$("deadlineUnit")?.value==="hours"?(suggestion/60).toFixed(2):String(suggestion);
      if(status)status.textContent="AI suggestion placed in the required field. You can edit it.";
    },{once:true});
    return suggestion;
  }catch(error){if(status)status.textContent="AI unavailable. Enter your own approximate time. StudyOS will not guess.";return null}
}
function addMessage(role,text){const c=$("chat"),d=document.createElement("div");d.className="message "+role;d.textContent=text;c.appendChild(d);c.scrollTop=c.scrollHeight}
async function sendChat(extra){
  const input=$("chatInput"),msg=(extra||input.value).trim();if(!msg&&!pendingAttachment)return;
  if(!extra)input.value="";addMessage("user",msg||"I uploaded my schedule.");
  const payload={message:msg,context:{deadlines:state.deadlines,availability:state.availability,activities:state.activities,extras:state.extras,vacations:state.vacations,exams:state.exams,calendarRules:state.calendarRules,dailyStudyLimitMinutes:state.dailyStudyLimitMinutes,timezone:userSettings?.timezone||"Asia/Kolkata"},attachment:pendingAttachment||null};
  pendingAttachment=null;$("fileStatus").textContent="Nothing attached";
  try{
    const headers=await window.studyOSApiHeaders();
    const r=await fetch("/api/ai",{method:"POST",headers:{...headers,"content-type":"application/json"},body:JSON.stringify(payload)});
    const data=await r.json();
    if(!r.ok)throw new Error(data.error||"AI request failed");
    const actions=Array.isArray(data.actions)?data.actions:[];
    if(actions.length){
      applyActions(actions);
      if(actions.some(action=>action.type==="clear_plan")){
        renderToday();renderGeneratedPlan();
      }else generatePlan();
      renderPlanner();
    }
    addMessage("assistant",data.reply||"Done.");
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
    if(a.type==="remove_activity"&&a.match)state.activities=state.activities.filter(x=>!(x.title+" "+(x.date||"")+" "+(x.from||"")+" "+(x.to||"")).toLowerCase().includes(String(a.match).toLowerCase()));
    if(a.type==="add_extra"&&a.title&&a.start&&a.end&&a.day!==undefined)state.extras.push({title:String(a.title).slice(0,100),scope:a.scope||"other",day:Number(a.day),start:a.start,end:a.end,from:a.from||todayKey(),to:a.to||"9999-12-31",mode:"exact",hours:0,note:String(a.note||"").slice(0,120)});
    if(a.type==="remove_extra"&&a.match)state.extras=state.extras.filter(x=>!(x.title+" "+x.day).toLowerCase().includes(String(a.match).toLowerCase()));
    if(a.type==="set_calendar_rule"&&a.sundayBlocked!==undefined){state.calendarRules.sundayBlocked=!!a.sundayBlocked}
    if(a.type==="add_exam"&&a.subject&&a.date)state.exams.push({subject:String(a.subject).slice(0,80),date:a.date,syllabusHours:Math.max(0,Number(a.syllabusHours)||0),pyqCount:Math.max(0,Number(a.pyqCount)||0),pyqMinutes:Math.max(15,Number(a.pyqMinutes)||60),sampleCount:Math.max(0,Number(a.sampleCount)||0),sampleMinutes:Math.max(30,Number(a.sampleMinutes)||120),errorMinutes:Math.max(15,Number(a.errorMinutes)||45),finalDays:Math.max(0,Number(a.finalDays)||0),finalMinutes:Math.max(15,Number(a.finalMinutes)||60)});
    if(a.type==="update_exam"&&a.match){const x=state.exams.find(x=>(x.subject+" "+x.date).toLowerCase().includes(String(a.match).toLowerCase()));if(x){if(a.subject)x.subject=String(a.subject).slice(0,80);if(a.date)x.date=a.date;for(const key of ["syllabusHours","pyqCount","pyqMinutes","sampleCount","sampleMinutes","errorMinutes","finalDays","finalMinutes"]){if(a[key]!==undefined)x[key]=Number(a[key]);}}}
    if(a.type==="remove_exam"&&a.match)state.exams=state.exams.filter(x=>!(x.subject+" "+x.date).toLowerCase().includes(String(a.match).toLowerCase()));
    if(a.type==="clear_plan"){state.plan=[];state.done=[];state.pendingReviewed=[];}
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

$("prepareExamSubjects").onclick=prepareExamSubjects;
$("applyBulkExamPractice").onclick=()=>{document.querySelectorAll(".exam-subject-row").forEach(row=>{const p=row.querySelector(".exam-pyq"),s=row.querySelector(".exam-sample");if($("bulkPyqCount").value!=="")p.value=$("bulkPyqCount").value;if($("bulkSampleCount").value!=="")s.value=$("bulkSampleCount").value})};
$("buildExamSeason").onclick=buildExamSeason;
$("examTimetableFile").onchange=e=>{$("examTimetableName").textContent=e.target.files[0]?.name||"Not uploaded";$("examFileStatus").textContent=(e.target.files[0]?.name||"Timetable not uploaded")+" · add/adjust subjects manually below."};
$("examSyllabusFile").onchange=e=>{$("examSyllabusName").textContent=e.target.files[0]?.name||"Not uploaded";$("examFileStatus").textContent=(e.target.files[0]?.name||"Syllabus not uploaded")+" · add/adjust subjects manually below."};
function prepareExamSubjects(){
  const standard=$("examStandard")?.value||"",board=$("examBoard")?.value||"",count=Number($("examSubjectCount")?.value);
  if(!standard)return alert("Choose your standard / class first.");
  if(!board)return alert("Choose your board of education first.");
  if(!Number.isInteger(count)||count<1)return alert("Add the number of subjects first.");
  const n=Math.min(30,count),box=$("examSubjectRows");box.innerHTML="";
  for(let i=0;i<n;i++){
    const row=document.createElement("div");row.className="exam-subject-row";
    row.innerHTML='<input class="subject-name" placeholder="Subject '+(i+1)+'"><label class="field-stack"><span>EXAM DATE</span><input class="exam-date" type="date"></label><label class="field-stack"><span>SYLLABUS HOURS</span><input class="exam-syllabus-hours" type="number" min="0" step="0.25" placeholder="e.g. 8"></label><label class="field-stack"><span>PYQs</span><input class="exam-pyq" type="number" min="0" placeholder="Count"></label><label class="field-stack"><span>SAMPLE PAPERS</span><input class="exam-sample" type="number" min="0" placeholder="Count"></label><label class="field-stack"><span>FINAL REVISION DAYS</span><input class="exam-final-days" type="number" min="0" max="7" value="2"></label>';
    box.appendChild(row);
  }
  $("examBulkPractice").hidden=false;
}
function buildExamSeason(){
  const rows=[...document.querySelectorAll(".exam-subject-row")].map(r=>({subject:r.querySelector(".subject-name").value.trim(),date:r.querySelector(".exam-date").value,syllabusHours:Number(r.querySelector(".exam-syllabus-hours")?.value)||0,pyqCount:Number(r.querySelector(".exam-pyq").value)||0,sampleCount:Number(r.querySelector(".exam-sample").value)||0,finalDays:Number(r.querySelector(".exam-final-days").value)||0})).filter(x=>x.subject&&x.date);
  if(!rows.length)return alert("Add at least one subject and exam date.");
  const missingWork=rows.filter(x=>!(x.syllabusHours>0||x.pyqCount>0||x.sampleCount>0||x.finalDays>0));
  if(missingWork.length)return alert("Add at least one workload input for each subject: "+missingWork.map(x=>x.subject).join(", ")+".");
  state.examMeta={standard:$("examStandard").value,board:$("examBoard").value,subjectCount:rows.length,timetable:$("examTimetableFile").files[0]?.name||"",syllabus:$("examSyllabusFile").files[0]?.name||""};
  state.exams=rows.map(x=>({subject:x.subject,date:x.date,syllabusHours:x.syllabusHours,pyqCount:x.pyqCount,pyqMinutes:60,sampleCount:x.sampleCount,sampleMinutes:120,errorMinutes:45,finalDays:x.finalDays,finalMinutes:60}));
  saveState();generatePlan();renderPlanner();
}
$("generatePlan").onclick=generatePlan;

function renderReminderSection(){const target=$("reminderSectionSlots");target.innerHTML=times.length?times.map((t,i)=>'<label class="slot"><input type="time" value="'+t+'" data-reminder-index="'+i+'"><span>Reminder '+(i+1)+'</span></label>').join(""):'<div class="insight">No reminder slots yet.</div>'}
function saveTime(i,v){times[i]=v;state.times=times;saveState();syncReminders()}
document.addEventListener("change",event=>{
  const input=event.target.closest("[data-reminder-index]");
  if(!input)return;
  const index=Number(input.dataset.reminderIndex);
  if(Number.isInteger(index)&&index>=0)saveTime(index,input.value);
});
async function syncReminders(){try{const authHeaders=await window.studyOSApiHeaders();await fetch("/api/reminders",{method:"POST",headers:{...authHeaders,"content-type":"application/json"},body:JSON.stringify({times,labels:times.map((_,index)=>"StudyOS reminder "+(index+1)),timezone:userSettings?.timezone||"Asia/Kolkata"})})}catch(e){console.warn("StudyOS reminders could not be synced:",e)}}
function renderProgress(){const el=$("progressStats"),sessions=Number(localStorage.getItem((window.studyOSAccountCacheKey||"studyos-account-guest")+":focus-count")||0);el.innerHTML='<div class="insight"><b>'+state.done.length+'</b><br>blocks completed</div><div class="insight"><b>'+sessions+'</b><br>focus sessions</div><div class="insight"><b>'+times.length+'</b><br>reminder slots</div>'}
// Deadline AI estimate is opt-in. It does not alter the required time until the user chooses to use it.
  $("askDeadlineAI")?.addEventListener("click",()=>{
    const subject=$("deadlineSubject")?.value.trim()||"",title=$("deadlineTitle")?.value.trim()||"",due=$("deadlineDate")?.value||"",priority=$("deadlinePriority")?.value||"medium";
    if(!subject||!title||!due){$("deadlineEstimate").textContent="Add subject, task and deadline date first.";return}
    estimateDeadlineWithAI({subject,title,due,priority});
  });

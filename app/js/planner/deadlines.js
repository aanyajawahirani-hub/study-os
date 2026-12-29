function workloadMinutes(){
  const raw=Number($("deadlineMinutes")?.value);
  if(!Number.isFinite(raw)||raw<=0)return 0;
  return $("deadlineUnit")?.value==="hours"?Math.round(raw*60):Math.round(raw);
}
function editDeadline(index){
  const item=state.deadlines?.[index];if(!item)return;
  $("deadlineSubject").value=item.subject||"";
  $("deadlineTitle").value=item.title||"";
  $("deadlineDate").value=item.due||"";
  if($("deadlineTime"))$("deadlineTime").value=item.dueTime||"";
  const minutes=Number(item.minutes)||0;
  if($("deadlineUnit"))$("deadlineUnit").value=minutes>=60&&minutes%60===0?"hours":"minutes";
  $("deadlineMinutes").value=minutes>=60&&minutes%60===0?minutes/60:minutes;
  $("deadlinePriority").value=item.priority||"medium";
  const button=$("addDeadline");if(button){button.dataset.editIndex=String(index);button.textContent="SAVE DEADLINE CHANGES"}
  $("deadlineSubject")?.focus();
}
window.editDeadline=editDeadline;
function saveDeadline(){
  const subject=$("deadlineSubject")?.value.trim()||"",title=$("deadlineTitle")?.value.trim()||"",due=$("deadlineDate")?.value||"";
  const dueTime=$("deadlineTime")?.value||"",minutes=workloadMinutes(),priority=$("deadlinePriority")?.value||"medium",button=$("addDeadline");
  if(!subject||!title||!due||minutes<15){alert("Add the subject, deadline date, and a total workload of at least 15 minutes.");return}
  if(dueTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(dueTime)){alert("Choose a valid deadline time.");return}
  const rawIndex=button?.dataset.editIndex,index=rawIndex===undefined?null:Number(rawIndex);
  const item={subject,title,due,dueTime,minutes,priority:["high","medium","low"].includes(priority)?priority:"medium"};
  if(index!==null&&Number.isInteger(index)&&index>=0&&index<state.deadlines.length)state.deadlines[index]=item;
  else state.deadlines.push(item);
  if(button){delete button.dataset.editIndex;button.textContent="ADD DEADLINE"}
  ["deadlineSubject","deadlineTitle","deadlineDate","deadlineTime","deadlineMinutes"].forEach(id=>{const field=$(id);if(field)field.value=""});
  if($("deadlineUnit"))$("deadlineUnit").value="minutes";
  if($("deadlineEstimate"))$("deadlineEstimate").textContent="Ask Academic Weapon if you want a rough estimate.";
  saveState();generatePlan();renderPlanner();
}
$("addDeadline")?.addEventListener("click",saveDeadline);

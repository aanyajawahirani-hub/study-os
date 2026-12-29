function renderHolidayLists(){
  const groups=[
    {id:"schoolHolidayList",scopes:["school"]},
    {id:"tuitionHolidayList",scopes:["tuition"]},
    {id:"extraHolidayList",scopes:["club","sport","robotics","competition","music","other"]},
    {id:"personalHolidayList",scopes:["personal"]}
  ];
  groups.forEach(group=>{
    const element=$(group.id);if(!element)return;
    const rows=(state.vacations||[]).filter(item=>group.scopes.includes(item.scope));
    element.innerHTML=rows.map(item=>'<div class="data-row"><div><b>'+esc(item.start)+' → '+esc(item.end)+'</b><small>'+esc(item.scope)+'</small></div></div>').join("")||'<div class="insight">Nothing marked yet.</div>';
  });
}
function bindHoliday(modeId,startId,endId,scopeSource){
  const mode=$(modeId),start=$(startId),end=$(endId);if(!mode||!start||!end)return ()=>{};
  function sync(){const single=mode.value==="single";end.hidden=single;end.classList.toggle("is-single",single);end.required=!single}
  mode.addEventListener("change",sync);sync();
  return async function(){
    const first=start.value,last=mode.value==="single"?first:end.value;
    if(!first||!last||last<first){alert(mode.value==="single"?"Choose the day off.":"Choose a valid FROM and TO date.");return}
    const scope=typeof scopeSource==="function"?scopeSource():scopeSource;
    state.vacations.push({start:first,end:last,scope});
    generatePlan();renderPlanner();renderHolidayLists();
    const saved=await saveState();
    if(!saved){
      alert("This day off is currently saved on this device, but cloud sync has not been confirmed. Keep this page open and use RETRY SYNC before relying on it on another device.");
      return;
    }
    start.value="";if(mode.value==="range")end.value="";
  };
}
const holidayHandlers={
  school:bindHoliday("schoolHolidayMode","schoolHolidayStart","schoolHolidayEnd","school"),
  tuition:bindHoliday("tuitionHolidayMode","tuitionHolidayStart","tuitionHolidayEnd","tuition"),
  personal:bindHoliday("personalHolidayMode","vacStart2","vacEnd2","personal"),
  extra:bindHoliday("extraHolidayMode","extraHolidayStart","extraHolidayEnd",()=>$("extraHolidayScope")?.value||"other")
};
$("addSchoolHoliday")?.addEventListener("click",()=>holidayHandlers.school());
$("addTuitionHoliday")?.addEventListener("click",()=>holidayHandlers.tuition());
$("addPersonalHoliday")?.addEventListener("click",()=>holidayHandlers.personal());
$("addExtraHoliday")?.addEventListener("click",()=>holidayHandlers.extra());
$("sundayBlocked")?.addEventListener("change",()=>{
  state.calendarRules.sundayBlocked=$("sundayBlocked").checked;
  saveState();generatePlan();renderPlanner();
});

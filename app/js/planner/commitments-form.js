(function(){
  const $=id=>document.getElementById(id);
  document.querySelectorAll("[data-extra-time]").forEach(b=>b.addEventListener("click",()=>{
    document.querySelectorAll("[data-extra-time]").forEach(x=>x.classList.toggle("active",x===b));
    const exact=b.dataset.extraTime==="exact";
    document.querySelectorAll(".exact-extra-field").forEach(x=>x.hidden=!exact);
    const hours=$f("extraHours");
    if(hours?.closest(".hours-extra-field"))hours.closest(".hours-extra-field").hidden=exact;
  }));


  const addExtra=$f("addExtra");
  if(addExtra) addExtra.onclick=function(){
    const title=$f("extraTitle").value.trim(),scope=$f("extraScope").value,from=$f("extraFrom").value,to=$f("extraTo").value;
    const day=Number($f("extraDay").value),start=$f("extraStart").value,end=$f("extraEnd").value;
    const hours=Number($f("extraHours").value),note=$f("extraNote").value.trim();
    const mode=document.querySelector("[data-extra-time].active")?.dataset.extraTime||"exact";
    if(!title)return alert("Add the commitment name.");
    if(!from||!to||to<from)return alert("Choose a valid FROM and TO date.");
    if(mode==="exact"&&(!start||!end||mins(end)<=mins(start)))return alert("Choose a valid exact start and end time.");
    if(mode==="hours"&&(!Number.isFinite(hours)||hours<=0))return alert("Add the hours to dedicate per active day.");
    state.extras.push({title,scope,from,to,day,start:mode==="exact"?start:"",end:mode==="exact"?end:"",hours:mode==="hours"?hours:0,mode,note});
    saveState();generatePlan();renderPlanner();
    ["extraTitle","extraFrom","extraTo","extraStart","extraEnd","extraHours","extraNote"].forEach(id=>{const el=$f(id);if(el)el.value=""});
  };


})();
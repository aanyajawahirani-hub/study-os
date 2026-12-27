
(function(){
  const $f=id=>document.getElementById(id);

  /* Clock onboarding is now handled by the guided tutorial below. */

  document.querySelectorAll("[data-extra-time]").forEach(b=>b.addEventListener("click",()=>{
    document.querySelectorAll("[data-extra-time]").forEach(x=>x.classList.toggle("active",x===b));
    const exact=b.dataset.extraTime==="exact";
    document.querySelectorAll(".exact-extra-field").forEach(x=>x.hidden=!exact);
    const hours=$f("extraHours");
    if(hours?.closest(".hours-extra-field"))hours.closest(".hours-extra-field").hidden=exact;
  }));

  /* Academic commitments are handled by the canonical Add Classes builder above. */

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

  /* Focus is usable without signup. Authentication remains optional. */
  /* Better sound labels, plus a real Spotify hand-off instead of pretending the browser can play arbitrary Spotify URLs. */
  const spotifyBtn=$f("openSpotifyLink");
  spotifyBtn?.addEventListener("click",()=>{
    const value=$f("spotifyLink")?.value.trim();
    if(!value||!/^https?:\/\/(open\.)?spotify\.com\//i.test(value))return alert("Paste a Spotify track, album, or playlist link.");
    state.focusSpotifyUrl=value;saveState();
    window.open(value,"_blank","noopener,noreferrer");
  });
  /* Clock and notification onboarding are handled once per authenticated account above. */

  /* Feature controls remain usable without an account. Auth is optional. */
  /* Make the Academic Weapon feel like an actual command surface. */
  /* Exam metadata is visibly mandatory in the manual flow, while uploads remain optional. */


  /* Stronger Sunday copy without changing the planner's AI identity. */
  const sunday=$f("sundayBlocked");
  const sundayLabel=sunday?.closest("label")?.querySelector("span");
  if(sundayLabel)sundayLabel.textContent="KEEP SUNDAYS FREE FOR SCHOOL";
})();

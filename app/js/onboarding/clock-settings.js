
(function(){
  const save=document.getElementById("saveSetup");
  const modal=document.getElementById("setupModal");
  if(!save||!modal)return;
  save.type="button";
  async function saveClockSettings(e){
    if(e){e.preventDefault();e.stopPropagation();}
    const countryEl=document.getElementById("setupCountry");
    const timezoneEl=document.getElementById("setupTimezone");
    const formatEl=document.getElementById("setupDateFormat");
    if(!countryEl||!timezoneEl||!formatEl)return;
    const country=(countryEl.dataset.validValue||countryEl.value||"").trim();
    const timezone=(timezoneEl.dataset.validValue||timezoneEl.value||"").trim();
    const dateFormat=(formatEl.value||"").trim();
    const countryValid=typeof COUNTRY_ZONES!=="undefined" && Object.prototype.hasOwnProperty.call(COUNTRY_ZONES,country);
    const timezoneValid=!!timezone && typeof TIMEZONE_LIST!=="undefined" && Array.isArray(TIMEZONE_LIST) && TIMEZONE_LIST.includes(timezone);
    const formatValid=["DD/MM/YYYY","MM/DD/YYYY","YYYY/MM/DD"].includes(dateFormat);
    if(!countryValid||!timezoneValid||!formatValid){
      const field=!countryValid?countryEl:!timezoneValid?timezoneEl:formatEl;
      field.setCustomValidity(!countryValid?"Choose a country from the list.":!timezoneValid?"Choose a timezone from the list.":"Choose a date format.");
      field.reportValidity?.();field.focus?.();
      return;
    }
    countryEl.setCustomValidity("");timezoneEl.setCustomValidity("");formatEl.setCustomValidity("");
    const settings={country,timezone,dateFormat};
    const nextOnboarding={...(window.studyOSOnboarding||{}),clock_completed:true};
    try{
      if(typeof window.studyOSSaveMetadata!=="function")throw new Error("Account storage is not ready.");
      await window.studyOSSaveMetadata({studyos_settings:settings,[ONBOARDING_META_KEY]:nextOnboarding});
    }catch(error){
      alert("Your clock settings could not be saved to your StudyOS account. Please try again. "+(error?.message||""));
      return;
    }
    localStorage.setItem(settingsKey,JSON.stringify(settings));
    window.userSettings=settings;
    userSettings=settings;
    window.studyOSOnboarding=nextOnboarding;
    modal.classList.remove("open");
    document.body.classList.remove("setup-first","setup-gate");
    const notificationModal=$("notificationModal");
    if(window.studyOSNewAccount && !nextOnboarding.notification_prompt_completed && notificationModal){
      setTimeout(()=>notificationModal.classList.add("open"),120);
    }
  }
  save.addEventListener("click",saveClockSettings);

    let pomo={mode:25,work:25,break:5,seconds:1500,running:false,onBreak:false,cycle:1,interval:null};
function syncPomodoro(){const t=$("pomoTimer");if(!t)return;t.textContent=fmt(pomo.seconds);$("pomoCycleLabel").textContent=(pomo.onBreak?"BREAK":"FOCUS")+" · CYCLE "+pomo.cycle;$("pomoProgress").style.width=Math.max(0,Math.min(100,(1-pomo.seconds/((pomo.onBreak?pomo.break:pomo.work)*60))*100))+"%";$("pomoStatus").textContent=pomo.running?(pomo.onBreak?"BREAK IN PROGRESS":"FOCUS IN PROGRESS"):"READY. START WHEN YOU MEAN IT.";document.querySelectorAll("[data-pomo]").forEach(b=>b.classList.toggle("active",String(b.dataset.pomo)===String(pomo.mode)));}
function setPomoMode(mode){if(mode==="custom"){$("pomoCustomFields").hidden=false;pomo.work=Math.max(5,Number($("pomoWork").value)||25);pomo.break=Math.max(1,Number($("pomoBreak").value)||5)}else{$("pomoCustomFields").hidden=true;pomo.work=Number(mode);pomo.break=mode==="50"?10:5}pomo.mode=mode;pomo.seconds=pomo.work*60;pomo.onBreak=false;pomo.running=false;clearInterval(pomo.interval);syncPomodoro();}
function pomoBeep(){try{const ac=new (window.AudioContext||window.webkitAudioContext)(),o=ac.createOscillator(),g=ac.createGain();o.frequency.value=740;g.gain.value=.05;o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+.35)}catch(e){}}
function togglePomodoro(){pomo.running=!pomo.running;clearInterval(pomo.interval);if(pomo.running){pomo.interval=setInterval(()=>{pomo.seconds--;syncPomodoro();if(pomo.seconds<=0){pomoBeep();if(pomo.onBreak){pomo.cycle++;pomo.onBreak=false;pomo.seconds=pomo.work*60}else{pomo.onBreak=true;pomo.seconds=pomo.break*60}if("serviceWorker"in navigator)navigator.serviceWorker.ready.then(r=>r.showNotification(pomo.onBreak?"Focus interval complete":"Break complete",{body:pomo.onBreak?"Take your break, then return for the next cycle.":"Next focus interval is ready."}));syncPomodoro()}},1000)}syncPomodoro();}
document.querySelectorAll("[data-pomo]").forEach(b=>b.addEventListener("click",()=>setPomoMode(b.dataset.pomo)));$("pomoStart")?.addEventListener("click",togglePomodoro);$("pomoPause")?.addEventListener("click",togglePomodoro);$("pomoReset")?.addEventListener("click",()=>{pomo.running=false;clearInterval(pomo.interval);pomo.seconds=pomo.work*60;pomo.onBreak=false;pomo.cycle=1;syncPomodoro()});let authUser=window.studyOSAuthUser||null;
document.body.classList.toggle("authed",!!authUser);
window.studyOSAuthReady.then(user=>{
  if(!user)return;
  authUser=user;
  document.body.classList.add("authed");
  if(typeof syncReminders==="function")syncReminders();
});
function openAuth(){location.replace("/auth/")}
function requireAuth(){return !!authUser}
$("notificationSkip")?.addEventListener("click",()=>{$("notificationModal").classList.remove("open")});

async function studyOSApiHeaders(){
  const client=window.studyOSSupabase;
  if(!client)throw new Error("Please sign in again.");
  const {data,error}=await client.auth.getSession();
  const token=data?.session?.access_token;
  if(error||!token)throw new Error("Your session has expired. Please sign in again.");
  return {Authorization:"Bearer "+token};
}
async function enableStudyOSNotifications(button){
  if(!button||button.disabled)return;
  const original=button.textContent;
  button.disabled=true;
  const status=$("notificationStatus");
  const report=(message)=>{if(status)status.textContent=message;};
  try{
    if(!window.isSecureContext)throw new Error("Notifications need a secure HTTPS connection.");
    if(!("Notification" in window))throw new Error("This browser does not support web notifications.");
    if(Notification.permission==="denied")throw new Error("Notifications are blocked for this site. Change the site permission in your browser settings, then try again.");
    // Permission must be requested directly from this click, before any awaited work.
    const permission=Notification.permission==="granted"?"granted":await Notification.requestPermission();
    if(permission!=="granted")throw new Error(permission==="denied"?"Notifications were blocked. Allow them for StudyOS in browser settings.":"Notification permission was not granted.");
    if(!("serviceWorker" in navigator))throw new Error("This browser does not support service workers.");
    const reg=await navigator.serviceWorker.register("/sw.js",{scope:"/"});
    await navigator.serviceWorker.ready;
    const configResponse=await fetch("/api/config",{cache:"no-store"});
    if(!configResponse.ok)throw new Error("StudyOS could not load its push configuration (HTTP "+configResponse.status+").");
    const config=await configResponse.json();
    if(!config.publicKey)throw new Error("Push notifications are not configured on the StudyOS server yet.");
    const key=config.publicKey;
    const pad="=".repeat((4-key.length%4)%4);
    const raw=atob((key+pad).replace(/-/g,"+").replace(/_/g,"/"));
    const applicationServerKey=Uint8Array.from(raw,ch=>ch.charCodeAt(0));
    if(applicationServerKey.length!==65)throw new Error("The push server key is invalid. Please contact StudyOS support.");
    let subscription=await reg.pushManager.getSubscription();
    if(subscription){
      const existingKey=subscription.options?.applicationServerKey;
      const matches=existingKey&&existingKey.byteLength===applicationServerKey.length&&applicationServerKey.every((value,index)=>value===new Uint8Array(existingKey)[index]);
      if(!matches){await subscription.unsubscribe();subscription=null;}
    }
    if(!subscription)subscription=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
    const authHeaders=await studyOSApiHeaders();
    const saved=await fetch("/api/subscribe",{method:"POST",headers:{...authHeaders,"content-type":"application/json"},body:JSON.stringify({subscription})});
    let savedBody={};
    try{savedBody=await saved.json()}catch(_){}
    if(!saved.ok)throw new Error(savedBody.error||"The device subscription could not be saved (HTTP "+saved.status+").");
    button.textContent="NOTIFICATIONS ON";
    report("Notifications are enabled on this device.");
    localStorage.setItem("studyos-notifications-enabled","1");
    const completed={...(window.studyOSOnboarding||{}),notification_prompt_completed:true,notifications_enabled:true};
    window.studyOSOnboarding=completed;
    if(typeof window.studyOSSaveMetadata==="function"){
      try{await window.studyOSSaveMetadata({[ONBOARDING_META_KEY]:completed});}
      catch(metadataError){console.warn("Notification onboarding state could not be saved:",metadataError);}
    }
    $("notificationModal")?.classList.remove("open");
    try{reg.showNotification("StudyOS notifications enabled",{body:"This device is registered for study reminders.",icon:"/icon.svg",badge:"/icon.svg"});}
    catch(notificationError){console.warn("Confirmation notification could not be shown:",notificationError);}
  }catch(err){
    console.error("StudyOS notification setup failed:",err);
    button.textContent="TRY AGAIN";
    report(err.message||"Notifications could not be enabled. Please try again.");
    alert("StudyOS couldn't finish enabling notifications.\n\n"+(err.message||"Please try again."));
  }finally{
    button.disabled=false;
  }
}
document.addEventListener("click",e=>{const button=e.target.closest("#notificationEnable,#notify");if(!button)return;e.preventDefault();enableStudyOSNotifications(button);});
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b||b.closest("#authModal"))return;const safe=["sidebarToggle","contentMenuToggle","openClockSettings","notify","saveSetup","closeSetup","notificationEnable","notificationSkip"].includes(b.id)||!!b.closest("#setupModal");if(!safe&&!authUser){e.preventDefault();e.stopImmediatePropagation();openAuth("feature");}},true);
$("focusAudioFile")?.addEventListener("change",e=>{const f=e.target.files[0];if(!f)return;focusAudio=focusAudio||new Audio();focusAudio.src=URL.createObjectURL(f);$("focusAudioName").textContent=f.name;$("focusSoundStatus").textContent="LOCAL SOUND READY";});
document.body.dataset.section="today";document.body.dataset.page="today";
    if(typeof showSection==="function")showSection("today");
    if(typeof updateClockAndGreeting==="function")updateClockAndGreeting();
    if(typeof renderToday==="function")renderToday();

})();

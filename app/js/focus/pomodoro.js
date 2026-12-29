const pomo=window.studyOSPomodoro={mode:25,work:25,break:5,seconds:1500,running:false,onBreak:false,cycle:1,interval:null};
function formatPomodoroTime(seconds){const value=Math.max(0,Number(seconds)||0);return String(Math.floor(value/60)).padStart(2,"0")+":"+String(value%60).padStart(2,"0")}
function syncPomodoro(){
  const timer=$("pomoTimer");if(timer)timer.textContent=formatPomodoroTime(pomo.seconds);
  const cycle=$("pomoCycleLabel");if(cycle)cycle.textContent=(pomo.onBreak?"BREAK":"FOCUS")+" · CYCLE "+pomo.cycle;
  const progress=$("pomoProgress");if(progress)progress.style.width=Math.max(0,Math.min(100,(1-pomo.seconds/((pomo.onBreak?pomo.break:pomo.work)*60))*100))+"%";
  const status=$("pomoStatus");if(status)status.textContent=pomo.running?(pomo.onBreak?"BREAK IN PROGRESS":"FOCUS IN PROGRESS"):"READY. START WHEN YOU MEAN IT.";
  document.querySelectorAll("[data-pomo]").forEach(button=>button.classList.toggle("active",String(button.dataset.pomo)===String(pomo.mode)));
  window.syncFocus?.();
}
function setPomoMode(mode){
  if(pomo.running)pausePomodoro();
  if(mode==="custom"){
    const panel=$("pomoCustomFields");if(panel)panel.hidden=false;
    pomo.work=Math.max(5,Math.min(180,Number($("pomoWork")?.value)||25));
    pomo.break=Math.max(1,Math.min(60,Number($("pomoBreak")?.value)||5));
  }else{
    const panel=$("pomoCustomFields");if(panel)panel.hidden=true;
    pomo.work=Number(mode)===50?50:25;pomo.break=pomo.work===50?10:5;
  }
  pomo.mode=mode;pomo.seconds=pomo.work*60;pomo.onBreak=false;syncPomodoro();
}
function pomoBeep(){try{const audio=new (window.AudioContext||window.webkitAudioContext)(),osc=audio.createOscillator(),gain=audio.createGain();osc.frequency.value=740;gain.gain.value=.05;osc.connect(gain).connect(audio.destination);osc.start();osc.stop(audio.currentTime+.35)}catch(_){}}
function startPomodoro(){
  if(pomo.running)return;
  pomo.running=true;clearInterval(pomo.interval);
  pomo.interval=setInterval(()=>{
    pomo.seconds=Math.max(0,pomo.seconds-1);
    if(pomo.seconds===0){
      pomoBeep();
      if(pomo.onBreak){pomo.cycle++;pomo.onBreak=false;pomo.seconds=pomo.work*60}
      else{pomo.onBreak=true;pomo.seconds=pomo.break*60}
      if("serviceWorker"in navigator)navigator.serviceWorker.ready.then(reg=>reg.showNotification(pomo.onBreak?"Focus interval complete":"Break complete",{body:pomo.onBreak?"Take your break, then return for the next cycle.":"Your next focus interval is ready."})).catch(()=>{});
    }
    syncPomodoro();
  },1000);
  syncPomodoro();
}
function pausePomodoro(){pomo.running=false;clearInterval(pomo.interval);pomo.interval=null;syncPomodoro()}
function togglePomodoro(){pomo.running?pausePomodoro():startPomodoro()}
function resetPomodoro(){pausePomodoro();pomo.seconds=pomo.work*60;pomo.onBreak=false;pomo.cycle=1;syncPomodoro()}
document.querySelectorAll("[data-pomo]").forEach(button=>button.addEventListener("click",()=>setPomoMode(button.dataset.pomo)));
$("pomoStart")?.addEventListener("click",startPomodoro);
$("pomoPause")?.addEventListener("click",pausePomodoro);
$("pomoReset")?.addEventListener("click",resetPomodoro);

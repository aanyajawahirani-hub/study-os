
(function(){
  const $=id=>document.getElementById(id);
  const TUTORIAL_KEY="studyos-clock-tutorial-v2";
  const setup=$("setupModal"), notif=$("notificationModal");
  if(!setup)return;

  const state={step:0,active:false};

  function targetFor(step){
    if(step===0)return $("openClockSettings");
    if(step===1)return $("setupCountry");
    if(step===2)return $("setupTimezone");
    if(step===3)return $("saveSetup");
    if(step===4)return $("notify");
    return null;
  }

  function ensureLayer(){
    if($("clockTutorialLayer"))return;
    const layer=document.createElement("div");
    layer.id="clockTutorialLayer";
    layer.innerHTML=
      '<div id="clockTutorialShade"></div>'+
      '<div id="clockTutorialSpotlight"></div>'+
      '<div id="clockTutorialArrow" aria-hidden="true">➜</div>'+
      '<div id="clockTutorialCard" data-side="right">'+
        '<div class="clock-tutorial-kicker">QUICK SETUP · <span id="clockTutorialCount">1/5</span></div>'+
        '<div class="clock-tutorial-title" id="clockTutorialTitle"></div>'+
        '<p class="clock-tutorial-copy" id="clockTutorialCopy"></p>'+
        '<div class="clock-tutorial-step" id="clockTutorialStep"></div>'+
        '<button class="clock-tutorial-action" id="clockTutorialAction" type="button">GOT IT</button>'+
      '</div>';
    document.body.appendChild(layer);
  }

  function position(){
    const target=targetFor(state.step),card=$("clockTutorialCard"),spot=$("clockTutorialSpotlight");
    if(!target||!card||!state.active)return;
    const r=target.getBoundingClientRect();
    const pad=6;
    spot.style.left=Math.max(6,r.left-pad)+"px";
    spot.style.top=Math.max(6,r.top-pad)+"px";
    spot.style.width=Math.max(20,r.width+pad*2)+"px";
    spot.style.height=Math.max(20,r.height+pad*2)+"px";

    const arrow=$("clockTutorialArrow");
    const cw=card.offsetWidth||330,ch=card.offsetHeight||170,gap=18;
    let left=r.right+gap,top=r.top;
    let side="right";
    if(left+cw>innerWidth-12){left=r.left-cw-gap;side="left"}
    if(left<12){left=Math.max(12,Math.min(innerWidth-cw-12,r.left));top=r.bottom+gap;side="bottom"}
    if(top+ch>innerHeight-12){
      top=r.top-ch-gap;
      if(top<12){top=Math.max(12,(innerHeight-ch)/2);side="bottom"}
      else side="top";
    }
    left=Math.max(12,Math.min(innerWidth-cw-12,left));
    top=Math.max(12,Math.min(innerHeight-ch-12,top));
    card.style.left=left+"px";card.style.top=top+"px";card.dataset.side=side;
    if(arrow){
      let ax,ay,rot;
      if(side==="right"){ax=r.right+8;ay=r.top+r.height/2-18;rot=0}
      else if(side==="left"){ax=r.left-42;ay=r.top+r.height/2-18;rot=180}
      else if(side==="bottom"){ax=r.left+r.width/2-18;ay=r.bottom+8;rot=90}
      else {ax=r.left+r.width/2-18;ay=r.top-42;rot=-90}
      arrow.style.left=Math.max(8,Math.min(innerWidth-48,ax))+"px";
      arrow.style.top=Math.max(8,Math.min(innerHeight-48,ay))+"px";
      arrow.style.transform="rotate("+rot+"deg)";
    }
  }

  function render(){
    ensureLayer();
    const titles=[
      "Set your clock.",
      "Choose your country.",
      "Pick your timezone.",
      "Save your settings.",
      "Turn on notifications."
    ];
    const copies=[
      "Before you start planning, tell StudyOS how your clock works. Follow the arrow and click the clock settings button.",
      "Type your country, then choose the matching option from the list. This sets the right defaults for your planner.",
      "Now choose the timezone you actually use. Pick one of the suggested results so StudyOS can keep your schedule accurate.",
      "Everything look right? Click SAVE SETTINGS. Your setup is almost done.",
      "Last step. Click the notification button, then choose Allow in your browser if you want StudyOS reminders."
    ];
    const steps=[
      "CLICK THE HIGHLIGHTED CLOCK SETTINGS BUTTON",
      "CHOOSE A COUNTRY FROM THE LIST",
      "CHOOSE A TIMEZONE FROM THE LIST",
      "CLICK SAVE SETTINGS",
      "CLICK NOTIFICATIONS ON"
    ];
    $("clockTutorialLayer").dataset.step=String(state.step); $("clockTutorialCard").dataset.step=String(state.step);
    $("clockTutorialTitle").textContent=titles[state.step];
    $("clockTutorialCopy").textContent=copies[state.step];
    $("clockTutorialStep").textContent=steps[state.step];
    $("clockTutorialCount").textContent=(state.step+1)+"/5";
    $("clockTutorialAction").textContent=state.step===4?"FINISH":"GOT IT";
    requestAnimationFrame(position);
  }

  function hideOtherOnboarding(){
    if(notif)notif.classList.remove("open");
  }

  function openStep(step){
    state.step=step;state.active=true;
    ensureLayer();
    $("clockTutorialLayer").classList.remove("tutorial-hidden");
    if(step>=1 && step<=3){
      setup.classList.add("open");
      setup.style.display="grid";
      setup.style.zIndex="9999";
      document.body.classList.add("setup-tutorial");
    }else{
      setup.classList.remove("open");
      setup.style.removeProperty("display");
      document.body.classList.remove("setup-tutorial");
    }
    hideOtherOnboarding();
    render();
    const target=targetFor(step);
    if(target){
      setTimeout(()=>{try{target.scrollIntoView({block:"center",inline:"center",behavior:"smooth"})}catch(_){};position()},60);
    }
  }

  function finish(){
    state.active=false;
    $("clockTutorialLayer")?.classList.add("tutorial-hidden");
    setup.classList.remove("open");
    setup.style.removeProperty("display");
    document.body.classList.remove("setup-tutorial");
    localStorage.setItem(TUTORIAL_KEY,"1");
  }

  function advanceAfterCountry(){
    if(state.active&&state.step===1){
      openStep(2);
    }
  }
  function advanceAfterTimezone(){
    if(state.active&&state.step===2){
      openStep(3);
    }
  }

  document.addEventListener("change",e=>{
    if(e.target?.id==="setupCountry")advanceAfterCountry();
    if(e.target?.id==="setupTimezone")advanceAfterTimezone();
  },true);

  document.addEventListener("click",e=>{
    if(!state.active)return;
    const b=e.target.closest("button");
    if(state.step===0&&b?.id==="openClockSettings"){
      setTimeout(()=>openStep(1),100);
      return;
    }
    if(state.step===3&&b?.id==="saveSetup"){
      setTimeout(()=>{
        if(localStorage.getItem("studyos-settings")){
          hideOtherOnboarding();
          openStep(4);
        }
      },260);
      return;
    }
    if(state.step===4&&b?.id==="notify"){
      setTimeout(()=>{
        if(window.Notification?.permission==="granted"){
          finish();
        }else{
          hideOtherOnboarding();
          render();
        }
      },350);
      return;
    }
    if(b?.id==="clockTutorialAction"){
      // "Got it" is a navigation control, not a second click on the same target.
      // It moves the guide forward without changing the underlying page layout.
      if(state.step<4)openStep(state.step+1);
      else finish();
    }
  },true);

  $("setupCountry")?.addEventListener("input",()=>{if(state.active&&state.step===1)position()});
  $("setupTimezone")?.addEventListener("input",()=>{if(state.active&&state.step===2)position()});
  window.addEventListener("resize",()=>{if(state.active)position()});
  window.addEventListener("scroll",()=>{if(state.active)position()},{passive:true});

  function startIfNeeded(){
    hideOtherOnboarding();
    // Show this version of the guide once per browser, even if clock settings
    // already exist from an earlier test/session. That makes the tutorial
    // discoverable instead of silently disappearing for returning users.
    if(localStorage.getItem(TUTORIAL_KEY)==="1"){
      setup.classList.remove("open");
      setup.style.removeProperty("display");
      return;
    }
    openStep(0);
  }

  /* Prevent the old first-run modal from becoming the first thing the user sees. */
  setup.classList.remove("open");
  setup.style.removeProperty("display");
  setTimeout(startIfNeeded,220);
})();

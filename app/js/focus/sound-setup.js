
(function(){
  const $=id=>document.getElementById(id);let chosen="deep",spotify="";
  const modal=$("focusSoundSetupModal");
  function sync(){document.querySelectorAll("[data-setup-focus-sound]").forEach(b=>b.classList.toggle("selected",b.dataset.setupFocusSound===chosen))}
  function openFocusSoundSetup(){
    chosen=(typeof state!=="undefined"&&state.focusSound)||"deep";spotify=(typeof state!=="undefined"&&state.focusSpotifyUrl)||"";
    const u=$("focusSoundSetupSpotify");if(u)u.value=spotify;
    const n=$("focusSoundSetupFileName");if(n)n.textContent=$("focusAudioName")?.textContent||"No audio file selected";
    sync();modal?.classList.add("open");modal?.setAttribute("aria-hidden","false");
  }
  function close(){modal?.classList.remove("open");modal?.setAttribute("aria-hidden","true")}
  function begin(){
    if(typeof state!=="undefined"){state.focusSound=chosen;state.focusSpotifyUrl=spotify;if(typeof saveState==="function")saveState()}
    close();
    if(chosen==="spotify"&&spotify)window.open(spotify,"_blank","noopener,noreferrer");
    if(typeof toggleFocus==="function"){toggleFocus();return}
    const F=window.__studyOSFocusFallback;
    if(F){F.running=true;clearInterval(F.timer);F.timer=setInterval(()=>{F.seconds--;if(F.seconds<=0){F.seconds=0;F.running=false;clearInterval(F.timer)}window.__studyOSFocusSync?.()},1000);window.__studyOSFocusSync?.()}
  }
  window.openFocusSoundSetup=openFocusSoundSetup;
  document.addEventListener("click",function(e){
    const b=e.target.closest("[data-setup-focus-sound],#focusSoundSetupContinue,#focusSoundSetupSilent,#focusSoundSetupSpotifyUse");if(!b)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(b.matches("[data-setup-focus-sound]")){chosen=b.dataset.setupFocusSound;sync();return}
    if(b.id==="focusSoundSetupSpotifyUse"){const v=($("focusSoundSetupSpotify")?.value||"").trim();if(!/^https?:\/\/(open\.)?spotify\.com\//i.test(v)){alert("Paste a valid Spotify link.");return}spotify=v;chosen="spotify";sync();return}
    if(b.id==="focusSoundSetupSilent"){chosen="silence";spotify="";begin();return}
    begin();
  },true);
  $("focusSoundSetupFile")?.addEventListener("change",function(){
    const f=this.files?.[0];if(!f)return;
    if(typeof focusAudio!=="undefined"){focusAudio=focusAudio||new Audio();focusAudio.src=URL.createObjectURL(f)}
    chosen="local";const n=$("focusSoundSetupFileName");if(n)n.textContent=f.name;sync();
  },true);
  $("focusSoundSetupSpotify")?.addEventListener("input",function(){spotify=this.value.trim()},true);
  modal?.addEventListener("click",e=>{if(e.target===modal)close()});
  window.__studyOSFocusSync=function(){
    const F=window.__studyOSFocusFallback;if(!F)return;
    const t=String(Math.floor(F.seconds/60)).padStart(2,"0")+":"+String(F.seconds%60).padStart(2,"0");
    ["focusPageTimer","focusTimer"].forEach(id=>{const x=$(id);if(x)x.textContent=t});
    const b=$("focusPageStart");if(b)b.textContent=F.running?"PAUSE":"START FOCUS";
    const m=$("focusAction");if(m)m.textContent=F.running?"PAUSE":"START FOCUS";
  };
})();

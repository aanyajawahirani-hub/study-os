(function(){
  const $=id=>document.getElementById(id);
  // First-run guidance is keyed to the Supabase account, never to this browser.
  const notif=$("notificationModal");
  $("notificationSkip")?.addEventListener("click",async()=>{
    notif?.classList.remove("open");
    const completed={...(window.studyOSOnboarding||{}),notification_prompt_completed:true,notifications_enabled:false};
    window.studyOSOnboarding=completed;
    try{await window.studyOSSaveMetadata({[ONBOARDING_META_KEY]:completed});}
    catch(error){console.warn("Could not save notification onboarding choice:",error);}
  });
  (async()=>{
    const signedIn=await window.studyOSAuthReady;
    if(!signedIn||!window.studyOSSupabase)return;
    try{
      const {data,error}=await window.studyOSSupabase.auth.getUser();
      if(error)throw error;
      const account=data?.user;
      if(!account)return;
      const createdAt=Date.parse(account.created_at||"");
      const isNewAccount=Number.isFinite(createdAt)&&createdAt>=Date.parse(ONBOARDING_ROLLOUT_AT);
      window.studyOSNewAccount=isNewAccount;
      const metadata=account.user_metadata||{};
      const onboarding=metadata[ONBOARDING_META_KEY]||{};
      window.studyOSOnboarding=onboarding;
      const accountSettings=metadata.studyos_settings;
      if(accountSettings&&accountSettings.timezone&&accountSettings.dateFormat){
        userSettings=accountSettings;
        window.studyOSInitialSettings=accountSettings;
        localStorage.setItem(settingsKey,JSON.stringify(accountSettings));
        window.studyOSSaveAccountSettings?.(accountSettings);
      }else if(isNewAccount){
        userSettings=null;
        localStorage.removeItem(settingsKey);
      }
      if(typeof updateClockAndGreeting==="function")updateClockAndGreeting();
      if(!isNewAccount)return;
      if(!onboarding.clock_completed||!accountSettings){
        openSetup();
        return;
      }
      if(!onboarding.notification_prompt_completed){
        notif?.classList.add("open");
      }
    }catch(error){
      console.error("StudyOS account onboarding could not be loaded:",error);
    }
  })();

})();
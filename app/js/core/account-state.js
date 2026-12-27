(function(){
  const DEFAULT_STATE={deadlines:[],availability:[],activities:[],extras:[],vacations:[],exams:[],plan:[],done:[],times:[],focusSessions:[],examMeta:{},focusSpotifyUrl:"",focusSound:"deep",calendarRules:{sundayBlocked:false},pendingReviewed:[],dailyStudyLimitMinutes:null};
  const clone=value=>JSON.parse(JSON.stringify(value??{}));
  let writeQueue=Promise.resolve(),writeTimer=null;
  window.studyOSAccountCacheKey="";
  window.studyOSAccountDataReady=(async()=>{
    const user=await window.studyOSAuthReady;
    if(!user)throw new Error("StudyOS authentication is unavailable.");
    const key="studyos-account:"+user.id;
    window.studyOSAccountCacheKey=key;
    let remote=null,remoteError=null;
    try{
      const {data,error}=await window.studyOSSupabase.from("studyos_user_state").select("state,settings,updated_at").eq("user_id",user.id).maybeSingle();
      if(error)throw error;
      remote=data;
    }catch(error){remoteError=error;}
    if(remote){
      window.studyOSInitialState=clone(remote.state||DEFAULT_STATE);
      window.studyOSInitialSettings=clone(remote.settings||{});
      try{
        localStorage.setItem(key+":state",JSON.stringify(window.studyOSInitialState));
        localStorage.setItem(key+":settings",JSON.stringify(window.studyOSInitialSettings));
      }catch(_){}
      return {userId:user.id,source:"remote",error:null};
    }
    let cachedState=null,cachedSettings=null;
    try{
      cachedState=JSON.parse(localStorage.getItem(key+":state")||"null");
      cachedSettings=JSON.parse(localStorage.getItem(key+":settings")||"null");
    }catch(_){}
    if(remoteError){
      window.studyOSInitialState=clone(cachedState||DEFAULT_STATE);
      window.studyOSInitialSettings=clone(cachedSettings||{});
      window.studyOSPersistenceOffline=true;
      return {userId:user.id,source:cachedState?"account-cache":"empty-offline",error:remoteError};
    }
    let imported=false;
    let legacyState=null,legacySettings=null;
    try{
      legacyState=JSON.parse(localStorage.getItem("studyos-state")||"null");
      legacySettings=JSON.parse(localStorage.getItem("studyos-settings")||"null");
    }catch(_){}
    if(legacyState||legacySettings){
      imported=window.confirm("StudyOS found planner data saved in this browser before account-based storage. Import it into the account currently signed in? Choose Cancel to leave it untouched and start with this account's own workspace.");
    }
    window.studyOSInitialState=clone(imported&&legacyState?legacyState:cachedState||DEFAULT_STATE);
    window.studyOSInitialSettings=clone(imported&&legacySettings?legacySettings:cachedSettings||{});
    window.studyOSNeedsInitialSync=Boolean(imported||!cachedState);
    return {userId:user.id,source:imported?"explicit-legacy-import":cachedState?"account-cache":"new-account",error:null};
  })();
  window.studyOSPersistAccountState=(state,settings)=>{
    const user=window.studyOSAuthUser,key=window.studyOSAccountCacheKey;
    if(!user?.id||!key)return Promise.resolve(false);
    const stateCopy=clone(state),settingsCopy=clone(settings||{});
    try{
      localStorage.setItem(key+":state",JSON.stringify(stateCopy));
      localStorage.setItem(key+":settings",JSON.stringify(settingsCopy));
    }catch(_){}
    clearTimeout(writeTimer);
    return new Promise(resolve=>{
      writeTimer=setTimeout(()=>{
        writeQueue=writeQueue.catch(()=>{}).then(async()=>{
          const {error}=await window.studyOSSupabase.from("studyos_user_state").upsert({
            user_id:user.id,state:stateCopy,settings:settingsCopy,updated_at:new Date().toISOString()
          },{onConflict:"user_id"});
          if(error){window.studyOSPersistenceOffline=true;throw error;}
          window.studyOSPersistenceOffline=false;
          return true;
        });
        writeQueue.then(resolve,()=>resolve(false));
      },250);
    });
  };
  window.studyOSSaveAccountSettings=settings=>{
    const key=window.studyOSAccountCacheKey;
    if(!window.studyOSCurrentState){
      try{if(key)localStorage.setItem(key+":settings",JSON.stringify(settings||{}));}catch(_){}
      return Promise.resolve(false);
    }
    return window.studyOSPersistAccountState(window.studyOSCurrentState,settings||{});
  };
  window.studyOSDefaultPlannerState=()=>clone(DEFAULT_STATE);
})();
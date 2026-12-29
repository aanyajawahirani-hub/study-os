(function(){
  const DEFAULT_STATE={deadlines:[],availability:[],activities:[],extras:[],vacations:[],exams:[],plan:[],done:[],times:[],focusSessions:[],examMeta:{},focusSpotifyUrl:"",focusSound:"deep",calendarRules:{sundayBlocked:false},pendingReviewed:[],dailyStudyLimitMinutes:null};
  const clone=value=>JSON.parse(JSON.stringify(value??{}));
  let writeQueue=Promise.resolve(),writeTimer=null,pendingSnapshot=null,pendingResolvers=[];
  let syncNode=null,syncMessage=null,syncRetry=null;
  const cacheFor=(key,state,settings)=>{
    try{
      localStorage.setItem(key+":state",JSON.stringify(state));
      localStorage.setItem(key+":settings",JSON.stringify(settings));
    }catch(error){setStatus("Local save unavailable. Check this browser's storage settings.","error");}
  };
  function ensureStatus(){
    if(syncNode||typeof document==="undefined"||!document.body)return;
    syncNode=document.createElement("div");
    syncNode.className="studyos-sync-status";
    syncNode.setAttribute("role","status");
    syncNode.setAttribute("aria-live","polite");
    syncMessage=document.createElement("span");
    syncRetry=document.createElement("button");
    syncRetry.type="button";
    syncRetry.textContent="RETRY SYNC";
    syncRetry.hidden=true;
    syncRetry.addEventListener("click",()=>window.studyOSRetryAccountSync?.());
    syncNode.append(syncMessage,syncRetry);
    document.body.append(syncNode);
  }
  function setStatus(message,kind="neutral",retry=false){
    ensureStatus();
    if(!syncNode)return;
    syncNode.dataset.state=kind;
    syncMessage.textContent=message;
    syncRetry.hidden=!retry;
    syncNode.hidden=false;
  }
  function resolveWaiters(waiters,value){for(const resolve of waiters)resolve(value);}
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
      cacheFor(key,window.studyOSInitialState,window.studyOSInitialSettings);
      window.studyOSPersistenceOffline=false;
      window.studyOSAccountSyncBlocked=false;
      setStatus("All changes synced.","success");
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
      window.studyOSAccountSyncBlocked=true;
      setStatus("Offline: changes stay on this device. Reconnect and reload to sync safely.","error");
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
    window.studyOSPersistenceOffline=false;
    window.studyOSAccountSyncBlocked=false;
    setStatus("Account workspace ready.","success");
    return {userId:user.id,source:imported?"explicit-legacy-import":cachedState?"account-cache":"new-account",error:null};
  })();
  async function flushPending(){
    if(!pendingSnapshot)return writeQueue;
    const snapshot=pendingSnapshot,waiters=pendingResolvers;
    pendingSnapshot=null;pendingResolvers=[];
    if(window.studyOSAccountSyncBlocked){
      resolveWaiters(waiters,false);
      setStatus("Offline: local changes are saved. Reload after reconnecting to sync safely.","error");
      return false;
    }
    const user=window.studyOSAuthUser;
    if(!user?.id||user.id!==snapshot.userId||user.id!==window.studyOSAccountCacheKey.replace("studyos-account:","")){
      resolveWaiters(waiters,false);
      setStatus("Account changed. Sign in again to sync this workspace.","error");
      return false;
    }
    setStatus("Saving changes to your account…","saving");
    writeQueue=writeQueue.catch(()=>{}).then(async()=>{
      const {error}=await window.studyOSSupabase.from("studyos_user_state").upsert({
        user_id:snapshot.userId,state:snapshot.state,settings:snapshot.settings,updated_at:new Date().toISOString()
      },{onConflict:"user_id"});
      if(error)throw error;
      window.studyOSPersistenceOffline=false;
      window.studyOSNeedsInitialSync=false;
      setStatus("All changes synced.","success");
      resolveWaiters(waiters,true);
      return true;
    }).catch(error=>{
      window.studyOSPersistenceOffline=true;
      setStatus("Cloud sync failed. Your changes are saved on this device.","error",true);
      resolveWaiters(waiters,false);
      return false;
    });
    return writeQueue;
  }
  window.studyOSPersistAccountState=(state,settings)=>{
    const user=window.studyOSAuthUser,key=window.studyOSAccountCacheKey;
    if(!user?.id||!key||key!=="studyos-account:"+user.id)return Promise.resolve(false);
    const stateCopy=clone(state),settingsCopy=clone(settings||{});
    cacheFor(key,stateCopy,settingsCopy);
    if(window.studyOSAccountSyncBlocked){
      window.studyOSPersistenceOffline=true;
      setStatus("Offline: local changes are saved. Reload after reconnecting to sync safely.","error");
      return Promise.resolve(false);
    }
    pendingSnapshot={userId:user.id,state:stateCopy,settings:settingsCopy};
    const result=new Promise(resolve=>pendingResolvers.push(resolve));
    clearTimeout(writeTimer);
    writeTimer=setTimeout(()=>{writeTimer=null;flushPending();},250);
    setStatus("Saving changes to your account…","saving");
    return result;
  };
  window.studyOSRetryAccountSync=()=>{
    if(window.studyOSAccountSyncBlocked){
      setStatus("Reload StudyOS after reconnecting to safely check your account's latest cloud data.","error");
      return Promise.resolve(false);
    }
    if(!pendingSnapshot){
      const user=window.studyOSAuthUser,key=window.studyOSAccountCacheKey;
      if(!user?.id||!key)return Promise.resolve(false);
      let state=null,settings={};
      try{
        state=JSON.parse(localStorage.getItem(key+":state")||"null");
        settings=JSON.parse(localStorage.getItem(key+":settings")||"{}");
      }catch(_){}
      if(!state){setStatus("No saved local workspace was found to retry.","error");return Promise.resolve(false);}
      pendingSnapshot={userId:user.id,state:clone(state),settings:clone(settings)};
    }
    clearTimeout(writeTimer);writeTimer=null;
    return flushPending();
  };
  window.addEventListener?.("online",()=>{
    if(window.studyOSPersistenceOffline&&!window.studyOSAccountSyncBlocked)window.studyOSRetryAccountSync?.();
  });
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
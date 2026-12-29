(function(){
  const DEFAULT_STATE={deadlines:[],availability:[],activities:[],extras:[],vacations:[],exams:[],plan:[],done:[],times:[],focusSessions:[],examMeta:{},focusSpotifyUrl:"",focusSound:"deep",customSubjects:[],calendarRules:{sundayBlocked:false},pendingReviewed:[],dailyStudyLimitMinutes:null};
  const clone=value=>JSON.parse(JSON.stringify(value??{}));
  let writeQueue=Promise.resolve();
  let syncNode=null,syncMessage=null,syncRetry=null;
  const cacheFor=(key,state,settings,updatedAt=new Date().toISOString())=>{
    try{
      localStorage.setItem(key+":state",JSON.stringify(state));
      localStorage.setItem(key+":settings",JSON.stringify(settings));
      localStorage.setItem(key+":updated_at",String(updatedAt));
      return true;
    }catch(error){setStatus("Device cache unavailable. Cloud save will still be attempted.","error");return false;}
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
  window.studyOSAccountCacheKey="";
  window.studyOSAccountDataReady=(async()=>{
    const user=await window.studyOSAuthReady;
    if(!user?.id)throw new Error("StudyOS authentication is unavailable.");
    const key="studyos-account:"+user.id;
    window.studyOSAccountCacheKey=key;
    let remote=null,remoteError=null;
    try{
      const {data,error}=await window.studyOSSupabase.from("studyos_user_state").select("state,settings,updated_at").eq("user_id",user.id).maybeSingle();
      if(error)throw error;
      remote=data;
    }catch(error){remoteError=error;}
    let cachedState=null,cachedSettings=null,cachedUpdatedAt=0;
    try{
      cachedState=JSON.parse(localStorage.getItem(key+":state")||"null");
      cachedSettings=JSON.parse(localStorage.getItem(key+":settings")||"null");
      cachedUpdatedAt=Date.parse(localStorage.getItem(key+":updated_at")||"")||0;
    }catch(_){}
    if(remote){
      const remoteUpdatedAt=Date.parse(remote.updated_at||"")||0;
      // A device snapshot can be newer than the last confirmed cloud write
      // (for example, if a tab closed while a request was still in flight).
      // Preserve it and let bootstrap retry the account-scoped upsert.
      const useNewerCache=Boolean(cachedState&&cachedUpdatedAt>remoteUpdatedAt);
      window.studyOSInitialState=clone(useNewerCache?cachedState:(remote.state||DEFAULT_STATE));
      window.studyOSInitialSettings=clone(useNewerCache?cachedSettings:(remote.settings||{}));
      if(useNewerCache){
        window.studyOSPersistenceOffline=true;
        window.studyOSAccountSyncBlocked=false;
        setStatus("Recovering a newer device copy to your account…","saving");
        return {userId:user.id,source:"newer-account-cache",error:null};
      }
      cacheFor(key,window.studyOSInitialState,window.studyOSInitialSettings,remote.updated_at||new Date().toISOString());
      window.studyOSPersistenceOffline=false;
      window.studyOSAccountSyncBlocked=false;
      setStatus("All changes synced.","success");
      return {userId:user.id,source:"remote",error:null};
    }
    if(remoteError){
      window.studyOSInitialState=clone(cachedState||DEFAULT_STATE);
      window.studyOSInitialSettings=clone(cachedSettings||{});
      window.studyOSPersistenceOffline=true;
      window.studyOSAccountSyncBlocked=true;
      setStatus("Cloud connection unavailable. This account is read-only until its latest data can be checked.","error");
      return {userId:user.id,source:cachedState?"account-cache":"empty-offline",error:remoteError};
    }
    // Never import unscoped browser data into an authenticated account.
    window.studyOSInitialState=clone(cachedState||DEFAULT_STATE);
    window.studyOSInitialSettings=clone(cachedSettings||{});
    window.studyOSNeedsInitialSync=Boolean(!cachedState);
    window.studyOSPersistenceOffline=false;
    window.studyOSAccountSyncBlocked=false;
    setStatus("Account workspace ready.","success");
    return {userId:user.id,source:cachedState?"account-cache":"new-account",error:null};
  })();

  window.studyOSPersistAccountState=(state,settings)=>{
    const user=window.studyOSAuthUser,key=window.studyOSAccountCacheKey;
    if(!user?.id||!key||key!=="studyos-account:"+user.id)return Promise.resolve(false);
    const snapshot={userId:user.id,state:clone(state),settings:clone(settings||{})};
    let previousCacheTime=0;
    try{previousCacheTime=Date.parse(localStorage.getItem(key+":updated_at")||"")||0;}catch(_){}
    const snapshotUpdatedAt=new Date(Math.max(Date.now(),previousCacheTime+1)).toISOString();
    cacheFor(key,snapshot.state,snapshot.settings,snapshotUpdatedAt);
    if(window.studyOSAccountSyncBlocked){
      window.studyOSPersistenceOffline=true;
      setStatus("Cloud sync is blocked until the account can be safely reloaded.","error");
      return Promise.resolve(false);
    }
    // Queue every snapshot in order. Do not debounce important planner writes.
    const task=writeQueue.catch(()=>{}).then(async()=>{
      const activeUser=window.studyOSAuthUser;
      if(!activeUser?.id||activeUser.id!==snapshot.userId||window.studyOSAccountCacheKey!=="studyos-account:"+snapshot.userId){
        setStatus("Account changed. This update was not sent.","error");
        return false;
      }
      setStatus("Saving changes to your account…","saving");
      const {error}=await window.studyOSSupabase.from("studyos_user_state").upsert({
        user_id:snapshot.userId,state:snapshot.state,settings:snapshot.settings,updated_at:snapshotUpdatedAt
      },{onConflict:"user_id"});
      if(error)throw error;
      if(window.studyOSAuthUser?.id===snapshot.userId&&window.studyOSAccountCacheKey==="studyos-account:"+snapshot.userId){
        window.studyOSPersistenceOffline=false;
        window.studyOSNeedsInitialSync=false;
        setStatus("All changes synced.","success");
      }
      return true;
    }).catch(error=>{
      window.studyOSPersistenceOffline=true;
      setStatus("Cloud save failed. Your device copy is retained; retry sync before relying on this change elsewhere.","error",true);
      return false;
    });
    writeQueue=task.then(()=>undefined,()=>undefined);
    return task;
  };
  window.studyOSRetryAccountSync=()=>{
    if(window.studyOSAccountSyncBlocked){
      setStatus("Reload StudyOS after reconnecting so the latest account data can be checked safely.","error");
      return Promise.resolve(false);
    }
    const user=window.studyOSAuthUser,key=window.studyOSAccountCacheKey;
    if(!user?.id||key!=="studyos-account:"+user.id)return Promise.resolve(false);
    let state=null,settings={};
    try{
      state=JSON.parse(localStorage.getItem(key+":state")||"null");
      settings=JSON.parse(localStorage.getItem(key+":settings")||"{}");
    }catch(_){}
    if(!state){setStatus("No saved device copy was found to retry.","error");return Promise.resolve(false);}
    return window.studyOSPersistAccountState(state,settings);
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
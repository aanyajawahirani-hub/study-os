const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

const source=fs.readFileSync(path.join(__dirname,"..","app/js/core/account-state.js"),"utf8");
function harness(userId,{remote=new Map(),storage=new Map(),confirm=false,readError=null,writeError=null}={}){
  const writes=[];
  const localStorage={
    getItem:key=>storage.has(key)?storage.get(key):null,
    setItem:(key,value)=>storage.set(key,String(value)),
    removeItem:key=>storage.delete(key)
  };
  const window={
    studyOSAuthUser:{id:userId},
    studyOSAuthReady:Promise.resolve({id:userId}),
    confirm:()=>confirm,
    studyOSSupabase:{
      from(table){
        assert.equal(table,"studyos_user_state");
        return {
          select(){
            return {eq(_column,id){return {maybeSingle:async()=>{
              if(readError)throw readError;
              return {data:remote.get(id)||null,error:null};
            }};}};
          },
          upsert:async(payload,options)=>{
            writes.push({payload,options});
            if(writeError)return {error:writeError};
            remote.set(payload.user_id,{...payload});
            return {error:null};
          }
        };
      }
    }
  };
  vm.runInNewContext(source,{window,localStorage,JSON,Promise,Date,setTimeout,clearTimeout});
  return {window,storage,remote,writes};
}

test("planner records and local cache are isolated by authenticated account",async()=>{
  const remote=new Map(),storage=new Map();
  const a=harness("user-a",{remote,storage});
  const loadedA=await a.window.studyOSAccountDataReady;
  assert.equal(loadedA.source,"new-account");
  await a.window.studyOSPersistAccountState({deadlines:[{title:"A"}]},{timezone:"Asia/Kolkata"});
  const b=harness("user-b",{remote,storage});
  const loadedB=await b.window.studyOSAccountDataReady;
  assert.equal(loadedB.source,"new-account");
  assert.deepEqual(JSON.parse(JSON.stringify(b.window.studyOSInitialState)),{deadlines:[],availability:[],activities:[],extras:[],vacations:[],exams:[],plan:[],done:[],times:[],focusSessions:[],examMeta:{},focusSpotifyUrl:"",focusSound:"deep",calendarRules:{sundayBlocked:false},pendingReviewed:[],dailyStudyLimitMinutes:null});
  assert.equal(storage.has("studyos-account:user-a:state"),true);
  assert.equal(storage.has("studyos-account:user-b:state"),false);
  await b.window.studyOSPersistAccountState({deadlines:[{title:"B"}]},{timezone:"Asia/Singapore"});
  assert.equal(remote.get("user-a").state.deadlines[0].title,"A");
  assert.equal(remote.get("user-b").state.deadlines[0].title,"B");
});

test("legacy browser state is imported only after explicit confirmation",async()=>{
  const storage=new Map([
    ["studyos-state",JSON.stringify({deadlines:[{title:"Legacy"}]})],
    ["studyos-settings",JSON.stringify({timezone:"Asia/Kolkata"})]
  ]);
  const accepted=harness("user-c",{storage,confirm:true});
  const result=await accepted.window.studyOSAccountDataReady;
  assert.equal(result.source,"explicit-legacy-import");
  assert.equal(accepted.window.studyOSInitialState.deadlines[0].title,"Legacy");
  assert.equal(storage.has("studyos-state"),true);
  assert.equal(accepted.window.studyOSNeedsInitialSync,true);
});

test("declining legacy import leaves the old browser data untouched",async()=>{
  const legacy=JSON.stringify({deadlines:[{title:"Do not move"}]});
  const storage=new Map([["studyos-state",legacy]]);
  const declined=harness("user-d",{storage,confirm:false});
  const result=await declined.window.studyOSAccountDataReady;
  assert.equal(result.source,"new-account");
  assert.deepEqual(JSON.parse(JSON.stringify(declined.window.studyOSInitialState)).deadlines,[]);
  assert.equal(storage.get("studyos-state"),legacy);
});

test("temporary remote failure falls back only to the same account cache",async()=>{
  const storage=new Map([["studyos-account:user-e:state",JSON.stringify({deadlines:[{title:"Cached E"}]})]]);
  const fallback=harness("user-e",{storage,readError:new Error("offline")});
  const result=await fallback.window.studyOSAccountDataReady;
  assert.equal(result.source,"account-cache");
  assert.equal(fallback.window.studyOSPersistenceOffline,true);
  assert.equal(fallback.window.studyOSInitialState.deadlines[0].title,"Cached E");
});


test("failed cloud writes preserve the local snapshot and can be retried",async()=>{
  const remote=new Map(),storage=new Map();
  const offlineError=new Error("temporary write failure");
  const app=harness("user-retry",{remote,storage,writeError:offlineError});
  await app.window.studyOSAccountDataReady;
  const first=await app.window.studyOSPersistAccountState({deadlines:[{title:"Keep this"}]},{timezone:"Asia/Kolkata"});
  assert.equal(first,false);
  assert.equal(app.window.studyOSPersistenceOffline,true);
  assert.equal(JSON.parse(storage.get("studyos-account:user-retry:state")).deadlines[0].title,"Keep this");
  app.window.studyOSSupabase.from=table=>{
    assert.equal(table,"studyos_user_state");
    return {
      select(){return {eq(){return {maybeSingle:async()=>({data:null,error:null})}}}},
      upsert:async payload=>{remote.set(payload.user_id,{...payload});return {error:null}}
    };
  };
  const retried=await app.window.studyOSRetryAccountSync();
  assert.equal(retried,true);
  assert.equal(app.window.studyOSPersistenceOffline,false);
  assert.equal(remote.get("user-retry").state.deadlines[0].title,"Keep this");
});

test("rapid updates persist the latest complete snapshot without cross-account writes",async()=>{
  const remote=new Map(),storage=new Map();
  const app=harness("user-latest",{remote,storage});
  await app.window.studyOSAccountDataReady;
  const older=app.window.studyOSPersistAccountState({deadlines:[{title:"Older"}]},{timezone:"Asia/Kolkata"});
  const latest=app.window.studyOSPersistAccountState({deadlines:[{title:"Latest"}]},{timezone:"Asia/Kolkata"});
  const results=await Promise.all([older,latest]);
  assert.deepEqual(results,[true,true]);
  assert.equal(remote.get("user-latest").state.deadlines[0].title,"Latest");
  assert.equal(remote.get("user-latest").user_id,"user-latest");
});

test("a queued snapshot is never written after the authenticated account changes",async()=>{
  const remote=new Map(),storage=new Map();
  const app=harness("user-before-switch",{remote,storage});
  await app.window.studyOSAccountDataReady;
  const pending=app.window.studyOSPersistAccountState({deadlines:[{title:"Belongs to original account"}]},{timezone:"Asia/Kolkata"});
  app.window.studyOSAuthUser={id:"user-after-switch"};
  const result=await pending;
  assert.equal(result,false);
  assert.equal(remote.has("user-before-switch"),false);
  assert.equal(remote.has("user-after-switch"),false);
  assert.equal(app.writes.length,0);
  assert.equal(JSON.parse(storage.get("studyos-account:user-before-switch:state")).deadlines[0].title,"Belongs to original account");
});

test("a failed initial account read blocks writes until a fresh account check",async()=>{
  const remote=new Map(),storage=new Map();
  const app=harness("user-read-failed",{remote,storage,readError:new Error("temporary read failure")});
  const loaded=await app.window.studyOSAccountDataReady;
  assert.equal(loaded.source,"empty-offline");
  const saved=await app.window.studyOSPersistAccountState({deadlines:[{title:"Keep locally"}]},{timezone:"Asia/Kolkata"});
  assert.equal(saved,false);
  assert.equal(await app.window.studyOSRetryAccountSync(),false);
  assert.equal(app.writes.length,0);
  assert.equal(remote.has("user-read-failed"),false);
  assert.equal(JSON.parse(storage.get("studyos-account:user-read-failed:state")).deadlines[0].title,"Keep locally");
});

(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.StudyOSSchedulingCore=api;
})(typeof window!=="undefined"?window:globalThis,function(){
  function parseDate(dateString){
    if(typeof dateString!=="string"||!/^\\d{4}-\\d{2}-\\d{2}$/.test(dateString))throw new TypeError("A valid ISO date is required.");
    const [year,month,day]=dateString.split("-").map(Number);
    const date=new Date(Date.UTC(year,month-1,day,12));
    if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)throw new TypeError("A valid ISO date is required.");
    return date;
  }
  function addDays(dateString,offset){
    const date=parseDate(dateString);
    date.setUTCDate(date.getUTCDate()+Number(offset||0));
    return date.toISOString().slice(0,10);
  }
  function dayOfWeek(dateString){return parseDate(dateString).getUTCDay();}
  function mergeWindows(windows,toMinutes,formatTime){
    const normalized=(windows||[]).map(window=>({start:toMinutes(window.start),end:toMinutes(window.end)}))
      .filter(window=>Number.isFinite(window.start)&&Number.isFinite(window.end)&&window.end>window.start)
      .sort((a,b)=>a.start-b.start);
    const merged=normalized.reduce((result,item)=>{
      const last=result[result.length-1];
      if(last&&item.start<=last.end)last.end=Math.max(last.end,item.end);
      else result.push({...item});
      return result;
    },[]);
    return merged.map(window=>({start:formatTime(window.start),end:formatTime(window.end)}));
  }
  function freeSlices(start,end,blocked){
    const slices=[];let cursor=start;
    (blocked||[]).forEach(interval=>{
      if(interval.start>cursor)slices.push([cursor,Math.min(interval.start,end)]);
      cursor=Math.max(cursor,interval.end);
    });
    if(cursor<end)slices.push([cursor,end]);
    return slices.filter(slice=>slice[1]>slice[0]);
  }
  function allocateStudySessionsForDay(options){
    const {date,tasks,windows,blocked,dailyBudget,sessionMinutes,breakMinutes,minBlockMinutes,toMinutes,formatTime,taskToken}=options;
    const remaining=(tasks||[]).map(task=>({...task}));
    const blocks=[];let budget=Math.max(0,Number(dailyBudget)||0);
    for(const window of windows||[]){
      if(budget<minBlockMinutes)break;
      const slices=freeSlices(toMinutes(window.start),toMinutes(window.end),blocked);
      for(const slice of slices){
        let cursor=slice[0],limit=slice[1];
        while(cursor+minBlockMinutes<=limit&&budget>=minBlockMinutes){
          const target=remaining.find(task=>task.remaining>=minBlockMinutes&&task.due>=date);
          if(!target)break;
          const duration=Math.min(target.remaining,sessionMinutes,limit-cursor,budget);
          if(duration<minBlockMinutes)break;
          blocks.push({
            id:date+"-"+formatTime(cursor)+"-"+taskToken(target),
            date,start:formatTime(cursor),duration,
            subject:target.subject,task:target.title,kind:target.kind||"deadline"
          });
          target.remaining-=duration;
          cursor+=duration+breakMinutes;
          budget=Math.max(0,budget-duration);
        }
      }
    }
    return {blocks,remaining,dailyBudget:budget};
  }
  function commitmentActiveOnDay(item,key,dow){
    const from=item.from||item.date||"9999-12-31";
    const to=item.to||item.date||from;
    if(key<from||key>to)return false;
    if(item.repeat&&Array.isArray(item.slots)&&item.slots.length)return item.slots.some(slot=>Array.isArray(slot.days)&&slot.days.includes(Number(dow)));
    if(item.day!==undefined&&item.day!==null)return Number(item.day)===Number(dow);
    return true;
  }
  function isDateUnavailable(date,vacations,sundayBlocked){
    const closed=(vacations||[]).some(item=>date>=item.start&&date<=item.end&&(item.scope==="all"||item.scope==="personal"||item.scope==="study"));
    return closed||(!!sundayBlocked&&dayOfWeek(date)===0);
  }
  return {addDays,dayOfWeek,mergeWindows,freeSlices,allocateStudySessionsForDay,commitmentActiveOnDay,isDateUnavailable};
});

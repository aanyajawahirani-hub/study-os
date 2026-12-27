const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const PRIORITIES = new Set(["high", "medium", "low"]);
const SCOPES = new Set(["school", "tuition", "class", "personal", "other", "club", "sport", "robotics", "competition"]);

const text = (v, max) => typeof v === "string" && v.trim().length > 0 ? v.trim().slice(0, max) : null;
const number = (v, min, max, integer = false) => {
  const n = v;
  return typeof n === "number" && Number.isFinite(n) && n >= min && n <= max && (!integer || Number.isInteger(n)) ? n : null;
};
const date = v => { if (typeof v !== "string" || !DATE.test(v)) return null; const [y,m,d]=v.split("-").map(Number); const parsed=new Date(Date.UTC(y,m-1,d)); return parsed.getUTCFullYear()===y && parsed.getUTCMonth()===m-1 && parsed.getUTCDate()===d ? v : null; };
const time = v => typeof v === "string" && TIME.test(v) ? v : null;
const day = v => number(v, 0, 6, true);
const match = v => text(v, 100);
const scope = v => SCOPES.has(v) ? v : "other";

function cleanAction(a) {
  if (!a || typeof a !== "object" || Array.isArray(a) || typeof a.type !== "string") return null;
  switch (a.type) {
    case "add_deadline": {
      const subject=text(a.subject,80), title=text(a.title,120), due=date(a.due), minutes=a.minutes===undefined||a.minutes===null?null:number(a.minutes,1,2000,true);
      if (!subject || !title || !due || (a.minutes!==undefined&&a.minutes!==null&&minutes===null)) return null;
      return {type:a.type,subject,title,due,minutes,priority:PRIORITIES.has(a.priority)?a.priority:"medium"};
    }
    case "update_deadline": {
      const m=match(a.match); if(!m) return null;
      const out={type:a.type,match:m};
      if(a.subject!==undefined){out.subject=text(a.subject,80);if(!out.subject)return null;}
      if(a.title!==undefined){out.title=text(a.title,120);if(!out.title)return null;}
      if(a.due!==undefined){out.due=date(a.due);if(!out.due)return null;}
      if(a.minutes!==undefined){out.minutes=a.minutes===null?null:number(a.minutes,1,2000,true);if(a.minutes!==null&&out.minutes===null)return null;}
      if(a.priority!==undefined){if(!PRIORITIES.has(a.priority))return null;out.priority=a.priority;}
      return out;
    }
    case "remove_deadline": case "remove_activity": case "remove_extra": case "remove_vacation": case "remove_exam": {
      const m=match(a.match); return m?{type:a.type,match:m}:null;
    }
    case "set_availability": {
      const d=day(a.day), start=time(a.start), end=time(a.end);
      return d!==null && start && end && start<end ? {type:a.type,day:d,start,end}:null;
    }
    case "remove_availability": { const d=day(a.day); return d===null?null:{type:a.type,day:d}; }
    case "set_vacation": {
      const start=date(a.start),end=date(a.end);
      return start&&end&&start<=end?{type:a.type,start,end,scope:scope(a.scope)}:null;
    }
    case "add_activity": {
      const title=text(a.title,100), d=date(a.date), start=time(a.start), end=time(a.end);
      if(!title||!d||!start||!end||start>=end)return null;
      return {type:a.type,title,scope:scope(a.scope),date:d,start,end,location:text(a.location||"",120)||""};
    }
    case "add_extra": {
      const title=text(a.title,100),d=day(a.day),start=time(a.start),end=time(a.end);
      const hasRange=a.from!==undefined||a.to!==undefined;
      const from=hasRange?date(a.from):null,to=hasRange?date(a.to):null;
      if(!title||d===null||!start||!end||start>=end||(hasRange&&(!from||!to||to<from)))return null;
      return {type:a.type,title,scope:scope(a.scope),day:d,start,end,note:text(a.note||"",120)||"",...(hasRange?{from,to}:{})};
    }
    case "clear_vacations": case "clear_plan": return {type:a.type};
    case "set_calendar_rule": return typeof a.sundayBlocked==="boolean"?{type:a.type,sundayBlocked:a.sundayBlocked}:null;
    case "add_exam": {
      const subject=text(a.subject,80),d=date(a.date),syllabusHours=number(a.syllabusHours,0,500),pyqCount=number(a.pyqCount,0,500,true),sampleCount=number(a.sampleCount,0,200,true),pyqMinutes=number(a.pyqMinutes,1,600,true),sampleMinutes=number(a.sampleMinutes,1,600,true),errorMinutes=number(a.errorMinutes,1,600,true),finalDays=number(a.finalDays,0,14,true),finalMinutes=number(a.finalMinutes,1,600,true);
      if(!subject||!d||[syllabusHours,pyqCount,sampleCount,pyqMinutes,sampleMinutes,errorMinutes,finalDays,finalMinutes].some(v=>v===null))return null;
      return {type:a.type,subject,date:d,syllabusHours,pyqCount,sampleCount,pyqMinutes,sampleMinutes,errorMinutes,finalDays,finalMinutes};
    }
    case "update_exam": {
      const m=match(a.match);if(!m)return null;
      const out={type:a.type,match:m};
      if(a.subject!==undefined){out.subject=text(a.subject,80);if(!out.subject)return null;}
      if(a.date!==undefined){out.date=date(a.date);if(!out.date)return null;}
      const limits={syllabusHours:[0,500],pyqCount:[0,500],pyqMinutes:[1,600],sampleCount:[0,200],sampleMinutes:[1,600],errorMinutes:[1,600],finalDays:[0,14],finalMinutes:[1,600]};
      for(const k of Object.keys(limits)){if(a[k]!==undefined){out[k]=number(a[k],limits[k][0],limits[k][1],true);if(out[k]===null)return null;}}
      return out;
    }
    default: return null;
  }
}

function validateAIResult(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  if (typeof value.reply !== "string" || value.reply.length > 2000) return null;
  if (!Array.isArray(value.actions) || value.actions.length > 20) return null;
  const actions=value.actions.map(cleanAction);
  if(actions.some(action=>action===null))return null;
  const estimate=value.estimateMinutes===null||value.estimateMinutes===undefined?null:number(value.estimateMinutes,0,2000,true);
  if(value.estimateMinutes!==null&&value.estimateMinutes!==undefined&&estimate===null)return null;
  return {reply:value.reply.trim().slice(0,1000),estimateMinutes:estimate,actions};
}
module.exports={cleanAction,validateAIResult};

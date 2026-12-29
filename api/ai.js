import { Redis } from "@upstash/redis";
import authenticate from "./_lib/auth.js";
import aiValidation from "./_lib/ai-validation.js";
const { validateAIResult } = aiValidation;

export default async function handler(req,res){
  if(req.method!=="POST")return res.status(405).json({error:"Method not allowed"});

  const auth=await authenticate(req);
  if(auth.error)return res.status(auth.status).json({error:auth.error});

  const origin=req.headers.origin;
  const allowedOrigins=new Set([process.env.STUDYOS_APP_ORIGIN,"https://study-os-xi-three.vercel.app","https://study-k0ehdto7a-aanyajawahirani-hub.vercel.app"].filter(Boolean));
  if(origin && !allowedOrigins.has(origin))return res.status(403).json({error:"Origin not allowed"});

  /* Abuse guard: AI calls are metered. Keep the public endpoint from becoming an open relay. */
  try{
    const redis=Redis.fromEnv();
    const ip=String(req.headers["x-forwarded-for"]||req.headers["x-real-ip"]||"unknown").split(",")[0].trim().slice(0,80);
    const bucket=Math.floor(Date.now()/3600000);
    const key=`studyos:ai-rate:${ip}:${bucket}`;
    const count=await redis.incr(key);
    if(count===1)await redis.expire(key,3700);
    if(count>30)return res.status(429).json({error:"AI rate limit reached. Try again later."});
  }catch(_){
    if(process.env.NODE_ENV==="production")return res.status(503).json({error:"Planner AI is temporarily unavailable because request protection could not be verified."});
  }

  // StudyOS uses Groq explicitly; provider selection is not inferred from unrelated secrets.
  const apiKey=process.env.GROQ_API_KEY;
  if(!apiKey)return res.status(503).json({error:"Groq is not configured. Add GROQ_API_KEY to the server environment."});

  const body=req.body||{};
  const message=typeof body.message==="string"?body.message.slice(0,4000):"";
  const context=body.context&&typeof body.context==="object"&&!Array.isArray(body.context)?body.context:{};
  const attachment=body.attachment&&typeof body.attachment==="object"?body.attachment:null;
  if(body.mode!==undefined&&!["planner","estimate_deadline"].includes(body.mode))return res.status(400).json({error:"Unsupported AI request mode"});
  const mode=body.mode==="estimate_deadline"?"estimate_deadline":"planner";
  let timezone="Asia/Kolkata";
  if(typeof context.timezone==="string"){
    try{new Intl.DateTimeFormat("en",{timeZone:context.timezone});timezone=context.timezone;}catch(_){}
  }
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());

  const baseURL="https://api.groq.com/openai/v1";
  const model=process.env.GROQ_MODEL||"openai/gpt-oss-20b";

  const system=`You are StudyOS, an action-taking student scheduling assistant. You are not a generic chatbot. Your job is to change the user's planner state when they ask.

Current state:
${JSON.stringify(context)}

Rules:
- Return ONLY valid JSON.
- Reply must be short and concrete.
- If the user gives a deadline, add or update a deadline action.
- If the user gives available study hours, add availability actions. day uses 0=Sunday through 6=Saturday.
- If the user says they are on vacation, travelling, unavailable, or cannot study on dates, add set_vacation actions.
- If the user changes a previous fact, use remove_deadline, remove_availability, remove_activity, or remove_extra before adding the corrected fact when needed.
- Never invent a schedule, deadline, free time, exam date, or exact required study duration as a fact. When asked to estimate workload, return an approximate estimate clearly marked as an estimate.
- The user may give incomplete information. Prefer changing the existing planner state with the smallest set of actions needed rather than asking them to manually repeat it.
- For deadline workload estimates, consider subject, task type, priority, and any context in the message. Return an approximate estimate in minutes when mode=estimate_deadline.
- If a schedule image is attached, extract classes, tuition, activities, and explicit free/study windows. Treat fixed commitments as unavailable and only create study availability when the image or user's text clearly indicates free/study time.
- If the user mentions a fixed appointment, class, tuition session, meeting, family commitment, trip event, or other one-off commitment, use add_activity. Use scope=school, tuition, class, personal, or other. with {title,date,start,end,location}. These are protected from study scheduling.
- If the user mentions a recurring club, sport, robotics session, music class, competition practice, or other weekly commitment, use add_extra. Use scope=club, sport, robotics, competition, or other. with {title,day,start,end,note,from,to}. day uses 0=Sunday through 6=Saturday. If the user gives no date range, omit from and to; the client will start the recurring commitment today and keep it active indefinitely. These are protected from study scheduling.
- If the user asks to remove or cancel an activity or recurring commitment, use remove_activity or remove_extra with a distinctive match.
- If the user asks to "plan", "replan", "move", "change", "remove", or "cancel", make the state-changing actions needed. The client will regenerate the plan after applying them.
- For a vacation, do not add individual fake study blocks. Use a protected date range.
- Use ISO dates YYYY-MM-DD. Today is ${today} in ${timezone}.
- Actions allowed: add_deadline {subject,title,due,minutes,priority}, update_deadline {match,subject,title,due,minutes,priority}, remove_deadline {match}, set_availability {day,start,end}, remove_availability {day}, add_activity {title,scope,date,start,end,location}, remove_activity {match}, add_extra {title,scope,day,start,end,note}, remove_extra {match}, set_vacation {start,end,scope}, remove_vacation {match}, clear_vacations {}, clear_plan {}, set_calendar_rule {sundayBlocked}, add_exam {subject,date,syllabusHours,pyqCount,pyqMinutes,sampleCount,sampleMinutes,errorMinutes,finalDays,finalMinutes}, update_exam {match,subject,date,pyqCount,sampleCount,finalDays}, remove_exam {match}.
- For an exam, understand the user's requested PYQ count, sample-paper count, and final-revision time. Do not invent those quantities when the user has explicitly specified them.
JSON shape:
{"reply":"string","estimateMinutes":0,"actions":[{"type":"..."}]}
When mode=estimate_deadline, return estimateMinutes as a positive approximate number and actions as an empty array unless the user explicitly asked for a planner change.`;

  let content;
  if(attachment&&attachment.type==="image"){
    content=[
      {type:"text",text:message||"Read this schedule and update my StudyOS planner from it."},
      {type:"image_url",image_url:{url:attachment.data}}
    ];
  }else{
    content=message+(attachment&&attachment.data?"\n\nUploaded schedule text:\n"+String(attachment.data).slice(0,50000):"");
  }

  try{
    const r=await fetch(baseURL+"/chat/completions",{
      method:"POST",
      headers:{
        "content-type":"application/json",
        "authorization":"Bearer "+apiKey
      },
      body:JSON.stringify({
        model,
        messages:[{role:"system",content:system},{role:"user",content}],
        temperature:.1,
        max_completion_tokens:1800,
        response_format:{type:"json_object"}
      })
    });

    const data=await r.json();
    if(!r.ok){
      const providerMessage=String(data?.error?.message||data?.message||"").slice(0,300);
      return res.status(502).json({error:providerMessage?`Planner AI provider error: ${providerMessage}`:"Planner AI provider error"});
    }

    let parsed;
    try{
      parsed=JSON.parse(data.choices?.[0]?.message?.content||"{}");
    }catch(e){
      return res.status(502).json({error:"Planner AI returned invalid data"});
    }

    const validated=validateAIResult(parsed);
    if(!validated)return res.status(502).json({error:"Planner AI returned data that did not match the required response format"});
    if(mode==="estimate_deadline"&&(validated.actions.length!==0||!Number.isFinite(validated.estimateMinutes)||validated.estimateMinutes<15))
      return res.status(502).json({error:"Planner AI did not return a valid estimate-only response"});
    return res.status(200).json(validated);
  }catch(e){
    return res.status(500).json({error:"Planner AI request failed"});
  }
}

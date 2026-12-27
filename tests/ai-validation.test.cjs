const test = require("node:test");
const assert = require("node:assert/strict");
const { cleanAction, validateAIResult } = require("../api/_lib/ai-validation.js");

test("accepts a valid deadline action and strips unapproved properties", () => {
  const result=cleanAction({type:"add_deadline",subject:"Math",title:"Practice",due:"2027-01-10",minutes:90,priority:"high",admin:true});
  assert.deepEqual(result,{type:"add_deadline",subject:"Math",title:"Practice",due:"2027-01-10",minutes:90,priority:"high"});
  assert.equal(cleanAction({type:"add_deadline",subject:"Math",title:"Unestimated task",due:"2027-01-10"}).minutes,null);
});

test("rejects impossible dates and invalid time windows", () => {
  assert.equal(cleanAction({type:"add_deadline",subject:"Math",title:"Task",due:"2027-02-31",minutes:60}),null);
  assert.equal(cleanAction({type:"set_availability",day:1,start:"18:00",end:"08:00"}),null);
  assert.equal(cleanAction({type:"add_activity",title:"Class",date:"2027-01-01",start:"09:00",end:"09:00"}),null);
});

test("rejects unknown action types and invalid day indexes", () => {
  assert.equal(cleanAction({type:"delete_account"}),null);
  assert.equal(cleanAction({type:"set_availability",day:7,start:"09:00",end:"10:00"}),null);
  assert.equal(cleanAction({type:"set_availability",day:"1",start:"09:00",end:"10:00"}),null);
});

test("rejects the entire response when any action is malformed", () => {
  assert.equal(validateAIResult({reply:"Updated.",estimateMinutes:45,actions:[
    {type:"clear_plan"},{type:"delete_everything"},{type:"remove_deadline",match:"Math test"}
  ]}),null);
  assert.deepEqual(validateAIResult({reply:"Updated.",estimateMinutes:45,actions:[
    {type:"clear_plan"},{type:"remove_deadline",match:"Math test"}
  ]}),{reply:"Updated.",estimateMinutes:45,actions:[{type:"clear_plan"},{type:"remove_deadline",match:"Math test"}]});
});

test("rejects malformed response envelopes and out-of-range estimates", () => {
  assert.equal(validateAIResult({reply:"ok",estimateMinutes:99999,actions:[]}),null);
  assert.equal(validateAIResult({reply:"ok",actions:"not-an-array"}),null);
  assert.equal(validateAIResult({reply:12,actions:[]}),null);
});

test("validates exam counts and caps", () => {
  assert.equal(cleanAction({type:"add_exam",subject:"Science",date:"2027-02-01",syllabusHours:5,pyqCount:20,sampleCount:2,pyqMinutes:60,sampleMinutes:120,errorMinutes:45,finalDays:2,finalMinutes:60}).type,"add_exam");
  assert.equal(cleanAction({type:"add_exam",subject:"Science",date:"2027-02-01",syllabusHours:5,pyqCount:-1,sampleCount:2,pyqMinutes:60,sampleMinutes:120,errorMinutes:45,finalDays:2,finalMinutes:60}),null);
});

test("validates updates, removals, availability and calendar rules", () => {
  assert.deepEqual(cleanAction({type:"update_deadline",match:"Math",minutes:null}),{type:"update_deadline",match:"Math",minutes:null});
  assert.deepEqual(cleanAction({type:"remove_availability",day:6}),{type:"remove_availability",day:6});
  assert.deepEqual(cleanAction({type:"set_calendar_rule",sundayBlocked:true}),{type:"set_calendar_rule",sundayBlocked:true});
  assert.deepEqual(cleanAction({type:"remove_exam",match:"Science"}),{type:"remove_exam",match:"Science"});
  assert.deepEqual(cleanAction({type:"update_exam",match:"Science",pyqCount:0,sampleCount:0,syllabusHours:0,pyqMinutes:45,sampleMinutes:90,errorMinutes:30,finalDays:0,finalMinutes:60}),{type:"update_exam",match:"Science",pyqCount:0,sampleCount:0,syllabusHours:0,pyqMinutes:45,sampleMinutes:90,errorMinutes:30,finalDays:0,finalMinutes:60});
  assert.equal(cleanAction({type:"update_exam",match:"Science",sampleCount:201}),null);
});

test("validates activities, recurring commitments and vacation ranges", () => {
  assert.equal(cleanAction({type:"add_activity",title:"Tuition",date:"2027-01-03",start:"16:00",end:"17:30",scope:"tuition"}).type,"add_activity");
  assert.equal(cleanAction({type:"add_extra",title:"Robotics",day:6,start:"10:00",end:"12:00",scope:"robotics"}).type,"add_extra");
  assert.deepEqual(cleanAction({type:"add_extra",title:"Robotics",day:6,start:"10:00",end:"12:00",from:"2027-01-01",to:"2027-03-31"}),{type:"add_extra",title:"Robotics",scope:"other",day:6,start:"10:00",end:"12:00",note:"",from:"2027-01-01",to:"2027-03-31"});
  assert.equal(cleanAction({type:"add_extra",title:"Robotics",day:6,start:"10:00",end:"12:00",from:"2027-03-31",to:"2027-01-01"}),null);
  assert.equal(cleanAction({type:"set_vacation",start:"2027-01-01",end:"2027-01-04"}).type,"set_vacation");
  assert.equal(cleanAction({type:"set_vacation",start:"2027-01-05",end:"2027-01-04"}),null);
});

test("rejects invalid values instead of coercing strings to numbers", () => {
  assert.equal(cleanAction({type:"add_deadline",subject:"Math",title:"Task",due:"2027-01-01",minutes:"60"}),null);
  assert.equal(cleanAction({type:"update_exam",match:"Science",pyqCount:"12"}),null);
});

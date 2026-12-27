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

test("validates the response envelope and filters malformed actions", () => {
  const result=validateAIResult({reply:"Updated.",estimateMinutes:45,actions:[
    {type:"clear_plan"},
    {type:"delete_everything"},
    {type:"remove_deadline",match:"Math test"}
  ]});
  assert.deepEqual(result,{reply:"Updated.",estimateMinutes:45,actions:[
    {type:"clear_plan"},{type:"remove_deadline",match:"Math test"}
  ]});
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

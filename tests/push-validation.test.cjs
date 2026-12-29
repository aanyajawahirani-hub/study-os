const test=require("node:test");
const assert=require("node:assert/strict");
const {isAllowedPushEndpoint,isValidPushSubscription}=require("../api/_lib/push-validation.js");

const keys={p256dh:"B".repeat(87),auth:"A".repeat(22)};
const subscription=endpoint=>({endpoint,keys});

test("accepts supported browser push service endpoints",()=>{
  for(const endpoint of [
    "https://fcm.googleapis.com/fcm/send/example",
    "https://updates.push.services.mozilla.com/wpush/v2/example",
    "https://web.push.apple.com/example",
    "https://wns2-bl2p.notify.windows.com/w/?token=example"
  ]){
    assert.equal(isAllowedPushEndpoint(endpoint),true);
    assert.equal(isValidPushSubscription(subscription(endpoint)),true);
  }
});

test("rejects insecure, local, private, and unrecognized push endpoints",()=>{
  for(const endpoint of [
    "http://fcm.googleapis.com/fcm/send/example",
    "https://localhost/push",
    "https://127.0.0.1/push",
    "https://192.168.1.10/push",
    "https://attacker.example/push",
    "https://fcm.googleapis.com.attacker.example/push",
    "https://user:pass@fcm.googleapis.com/push",
    "https://fcm.googleapis.com:8443/push"
  ])assert.equal(isAllowedPushEndpoint(endpoint),false,endpoint);
});

test("rejects malformed subscription keys and expiration values",()=>{
  assert.equal(isValidPushSubscription({endpoint:"https://fcm.googleapis.com/fcm/send/example",keys:{p256dh:"short",auth:"A".repeat(22)}}),false);
  assert.equal(isValidPushSubscription({endpoint:"https://fcm.googleapis.com/fcm/send/example",keys:{p256dh:"B".repeat(87),auth:"A".repeat(22)},expirationTime:"later"}),false);
  assert.equal(isValidPushSubscription(subscription("https://fcm.googleapis.com/fcm/send/example")),true);
});

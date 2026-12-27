const ALLOWED_PUSH_HOSTS=new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.services.mozilla.com",
  "web.push.apple.com",
  "notify.windows.com"
]);

function isAllowedPushEndpoint(value){
  if(typeof value!=="string"||value.length>2048)return false;
  try{
    const url=new URL(value);
    const host=url.hostname.toLowerCase();
    return url.protocol==="https:"&&!url.username&&!url.password&&!url.port&&
      (ALLOWED_PUSH_HOSTS.has(host)||host.endsWith(".notify.windows.com"));
  }catch(_){return false;}
}

function isValidPushSubscription(subscription){
  if(!subscription||typeof subscription!=="object"||Array.isArray(subscription))return false;
  if(!isAllowedPushEndpoint(subscription.endpoint))return false;
  const keys=subscription.keys;
  if(!keys||typeof keys!=="object")return false;
  for(const key of ["p256dh","auth"]){
    if(typeof keys[key]!=="string"||keys[key].length<16||keys[key].length>200||!/^[A-Za-z0-9_-]+$/.test(keys[key]))return false;
  }
  if(subscription.expirationTime!==undefined&&subscription.expirationTime!==null&&
     (typeof subscription.expirationTime!=="number"||!Number.isFinite(subscription.expirationTime)))return false;
  return true;
}

module.exports={isAllowedPushEndpoint,isValidPushSubscription};

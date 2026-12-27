const { Redis } = require("@upstash/redis");
const authenticate = require("./_lib/auth");
const { isValidPushSubscription } = require("./_lib/push-validation");

module.exports = async function (req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const auth = await authenticate(req);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });
  try {
    const subscription = req.body && req.body.subscription;
    if (!isValidPushSubscription(subscription)) {
      return res.status(400).json({ error: "Invalid or unsupported push subscription endpoint" });
    }
    const redis = Redis.fromEnv();
    const userId = auth.user.id;
    await redis.sadd("studyos:users", userId);
    await redis.sadd("studyos:user:" + userId + ":subscriptions", JSON.stringify(subscription));
    return res.status(200).json({ ok: true });
  } catch (_) {
    return res.status(503).json({ error: "Push storage is not configured yet" });
  }
};

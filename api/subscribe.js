const { Redis } = require("@upstash/redis");
const authenticate = require("./_lib/auth");

module.exports = async function (req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const auth = await authenticate(req);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });
  try {
    const subscription = req.body && req.body.subscription;
    if (!subscription || typeof subscription.endpoint !== "string" ||
        !subscription.endpoint.startsWith("https://") ||
        !subscription.keys || !subscription.keys.p256dh || !subscription.keys.auth) {
      return res.status(400).json({ error: "Invalid push subscription" });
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

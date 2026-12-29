const { Redis } = require("@upstash/redis");
const webpush = require("web-push");
const { isValidPushSubscription } = require("./_lib/push-validation");

module.exports = async function (req, res) {
  const expected = process.env.STUDYOS_CRON_SECRET;
  if (!expected || req.headers.authorization !== "Bearer " + expected) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (!process.env.VAPID_EMAIL || !process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    return res.status(503).json({ error: "Push delivery is not configured" });
  }

  try {
    const redis = Redis.fromEnv();
    const userIds = await redis.smembers("studyos:users");
    webpush.setVapidDetails("mailto:" + process.env.VAPID_EMAIL, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
    let sent = 0;
    let checked = 0;

    for (const userId of userIds) {
      const settings = await redis.get("studyos:user:" + userId + ":reminders");
      if (!settings || !Array.isArray(settings.reminders)) continue;
      const timezone = settings.timezone || "Asia/Kolkata";
      let parts, today;
      try {
        parts = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
        today = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      } catch (_) { continue; }

      const hour = Number(parts.find((part) => part.type === "hour").value);
      const minute = Number(parts.find((part) => part.type === "minute").value);
      const nowMinutes = hour * 60 + minute;
      const subscriptionsKey = "studyos:user:" + userId + ":subscriptions";
      const subscriptions = await redis.smembers(subscriptionsKey);
      if (!subscriptions.length) continue;

      for (const reminder of settings.reminders) {
        if (!reminder.enabled || !/^([01]\d|2[0-3]):[0-5]\d$/.test(reminder.time || "")) continue;
        const [rh, rm] = reminder.time.split(":").map(Number);
        const elapsed = nowMinutes - (rh * 60 + rm);
        if (elapsed < 0 || elapsed > 15) continue;
        const sentKey = "studyos:sent:" + userId + ":" + today + ":" + reminder.id + ":" + reminder.time;
        if (await redis.get(sentKey)) continue;
        checked++;
        let delivered = 0;

        for (const serialized of subscriptions) {
          try {
            const subscription = typeof serialized === "string" ? JSON.parse(serialized) : serialized;
            if(!isValidPushSubscription(subscription)){await redis.srem(subscriptionsKey,serialized);continue;}
            await webpush.sendNotification(subscription, JSON.stringify({
              title: "StudyOS ✦",
              body: reminder.message || "Your next study block is waiting.",
              url: "/app/",
            }));
            delivered++;
            sent++;
          } catch (error) {
            const statusCode = error.statusCode || error.status;
            if (statusCode === 404 || statusCode === 410) await redis.srem(subscriptionsKey, serialized);
          }
        }
        if (delivered > 0) await redis.set(sentKey, "1", { ex: 172800 });
      }
    }
    return res.status(200).json({ ok: true, users: userIds.length, checked, sent });
  } catch (_) {
    return res.status(500).json({ error: "Reminder processing failed" });
  }
};

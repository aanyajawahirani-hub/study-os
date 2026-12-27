const { Redis } = require("@upstash/redis");
const authenticate = require("./_lib/auth");

module.exports = async function (req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const auth = await authenticate(req);
  if (auth.error) return res.status(auth.status).json({ error: auth.error });
  try {
    const body = req.body || {};
    const times = Array.isArray(body.times) ? body.times.slice(0, 10) : [];
    const labels = Array.isArray(body.labels) ? body.labels : [];
    const timezone = typeof body.timezone === "string" ? body.timezone : "Asia/Kolkata";
    try { new Intl.DateTimeFormat("en", { timeZone: timezone }); }
    catch (_) { return res.status(400).json({ error: "Invalid timezone" }); }

    const reminders = [];
    times.forEach((time, index) => {
      if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return;
      const label = typeof labels[index] === "string" ? labels[index].slice(0, 120) : "Your next study block";
      reminders.push({ id: "start-" + index, time, enabled: true, message: label + " is ready. Open StudyOS and start now." });
      const [hour, minute] = time.split(":").map(Number);
      const check = (hour * 60 + minute + 10) % (24 * 60);
      reminders.push({
        id: "check-" + index,
        time: String(Math.floor(check / 60)).padStart(2, "0") + ":" + String(check % 60).padStart(2, "0"),
        enabled: true,
        message: "Did you start yet? Open StudyOS and check in. Your study block is waiting.",
      });
    });

    const redis = Redis.fromEnv();
    const userId = auth.user.id;
    await redis.sadd("studyos:users", userId);
    await redis.set("studyos:user:" + userId + ":reminders", { timezone, reminders });
    return res.status(200).json({ ok: true, count: reminders.length });
  } catch (_) {
    return res.status(503).json({ error: "Reminder storage is not configured yet" });
  }
};

const SUPABASE_URL = process.env.SUPABASE_URL || "https://oepeyvbtbjpvkmvsdxbw.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_GHWEOy9U2v48gJhhjXbWIQ_ZHJo3NtF";

module.exports = async function authenticate(req) {
  const header = req.headers.authorization || "";
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return { error: "Authentication required", status: 401 };
  try {
    const response = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + token },
    });
    if (response.status === 401 || response.status === 403) return { error: "Your session is invalid or expired. Please sign in again.", status: 401 };
    if (!response.ok) return { error: "Authentication service is temporarily unavailable", status: 503 };
    const user = await response.json();
    if (!user || !user.id) return { error: "Unable to verify account", status: 401 };
    return { user };
  } catch (_) {
    return { error: "Authentication service is temporarily unavailable", status: 503 };
  }
};

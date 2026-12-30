// Vercel Cron calls this once a day (see vercel.json) so the free Supabase
// project sees regular traffic and is not paused after 7 idle days.
// It only reads one public row with the public anon key.

export default async function handler(req, res) {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

  if (!url || !key) {
    return res.status(500).json({ ok: false, error: 'Supabase env vars are not set' });
  }

  try {
    const response = await fetch(`${url}/rest/v1/drinks?select=id&limit=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    return res.status(response.ok ? 200 : 502).json({ ok: response.ok, status: response.status, at: new Date().toISOString() });
  } catch (error) {
    return res.status(502).json({ ok: false, error: 'Supabase is unreachable' });
  }
}

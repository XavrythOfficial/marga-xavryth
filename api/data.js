const SB = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_KEY;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

async function sb(path, opt = {}) {
  const r = await fetch(`${SB}/rest/v1/${path}`, { ...opt, headers: { ...H, ...(opt.headers || {}) } });
  const t = await r.text();
  try { return JSON.parse(t); } catch { return t; }
}

module.exports = async (req, res) => {
  try {
    const { action, username, newsletter, q } = req.body || {};

    if (action === 'list') {
      const data = await sb(`data?username=eq.${encodeURIComponent(username)}&select=*`);
      const s = await sb(`settings?select=*&limit=1`);
      const settings = Array.isArray(s) && s[0] ? s[0] : { add_open: true };
      return res.json({ data: Array.isArray(data) ? data : [], settings });
    }

    if (action === 'add') {
      const id = String(newsletter || '').trim();
      if (!/^\d+@newsletter$/.test(id)) return res.json({ error: 'Format ID salah, contoh 120363xxx@newsletter' });
      const s = await sb(`settings?select=*&limit=1`);
      if (Array.isArray(s) && s[0] && s[0].add_open === false) return res.json({ error: 'Add ID lagi ditutup admin' });
      const users = await sb(`users?username=eq.${encodeURIComponent(username)}&select=*`);
      if (!Array.isArray(users) || !users[0]) return res.json({ error: 'User tidak ditemukan' });
      const mine = await sb(`data?username=eq.${encodeURIComponent(username)}&select=newsletter`);
      if (Array.isArray(mine) && mine.length >= users[0].kuota) return res.json({ error: 'Kuota habis' });
      const dup = await sb(`data?newsletter=eq.${encodeURIComponent(id)}&select=newsletter`);
      if (Array.isArray(dup) && dup.length) return res.json({ error: 'ID sudah ada di database' });
      await sb('data', { method: 'POST', body: JSON.stringify({ username, newsletter: id }) });
      await syncGithub();
      return res.json({ ok: true });
    }

    if (action === 'delete') {
      await sb(`data?username=eq.${encodeURIComponent(username)}&newsletter=eq.${encodeURIComponent(newsletter)}`, { method: 'DELETE' });
      await syncGithub();
      return res.json({ ok: true });
    }

    if (action === 'search') {
      const data = await sb(`data?newsletter=ilike.*${encodeURIComponent(q)}*&select=*&limit=50`);
      return res.json({ data: Array.isArray(data) ? data : [] });
    }

    return res.json({ error: 'Action tidak dikenal' });
  } catch (e) {
    console.log(e);
    return res.status(500).json({ error: 'Server error' });
  }
};

async function syncGithub() {
  try {
    const token = process.env.GITHUB_TOKEN;
    const repo = process.env.GITHUB_REPO;
    if (!token || !repo) return;
    const rows = await sb('data?select=newsletter');
    if (!Array.isArray(rows)) return;
    const isi = JSON.stringify(rows.map(x => x.newsletter), null, 2);
    const api = `https://api.github.com/repos/${repo}/contents/Channel.json`;
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'marga-xavryth'
    };
    let sha;
    const cek = await fetch(api, { headers });
    if (cek.ok) sha = (await cek.json()).sha;
    const put = await fetch(api, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message: 'sync Channel.json',
        content: Buffer.from(isi).toString('base64'),
        ...(sha ? { sha } : {})
      })
    });
    console.log('sync github status:', put.status);
    if (!put.ok) console.log(await put.text());
  } catch (e) {
    console.log('sync gagal', e);
  }
}

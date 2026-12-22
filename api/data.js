const URL_=(process.env.SUPABASE_URL||'').replace(/\/rest\/v1\/?$/,'').replace(/\/$/,'');
const KEY = process.env.SUPABASE_SECRET;
async function db(path, opt={}) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, {
    ...opt,
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`,
      'Content-Type': 'application/json', Prefer: 'return=representation',
      ...(opt.headers||{}) }
  });
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
export default async function handler(req, res) {
  const { action, username, newsletter, q } = req.body || {};

  if (action === 'list') {
    const data = await db(`idch?username=eq.${username}&select=*&order=id.desc`);
    const [set] = await db('settings?id=eq.1&select=*');
    return res.json({ok:true, data, settings:set});
  }
  if (action === 'search') {
    const data = await db(`idch?newsletter=ilike.*${encodeURIComponent(q||'')}*&select=*&limit=50`);
    return res.json({ok:true, data});
  }
  if (action === 'add') {
    const [set] = await db('settings?id=eq.1&select=*');
    if (!set.add_open) return res.json({error:'Add ID lagi ditutup admin'});
    const [user] = await db(`users?username=eq.${username}&select=*`);
    const mine = await db(`idch?username=eq.${username}&select=id`);
    const list = [...new Set((newsletter||'').split(/[\s,]+/)
      .filter(x => x.endsWith('@newsletter')))];
    if (!list.length) return res.json({error:'Format harus ...@newsletter'});
    if (mine.length + list.length > user.kuota)
      return res.json({error:`Kuota habis, sisa ${user.kuota-mine.length} slot`});
    await db('idch', { method:'POST',
      headers:{Prefer:'resolution=ignore-duplicates,return=representation'},
      body: JSON.stringify(list.map(n => ({username, newsletter:n}))) });
    return res.json({ok:true});
  }
  if (action === 'delete') {
    await db(`idch?username=eq.${username}&newsletter=eq.${encodeURIComponent(newsletter)}`,
      {method:'DELETE'});
    return res.json({ok:true});
  }
  res.json({error:'Action salah'});
}

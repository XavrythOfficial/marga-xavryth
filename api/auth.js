const URL_ = process.env.SUPABASE_URL;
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
  if (req.method !== 'POST') return res.status(405).json({error:'Method'});
  const { action, username, password } = req.body || {};
  if (!username || !password) return res.json({error:'Isi username & password'});
  const u = username.toLowerCase().trim();

  if (action === 'register') {
    const cek = await db(`users?username=eq.${u}&select=username`);
    if (cek.length) return res.json({error:'Username sudah dipakai'});
    const uid = String(Math.floor(100000 + Math.random()*900000));
    const role = u === 'xavryth' ? 'admin' : 'user';
    const titel = u === 'xavryth' ? 'Owner' : 'Member';
    const [user] = await db('users', { method:'POST',
      body: JSON.stringify({uid, username:u, password, role, titel, kuota:15}) });
    return res.json({ok:true, user});
  }
  if (action === 'login') {
    const [user] = await db(`users?username=eq.${u}&password=eq.${encodeURIComponent(password)}&select=*`);
    if (!user) return res.json({error:'Username / password salah'});
    return res.json({ok:true, user});
  }
  res.json({error:'Action salah'});
}

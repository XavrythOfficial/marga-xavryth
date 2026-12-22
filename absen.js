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
  const { action, username } = req.body || {};
  const now = new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Jakarta'}));
  const tanggal = now.toISOString().slice(0,10);
  const jam = now.getHours();

  if (action === 'cek') {
    const data = await db(`absen?username=eq.${username}&tanggal=eq.${tanggal}&select=*`);
    const [set] = await db('settings?id=eq.1&select=*');
    return res.json({ok:true, sudah: data.length>0, jam, settings:set});
  }
  if (action === 'absen') {
    if (jam < 12 || jam >= 22)
      return res.json({error:'Absen dibuka jam 12.00-22.00 WIB'});
    const cek = await db(`absen?username=eq.${username}&tanggal=eq.${tanggal}&select=id`);
    if (cek.length) return res.json({error:'Lu udah absen hari ini'});
    await db('absen', {method:'POST',
      body: JSON.stringify({username, tanggal})});
    return res.json({ok:true});
  }
  res.json({error:'Action salah'});
}

import crypto from 'crypto';
const URL_=(process.env.SUPABASE_URL||'').replace(/\/rest\/v1\/?$/,'').replace(/\/$/,'');
const KEY=process.env.SUPABASE_SECRET;
async function db(path,opt={}){
  const r=await fetch(`${URL_}/rest/v1/${path}`,{...opt,headers:{apikey:KEY,Authorization:`Bearer ${KEY}`,'Content-Type':'application/json',Prefer:'return=representation',...(opt.headers||{})}});
  const t=await r.text();
  if(!r.ok) throw new Error(r.status+' '+t);
  return t?JSON.parse(t):[];
}
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const hmac=s=>crypto.createHmac('sha256',KEY).update(s).digest('hex');
const valid=(u,t)=>t===u+'.'+crypto.createHmac('sha256',KEY).update(u).digest('hex');
export default async function handler(req,res){
  try{
    const {username,token,lama,baru}=req.body||{};
    if(!username||!valid(username,token)) return res.json({error:'Sesi habis, keluar lalu login lagi'});
    if(!lama||!baru||String(baru).length<4) return res.json({error:'Password baru minimal 4 karakter'});
    const [me]=await db(`users?username=eq.${encodeURIComponent(username)}&select=*`);
    if(!me) return res.json({error:'Akun tidak ditemukan'});
    const kolom=Object.keys(me).find(k=>/pass|pw/i.test(k));
    if(!kolom) return res.json({error:'Kolom password tidak ditemukan'});
    const tersimpan=String(me[kolom]);
    let format=null;
    if(tersimpan===String(lama)) format='plain';
    else if(tersimpan===sha(String(lama))) format='sha';
    else if(tersimpan===hmac(String(lama))) format='hmac';
    if(!format) return res.json({error:'Password lama salah'});
    const nilaiBaru=format==='sha'?sha(String(baru)):format==='hmac'?hmac(String(baru)):String(baru);
    await db(`users?username=eq.${encodeURIComponent(username)}`,{method:'PATCH',body:JSON.stringify({[kolom]:nilaiBaru})});
    return res.json({ok:true});
  }catch(e){return res.status(500).json({error:String(e.message||e)})}
}

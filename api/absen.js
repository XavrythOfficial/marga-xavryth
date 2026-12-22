import crypto from 'crypto';
const URL_=(process.env.SUPABASE_URL||'').replace(/\/rest\/v1\/?$/,'').replace(/\/$/,'');
const KEY=process.env.SUPABASE_SECRET;
async function db(path,opt={}){
  const r=await fetch(`${URL_}/rest/v1/${path}`,{...opt,headers:{apikey:KEY,Authorization:`Bearer ${KEY}`,'Content-Type':'application/json',Prefer:'return=representation',...(opt.headers||{})}});
  const t=await r.text();
  if(!r.ok) throw new Error(r.status+' '+t);
  return t?JSON.parse(t):[];
}
const valid=(u,t)=>t===u+'.'+crypto.createHmac('sha256',KEY).update(u).digest('hex');
export default async function handler(req,res){
  try{
    const {action,username,token}=req.body||{};
    if(!username||!valid(username,token)) return res.json({error:'Sesi habis, keluar lalu login lagi'});
    const now=new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Jakarta'}));
    const tanggal=now.toISOString().slice(0,10);
    const jam=now.getHours();
    const u=encodeURIComponent(username);
    if(action==='cek'){
      const data=await db(`absen?username=eq.${u}&tanggal=eq.${tanggal}&select=*`);
      const [set]=await db('settings?id=eq.1&select=*');
      return res.json({ok:true,sudah:data.length>0,jam,settings:set||null});
    }
    if(action==='absen'){
      if(jam<12||jam>=22) return res.json({error:'Absen dibuka jam 12.00-22.00 WIB'});
      const cek=await db(`absen?username=eq.${u}&tanggal=eq.${tanggal}&select=id`);
      if(cek.length) return res.json({error:'Lu udah absen hari ini'});
      await db('absen',{method:'POST',body:JSON.stringify({username,tanggal})});
      return res.json({ok:true});
    }
    return res.json({error:'Action salah'});
  }catch(e){return res.status(500).json({error:String(e.message||e)})}
}

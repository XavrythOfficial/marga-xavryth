import crypto from 'crypto';
const URL_=(process.env.SUPABASE_URL||'').replace(/\/rest\/v1\/?$/,'').replace(/\/$/,'');
const KEY=process.env.SUPABASE_SECRET;
async function db(path,opt={}){
  let r=await fetch(URL_+'/rest/v1/'+path,{...opt,headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json',Prefer:'return=representation',...(opt.headers||{})}});
  let t=await r.text();
  if(!r.ok) throw new Error(r.status+' '+t);
  return t?JSON.parse(t):[];
}
const valid=(u,t)=>t===u+'.'+crypto.createHmac('sha256',KEY).update(u).digest('hex');
export default async function handler(req,res){
  try{
    let {action,username,newsletter,q,token}=req.body||{};
    username=(username||'').trim().toLowerCase();
    if(action==='search'){
      let user=(token||'').split('.')[0];
      if(!user||!valid(user,token)) return res.json({error:'Login dulu'});
      let data=await db('idch?newsletter=ilike.*'+encodeURIComponent(q||'')+'*&select=*&order=created_at.desc&limit=50');
      return res.json({data});
    }
    if(!username||!valid(username,token)) return res.json({error:'Sesi habis, keluar lalu login lagi'});
    let [me]=await db('users?username=eq.'+encodeURIComponent(username)+'&select=*');
    if(!me) return res.json({error:'User tidak ditemukan'});
    if(action==='list'){
      let data=await db('idch?username=eq.'+encodeURIComponent(username)+'&select=*&order=created_at.desc');
      let [settings]=await db('settings?id=eq.1&select=*');
      return res.json({data,settings:settings||null});
    }
    if(action==='add'){
      newsletter=(newsletter||'').trim();
      if(!/^\d+@newsletter$/.test(newsletter)) return res.json({error:'Format harus angka@newsletter'});
      let [settings]=await db('settings?id=eq.1&select=*');
      if(settings&&!settings.add_open&&me.role!=='Owner') return res.json({error:'Add ID ditutup admin'});
      let mine=await db('idch?username=eq.'+encodeURIComponent(username)+'&select=id');
      if(mine.length>=me.kuota) return res.json({error:'Kuota habis'});
      let cek=await db('idch?newsletter=eq.'+encodeURIComponent(newsletter)+'&select=id');
      if(cek.length) return res.json({error:'ID sudah ada di database'});
      await db('idch',{method:'POST',body:JSON.stringify({username,newsletter})});
      return res.json({ok:true});
    }
    if(action==='delete'){
      let path='idch?newsletter=eq.'+encodeURIComponent(newsletter||'');
      if(me.role!=='Owner') path+='&username=eq.'+encodeURIComponent(username);
      await db(path,{method:'DELETE'});
      return res.json({ok:true});
    }
    return res.json({error:'Action salah'});
  }catch(e){return res.status(500).json({error:String(e.message||e)})}
}

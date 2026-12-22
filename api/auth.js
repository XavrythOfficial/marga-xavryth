import crypto from 'crypto';
const URL_=(process.env.SUPABASE_URL||'').replace(/\/rest\/v1\/?$/,'').replace(/\/$/,'');
const KEY=process.env.SUPABASE_SECRET;
async function db(path,opt={}){
  let r=await fetch(URL_+'/rest/v1/'+path,{...opt,headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json',Prefer:'return=representation',...(opt.headers||{})}});
  let t=await r.text();
  if(!r.ok) throw new Error(r.status+' '+t);
  return t?JSON.parse(t):[];
}
const cekToken=(u,t)=>t===u+'.'+crypto.createHmac('sha256',KEY).update(u).digest('hex');

async function syncGithub(){
  try{
    const token=process.env.GITHUB_TOKEN, repo=process.env.GITHUB_REPO;
    if(!token||!repo) return;
    const rows=await db('data?select=newsletter');
    const isi=JSON.stringify(rows.map(x=>x.newsletter),null,2);
    const api=`https://api.github.com/repos/${repo}/contents/Channel.json`;
    const headers={Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json','Content-Type':'application/json','User-Agent':'marga-xavryth'};
    let sha;
    const cek=await fetch(api,{headers});
    if(cek.ok) sha=(await cek.json()).sha;
    const put=await fetch(api,{method:'PUT',headers,body:JSON.stringify({message:'sync Channel.json',content:Buffer.from(isi).toString('base64'),...(sha?{sha}:{})})});
    console.log('sync github status:',put.status);
    if(!put.ok) console.log(await put.text());
  }catch(e){console.log('sync gagal',e)}
}

export default async function handler(req,res){
  try{
    if(req.method!=='POST') return res.status(405).json({error:'Method'});
    let {action,username,newsletter,q,token}=req.body||{};
    username=(username||'').trim().toLowerCase();

    if(action==='search'){
      let data=await db('data?newsletter=ilike.*'+encodeURIComponent(q||'')+'*&select=*&limit=50');
      return res.json({data});
    }

    if(!cekToken(username,token)) return res.json({error:'Sesi habis, login ulang'});

    if(action==='list'){
      let data=await db('data?username=eq.'+encodeURIComponent(username)+'&select=*');
      let settings={add_open:true};
      try{let s=await db('settings?select=*&limit=1'); if(s[0]) settings=s[0];}catch(e){}
      return res.json({data,settings});
    }

    if(action==='add'){
      let id=String(newsletter||'').trim();
      if(!/^\d+@newsletter$/.test(id)) return res.json({error:'Format ID salah'});
      try{let s=await db('settings?select=*&limit=1'); if(s[0]&&s[0].add_open===false) return res.json({error:'Add ID lagi ditutup admin'});}catch(e){}
      let [user]=await db('users?username=eq.'+encodeURIComponent(username)+'&select=kuota');
      if(!user) return res.json({error:'User tidak ditemukan'});
      let mine=await db('data?username=eq.'+encodeURIComponent(username)+'&select=id');
      if(mine.length>=user.kuota) return res.json({error:'Kuota habis'});
      let dup=await db('data?newsletter=eq.'+encodeURIComponent(id)+'&select=id');
      if(dup.length) return res.json({error:'ID sudah ada di database'});
      await db('data',{method:'POST',body:JSON.stringify({username,newsletter:id})});
      await syncGithub();
      return res.json({ok:true});
    }

    if(action==='delete'){
      await db('data?username=eq.'+encodeURIComponent(username)+'&newsletter=eq.'+encodeURIComponent(newsletter),{method:'DELETE'});
      await syncGithub();
      return res.json({ok:true});
    }

    return res.json({error:'Action salah'});
  }catch(e){return res.status(500).json({error:String(e.message||e)})}
}

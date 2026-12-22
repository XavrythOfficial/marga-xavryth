import crypto from 'crypto';
const URL_=(process.env.SUPABASE_URL||'').replace(/\/rest\/v1\/?$/,'').replace(/\/$/,'');
const KEY=process.env.SUPABASE_SECRET;
async function db(path,opt={}){
  let r=await fetch(URL_+'/rest/v1/'+path,{...opt,headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json',Prefer:'return=representation',...(opt.headers||{})}});
  let t=await r.text();
  if(!r.ok) throw new Error(r.status+' '+t);
  return t?JSON.parse(t):[];
}
const hash=p=>crypto.createHash('sha256').update(KEY+':'+p).digest('hex');
const token=u=>u+'.'+crypto.createHmac('sha256',KEY).update(u).digest('hex');
export default async function handler(req,res){
  try{
    if(req.method!=='POST') return res.status(405).json({error:'Method'});
    let {action,username,password}=req.body||{};
    username=(username||'').trim().toLowerCase();
    if(!username||!password) return res.json({error:'Isi username & password'});
    if(password.length<4) return res.json({error:'Password minimal 4 karakter'});
    if(action==='register'){
      let cek=await db('users?username=eq.'+encodeURIComponent(username)+'&select=id');
      if(cek.length) return res.json({error:'Username sudah dipakai'});
      let owner=username==='xavryth';
      let [user]=await db('users',{method:'POST',body:JSON.stringify({uid:'XV-'+Math.random().toString(36).slice(2,8).toUpperCase(),username,password:hash(password),role:owner?'Owner':'Member',titel:owner?'Founder':'Member',kuota:owner?9999:10})});
      delete user.password;
      return res.json({user,token:token(username)});
    }
    if(action==='login'){
      let [user]=await db('users?username=eq.'+encodeURIComponent(username)+'&select=*');
      if(!user) return res.json({error:'Username / password salah'});
      if(user.password!==hash(password)){
        if(user.password!==password) return res.json({error:'Username / password salah'});
        await db('users?username=eq.'+encodeURIComponent(username),{method:'PATCH',body:JSON.stringify({password:hash(password)})});
      }
      delete user.password;
      return res.json({user,token:token(username)});
    }
    return res.json({error:'Action salah'});
  }catch(e){return res.status(500).json({error:String(e.message||e)})}
}

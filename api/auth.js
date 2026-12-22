const URL=(process.env.SUPABASE_URL||'').replace(/\/rest\/v1\/?$/,'').replace(/\/$/,''), KEY=process.env.SUPABASE_SECRET;
async function db(path,opt={}){
  let r=await fetch(URL+'/rest/v1/'+path,{...opt,headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json',Prefer:'return=representation',...(opt.headers||{})}});
  let t=await r.text();
  if(!r.ok) throw new Error(r.status+' '+t);
  return t?JSON.parse(t):[];
}
export default async function handler(req,res){
  try{
    if(req.method!=='POST') return res.status(405).json({error:'Method'});
    let {action,username,password}=req.body||{};
    username=(username||'').trim().toLowerCase();
    if(!username||!password) return res.json({error:'Isi username & password'});
    if(action==='register'){
      let cek=await db('users?username=eq.'+encodeURIComponent(username)+'&select=*');
      if(cek.length) return res.json({error:'Username sudah dipakai'});
      let owner=username==='xavryth';
      let [user]=await db('users',{method:'POST',body:JSON.stringify({uid:'XV-'+Math.random().toString(36).slice(2,8).toUpperCase(),username,password,role:owner?'Owner':'Member',titel:owner?'Founder':'Member',kuota:owner?9999:10})});
      return res.json({user});
    }
    if(action==='login'){
      let [user]=await db('users?username=eq.'+encodeURIComponent(username)+'&select=*');
      if(!user||user.password!==password) return res.json({error:'Username / password salah'});
      return res.json({user});
    }
    return res.json({error:'Action salah'});
  }catch(e){ return res.status(500).json({error:String(e.message||e)}); }
}

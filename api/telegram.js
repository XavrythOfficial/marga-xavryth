import crypto from 'crypto';
const URL_=(process.env.SUPABASE_URL||'').replace(/\/rest\/v1\/?$/,'').replace(/\/$/,'');
const KEY=process.env.SUPABASE_SECRET;
const BOT=process.env.TELEGRAM_BOT_TOKEN;
const OWNER=String(process.env.OWNER_CHAT_ID||'');
async function db(path,opt={}){
  let r=await fetch(URL_+'/rest/v1/'+path,{...opt,headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json',Prefer:'return=representation',...(opt.headers||{})}});
  let t=await r.text();
  if(!r.ok) throw new Error(r.status+' '+t);
  return t?JSON.parse(t):[];
}
async function tg(method,body){
  await fetch(`https://api.telegram.org/bot${BOT}/${method}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
}
const hash=p=>crypto.createHash('sha256').update(KEY+':'+p).digest('hex');
export default async function handler(req,res){
  try{
    let u=req.body||{};
    if(u.callback_query){
      let cb=u.callback_query;
      if(String(cb.from.id)!==OWNER) return res.json({ok:true});
      let [jenis,id]=String(cb.data||'').split(':');
      let status=jenis==='absen_ok'?'disetujui':'ditolak';
      let [row]=await db('absen?id=eq.'+encodeURIComponent(id),{method:'PATCH',body:JSON.stringify({status})});
      await tg('answerCallbackQuery',{callback_query_id:cb.id,text:'Absen '+status});
      await tg('editMessageText',{chat_id:cb.message.chat.id,message_id:cb.message.message_id,
        text:`${status==='disetujui'?'✅':'❌'} Absen ${row?row.username:''} ${status} (${row?row.tanggal:''})`});
      return res.json({ok:true});
    }
    let msg=u.message;
    if(!msg||!msg.text) return res.json({ok:true});
    let chat=msg.chat.id;
    if(String(msg.from.id)!==OWNER){
      await tg('sendMessage',{chat_id:chat,text:'Bot ini khusus Owner MARGA XAVRYTH.'});
      return res.json({ok:true});
    }
    let p=msg.text.trim().split(/\s+/);
    if(p[0]==='/start'||p[0]==='/help'){
      await tg('sendMessage',{chat_id:chat,text:'Perintah:\n/buat username password member\n/buat username password admin\n/users'});
    }else if(p[0]==='/buat'){
      let username=(p[1]||'').toLowerCase(), password=p[2]||'', role=(p[3]||'member').toLowerCase();
      if(!username||password.length<4||!['member','admin','owner'].includes(role)){
        await tg('sendMessage',{chat_id:chat,text:'Format: /buat username password member|admin'});
        return res.json({ok:true});
      }
      let cek=await db('users?username=eq.'+encodeURIComponent(username)+'&select=id');
      if(cek.length){await tg('sendMessage',{chat_id:chat,text:'Username sudah dipakai'});return res.json({ok:true});}
      let Role=role[0].toUpperCase()+role.slice(1);
      let kuota=role==='owner'?9999:role==='admin'?100:10;
      let [user]=await db('users',{method:'POST',body:JSON.stringify({uid:'XV-'+Math.random().toString(36).slice(2,8).toUpperCase(),username,password:hash(password),role:Role,titel:Role,kuota})});
      await tg('sendMessage',{chat_id:chat,text:`✅ Akun dibuat\nUsername: ${user.username}\nRole: ${user.role}\nUID: ${user.uid}\nKuota: ${user.kuota}`});
    }else if(p[0]==='/users'){
      let users=await db('users?select=username,role,kuota&order=id.asc');
      await tg('sendMessage',{chat_id:chat,text:users.map(x=>`${x.username} - ${x.role} - kuota ${x.kuota}`).join('\n')||'Kosong'});
    }else{
      await tg('sendMessage',{chat_id:chat,text:'Perintah tidak dikenal. Ketik /help'});
    }
    return res.json({ok:true});
  }catch(e){
    try{await tg('sendMessage',{chat_id:OWNER,text:'Error bot: '+String(e.message||e)})}catch{}
    return res.json({ok:true});
  }
}

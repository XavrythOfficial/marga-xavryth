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
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const HELP=`👑 <b>MARGA XAVRYTH</b>
━━━━━━━━━━━━━━━━━━━━
Selamat datang, <b>Owner</b> 👑
Panel kendali akun, absen & database IDCH.

👥 <b>KELOLA AKUN</b>
/buat username password member 50
/buat username password admin 500
/users — daftar semua akun
/hapus username
/kuota username 500
/role username admin

⚙️ <b>SAKLAR SISTEM</b>
/absen_on — 🟢 nyalain absen
/absen_off — 🔴 matiin absen
/add_on — 🟢 nyalain add ID
/add_off — 🔴 matiin add ID
/status — 📊 cek status sistem

━━━━━━━━━━━━━━━━━━━━
🌐 https://marga-xavryth.vercel.app/`;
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
    let cmd=p[0].toLowerCase().split('@')[0];
    if(cmd==='/start'||cmd==='/help'){
      await tg('sendMessage',{chat_id:chat,text:HELP,parse_mode:'HTML',disable_web_page_preview:true});
    }else if(['/absen_on','/absen_off','/add_on','/add_off'].includes(cmd)){
      let kolom=cmd.startsWith('/absen')?'absen_open':'add_open';
      let nilai=cmd.endsWith('_on');
      await db('settings?id=eq.1',{method:'PATCH',body:JSON.stringify({[kolom]:nilai})});
      let nama=kolom==='absen_open'?'Absen':'Add ID';
      await tg('sendMessage',{chat_id:chat,text:(nilai?'🟢 ':'🔴 ')+nama+(nilai?' DINYALAIN, member bisa '+(kolom==='absen_open'?'upload bukti lagi.':'add ID lagi.'):' DIMATIIN, member gak bisa '+(kolom==='absen_open'?'upload bukti. Auto-hapus ID juga ikut berhenti.':'add ID.'))});
    }else if(cmd==='/status'){
      let [set]=await db('settings?id=eq.1&select=add_open,absen_open');
      await tg('sendMessage',{chat_id:chat,text:'📊 STATUS MARGA XAVRYTH\n\n'+
        ((set&&set.absen_open===false)?'🔴 Absen: MATI':'🟢 Absen: NYALA')+'\n'+
        ((set&&set.add_open)?'🟢 Add ID: NYALA':'🔴 Add ID: MATI')});
    }else if(cmd==='/buat'){
      let username=(p[1]||'').toLowerCase(), password=p[2]||'', role=(p[3]||'member').toLowerCase();
      if(!/^[a-z0-9_.]{3,20}$/.test(username)||password.length<4||!['member','admin','owner'].includes(role)){
        await tg('sendMessage',{chat_id:chat,text:'Format: /buat username password member|admin kuota'});
        return res.json({ok:true});
      }
      let cek=await db('users?username=eq.'+encodeURIComponent(username)+'&select=id');
      if(cek.length){await tg('sendMessage',{chat_id:chat,text:'Username sudah dipakai'});return res.json({ok:true});}
      let Role=role[0].toUpperCase()+role.slice(1);
      let kuota=parseInt(p[4])||(role==='owner'?9999:role==='admin'?100:10);
      let [user]=await db('users',{method:'POST',body:JSON.stringify({uid:'XV-'+Math.random().toString(36).slice(2,8).toUpperCase(),username,password:hash(password),role:Role,titel:Role,kuota})});
      await tg('sendMessage',{chat_id:chat,parse_mode:'HTML',text:`✅ Akun Marga-Xavryth Berhasil Dibuat.\n\n<pre>    MARGA-XAVRYTH ACCESS\n━━━━━━━━━━━━━━━━━━━━\nUID       : ${esc(user.uid)}\nUsername  : ${esc(user.username)}\nPassword  : ${esc(password)}\nRole      : ${esc(user.role)}\n━━━━━━━━━━━━━━━━━━━━</pre>\nLogin     : https://marga-xavryth.vercel.app/`});
    }else if(cmd==='/users'){
      let users=await db('users?select=username,uid,role,kuota&order=id.asc');
      await tg('sendMessage',{chat_id:chat,text:'👥 DAFTAR AKUN ('+users.length+')\n\n'+(users.map((x,i)=>`${i+1}. ${x.username}\n   ${x.role} | ${x.uid} | kuota ${x.kuota}`).join('\n')||'Kosong')});
    }else if(cmd==='/hapus'){
      let username=(p[1]||'').toLowerCase();
      if(!username||username==='xavryth'){await tg('sendMessage',{chat_id:chat,text:'Format: /hapus username (akun xavryth tidak bisa dihapus)'});return res.json({ok:true});}
      let rows=await db('users?username=eq.'+encodeURIComponent(username),{method:'DELETE'});
      await tg('sendMessage',{chat_id:chat,text:rows.length?`🗑 Akun ${username} dihapus`:'Username tidak ditemukan'});
    }else if(cmd==='/kuota'){
      let username=(p[1]||'').toLowerCase(), kuota=parseInt(p[2]);
      if(!username||isNaN(kuota)||kuota<0){await tg('sendMessage',{chat_id:chat,text:'Format: /kuota username 500'});return res.json({ok:true});}
      let rows=await db('users?username=eq.'+encodeURIComponent(username),{method:'PATCH',body:JSON.stringify({kuota})});
      await tg('sendMessage',{chat_id:chat,text:rows.length?`✅ Kuota ${username} jadi ${kuota}`:'Username tidak ditemukan'});
    }else if(cmd==='/role'){
      let username=(p[1]||'').toLowerCase(), role=(p[2]||'').toLowerCase();
      if(!username||!['member','admin','owner'].includes(role)){await tg('sendMessage',{chat_id:chat,text:'Format: /role username member|admin|owner'});return res.json({ok:true});}
      let Role=role[0].toUpperCase()+role.slice(1);
      let rows=await db('users?username=eq.'+encodeURIComponent(username),{method:'PATCH',body:JSON.stringify({role:Role,titel:Role})});
      await tg('sendMessage',{chat_id:chat,text:rows.length?`✅ Role ${username} jadi ${Role}`:'Username tidak ditemukan'});
    }else{
      await tg('sendMessage',{chat_id:chat,text:'❌ Perintah tidak dikenal.\n\n'+HELP,parse_mode:'HTML',disable_web_page_preview:true});
    }
    return res.json({ok:true});
  }catch(e){
    try{await tg('sendMessage',{chat_id:OWNER,text:'Error bot: '+String(e.message||e)})}catch{}
    return res.json({ok:true});
  }
}

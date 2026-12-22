import crypto from 'crypto';
const URL_=(process.env.SUPABASE_URL||'').replace(/\/rest\/v1\/?$/,'').replace(/\/$/,'');
const KEY=process.env.SUPABASE_SECRET;
const BOT=process.env.TELEGRAM_BOT_TOKEN;
const OWNER=process.env.OWNER_CHAT_ID;
const MAKS=5;
async function db(path,opt={}){
  const r=await fetch(`${URL_}/rest/v1/${path}`,{...opt,headers:{apikey:KEY,Authorization:`Bearer ${KEY}`,'Content-Type':'application/json',Prefer:'return=representation',...(opt.headers||{})}});
  const t=await r.text();
  if(!r.ok) throw new Error(r.status+' '+t);
  return t?JSON.parse(t):[];
}
async function kirimTele(row,ke,bukti){
  const caption=`📋 ABSEN MASUK (ke-${ke} hari ini)\nUsername: ${row.username}\nTanggal: ${row.tanggal}\nStatus: menunggu persetujuan`;
  const markup=JSON.stringify({inline_keyboard:[[
    {text:'✅ Setujui',callback_data:'absen_ok:'+row.id},
    {text:'❌ Tolak',callback_data:'absen_no:'+row.id}
  ]]});
  try{
    const base64=String(bukti).split(',')[1];
    const form=new FormData();
    form.append('chat_id',OWNER);
    form.append('caption',caption);
    form.append('reply_markup',markup);
    form.append('photo',new Blob([Buffer.from(base64,'base64')]),'bukti.jpg');
    const r=await fetch(`https://api.telegram.org/bot${BOT}/sendPhoto`,{method:'POST',body:form});
    if(r.ok) return;
  }catch{}
  try{
    await fetch(`https://api.telegram.org/bot${BOT}/sendMessage`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
      chat_id:OWNER,text:caption+'\n(Foto bukti gagal kekirim, cek Panel Admin di web)',
      reply_markup:JSON.parse(markup)
    })});
  }catch{}
}
const valid=(u,t)=>t===u+'.'+crypto.createHmac('sha256',KEY).update(u).digest('hex');
function hitungStreak(tanggals,hariIni){
  const set=new Set(tanggals);
  let d=new Date(hariIni+'T00:00:00Z');
  if(!set.has(hariIni)) d.setUTCDate(d.getUTCDate()-1);
  let streak=0;
  while(set.has(d.toISOString().slice(0,10))){
    streak++; d.setUTCDate(d.getUTCDate()-1);
  }
  return streak;
}
export default async function handler(req,res){
  try{
    const {action,username,token,bukti}=req.body||{};
    if(!username||!valid(username,token)) return res.json({error:'Sesi habis, keluar lalu login lagi'});
    const now=new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Jakarta'}));
    const tanggal=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
    const jam=now.getHours();
    const u=encodeURIComponent(username);
    if(action==='cek'){
      const hariIni=await db(`absen?username=eq.${u}&tanggal=eq.${tanggal}&select=*&order=id.asc`);
      const semua=await db(`absen?username=eq.${u}&status=eq.disetujui&select=tanggal`);
      const hariSemua=await db(`absen?tanggal=eq.${tanggal}&status=eq.disetujui&select=username`);
      const users=await db('users?select=username,role&order=username.asc');
      const hitung={};
      hariSemua.forEach(x=>hitung[x.username]=(hitung[x.username]||0)+1);
      const sudah=Object.entries(hitung).map(([username,jumlah])=>({username,jumlah})).sort((a,b)=>b.jumlah-a.jumlah);
      const belum=users.filter(x=>!hitung[x.username]).map(x=>x.username);
      const [set]=await db('settings?id=eq.1&select=*');
      return res.json({ok:true,jam,tanggal,settings:set||null,
        hariIni:hariIni.map(x=>({id:x.id,status:x.status})),
        jumlahHariIni:hariIni.filter(x=>x.status!=='ditolak').length,
        maks:MAKS,poin:semua.length,
        streak:hitungStreak(semua.map(x=>x.tanggal),tanggal),
        sudah,belum});
    }
    if(action==='absen'){
      if(jam<8||jam>=20) return res.json({error:'Absen dibuka jam 08.00-20.00 WIB'});
      if(!bukti||!String(bukti).startsWith('data:[STRIPPED] return res.json({error:'Upload bukti screenshot dulu'});
      if(String(bukti).length>900000) return res.json({error:'Bukti kegedean, coba screenshot ulang'});
      const cek=await db(`absen?username=eq.${u}&tanggal=eq.${tanggal}&status=neq.ditolak&select=id`);
      if(cek.length>=MAKS) return res.json({error:'Udah '+MAKS+'x absen hari ini, besok lagi ya'});
      const [row]=await db('absen',{method:'POST',body:JSON.stringify({username,tanggal,status:'pending',bukti})});
      await kirimTele(row,cek.length+1,bukti);
      return res.json({ok:true,status:'pending',pesan:'Absen ke-'+(cek.length+1)+' terkirim, nunggu persetujuan Owner'});
    }
    return res.json({error:'Action salah'});
  }catch(e){return res.status(500).json({error:String(e.message||e)})}
}

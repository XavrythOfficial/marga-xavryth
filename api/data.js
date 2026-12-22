async function syncGithub() {
  try {
    const token = process.env.GITHUB_TOKEN;
    const repo = process.env.GITHUB_REPO;
    if (!token || !repo) {
      console.log('sync skip: env belum ada');
      return;
    }

    const r = await fetch(
      `${process.env.SUPABASE_URL}/rest/v1/data?select=newsletter`,
      { headers: {
          apikey: process.env.SUPABASE_KEY,
          Authorization: `Bearer ${process.env.SUPABASE_KEY}`
      } }
    );
    const rows = await r.json();
    if (!Array.isArray(rows)) {
      console.log('sync gagal ambil data:', rows);
      return;
    }
    const isi = rows.map(x => x.newsletter).join('\n') + (rows.length ? '\n' : '');

    const api = `https://api.github.com/repos/${repo}/contents/id.txt`;
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'marga-xavryth'
    };

    let sha;
    const cek = await fetch(api, { headers });
    if (cek.ok) sha = (await cek.json()).sha;

    const put = await fetch(api, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message: 'sync id.txt',
        content: Buffer.from(isi).toString('base64'),
        ...(sha ? { sha } : {})
      })
    });
    console.log('sync github status:', put.status);
    if (!put.ok) console.log(await put.text());
  } catch (e) {
    console.log('sync gagal', e);
  }
}

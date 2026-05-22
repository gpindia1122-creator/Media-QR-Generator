import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import crypto from "crypto";

const router = Router();

interface ProtectedEntry {
  id: string;
  content: string;
  contentType: "url" | "text";
  passwordHash: string;
  createdAt: number;
}

const store = new Map<string, ProtectedEntry>();

function hash(p: string) {
  return crypto.createHash("sha256").update(p).digest("hex");
}

router.post("/protected", (req, res) => {
  const { content, contentType, password } = req.body as Record<string, string>;
  if (!content || !password || !contentType) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }
  const id = uuidv4();
  store.set(id, {
    id,
    content,
    contentType: contentType === "url" ? "url" : "text",
    passwordHash: hash(password),
    createdAt: Date.now(),
  });
  const proto = (req.headers["x-forwarded-proto"] as string) ?? "http";
  const host = req.headers.host ?? "localhost";
  res.json({ url: `${proto}://${host}/api/protected/${id}` });
});

router.get("/protected/:id", (req, res) => {
  const entry = store.get(req.params.id);
  if (!entry) {
    res.status(404).send(errorPage());
    return;
  }
  res.send(passwordPage(entry.id, entry.contentType));
});

router.post("/protected/:id/verify", (req, res) => {
  const entry = store.get(req.params.id);
  if (!entry) { res.status(404).json({ error: "Not found" }); return; }
  const { password } = req.body as { password?: string };
  if (!password) { res.status(400).json({ error: "Password required" }); return; }
  if (hash(password) !== entry.passwordHash) {
    res.status(401).json({ error: "Incorrect password" });
    return;
  }
  res.json({ content: entry.content, contentType: entry.contentType });
});

export default router;

// ── HTML Templates ────────────────────────────────────────────────────────────

function errorPage() {
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>NeoQR</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:#050a0a;font-family:'Segoe UI',sans-serif;color:#00ffff}
h2{font-size:1.5rem;opacity:.6;text-align:center}</style></head>
<body><h2>⚠ QR code not found or expired</h2></body></html>`;
}

function passwordPage(id: string, contentType: "url" | "text") {
  const label = contentType === "url" ? "Link will open after unlock" : "Content will be revealed after unlock";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>NeoQR — Protected</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap');
  *{margin:0;padding:0;box-sizing:border-box}
  :root{--c:#00ffff;--bg:#030d0d;--card:#071515}
  body{min-height:100vh;display:flex;align-items:center;justify-content:center;
    background:var(--bg);font-family:'Space Grotesk',sans-serif;
    background-image:radial-gradient(ellipse at 20% 20%,rgba(0,255,255,.08) 0,transparent 60%),
    radial-gradient(ellipse at 80% 80%,rgba(0,255,255,.04) 0,transparent 60%);
    padding:1rem}
  .card{background:var(--card);border:1px solid rgba(0,255,255,.18);border-radius:1.5rem;
    padding:2.5rem 2rem;width:100%;max-width:400px;
    box-shadow:0 0 60px rgba(0,255,255,.08),inset 0 0 40px rgba(0,255,255,.03);
    display:flex;flex-direction:column;align-items:center;gap:1.4rem}
  .icon{width:72px;height:72px;border-radius:1rem;background:rgba(0,255,255,.08);
    border:1.5px solid rgba(0,255,255,.25);display:flex;align-items:center;justify-content:center;
    font-size:2rem;box-shadow:0 0 24px rgba(0,255,255,.15)}
  h1{color:#e0fafa;font-size:1.5rem;font-weight:700;letter-spacing:-.02em;text-align:center}
  .sub{color:rgba(0,255,255,.5);font-size:.85rem;text-align:center;max-width:260px;line-height:1.5}
  .label{color:rgba(0,255,255,.35);font-size:.7rem;text-transform:uppercase;letter-spacing:.12em;
    margin-bottom:.4rem;text-align:left;width:100%}
  input[type=password]{width:100%;background:rgba(0,255,255,.05);border:1.5px solid rgba(0,255,255,.2);
    border-radius:.75rem;padding:.85rem 1rem;color:#e0fafa;font-size:1rem;font-family:inherit;
    outline:none;transition:border .2s,box-shadow .2s}
  input[type=password]:focus{border-color:var(--c);box-shadow:0 0 16px rgba(0,255,255,.2)}
  input[type=password]::placeholder{color:rgba(0,255,255,.25)}
  button{width:100%;padding:.9rem;background:var(--c);color:#020e0e;font-size:1rem;font-weight:700;
    font-family:inherit;border:none;border-radius:.75rem;cursor:pointer;letter-spacing:.02em;
    transition:opacity .2s,box-shadow .2s;box-shadow:0 0 24px rgba(0,255,255,.3)}
  button:hover:not(:disabled){box-shadow:0 0 36px rgba(0,255,255,.5)}
  button:disabled{opacity:.5;cursor:not-allowed}
  .error{color:#ff4d6d;font-size:.85rem;text-align:center;min-height:1.2em;
    background:rgba(255,77,109,.07);border-radius:.5rem;padding:.5rem .75rem;width:100%;
    display:none}
  .error.show{display:block}
  .result-box{width:100%;background:rgba(0,255,255,.05);border:1.5px solid rgba(0,255,255,.15);
    border-radius:1rem;padding:1.25rem;word-break:break-all;color:#a0f0f0;font-size:.9rem;
    line-height:1.6;display:none}
  .result-box.show{display:block}
  .result-label{color:rgba(0,255,255,.45);font-size:.7rem;text-transform:uppercase;
    letter-spacing:.1em;margin-bottom:.5rem}
  .grid-bg{position:fixed;inset:0;pointer-events:none;
    background-image:linear-gradient(rgba(0,255,255,.03) 1px,transparent 1px),
    linear-gradient(90deg,rgba(0,255,255,.03) 1px,transparent 1px);
    background-size:32px 32px;z-index:0}
  .card{position:relative;z-index:1}
</style>
</head>
<body>
<div class="grid-bg"></div>
<div class="card">
  <div class="icon">🔒</div>
  <h1>Protected Content</h1>
  <p class="sub">${label}</p>
  <div style="width:100%">
    <div class="label">Password</div>
    <input type="password" id="pwd" placeholder="Enter password…" autocomplete="current-password"/>
  </div>
  <button id="btn" onclick="verify()">Unlock</button>
  <div class="error" id="err"></div>
  <div class="result-box" id="result">
    <div class="result-label">Revealed Content</div>
    <div id="result-text"></div>
  </div>
</div>
<script>
  var ID="${id}";
  document.getElementById('pwd').addEventListener('keydown',function(e){if(e.key==='Enter')verify();});
  async function verify(){
    var pwd=document.getElementById('pwd').value;
    if(!pwd)return;
    var btn=document.getElementById('btn');
    btn.textContent='Checking…';btn.disabled=true;
    document.getElementById('err').className='error';
    try{
      var res=await fetch('/api/protected/'+ID+'/verify',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({password:pwd})
      });
      if(res.ok){
        var d=await res.json();
        if(d.contentType==='url'){window.location.href=d.content;}
        else{
          document.getElementById('result-text').textContent=d.content;
          document.getElementById('result').className='result-box show';
          btn.textContent='✓ Unlocked';
        }
      }else{
        document.getElementById('err').textContent='✗ Wrong password. Try again.';
        document.getElementById('err').className='error show';
        btn.textContent='Unlock';btn.disabled=false;
        document.getElementById('pwd').value='';
        document.getElementById('pwd').focus();
      }
    }catch(e){
      document.getElementById('err').textContent='Connection error. Please try again.';
      document.getElementById('err').className='error show';
      btn.textContent='Unlock';btn.disabled=false;
    }
  }
</script>
</body>
</html>`;
}

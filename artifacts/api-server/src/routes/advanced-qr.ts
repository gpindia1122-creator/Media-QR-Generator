import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import multer from "multer";
import path from "path";
import fs from "fs";

const router = Router();

const UPLOADS_DIR = path.join(process.cwd(), "uploads");
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const advStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => cb(null, `${uuidv4()}${path.extname(file.originalname)}`),
});
const advUpload = multer({
  storage: advStorage,
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = ["image/", "video/", "audio/", "application/pdf"].some(t => file.mimetype.startsWith(t));
    (cb as Function)(ok ? null : new Error("Unsupported file type"), ok);
  },
});

function baseUrl(req: any) {
  return `${(req.headers["x-forwarded-proto"] as string) ?? "http"}://${req.headers.host ?? "localhost"}`;
}

// ─── Stores ───────────────────────────────────────────────────────────────────
interface HackerEntry    { id: string; targetUrl: string; createdAt: number; }
interface MusicEntry     { id: string; filename: string; title: string; mimeType: string; createdAt: number; }
interface GalleryEntry   { id: string; files: { filename: string; mimeType: string }[]; title: string; createdAt: number; }
interface DestructEntry  { id: string; content: string; contentType: "url"|"text"; maxScans: number|null; expiresAt: number|null; scans: number; destroyed: boolean; createdAt: number; }
interface CounterEntry   { id: string; adminKey: string; targetUrl: string; title: string; scans: number; createdAt: number; }
interface GhostEntry     { id: string; content: string; contentType: "url"|"text"; revealAt: number; createdAt: number; }
interface VideoEntry     { id: string; filename: string; mimeType: string; title: string; createdAt: number; }
interface PdfEntry       { id: string; type: "file"|"notes"; filename?: string; mimeType?: string; notes?: string; title: string; createdAt: number; }

const hackerStore  = new Map<string, HackerEntry>();
const musicStore   = new Map<string, MusicEntry>();
const galleryStore = new Map<string, GalleryEntry>();
const destructStore= new Map<string, DestructEntry>();
const counterStore = new Map<string, CounterEntry>();
const ghostStore   = new Map<string, GhostEntry>();
const videoStore   = new Map<string, VideoEntry>();
const pdfStore     = new Map<string, PdfEntry>();

// ─── Hacker QR ───────────────────────────────────────────────────────────────
router.post("/adv/hacker", (req, res) => {
  const { targetUrl } = req.body as { targetUrl?: string };
  if (!targetUrl) { res.status(400).json({ error: "targetUrl required" }); return; }
  const id = uuidv4();
  hackerStore.set(id, { id, targetUrl, createdAt: Date.now() });
  res.json({ url: `${baseUrl(req)}/api/adv/hacker/${id}` });
});
router.get("/adv/hacker/:id", (req, res) => {
  const e = hackerStore.get(req.params.id);
  if (!e) { res.status(404).send(notFoundPage()); return; }
  res.send(hackerPage(e.targetUrl));
});

// ─── Music QR ────────────────────────────────────────────────────────────────
router.post("/adv/music", advUpload.single("file"), (req, res) => {
  if (!req.file) { res.status(400).json({ error: "No audio file" }); return; }
  const id = uuidv4();
  musicStore.set(id, { id, filename: req.file.filename, title: (req.body as any).title || "Audio Track", mimeType: req.file.mimetype, createdAt: Date.now() });
  res.json({ url: `${baseUrl(req)}/api/adv/music/${id}` });
});
router.get("/adv/music/:id", (req, res) => {
  const e = musicStore.get(req.params.id);
  if (!e) { res.status(404).send(notFoundPage()); return; }
  res.send(musicPage(e.title, `${baseUrl(req)}/api/files/${e.filename}`, e.mimeType));
});

// ─── Gallery QR ──────────────────────────────────────────────────────────────
router.post("/adv/gallery", advUpload.array("files", 20), (req, res) => {
  const files = req.files as Express.Multer.File[];
  if (!files?.length) { res.status(400).json({ error: "No files" }); return; }
  const id = uuidv4();
  galleryStore.set(id, { id, title: (req.body as any).title || "Secret Gallery", files: files.map(f => ({ filename: f.filename, mimeType: f.mimetype })), createdAt: Date.now() });
  res.json({ url: `${baseUrl(req)}/api/adv/gallery/${id}` });
});
router.get("/adv/gallery/:id", (req, res) => {
  const e = galleryStore.get(req.params.id);
  if (!e) { res.status(404).send(notFoundPage()); return; }
  res.send(galleryPage(e.title, e.files.map(f => `${baseUrl(req)}/api/files/${f.filename}`)));
});

// ─── Self-Destruct QR ────────────────────────────────────────────────────────
router.post("/adv/destruct", (req, res) => {
  const { content, contentType, maxScans, expiresAt } = req.body as { content?: string; contentType?: string; maxScans?: number; expiresAt?: number; };
  if (!content) { res.status(400).json({ error: "content required" }); return; }
  const id = uuidv4();
  destructStore.set(id, { id, content, contentType: contentType === "url" ? "url" : "text", maxScans: maxScans ?? null, expiresAt: expiresAt ?? null, scans: 0, destroyed: false, createdAt: Date.now() });
  res.json({ url: `${baseUrl(req)}/api/adv/destruct/${id}` });
});
router.get("/adv/destruct/:id", (req, res) => {
  const e = destructStore.get(req.params.id);
  if (!e || e.destroyed) { res.send(destructedPage()); return; }
  if (e.expiresAt && Date.now() > e.expiresAt) { e.destroyed = true; res.send(destructedPage()); return; }
  e.scans++;
  if (e.maxScans !== null && e.scans >= e.maxScans) e.destroyed = true;
  const scansLeft = e.maxScans !== null ? Math.max(0, e.maxScans - e.scans) : null;
  res.send(destructPage(e.content, e.contentType, scansLeft, e.expiresAt));
});

// ─── Scan Counter QR ─────────────────────────────────────────────────────────
router.post("/adv/counter", (req, res) => {
  const { targetUrl, title } = req.body as { targetUrl?: string; title?: string };
  if (!targetUrl) { res.status(400).json({ error: "targetUrl required" }); return; }
  const id = uuidv4(); const adminKey = uuidv4();
  counterStore.set(id, { id, adminKey, targetUrl, title: title || "QR Counter", scans: 0, createdAt: Date.now() });
  const base = baseUrl(req);
  res.json({ url: `${base}/api/adv/counter/${id}`, statsUrl: `${base}/api/adv/counter/${id}/stats?key=${adminKey}` });
});
router.get("/adv/counter/:id", (req, res) => {
  const e = counterStore.get(req.params.id);
  if (!e) { res.status(404).send(notFoundPage()); return; }
  e.scans++;
  res.send(counterPage(e.title, e.scans, e.targetUrl));
});
router.get("/adv/counter/:id/stats", (req, res) => {
  const e = counterStore.get(req.params.id);
  if (!e) { res.status(404).json({ error: "Not found" }); return; }
  if (req.query.key !== e.adminKey) { res.status(403).json({ error: "Invalid key" }); return; }
  res.json({ scans: e.scans, title: e.title, targetUrl: e.targetUrl, createdAt: e.createdAt });
});

// ─── Ghost QR ────────────────────────────────────────────────────────────────
router.post("/adv/ghost", (req, res) => {
  const { content, contentType, revealAt } = req.body as { content?: string; contentType?: string; revealAt?: number; };
  if (!content || !revealAt) { res.status(400).json({ error: "content and revealAt required" }); return; }
  const id = uuidv4();
  ghostStore.set(id, { id, content, contentType: contentType === "url" ? "url" : "text", revealAt, createdAt: Date.now() });
  res.json({ url: `${baseUrl(req)}/api/adv/ghost/${id}` });
});
router.get("/adv/ghost/:id", (req, res) => {
  const e = ghostStore.get(req.params.id);
  if (!e) { res.status(404).send(notFoundPage()); return; }
  res.send(ghostPage(e.content, e.contentType, e.revealAt));
});

// ─── Video Preview QR ────────────────────────────────────────────────────────
router.post("/adv/video", advUpload.single("file"), (req, res) => {
  if (!req.file) { res.status(400).json({ error: "No video file" }); return; }
  const id = uuidv4();
  videoStore.set(id, { id, filename: req.file.filename, mimeType: req.file.mimetype, title: (req.body as any).title || "Video", createdAt: Date.now() });
  res.json({ url: `${baseUrl(req)}/api/adv/video/${id}` });
});
router.get("/adv/video/:id", (req, res) => {
  const e = videoStore.get(req.params.id);
  if (!e) { res.status(404).send(notFoundPage()); return; }
  res.send(videoPage(e.title, `${baseUrl(req)}/api/files/${e.filename}`, e.mimeType));
});

// ─── PDF / Notes QR ──────────────────────────────────────────────────────────
router.post("/adv/pdf", advUpload.single("file"), (req, res) => {
  const title = (req.body as any).title || "Document";
  const notes  = (req.body as any).notes as string | undefined;
  const id = uuidv4();
  if (req.file) {
    pdfStore.set(id, { id, type: "file", filename: req.file.filename, mimeType: req.file.mimetype, title, createdAt: Date.now() });
  } else if (notes?.trim()) {
    pdfStore.set(id, { id, type: "notes", notes: notes.trim(), title, createdAt: Date.now() });
  } else { res.status(400).json({ error: "File or notes required" }); return; }
  res.json({ url: `${baseUrl(req)}/api/adv/pdf/${id}` });
});
router.get("/adv/pdf/:id", (req, res) => {
  const e = pdfStore.get(req.params.id);
  if (!e) { res.status(404).send(notFoundPage()); return; }
  if (e.type === "file" && e.filename) res.send(pdfPage(e.title, `${baseUrl(req)}/api/files/${e.filename}`, e.mimeType ?? ""));
  else res.send(notesPage(e.title, e.notes ?? ""));
});

export default router;

// ─────────────────────────────────────────────────────────────────────────────
// HTML TEMPLATES
// ─────────────────────────────────────────────────────────────────────────────

const BASE_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap');
  *{margin:0;padding:0;box-sizing:border-box}
  :root{--c:#00ffff;--bg:#030d0d;--card:#071515;--border:rgba(0,255,255,.18)}
  body{min-height:100vh;background:var(--bg);font-family:'Space Grotesk',sans-serif;color:#e0fafa;
    background-image:radial-gradient(ellipse at 20% 20%,rgba(0,255,255,.06) 0,transparent 60%),
    radial-gradient(ellipse at 80% 80%,rgba(0,255,255,.03) 0,transparent 60%)}
  .grid-bg{position:fixed;inset:0;pointer-events:none;
    background-image:linear-gradient(rgba(0,255,255,.025) 1px,transparent 1px),
    linear-gradient(90deg,rgba(0,255,255,.025) 1px,transparent 1px);
    background-size:32px 32px;z-index:0}
`;

function notFoundPage() {
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NeoQR — Not Found</title><style>${BASE_CSS}
  body{display:flex;align-items:center;justify-content:center}
  .box{text-align:center;padding:2rem}
  h1{font-size:4rem;color:var(--c);opacity:.3;font-weight:900}
  p{color:rgba(0,255,255,.4);margin-top:1rem;font-size:.95rem}
</style></head><body><div class="grid-bg"></div>
<div class="box" style="position:relative;z-index:1"><h1>404</h1><p>QR code not found or expired.</p></div>
</body></html>`;
}

function hackerPage(targetUrl: string) {
  const tgt = JSON.stringify(targetUrl);
  return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NeoQR — Accessing...</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{background:#000;overflow:hidden;width:100vw;height:100vh;font-family:monospace}
canvas{position:fixed;top:0;left:0;width:100%;height:100%}
#overlay{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:10;pointer-events:none;gap:1rem}
#msg{font-size:clamp(1.2rem,4vw,2.2rem);font-weight:bold;text-align:center;opacity:0;transition:opacity .6s;line-height:1.6;padding:0 1rem}
#msg.show{opacity:1}
.acc{color:#00ff41;text-shadow:0 0 20px #00ff41,0 0 40px #00ff41}
.granted{color:#00ffff;text-shadow:0 0 30px #00ffff,0 0 60px #00ffff,0 0 90px #00ffff;animation:flicker .1s infinite alternate}
@keyframes flicker{to{opacity:.85}}
#bar{position:fixed;bottom:0;left:0;height:3px;background:linear-gradient(90deg,#00ff41,#00ffff);transition:width 6s linear;z-index:20}
#hint{position:fixed;bottom:1.5rem;left:50%;transform:translateX(-50%);color:rgba(0,255,65,.35);font-size:.75rem;z-index:10;letter-spacing:.1em}
</style></head>
<body>
<canvas id="c"></canvas>
<div id="overlay"><div id="msg"></div></div>
<div id="bar" style="width:0"></div>
<div id="hint">NEOQR SECURE CHANNEL</div>
<script>
var c=document.getElementById('c'),ctx=c.getContext('2d');
c.width=window.innerWidth;c.height=window.innerHeight;
window.addEventListener('resize',function(){c.width=window.innerWidth;c.height=window.innerHeight;});
var chars='01アイウエオカキクケコNEOQRACCESSGRANTED@#$%&ｦｧｨｩｪｫｬｭｮｯｱｲｳｴｵ'.split('');
var sz=14,cols=Math.floor(c.width/sz),drops=[];
for(var i=0;i<cols;i++)drops[i]=Math.random()*-100;
function rain(){
  ctx.fillStyle='rgba(0,0,0,0.05)';ctx.fillRect(0,0,c.width,c.height);
  for(var i=0;i<drops.length;i++){
    var bright=Math.random()>.95;
    ctx.fillStyle=bright?'#ffffff':'#00ff41';
    ctx.font=sz+'px monospace';
    ctx.fillText(chars[Math.floor(Math.random()*chars.length)],i*sz,drops[i]*sz);
    if(drops[i]*sz>c.height&&Math.random()>.975)drops[i]=0;
    drops[i]+=0.6;
  }
}
var loop=setInterval(rain,35);
var tgt=${tgt};
var msg=document.getElementById('msg');
setTimeout(function(){document.getElementById('bar').style.width='100%';},50);
setTimeout(function(){msg.className='acc show';msg.innerHTML='&gt; INITIALIZING SECURE CHANNEL...<br><span style="font-size:.6em;opacity:.6;color:#00ff41">[████████░░░░░░░░] 54%</span>';},1000);
setTimeout(function(){msg.innerHTML='&gt; BYPASSING ENCRYPTION...<br><span style="font-size:.6em;opacity:.6;color:#00ff41">[████████████░░░░] 77%</span>';},2800);
setTimeout(function(){msg.innerHTML='&gt; ACCESSING SYSTEM...<br><span style="font-size:.6em;opacity:.6;color:#00ff41">[████████████████] 100%</span>';},4200);
setTimeout(function(){msg.className='granted show';msg.innerHTML='&gt; ACCESS GRANTED ✓<br><span style="font-size:.55em;opacity:.9;color:#00ffff;letter-spacing:.15em">OPENING SECURE LINK</span>';},5200);
setTimeout(function(){clearInterval(loop);if(tgt)window.location.href=tgt;},6800);
</script></body></html>`;
}

function musicPage(title: string, fileUrl: string, mimeType: string) {
  const t = JSON.stringify(title);
  const u = JSON.stringify(fileUrl);
  return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NeoQR — ${title}</title>
<style>
${BASE_CSS}
body{display:flex;align-items:center;justify-content:center;min-height:100vh;padding:1rem}
.card{position:relative;z-index:1;background:var(--card);border:1px solid var(--border);border-radius:1.5rem;
  padding:2.5rem 2rem;width:100%;max-width:380px;
  box-shadow:0 0 60px rgba(0,255,255,.08),inset 0 0 40px rgba(0,255,255,.02);
  display:flex;flex-direction:column;align-items:center;gap:1.5rem;text-align:center}
.disc{width:96px;height:96px;border-radius:50%;background:linear-gradient(135deg,#00ffff22,#00ff4122);
  border:2px solid rgba(0,255,255,.4);display:flex;align-items:center;justify-content:center;
  font-size:2.5rem;animation:spin 8s linear infinite;animation-play-state:paused;
  box-shadow:0 0 30px rgba(0,255,255,.25)}
.disc.playing{animation-play-state:running}
@keyframes spin{to{transform:rotate(360deg)}}
h1{font-size:1.3rem;font-weight:700;color:#e0fafa;letter-spacing:-.02em}
.waveform{display:flex;align-items:center;gap:3px;height:40px}
.bar{width:4px;border-radius:2px;background:var(--c);animation:wave var(--d) ease-in-out infinite alternate;opacity:.7}
@keyframes wave{0%{height:6px;opacity:.4}100%{height:var(--h);opacity:1}}
audio{width:100%;border-radius:.75rem;accent-color:var(--c)}
audio::-webkit-media-controls-panel{background:rgba(0,255,255,.05)}
.tag{font-size:.7rem;color:rgba(0,255,255,.45);letter-spacing:.12em;text-transform:uppercase}
</style></head>
<body>
<div class="grid-bg"></div>
<div class="card">
  <div class="disc" id="disc">🎵</div>
  <div>
    <div class="tag">Now Playing</div>
    <h1 id="ttl">${title}</h1>
  </div>
  <div class="waveform" id="wv"></div>
  <audio id="aud" controls preload="auto">
    <source src="" type="${mimeType}">
  </audio>
</div>
<script>
var aud=document.getElementById('aud');
var disc=document.getElementById('disc');
var wv=document.getElementById('wv');
var heights=[8,14,22,30,36,40,36,30,22,14,8,18,28,36,30,22,14,22,36,28,14,8];
heights.forEach(function(h,i){
  var b=document.createElement('div');
  b.className='bar';
  b.style.setProperty('--h',h+'px');
  b.style.setProperty('--d',(0.4+Math.random()*0.6).toFixed(2)+'s');
  b.style.animationDelay=(i*0.04).toFixed(2)+'s';
  b.style.animationPlayState='paused';
  wv.appendChild(b);
});
aud.addEventListener('play',function(){disc.classList.add('playing');Array.from(wv.children).forEach(function(b){b.style.animationPlayState='running';});});
aud.addEventListener('pause',function(){disc.classList.remove('playing');Array.from(wv.children).forEach(function(b){b.style.animationPlayState='paused';});});
aud.src=${u};
aud.play().catch(function(){});
</script></body></html>`;
}

function galleryPage(title: string, urls: string[]) {
  const imgs = JSON.stringify(urls);
  return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NeoQR — ${title}</title>
<style>
${BASE_CSS}
body{overflow:hidden;height:100vh;display:flex;flex-direction:column}
#stage{flex:1;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden}
.slide{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  opacity:0;transition:opacity .4s,transform .4s;pointer-events:none;transform:scale(.96)}
.slide.active{opacity:1;pointer-events:auto;transform:scale(1)}
.slide img{max-width:100%;max-height:100%;object-fit:contain;border-radius:.5rem;
  box-shadow:0 0 40px rgba(0,255,255,.12)}
.ctrl{position:absolute;top:50%;transform:translateY(-50%);z-index:10;
  background:rgba(0,255,255,.1);border:1px solid rgba(0,255,255,.2);border-radius:50%;
  width:44px;height:44px;display:flex;align-items:center;justify-content:center;
  cursor:pointer;font-size:1.2rem;color:#00ffff;transition:background .2s;user-select:none}
.ctrl:hover{background:rgba(0,255,255,.25)}
#prev{left:1rem}#next{right:1rem}
#hdr{position:relative;z-index:10;text-align:center;padding:1rem 1rem .5rem;
  font-size:.85rem;color:rgba(0,255,255,.5);letter-spacing:.08em}
#hdr strong{color:#e0fafa;font-size:1rem;display:block;margin-bottom:.2rem}
#dots{position:relative;z-index:10;display:flex;justify-content:center;gap:6px;padding:.75rem}
.dot{width:8px;height:8px;border-radius:50%;background:rgba(0,255,255,.2);
  cursor:pointer;transition:all .2s;border:1px solid rgba(0,255,255,.2)}
.dot.active{background:var(--c);box-shadow:0 0 8px rgba(0,255,255,.6);transform:scale(1.2)}
</style></head>
<body>
<div class="grid-bg"></div>
<div id="hdr"><strong>${title}</strong><span id="ctr">1 / 1</span></div>
<div id="stage"></div>
<div id="dots"></div>
<script>
var imgs=${imgs};
var cur=0;
var stage=document.getElementById('stage');
var dots=document.getElementById('dots');
imgs.forEach(function(src,i){
  var s=document.createElement('div');s.className='slide'+(i===0?' active':'');
  var img=document.createElement('img');img.src=src;img.alt='Photo '+(i+1);
  s.appendChild(img);stage.appendChild(s);
  var d=document.createElement('div');d.className='dot'+(i===0?' active':'');
  d.onclick=function(){go(i);};dots.appendChild(d);
});
var prev=document.createElement('div');prev.className='ctrl';prev.id='prev';prev.innerHTML='&#8592;';prev.onclick=function(){go((cur-1+imgs.length)%imgs.length);};
var next=document.createElement('div');next.className='ctrl';next.id='next';next.innerHTML='&#8594;';next.onclick=function(){go((cur+1)%imgs.length);};
stage.appendChild(prev);stage.appendChild(next);
function go(n){
  document.querySelectorAll('.slide')[cur].classList.remove('active');
  document.querySelectorAll('.dot')[cur].classList.remove('active');
  cur=n;
  document.querySelectorAll('.slide')[cur].classList.add('active');
  document.querySelectorAll('.dot')[cur].classList.add('active');
  document.getElementById('ctr').textContent=(cur+1)+' / '+imgs.length;
}
document.addEventListener('keydown',function(e){if(e.key==='ArrowLeft')go((cur-1+imgs.length)%imgs.length);if(e.key==='ArrowRight')go((cur+1)%imgs.length);});
var tx=0;
stage.addEventListener('touchstart',function(e){tx=e.touches[0].clientX;},{passive:true});
stage.addEventListener('touchend',function(e){var dx=e.changedTouches[0].clientX-tx;if(Math.abs(dx)>40)go(dx<0?(cur+1)%imgs.length:(cur-1+imgs.length)%imgs.length);});
document.getElementById('ctr').textContent='1 / '+imgs.length;
</script></body></html>`;
}

function destructPage(content: string, contentType: "url"|"text", scansLeft: number|null, expiresAt: number|null) {
  const c = JSON.stringify(content);
  const ct = JSON.stringify(contentType);
  const sl = scansLeft !== null ? scansLeft : -1;
  const exp = expiresAt !== null ? expiresAt : -1;
  return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NeoQR — Self-Destruct</title>
<style>
${BASE_CSS}
body{display:flex;align-items:center;justify-content:center;padding:1rem}
.card{position:relative;z-index:1;background:var(--card);border:1px solid rgba(255,80,0,.25);border-radius:1.5rem;
  padding:2rem;width:100%;max-width:400px;display:flex;flex-direction:column;gap:1.2rem;
  box-shadow:0 0 60px rgba(255,80,0,.08)}
.tag{display:inline-flex;align-items:center;gap:.4rem;font-size:.7rem;font-weight:600;
  letter-spacing:.12em;text-transform:uppercase;color:#ff5000;background:rgba(255,80,0,.1);
  border:1px solid rgba(255,80,0,.25);border-radius:2rem;padding:.35rem .75rem;width:fit-content}
h1{font-size:1.3rem;font-weight:700;color:#e0fafa}
.info{display:flex;gap:.75rem;flex-wrap:wrap}
.badge{font-size:.75rem;background:rgba(255,80,0,.08);border:1px solid rgba(255,80,0,.2);
  border-radius:.5rem;padding:.4rem .75rem;color:#ff8040}
.content-box{background:rgba(0,0,0,.3);border:1px solid rgba(0,255,255,.12);border-radius:1rem;
  padding:1.25rem;word-break:break-all;font-size:.9rem;color:#a0f0f0;line-height:1.7}
.open-btn{display:block;width:100%;padding:.9rem;background:linear-gradient(135deg,#00ffff,#00b8ff);
  color:#020e0e;font-size:1rem;font-weight:700;font-family:inherit;border:none;border-radius:.75rem;
  cursor:pointer;text-decoration:none;text-align:center;
  box-shadow:0 0 24px rgba(0,255,255,.3);transition:box-shadow .2s}
.open-btn:hover{box-shadow:0 0 40px rgba(0,255,255,.5)}
#timer{font-size:.8rem;color:rgba(255,80,0,.7);font-family:monospace}
</style></head>
<body>
<div class="grid-bg"></div>
<div class="card">
  <div class="tag">💣 Self-Destruct QR</div>
  <h1>Content Unlocked</h1>
  <div class="info" id="info"></div>
  <div id="body"></div>
</div>
<script>
var content=${c},ct=${ct},sl=${sl},exp=${exp};
var info=document.getElementById('info');
var body=document.getElementById('body');
if(sl>=0){var b=document.createElement('div');b.className='badge';b.textContent=sl===0?'⚠ Last scan — now destroyed':sl+' scan'+(sl!==1?'s':'')+' remaining';info.appendChild(b);}
if(exp>0){var b2=document.createElement('div');b2.className='badge';b2.id='exp-b';info.appendChild(b2);
  function tick(){var r=exp-Date.now();if(r<=0){b2.textContent='⏰ Expired';return;}
    var h=Math.floor(r/3600000),m=Math.floor((r%3600000)/60000),s=Math.floor((r%60000)/1000);
    b2.textContent='⏱ '+h+'h '+m+'m '+s+'s left';setTimeout(tick,1000);}tick();}
if(ct==='url'){var a=document.createElement('a');a.className='open-btn';a.href=content;a.textContent='Open Link →';body.appendChild(a);}
else{var box=document.createElement('div');box.className='content-box';box.textContent=content;body.appendChild(box);}
</script></body></html>`;
}

function destructedPage() {
  return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NeoQR — Destroyed</title>
<style>
${BASE_CSS}
body{display:flex;align-items:center;justify-content:center;min-height:100vh}
.box{text-align:center;padding:2rem;position:relative;z-index:1}
.icon{font-size:5rem;display:block;margin-bottom:1rem;animation:shake .5s ease-in-out}
@keyframes shake{0%,100%{transform:rotate(0)}25%{transform:rotate(-5deg)}75%{transform:rotate(5deg)}}
h1{font-size:2rem;font-weight:900;color:#ff4040;text-shadow:0 0 20px rgba(255,64,64,.5);letter-spacing:.05em}
p{color:rgba(0,255,255,.35);margin-top:1rem;font-size:.9rem;letter-spacing:.05em}
</style></head>
<body><div class="grid-bg"></div>
<div class="box"><span class="icon">💥</span><h1>QR DESTROYED</h1><p>This QR code has self-destructed and is no longer accessible.</p></div>
</body></html>`;
}

function counterPage(title: string, scans: number, targetUrl: string) {
  const tgt = JSON.stringify(targetUrl);
  const n = scans;
  return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NeoQR Counter</title>
<style>
${BASE_CSS}
body{display:flex;align-items:center;justify-content:center;min-height:100vh}
.box{text-align:center;padding:2rem;position:relative;z-index:1;max-width:320px;width:100%}
.tag{font-size:.7rem;letter-spacing:.15em;text-transform:uppercase;color:rgba(0,255,255,.4);margin-bottom:1rem}
.num{font-size:clamp(4rem,15vw,7rem);font-weight:900;color:var(--c);
  text-shadow:0 0 30px rgba(0,255,255,.4),0 0 60px rgba(0,255,255,.2);
  line-height:1;letter-spacing:-.02em;transition:transform .15s}
.num.pop{transform:scale(1.15)}
.sub{font-size:.9rem;color:rgba(0,255,255,.5);margin-top:.5rem}
.title{font-size:1.1rem;font-weight:600;color:#e0fafa;margin-top:1.5rem}
.bar{width:100%;height:3px;background:rgba(0,255,255,.1);border-radius:2px;margin-top:2rem;overflow:hidden}
.fill{height:100%;background:linear-gradient(90deg,var(--c),#00b8ff);width:0;transition:width 2.5s ease}
</style></head>
<body><div class="grid-bg"></div>
<div class="box">
  <div class="tag">📊 Scan Counter</div>
  <div class="num" id="num">0</div>
  <div class="sub">total scans</div>
  <div class="title">${title}</div>
  <div class="bar"><div class="fill" id="fill"></div></div>
</div>
<script>
var el=document.getElementById('num'),target=${n},tgt=${tgt};
var fill=document.getElementById('fill');
var start=performance.now(),dur=1200;
function animate(now){
  var p=Math.min((now-start)/dur,1);
  var v=Math.round(p*target);
  el.textContent=v;
  if(p<1)requestAnimationFrame(animate);
  else{el.textContent=target;el.classList.add('pop');setTimeout(function(){el.classList.remove('pop');},150);}
}
requestAnimationFrame(animate);
setTimeout(function(){fill.style.width='100%';},100);
setTimeout(function(){if(tgt)window.location.href=tgt;},2800);
</script></body></html>`;
}

function ghostPage(content: string, contentType: "url"|"text", revealAt: number) {
  const c = JSON.stringify(content);
  const ct = JSON.stringify(contentType);
  return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NeoQR — Ghost QR</title>
<style>
${BASE_CSS}
body{display:flex;align-items:center;justify-content:center;min-height:100vh;padding:1rem}
.card{position:relative;z-index:1;background:var(--card);border:1px solid rgba(139,92,246,.25);border-radius:1.5rem;
  padding:2.5rem 2rem;width:100%;max-width:400px;text-align:center;
  box-shadow:0 0 60px rgba(139,92,246,.08),inset 0 0 40px rgba(139,92,246,.02)}
.ghost-icon{font-size:4rem;margin-bottom:1rem;animation:float 3s ease-in-out infinite;display:block}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
h1{font-size:1.4rem;font-weight:700;color:#e0fafa;margin-bottom:.5rem}
.sub{font-size:.85rem;color:rgba(139,92,246,.6);margin-bottom:2rem}
.clock{display:flex;gap:1rem;justify-content:center;flex-wrap:wrap}
.unit{text-align:center}
.num{font-size:2.5rem;font-weight:900;color:#8b5cf6;text-shadow:0 0 20px rgba(139,92,246,.4);font-variant-numeric:tabular-nums;line-height:1}
.lbl{font-size:.65rem;color:rgba(139,92,246,.4);letter-spacing:.1em;text-transform:uppercase;margin-top:.2rem}
.content-box{background:rgba(139,92,246,.06);border:1px solid rgba(139,92,246,.2);border-radius:1rem;
  padding:1.25rem;word-break:break-all;color:#d0c0ff;font-size:.9rem;line-height:1.7;text-align:left}
.reveal-btn{display:block;width:100%;padding:.9rem;background:linear-gradient(135deg,#8b5cf6,#6d28d9);
  color:#fff;font-size:1rem;font-weight:700;font-family:inherit;border:none;border-radius:.75rem;
  cursor:pointer;text-decoration:none;text-align:center;box-shadow:0 0 24px rgba(139,92,246,.4);transition:box-shadow .2s;margin-top:1rem}
.reveal-btn:hover{box-shadow:0 0 40px rgba(139,92,246,.6)}
#countdown-section{display:block}
#content-section{display:none}
</style></head>
<body>
<div class="grid-bg"></div>
<div class="card">
  <span class="ghost-icon">👻</span>
  <div id="countdown-section">
    <h1>Content Locked</h1>
    <p class="sub">Reveals in...</p>
    <div class="clock">
      <div class="unit"><div class="num" id="d">00</div><div class="lbl">Days</div></div>
      <div class="unit"><div class="num" id="h">00</div><div class="lbl">Hours</div></div>
      <div class="unit"><div class="num" id="m">00</div><div class="lbl">Mins</div></div>
      <div class="unit"><div class="num" id="s">00</div><div class="lbl">Secs</div></div>
    </div>
  </div>
  <div id="content-section">
    <h1>🔓 Revealed!</h1>
    <p class="sub">Hidden content unlocked</p>
    <div id="content-body"></div>
  </div>
</div>
<script>
var revealAt=${revealAt},content=${c},ct=${ct};
function pad(n){return String(n).padStart(2,'0');}
function showContent(){
  document.getElementById('countdown-section').style.display='none';
  document.getElementById('content-section').style.display='block';
  var body=document.getElementById('content-body');
  if(ct==='url'){var a=document.createElement('a');a.className='reveal-btn';a.href=content;a.textContent='Open Link →';body.appendChild(a);setTimeout(function(){window.location.href=content;},1500);}
  else{var box=document.createElement('div');box.className='content-box';box.textContent=content;body.appendChild(box);}
}
function tick(){
  var rem=revealAt-Date.now();
  if(rem<=0){clearInterval(timer);showContent();return;}
  document.getElementById('d').textContent=pad(Math.floor(rem/86400000));
  document.getElementById('h').textContent=pad(Math.floor((rem%86400000)/3600000));
  document.getElementById('m').textContent=pad(Math.floor((rem%3600000)/60000));
  document.getElementById('s').textContent=pad(Math.floor((rem%60000)/1000));
}
if(Date.now()>=revealAt){showContent();}else{tick();var timer=setInterval(tick,1000);}
</script></body></html>`;
}

function videoPage(title: string, fileUrl: string, _mimeType: string) {
  const u = JSON.stringify(fileUrl);
  return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NeoQR — ${title}</title>
<style>
${BASE_CSS}
body{display:flex;align-items:center;justify-content:center;min-height:100vh;padding:1rem}
.card{position:relative;z-index:1;background:var(--card);border:1px solid var(--border);border-radius:1.5rem;
  width:100%;max-width:560px;overflow:hidden;box-shadow:0 0 60px rgba(0,255,255,.1)}
.head{padding:1.25rem 1.5rem;border-bottom:1px solid rgba(0,255,255,.08)}
.head-row{display:flex;align-items:center;gap:.75rem}
.dot2{width:8px;height:8px;border-radius:50%;background:var(--c);box-shadow:0 0 8px var(--c)}
h1{font-size:1rem;font-weight:600;color:#e0fafa}
.video-wrap{position:relative;background:#000;aspect-ratio:16/9}
video{width:100%;height:100%;object-fit:contain;display:block}
#overlay{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  background:rgba(0,0,0,.75);backdrop-filter:blur(4px);cursor:pointer;transition:opacity .4s}
.play-btn{width:72px;height:72px;border-radius:50%;background:rgba(0,255,255,.15);
  border:2px solid rgba(0,255,255,.4);display:flex;align-items:center;justify-content:center;
  font-size:2rem;transition:transform .2s,background .2s;box-shadow:0 0 30px rgba(0,255,255,.2)}
.play-btn:hover{transform:scale(1.1);background:rgba(0,255,255,.25)}
.loading{text-align:center;padding:1.5rem;color:rgba(0,255,255,.5);font-size:.85rem;letter-spacing:.08em}
.scan-line{position:absolute;left:0;right:0;height:2px;background:linear-gradient(90deg,transparent,rgba(0,255,255,.6),transparent);animation:scan 2s linear infinite;top:0}
@keyframes scan{to{top:100%}}
</style></head>
<body>
<div class="grid-bg"></div>
<div class="card">
  <div class="head"><div class="head-row"><div class="dot2"></div><h1>${title}</h1></div></div>
  <div class="video-wrap">
    <video id="vid" preload="metadata" playsinline></video>
    <div id="overlay">
      <div class="scan-line"></div>
      <div class="play-btn" id="pb">▶</div>
    </div>
    <div class="loading" id="loading">Loading preview...</div>
  </div>
</div>
<script>
var vid=document.getElementById('vid'),overlay=document.getElementById('overlay');
vid.src=${u};
vid.addEventListener('loadeddata',function(){document.getElementById('loading').style.display='none';});
document.getElementById('pb').addEventListener('click',function(){overlay.style.opacity='0';setTimeout(function(){overlay.style.display='none';},400);vid.play();});
</script></body></html>`;
}

function pdfPage(title: string, fileUrl: string, mimeType: string) {
  const u = JSON.stringify(fileUrl);
  const isPdf = mimeType === "application/pdf";
  return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NeoQR — ${title}</title>
<style>
${BASE_CSS}
body{display:flex;flex-direction:column;min-height:100vh;padding:1rem;gap:1rem}
.hdr{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap}
h1{font-size:1rem;font-weight:600;color:#e0fafa}
.btn{display:inline-flex;align-items:center;gap:.4rem;padding:.6rem 1.2rem;background:rgba(0,255,255,.1);
  border:1px solid rgba(0,255,255,.25);border-radius:.75rem;color:var(--c);font-family:inherit;
  font-size:.85rem;font-weight:600;text-decoration:none;cursor:pointer;transition:background .2s}
.btn:hover{background:rgba(0,255,255,.2)}
.frame{flex:1;position:relative;z-index:1;background:rgba(0,0,0,.3);border:1px solid rgba(0,255,255,.1);
  border-radius:1rem;overflow:hidden;min-height:60vh}
iframe,img{width:100%;height:100%;border:none;border-radius:1rem;min-height:60vh;object-fit:contain}
</style></head>
<body>
<div class="grid-bg"></div>
<div class="hdr">
  <h1>📄 ${title}</h1>
  <a class="btn" href="" download="${title}" id="dl">⬇ Download</a>
</div>
<div class="frame">
  ${isPdf ? `<iframe src="" id="frm" title="${title}"></iframe>` : `<img src="" id="frm" alt="${title}" />`}
</div>
<script>
var u=${u};
document.getElementById('frm').src=u;
document.getElementById('dl').href=u;
</script></body></html>`;
}

function notesPage(title: string, notes: string) {
  const n = JSON.stringify(notes);
  return `<!DOCTYPE html><html><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NeoQR — ${title}</title>
<style>
${BASE_CSS}
body{display:flex;flex-direction:column;align-items:center;min-height:100vh;padding:1.5rem}
.card{position:relative;z-index:1;background:var(--card);border:1px solid var(--border);border-radius:1.5rem;
  width:100%;max-width:600px;padding:2rem;box-shadow:0 0 60px rgba(0,255,255,.08)}
.hdr{display:flex;align-items:center;justify-content:space-between;margin-bottom:1.5rem;gap:1rem;flex-wrap:wrap}
h1{font-size:1.1rem;font-weight:700;color:#e0fafa}
.copy-btn{display:inline-flex;align-items:center;gap:.4rem;padding:.5rem 1rem;background:rgba(0,255,255,.08);
  border:1px solid rgba(0,255,255,.2);border-radius:.75rem;color:var(--c);font-family:inherit;
  font-size:.8rem;font-weight:600;cursor:pointer;transition:background .2s}
.copy-btn:hover{background:rgba(0,255,255,.18)}
.notes{white-space:pre-wrap;font-size:.9rem;line-height:1.75;color:#b0dada;word-break:break-word}
.tag{display:inline-block;font-size:.65rem;letter-spacing:.12em;text-transform:uppercase;
  color:rgba(0,255,255,.4);background:rgba(0,255,255,.06);border:1px solid rgba(0,255,255,.12);
  border-radius:2rem;padding:.25rem .65rem;margin-bottom:1rem}
</style></head>
<body>
<div class="grid-bg"></div>
<div class="card">
  <div class="tag">📝 NeoQR Notes</div>
  <div class="hdr">
    <h1>${title}</h1>
    <button class="copy-btn" id="cpbtn" onclick="copyNotes()">📋 Copy</button>
  </div>
  <div class="notes" id="notes"></div>
</div>
<script>
var notes=${n};
document.getElementById('notes').textContent=notes;
function copyNotes(){navigator.clipboard.writeText(notes).then(function(){var b=document.getElementById('cpbtn');b.textContent='✓ Copied!';setTimeout(function(){b.textContent='📋 Copy';},2000);});}
</script></body></html>`;
}

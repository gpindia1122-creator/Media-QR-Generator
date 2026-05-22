import React, { useState, useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Terminal, Music2, Images, Flame, BarChart2, MapPin, Sparkles,
  Wifi, FileText, Video, Ghost, Download, RefreshCw, QrCode,
  Copy, CheckCircle2, Navigation, Lock, ExternalLink, Loader2,
} from "lucide-react";

// ─── helpers ─────────────────────────────────────────────────────────────────
function dlCanvas(c: HTMLCanvasElement, name: string) {
  const a = document.createElement("a");
  a.href = c.toDataURL("image/png");
  a.download = `neoqr-${name}-${Date.now()}.png`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

const inputCls =
  "w-full bg-secondary/30 border border-border/50 rounded-lg px-3 py-2.5 text-sm text-foreground " +
  "placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary transition-colors font-mono";

// ─── Types ───────────────────────────────────────────────────────────────────
type SubTab = "hacker"|"music"|"gallery"|"destruct"|"counter"|"location"|"design"|"wifi"|"pdf"|"video"|"ghost";

interface PanelProps { primaryColor: string; toast: ReturnType<typeof useToast>["toast"]; }

const SUBS: { id: SubTab; icon: React.ElementType; label: string; desc: string }[] = [
  { id: "hacker",  icon: Terminal,  label: "Hacker",      desc: "Matrix animation" },
  { id: "music",   icon: Music2,    label: "Music",       desc: "Auto-play audio"  },
  { id: "gallery", icon: Images,    label: "Gallery",     desc: "Photo slideshow"  },
  { id: "destruct",icon: Flame,     label: "Self-Destruct",desc: "Expires on scan" },
  { id: "counter", icon: BarChart2, label: "Scan Counter",desc: "Track scans"      },
  { id: "location",icon: MapPin,    label: "Location",    desc: "Live GPS"         },
  { id: "design",  icon: Sparkles,  label: "AI Design",   desc: "Themed styles"    },
  { id: "wifi",    icon: Wifi,      label: "WiFi",        desc: "Auto-connect"     },
  { id: "pdf",     icon: FileText,  label: "PDF/Notes",   desc: "Docs & notes"     },
  { id: "video",   icon: Video,     label: "Video",       desc: "Cinematic player" },
  { id: "ghost",   icon: Ghost,     label: "Ghost QR",    desc: "Timed unlock"     },
];

// ─── Shared QR result card ────────────────────────────────────────────────────
interface QRResultCardProps {
  primaryColor: string;
  qrValue: string | null;
  qrRef: React.RefObject<HTMLCanvasElement | null>;
  name: string;
  placeholder: { icon: React.ReactNode; title: string; desc: string };
  badge?: React.ReactNode;
  extra?: React.ReactNode;
}
function QRResultCard({ primaryColor, qrValue, qrRef, name, placeholder, badge, extra }: QRResultCardProps) {
  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl flex flex-col relative overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(0,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,255,255,0.03)_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />
      <CardContent className="p-6 flex-1 flex flex-col items-center justify-center relative z-10">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2 self-start">
          <span className="text-primary font-mono">02.</span> Your QR Code
        </h2>
        {!qrValue ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
            <div className="h-20 w-20 rounded-2xl bg-secondary flex items-center justify-center text-muted-foreground/40 border border-border/50">
              {placeholder.icon}
            </div>
            <div>
              <h3 className="text-base font-medium mb-1">{placeholder.title}</h3>
              <p className="text-sm text-muted-foreground max-w-[220px]">{placeholder.desc}</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center w-full flex-1 justify-center gap-4">
            {badge}
            <div className="bg-white p-5 rounded-2xl transition-transform hover:scale-105" style={{ boxShadow: `0 0 30px ${primaryColor}30` }}>
              <QRCodeCanvas ref={qrRef} value={qrValue} size={200} level="H" includeMargin marginSize={4} fgColor="#000" bgColor="#fff" />
            </div>
            <Button className="w-full max-w-xs" style={{ boxShadow: `0 0 15px ${primaryColor}40` }} onClick={() => qrRef.current && dlCanvas(qrRef.current, name)}>
              <Download className="mr-2 h-4 w-4" /> Download QR
            </Button>
            {extra}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function UploadZone({ label, accept, multiple, icon, onChange, fileNames }: {
  label: string; accept: string; multiple?: boolean; icon: React.ReactNode;
  onChange: (files: FileList) => void; fileNames?: string[];
}) {
  return (
    <label className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-border/60 rounded-xl cursor-pointer hover:border-primary/50 transition-colors bg-secondary/20 relative overflow-hidden">
      <div className="flex flex-col items-center gap-1.5">
        <div className="text-muted-foreground">{icon}</div>
        {fileNames?.length
          ? <span className="text-sm text-foreground/80 font-medium">{fileNames.length === 1 ? fileNames[0] : `${fileNames.length} files selected`}</span>
          : <span className="text-sm text-muted-foreground">{label}</span>}
        <span className="text-xs text-muted-foreground/40">{accept}</span>
      </div>
      <input type="file" accept={accept} multiple={multiple} className="sr-only" onChange={e => e.target.files && onChange(e.target.files)} />
    </label>
  );
}

// ─── Panels ──────────────────────────────────────────────────────────────────

function HackerPanel({ primaryColor, toast }: PanelProps) {
  const [url, setUrl] = useState("");
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const qrRef = useRef<HTMLCanvasElement>(null);

  const generate = async () => {
    if (!url.trim()) return;
    setLoading(true);
    try {
      const r = await fetch("/api/adv/hacker", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetUrl: url }) });
      if (!r.ok) throw new Error();
      const d = await r.json();
      setQrUrl(d.url);
      toast({ title: "Hacker QR Ready", description: "Matrix animation plays on scan!" });
    } catch { toast({ variant: "destructive", title: "Error", description: "Could not create Hacker QR." }); }
    finally { setLoading(false); }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl">
        <CardContent className="p-6 flex flex-col gap-4">
          <h2 className="text-lg font-semibold flex items-center gap-2"><span className="text-primary font-mono">01.</span> Target URL</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">Enter the URL to open after the hacker animation completes.</p>
          <input type="url" placeholder="https://example.com" className={inputCls} value={url} onChange={e => { setUrl(e.target.value); setQrUrl(null); }} onKeyDown={e => e.key === "Enter" && generate()} />
          <div className="bg-secondary/20 border border-border/30 rounded-xl p-3 space-y-1.5 text-xs">
            <p className="font-semibold text-foreground/70 text-xs uppercase tracking-wide">What happens on scan</p>
            {["Matrix rain animation starts", "ACCESSING SYSTEM... appears", "ACCESS GRANTED ✓ flashes cyan", "Redirects to your URL"].map((s, i) => (
              <p key={i} className="text-muted-foreground"><span className="text-primary font-mono mr-1.5">{`0${i + 1}.`}</span>{s}</p>
            ))}
          </div>
          <Button disabled={!url.trim() || loading} onClick={generate} style={{ boxShadow: `0 0 18px ${primaryColor}40` }}>
            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating…</> : <><Terminal className="mr-2 h-4 w-4" /> Generate Hacker QR</>}
          </Button>
        </CardContent>
      </Card>
      <QRResultCard primaryColor={primaryColor} qrValue={qrUrl} qrRef={qrRef} name="hacker"
        badge={<div className="flex items-center gap-1.5 text-green-400 text-xs font-semibold bg-green-500/10 border border-green-500/20 px-3 py-1.5 rounded-full"><Terminal size={11} /> Matrix Mode Active</div>}
        placeholder={{ icon: <Terminal size={40} />, title: "Enter a URL first", desc: "The hacker animation will play when someone scans this QR." }} />
    </div>
  );
}

function MusicPanel({ primaryColor, toast }: PanelProps) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const qrRef = useRef<HTMLCanvasElement>(null);

  const upload = async () => {
    if (!file) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file); fd.append("title", title || file.name.replace(/\.[^.]+$/, ""));
      const r = await fetch("/api/adv/music", { method: "POST", body: fd });
      if (!r.ok) throw new Error();
      const d = await r.json(); setQrUrl(d.url);
      toast({ title: "Music QR Ready", description: "Audio auto-plays on scan!" });
    } catch { toast({ variant: "destructive", title: "Error", description: "Could not create Music QR." }); }
    finally { setLoading(false); }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl">
        <CardContent className="p-6 flex flex-col gap-4">
          <h2 className="text-lg font-semibold flex items-center gap-2"><span className="text-primary font-mono">01.</span> Upload Audio</h2>
          <input type="text" placeholder="Track title (optional)" className={inputCls} value={title} onChange={e => setTitle(e.target.value)} />
          <UploadZone label="Click to upload audio" accept="audio/*" icon={<Music2 size={24} />} fileNames={file ? [file.name] : undefined} onChange={f => { setFile(f[0]); setQrUrl(null); }} />
          <Button disabled={!file || loading} onClick={upload} style={{ boxShadow: `0 0 18px ${primaryColor}40` }}>
            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Uploading…</> : <><Music2 className="mr-2 h-4 w-4" /> Generate Music QR</>}
          </Button>
        </CardContent>
      </Card>
      <QRResultCard primaryColor={primaryColor} qrValue={qrUrl} qrRef={qrRef} name="music"
        badge={<div className="flex items-center gap-1.5 text-purple-400 text-xs font-semibold bg-purple-500/10 border border-purple-500/20 px-3 py-1.5 rounded-full"><Music2 size={11} /> Auto-Play Enabled</div>}
        placeholder={{ icon: <Music2 size={40} />, title: "Upload audio first", desc: "Scanners get an auto-playing music page with waveform visualizer." }} />
    </div>
  );
}

function GalleryPanel({ primaryColor, toast }: PanelProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [title, setTitle] = useState("");
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const qrRef = useRef<HTMLCanvasElement>(null);

  const upload = async () => {
    if (!files.length) return;
    setLoading(true);
    try {
      const fd = new FormData();
      files.forEach(f => fd.append("files", f)); fd.append("title", title || "Secret Gallery");
      const r = await fetch("/api/adv/gallery", { method: "POST", body: fd });
      if (!r.ok) throw new Error();
      const d = await r.json(); setQrUrl(d.url);
      toast({ title: "Gallery QR Ready", description: `${files.length} photos in slideshow!` });
    } catch { toast({ variant: "destructive", title: "Error", description: "Could not create Gallery QR." }); }
    finally { setLoading(false); }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl">
        <CardContent className="p-6 flex flex-col gap-4">
          <h2 className="text-lg font-semibold flex items-center gap-2"><span className="text-primary font-mono">01.</span> Upload Photos</h2>
          <input type="text" placeholder="Gallery title (optional)" className={inputCls} value={title} onChange={e => setTitle(e.target.value)} />
          <UploadZone label="Click to upload images" accept="image/*" multiple icon={<Images size={24} />} fileNames={files.map(f => f.name)} onChange={f => { setFiles(Array.from(f)); setQrUrl(null); }} />
          {files.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {files.slice(0, 4).map((f, i) => <span key={i} className="text-xs bg-secondary/50 border border-border/40 px-2 py-0.5 rounded-full text-muted-foreground truncate max-w-[130px]">{f.name}</span>)}
              {files.length > 4 && <span className="text-xs bg-secondary/50 border border-border/40 px-2 py-0.5 rounded-full text-muted-foreground">+{files.length - 4} more</span>}
            </div>
          )}
          <Button disabled={!files.length || loading} onClick={upload} style={{ boxShadow: `0 0 18px ${primaryColor}40` }}>
            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Uploading…</> : <><Images className="mr-2 h-4 w-4" /> Generate Gallery QR ({files.length})</>}
          </Button>
        </CardContent>
      </Card>
      <QRResultCard primaryColor={primaryColor} qrValue={qrUrl} qrRef={qrRef} name="gallery"
        badge={<div className="flex items-center gap-1.5 text-pink-400 text-xs font-semibold bg-pink-500/10 border border-pink-500/20 px-3 py-1.5 rounded-full"><Images size={11} /> {files.length} Photos Inside</div>}
        placeholder={{ icon: <Images size={40} />, title: "Upload photos first", desc: "Scanners see a swipeable photo slideshow." }} />
    </div>
  );
}

function DestructPanel({ primaryColor, toast }: PanelProps) {
  const [content, setContent] = useState("");
  const [cType, setCType] = useState<"url" | "text">("url");
  const [mode, setMode] = useState<"scans" | "hours" | "datetime">("scans");
  const [scans, setScans] = useState(1);
  const [hours, setHours] = useState(24);
  const [dt, setDt] = useState("");
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const qrRef = useRef<HTMLCanvasElement>(null);

  const generate = async () => {
    if (!content.trim()) return;
    setLoading(true);
    try {
      const body: Record<string, unknown> = { content: content.trim(), contentType: cType };
      if (mode === "scans") body.maxScans = scans;
      if (mode === "hours") body.expiresAt = Date.now() + hours * 3_600_000;
      if (mode === "datetime") body.expiresAt = new Date(dt).getTime();
      const r = await fetch("/api/adv/destruct", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error();
      const d = await r.json(); setQrUrl(d.url);
      toast({ title: "Self-Destruct QR Ready", description: "Content will expire as configured!" });
    } catch { toast({ variant: "destructive", title: "Error", description: "Could not create QR." }); }
    finally { setLoading(false); }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl">
        <CardContent className="p-6 flex flex-col gap-4">
          <h2 className="text-lg font-semibold flex items-center gap-2"><span className="text-primary font-mono">01.</span> Self-Destruct Content</h2>
          <div className="flex gap-2">
            {(["url", "text"] as const).map(t => (
              <button key={t} onClick={() => setCType(t)} className={cn("flex-1 py-2 rounded-lg text-sm font-medium border transition-all", cType === t ? "bg-primary text-primary-foreground border-primary" : "bg-secondary/30 text-muted-foreground border-border/50 hover:text-foreground")}>
                {t === "url" ? "URL" : "Text"}
              </button>
            ))}
          </div>
          <input type={cType === "url" ? "url" : "text"} placeholder={cType === "url" ? "https://secret.com" : "Secret message…"} className={inputCls} value={content} onChange={e => { setContent(e.target.value); setQrUrl(null); }} />
          <p className="text-xs text-muted-foreground/60 uppercase tracking-wider font-semibold">Expires after</p>
          <div className="flex gap-2">
            {(["scans", "hours", "datetime"] as const).map(m => (
              <button key={m} onClick={() => setMode(m)} className={cn("flex-1 py-2 rounded-lg text-xs font-medium border transition-all", mode === m ? "bg-orange-500/20 text-orange-300 border-orange-500/40" : "bg-secondary/20 text-muted-foreground border-border/40 hover:text-foreground")}>
                {m === "scans" ? "# Scans" : m === "hours" ? "Hours" : "Date/Time"}
              </button>
            ))}
          </div>
          {mode === "scans" && (
            <div className="flex items-center gap-3">
              <input type="number" min={1} max={999} value={scans} onChange={e => setScans(Math.max(1, Number(e.target.value)))} className={cn(inputCls, "w-24")} />
              <span className="text-sm text-muted-foreground">scan{scans !== 1 ? "s" : ""} max</span>
            </div>
          )}
          {mode === "hours" && (
            <div className="flex items-center gap-3">
              <input type="number" min={1} max={8760} value={hours} onChange={e => setHours(Math.max(1, Number(e.target.value)))} className={cn(inputCls, "w-24")} />
              <span className="text-sm text-muted-foreground">hour{hours !== 1 ? "s" : ""}</span>
            </div>
          )}
          {mode === "datetime" && <input type="datetime-local" value={dt} onChange={e => { setDt(e.target.value); setQrUrl(null); }} className={inputCls} />}
          <Button disabled={!content.trim() || loading || (mode === "datetime" && !dt)} onClick={generate} className="bg-orange-500/80 hover:bg-orange-500 text-white border-orange-500/50" style={{ boxShadow: "0 0 18px rgba(255,120,0,0.35)" }}>
            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating…</> : <><Flame className="mr-2 h-4 w-4" /> Generate Self-Destruct QR</>}
          </Button>
        </CardContent>
      </Card>
      <QRResultCard primaryColor={primaryColor} qrValue={qrUrl} qrRef={qrRef} name="destruct"
        badge={<div className="flex items-center gap-1.5 text-orange-400 text-xs font-semibold bg-orange-500/10 border border-orange-500/20 px-3 py-1.5 rounded-full"><Flame size={11} /> Self-Destructs</div>}
        placeholder={{ icon: <Flame size={40} className="text-orange-400/40" />, title: "Configure expiry", desc: "QR expires after the configured conditions." }} />
    </div>
  );
}

function CounterPanel({ primaryColor, toast }: PanelProps) {
  const [targetUrl, setTargetUrl] = useState("");
  const [title, setTitle] = useState("");
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [statsUrl, setStatsUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const qrRef = useRef<HTMLCanvasElement>(null);

  const generate = async () => {
    if (!targetUrl.trim()) return;
    setLoading(true);
    try {
      const r = await fetch("/api/adv/counter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetUrl, title: title || "My QR Counter" }) });
      if (!r.ok) throw new Error();
      const d = await r.json(); setQrUrl(d.url); setStatsUrl(d.statsUrl);
      toast({ title: "Counter QR Ready", description: "Scan stats URL saved below!" });
    } catch { toast({ variant: "destructive", title: "Error", description: "Could not create Counter QR." }); }
    finally { setLoading(false); }
  };

  const copyStats = () => {
    if (!statsUrl) return;
    navigator.clipboard.writeText(statsUrl);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl">
        <CardContent className="p-6 flex flex-col gap-4">
          <h2 className="text-lg font-semibold flex items-center gap-2"><span className="text-primary font-mono">01.</span> Scan Counter QR</h2>
          <input type="text" placeholder="Counter name (e.g. My Campaign)" className={inputCls} value={title} onChange={e => setTitle(e.target.value)} />
          <input type="url" placeholder="Redirect URL after scan" className={inputCls} value={targetUrl} onChange={e => { setTargetUrl(e.target.value); setQrUrl(null); }} />
          <p className="text-xs text-muted-foreground">Each scan increments the counter, briefly shows the count, then redirects to your URL.</p>
          <Button disabled={!targetUrl.trim() || loading} onClick={generate} style={{ boxShadow: `0 0 18px ${primaryColor}40` }}>
            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating…</> : <><BarChart2 className="mr-2 h-4 w-4" /> Generate Counter QR</>}
          </Button>
          {statsUrl && (
            <div className="bg-secondary/30 border border-border/40 rounded-xl p-3 space-y-2">
              <p className="text-xs text-muted-foreground/70 uppercase tracking-wider font-semibold">Stats URL (keep private)</p>
              <p className="text-xs text-primary font-mono truncate">{statsUrl}</p>
              <Button size="sm" variant="outline" className="w-full text-xs" onClick={copyStats}>
                {copied ? <><CheckCircle2 className="mr-1.5 h-3 w-3" /> Copied!</> : <><Copy className="mr-1.5 h-3 w-3" /> Copy Stats URL</>}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
      <QRResultCard primaryColor={primaryColor} qrValue={qrUrl} qrRef={qrRef} name="counter"
        badge={<div className="flex items-center gap-1.5 text-cyan-400 text-xs font-semibold bg-cyan-500/10 border border-cyan-500/20 px-3 py-1.5 rounded-full"><BarChart2 size={11} /> Scan Tracking Active</div>}
        placeholder={{ icon: <BarChart2 size={40} />, title: "Set up a counter", desc: "Watch your scan count grow in real time." }} />
    </div>
  );
}

function LocationPanel({ primaryColor, toast }: PanelProps) {
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [qrValue, setQrValue] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [errMsg, setErrMsg] = useState("");
  const qrRef = useRef<HTMLCanvasElement>(null);

  const getLocation = () => {
    setStatus("loading"); setErrMsg("");
    navigator.geolocation.getCurrentPosition(
      pos => {
        const lat = pos.coords.latitude, lng = pos.coords.longitude;
        setCoords({ lat, lng });
        setQrValue(`https://www.google.com/maps?q=${lat},${lng}`);
        setStatus("success");
        toast({ title: "Location QR Ready", description: "Opens Google Maps on scan!" });
      },
      err => { setStatus("error"); setErrMsg(err.message || "Location denied"); },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl">
        <CardContent className="p-6 flex flex-col gap-4">
          <h2 className="text-lg font-semibold flex items-center gap-2"><span className="text-primary font-mono">01.</span> Live Location</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">Generate a QR code from your current GPS coordinates. Scanners will open the location in Google Maps.</p>
          <div className="bg-secondary/20 border border-border/30 rounded-xl p-3 space-y-1.5 text-xs">
            <p className="font-semibold text-foreground/70 text-xs uppercase tracking-wide">What happens on scan</p>
            <p className="text-muted-foreground"><span className="text-primary font-mono mr-1.5">01.</span>Opens Google Maps</p>
            <p className="text-muted-foreground"><span className="text-primary font-mono mr-1.5">02.</span>Shows exact pin location</p>
            <p className="text-muted-foreground"><span className="text-primary font-mono mr-1.5">03.</span>Works on iOS & Android</p>
          </div>
          {coords && (
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-3 font-mono text-xs space-y-1">
              <p className="text-primary/60 uppercase tracking-wide text-[10px]">Coordinates</p>
              <p className="text-primary">{coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}</p>
            </div>
          )}
          {errMsg && <p className="text-sm text-destructive">{errMsg}</p>}
          <Button disabled={status === "loading"} onClick={getLocation} style={{ boxShadow: `0 0 18px ${primaryColor}40` }}>
            {status === "loading" ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Getting location…</> : <><Navigation className="mr-2 h-4 w-4" /> {status === "success" ? "Refresh Location" : "Get My Location"}</>}
          </Button>
        </CardContent>
      </Card>
      <QRResultCard primaryColor={primaryColor} qrValue={qrValue} qrRef={qrRef} name="location"
        badge={<div className="flex items-center gap-1.5 text-emerald-400 text-xs font-semibold bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-full"><MapPin size={11} /> Opens Google Maps</div>}
        placeholder={{ icon: <MapPin size={40} />, title: "Allow location access", desc: "Click the button to capture your current GPS coordinates." }} />
    </div>
  );
}

const DESIGN_THEMES = [
  { name: "Neon",      fg: "#00ffff", bg: "#000a10", glow: "rgba(0,255,255,0.5)",   border: "#00ffff33" },
  { name: "Matrix",    fg: "#00ff41", bg: "#001100", glow: "rgba(0,255,65,0.5)",    border: "#00ff4133" },
  { name: "Cyberpunk", fg: "#ffd700", bg: "#1a0030", glow: "rgba(255,215,0,0.5)",   border: "#ffd70033" },
  { name: "Gaming",    fg: "#ff0040", bg: "#00001a", glow: "rgba(255,0,64,0.5)",    border: "#ff004033" },
  { name: "Anime",     fg: "#ff6ee7", bg: "#0a0020", glow: "rgba(255,110,231,0.5)", border: "#ff6ee733" },
  { name: "Cosmic",    fg: "#8b5cf6", bg: "#050010", glow: "rgba(139,92,246,0.5)",  border: "#8b5cf633" },
];

function DesignPanel({ primaryColor, toast }: PanelProps) {
  const [content, setContent] = useState("");
  const [selected, setSelected] = useState(0);
  const dRef0 = useRef<HTMLCanvasElement>(null);
  const dRef1 = useRef<HTMLCanvasElement>(null);
  const dRef2 = useRef<HTMLCanvasElement>(null);
  const dRef3 = useRef<HTMLCanvasElement>(null);
  const dRef4 = useRef<HTMLCanvasElement>(null);
  const dRef5 = useRef<HTMLCanvasElement>(null);
  const dRefs = [dRef0, dRef1, dRef2, dRef3, dRef4, dRef5];

  const download = () => {
    const ref = dRefs[selected].current;
    if (ref) dlCanvas(ref, `design-${DESIGN_THEMES[selected].name.toLowerCase()}`);
    else toast({ title: "Enter content first" });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl">
        <CardContent className="p-6 flex flex-col gap-4">
          <h2 className="text-lg font-semibold flex items-center gap-2"><span className="text-primary font-mono">01.</span> AI QR Design</h2>
          <p className="text-sm text-muted-foreground">Enter any URL or text and choose a visual theme for your QR code.</p>
          <input type="text" placeholder="URL or text to encode…" className={inputCls} value={content} onChange={e => setContent(e.target.value)} />
          <p className="text-xs text-muted-foreground/60 uppercase tracking-wider font-semibold">Choose Theme</p>
          <div className="grid grid-cols-3 gap-2">
            {DESIGN_THEMES.map((t, i) => (
              <button key={t.name} onClick={() => setSelected(i)} className={cn("p-2 rounded-xl border-2 transition-all text-center", selected === i ? "border-primary scale-105 shadow-lg" : "border-border/40 hover:border-border hover:scale-102")}>
                <div className="h-6 rounded-md mb-1.5" style={{ background: `linear-gradient(135deg, ${t.fg}22, ${t.bg})`, border: `1px solid ${t.fg}44` }} />
                <span className="text-xs font-medium text-foreground/80">{t.name}</span>
              </button>
            ))}
          </div>
          <Button disabled={!content.trim()} onClick={download} style={{ boxShadow: `0 0 18px ${primaryColor}40` }}>
            <Download className="mr-2 h-4 w-4" /> Download {DESIGN_THEMES[selected].name} Theme
          </Button>
        </CardContent>
      </Card>

      {/* Design QR grid */}
      <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl flex flex-col relative overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(0,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,255,255,0.03)_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />
        <CardContent className="p-6 flex-1 flex flex-col relative z-10">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span className="text-primary font-mono">02.</span> Theme Previews
          </h2>
          {!content.trim() ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
              <div className="h-20 w-20 rounded-2xl bg-secondary flex items-center justify-center text-muted-foreground/40 border border-border/50"><Sparkles size={40} /></div>
              <div><h3 className="text-base font-medium mb-1">Enter content first</h3><p className="text-sm text-muted-foreground max-w-[220px]">All 6 themed QR variants will appear here.</p></div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {DESIGN_THEMES.map((t, i) => (
                <button key={t.name} onClick={() => setSelected(i)} className={cn("flex flex-col items-center gap-1.5 p-2 rounded-xl border-2 transition-all cursor-pointer", selected === i ? "border-primary bg-primary/5 scale-105" : "border-border/30 hover:border-border/60")}>
                  <div className="rounded-xl p-2" style={{ background: t.bg, boxShadow: selected === i ? `0 0 16px ${t.glow}` : "none", border: `1px solid ${t.border}` }}>
                    <QRCodeCanvas
                      ref={dRefs[i] as React.RefObject<HTMLCanvasElement>}
                      value={content}
                      size={72}
                      level="M"
                      includeMargin={false}
                      fgColor={t.fg}
                      bgColor={t.bg}
                    />
                  </div>
                  <span className="text-[10px] font-medium text-muted-foreground">{t.name}</span>
                  {selected === i && <span className="text-[9px] text-primary font-semibold">Selected</span>}
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function WiFiPanel({ primaryColor, toast }: PanelProps) {
  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [security, setSecurity] = useState<"WPA" | "WEP" | "nopass">("WPA");
  const [hidden, setHidden] = useState(false);
  const qrRef = useRef<HTMLCanvasElement>(null);

  const qrValue = ssid.trim() ? `WIFI:T:${security};S:${ssid};P:${password};H:${hidden ? "true" : "false"};;` : "";

  const copy = () => {
    navigator.clipboard.writeText(qrValue);
    toast({ title: "WiFi QR string copied!" });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl">
        <CardContent className="p-6 flex flex-col gap-4">
          <h2 className="text-lg font-semibold flex items-center gap-2"><span className="text-primary font-mono">01.</span> WiFi Details</h2>
          <p className="text-sm text-muted-foreground">QR updates live as you type — no backend needed.</p>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted-foreground/70 uppercase tracking-wide block mb-1.5">Network Name (SSID)</label>
              <input type="text" placeholder="My WiFi Network" className={inputCls} value={ssid} onChange={e => setSsid(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground/70 uppercase tracking-wide block mb-1.5">Password</label>
              <input type="text" placeholder="WiFi password" className={inputCls} value={password} onChange={e => setPassword(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground/70 uppercase tracking-wide block mb-1.5">Security Type</label>
              <div className="flex gap-2">
                {(["WPA", "WEP", "nopass"] as const).map(s => (
                  <button key={s} onClick={() => setSecurity(s)} className={cn("flex-1 py-2 rounded-lg text-xs font-medium border transition-all", security === s ? "bg-primary text-primary-foreground border-primary" : "bg-secondary/30 text-muted-foreground border-border/50 hover:text-foreground")}>
                    {s === "nopass" ? "Open" : s}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between p-3 bg-secondary/20 border border-border/30 rounded-xl">
              <span className="text-sm">Hidden Network</span>
              <button onClick={() => setHidden(h => !h)} className={cn("relative w-10 h-5 rounded-full transition-all duration-200", hidden ? "bg-primary" : "bg-border/60")}>
                <span className={cn("absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all duration-200", hidden ? "left-5" : "left-0.5")} />
              </button>
            </div>
          </div>
          {qrValue && (
            <Button variant="outline" size="sm" onClick={copy} className="text-xs">
              <Copy className="mr-1.5 h-3 w-3" /> Copy WiFi String
            </Button>
          )}
        </CardContent>
      </Card>
      <QRResultCard primaryColor={primaryColor} qrValue={qrValue || null} qrRef={qrRef} name="wifi"
        badge={<div className="flex items-center gap-1.5 text-blue-400 text-xs font-semibold bg-blue-500/10 border border-blue-500/20 px-3 py-1.5 rounded-full"><Wifi size={11} /> Auto-Connect WiFi</div>}
        placeholder={{ icon: <Wifi size={40} />, title: "Enter WiFi name first", desc: "QR will auto-connect to your WiFi when scanned." }} />
    </div>
  );
}

function PdfPanel({ primaryColor, toast }: PanelProps) {
  const [pdfMode, setPdfMode] = useState<"upload" | "notes">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [title, setTitle] = useState("");
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const qrRef = useRef<HTMLCanvasElement>(null);

  const generate = async () => {
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("title", title || (file?.name ?? "Notes"));
      if (pdfMode === "upload" && file) fd.append("file", file);
      else if (pdfMode === "notes" && notes.trim()) fd.append("notes", notes.trim());
      else { toast({ variant: "destructive", title: "Add content first" }); setLoading(false); return; }
      const r = await fetch("/api/adv/pdf", { method: "POST", body: fd });
      if (!r.ok) throw new Error();
      const d = await r.json(); setQrUrl(d.url);
      toast({ title: "PDF/Notes QR Ready" });
    } catch { toast({ variant: "destructive", title: "Error", description: "Could not create QR." }); }
    finally { setLoading(false); }
  };

  const canGenerate = pdfMode === "upload" ? !!file : !!notes.trim();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl">
        <CardContent className="p-6 flex flex-col gap-4">
          <h2 className="text-lg font-semibold flex items-center gap-2"><span className="text-primary font-mono">01.</span> PDF / Notes</h2>
          <div className="flex gap-2">
            {(["upload", "notes"] as const).map(m => (
              <button key={m} onClick={() => setPdfMode(m)} className={cn("flex-1 py-2 rounded-lg text-sm font-medium border transition-all", pdfMode === m ? "bg-primary text-primary-foreground border-primary" : "bg-secondary/30 text-muted-foreground border-border/50 hover:text-foreground")}>
                {m === "upload" ? "Upload PDF" : "Text Notes"}
              </button>
            ))}
          </div>
          <input type="text" placeholder="Title (optional)" className={inputCls} value={title} onChange={e => setTitle(e.target.value)} />
          {pdfMode === "upload" ? (
            <UploadZone label="Click to upload PDF" accept=".pdf,application/pdf,image/*" icon={<FileText size={24} />} fileNames={file ? [file.name] : undefined} onChange={f => { setFile(f[0]); setQrUrl(null); }} />
          ) : (
            <textarea placeholder="Type your notes here…" className={cn(inputCls, "min-h-[140px] resize-none leading-relaxed")} value={notes} onChange={e => { setNotes(e.target.value); setQrUrl(null); }} />
          )}
          <Button disabled={!canGenerate || loading} onClick={generate} style={{ boxShadow: `0 0 18px ${primaryColor}40` }}>
            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating…</> : <><FileText className="mr-2 h-4 w-4" /> Generate {pdfMode === "upload" ? "PDF" : "Notes"} QR</>}
          </Button>
        </CardContent>
      </Card>
      <QRResultCard primaryColor={primaryColor} qrValue={qrUrl} qrRef={qrRef} name="pdf"
        badge={<div className="flex items-center gap-1.5 text-amber-400 text-xs font-semibold bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-full"><FileText size={11} /> {pdfMode === "upload" ? "PDF Viewer" : "Notes Viewer"}</div>}
        placeholder={{ icon: <FileText size={40} />, title: pdfMode === "upload" ? "Upload a PDF" : "Type your notes", desc: "Scanners will see your document or notes." }} />
    </div>
  );
}

function VideoPanel({ primaryColor, toast }: PanelProps) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const qrRef = useRef<HTMLCanvasElement>(null);

  const upload = async () => {
    if (!file) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file); fd.append("title", title || file.name.replace(/\.[^.]+$/, ""));
      const r = await fetch("/api/adv/video", { method: "POST", body: fd });
      if (!r.ok) throw new Error();
      const d = await r.json(); setQrUrl(d.url);
      toast({ title: "Video Preview QR Ready", description: "Cinematic player on scan!" });
    } catch { toast({ variant: "destructive", title: "Error", description: "Could not create Video QR." }); }
    finally { setLoading(false); }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl">
        <CardContent className="p-6 flex flex-col gap-4">
          <h2 className="text-lg font-semibold flex items-center gap-2"><span className="text-primary font-mono">01.</span> Upload Video</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">Scanners get a cinematic video player with a custom overlay before the video plays.</p>
          <input type="text" placeholder="Video title (optional)" className={inputCls} value={title} onChange={e => setTitle(e.target.value)} />
          <UploadZone label="Click to upload video" accept="video/*" icon={<Video size={24} />} fileNames={file ? [file.name] : undefined} onChange={f => { setFile(f[0]); setQrUrl(null); }} />
          {file && <p className="text-xs text-muted-foreground">Size: {(file.size / (1024 * 1024)).toFixed(1)} MB · {file.type}</p>}
          <Button disabled={!file || loading} onClick={upload} style={{ boxShadow: `0 0 18px ${primaryColor}40` }}>
            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Uploading…</> : <><Video className="mr-2 h-4 w-4" /> Generate Video QR</>}
          </Button>
        </CardContent>
      </Card>
      <QRResultCard primaryColor={primaryColor} qrValue={qrUrl} qrRef={qrRef} name="video"
        badge={<div className="flex items-center gap-1.5 text-violet-400 text-xs font-semibold bg-violet-500/10 border border-violet-500/20 px-3 py-1.5 rounded-full"><Video size={11} /> Cinematic Player</div>}
        placeholder={{ icon: <Video size={40} />, title: "Upload a video first", desc: "Scanners see a cinematic player with loading overlay." }} />
    </div>
  );
}

function GhostPanel({ primaryColor, toast }: PanelProps) {
  const [content, setContent] = useState("");
  const [cType, setCType] = useState<"url" | "text">("url");
  const [revealMode, setRevealMode] = useState<"hours" | "datetime">("hours");
  const [hours, setHours] = useState(24);
  const [dt, setDt] = useState("");
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [revealLabel, setRevealLabel] = useState<string | null>(null);
  const qrRef = useRef<HTMLCanvasElement>(null);

  const generate = async () => {
    if (!content.trim()) return;
    setLoading(true);
    try {
      const revealAt = revealMode === "hours" ? Date.now() + hours * 3_600_000 : new Date(dt).getTime();
      const r = await fetch("/api/adv/ghost", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content, contentType: cType, revealAt }) });
      if (!r.ok) throw new Error();
      const d = await r.json(); setQrUrl(d.url);
      setRevealLabel(revealMode === "hours" ? `Unlocks in ${hours}h` : `Unlocks ${new Date(dt).toLocaleString()}`);
      toast({ title: "Ghost QR Ready", description: "Content is locked until the reveal time!" });
    } catch { toast({ variant: "destructive", title: "Error", description: "Could not create Ghost QR." }); }
    finally { setLoading(false); }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl">
        <CardContent className="p-6 flex flex-col gap-4">
          <h2 className="text-lg font-semibold flex items-center gap-2"><span className="text-primary font-mono">01.</span> Ghost QR Mode</h2>
          <p className="text-sm text-muted-foreground">Scanners see a countdown until the reveal time, then the content is unlocked.</p>
          <div className="flex gap-2">
            {(["url", "text"] as const).map(t => (
              <button key={t} onClick={() => setCType(t)} className={cn("flex-1 py-2 rounded-lg text-sm font-medium border transition-all", cType === t ? "bg-primary text-primary-foreground border-primary" : "bg-secondary/30 text-muted-foreground border-border/50 hover:text-foreground")}>
                {t === "url" ? "URL" : "Text"}
              </button>
            ))}
          </div>
          <input type={cType === "url" ? "url" : "text"} placeholder={cType === "url" ? "https://secret.com" : "Hidden message…"} className={inputCls} value={content} onChange={e => { setContent(e.target.value); setQrUrl(null); }} />
          <p className="text-xs text-muted-foreground/60 uppercase tracking-wider font-semibold">Reveal After</p>
          <div className="flex gap-2">
            {(["hours", "datetime"] as const).map(m => (
              <button key={m} onClick={() => setRevealMode(m)} className={cn("flex-1 py-2 rounded-lg text-sm font-medium border transition-all", revealMode === m ? "bg-purple-500/20 text-purple-300 border-purple-500/40" : "bg-secondary/20 text-muted-foreground border-border/40 hover:text-foreground")}>
                {m === "hours" ? "Hours from now" : "Specific date/time"}
              </button>
            ))}
          </div>
          {revealMode === "hours" ? (
            <div className="flex items-center gap-3">
              <input type="number" min={1} max={8760} value={hours} onChange={e => setHours(Math.max(1, Number(e.target.value)))} className={cn(inputCls, "w-24")} />
              <span className="text-sm text-muted-foreground">hour{hours !== 1 ? "s" : ""} from now</span>
            </div>
          ) : (
            <input type="datetime-local" value={dt} onChange={e => { setDt(e.target.value); setQrUrl(null); }} className={inputCls} />
          )}
          <Button disabled={!content.trim() || loading || (revealMode === "datetime" && !dt)} onClick={generate} className="bg-purple-600/80 hover:bg-purple-600 text-white border-purple-600/50" style={{ boxShadow: "0 0 18px rgba(139,92,246,0.35)" }}>
            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating…</> : <><Ghost className="mr-2 h-4 w-4" /> Generate Ghost QR</>}
          </Button>
        </CardContent>
      </Card>
      <QRResultCard primaryColor={primaryColor} qrValue={qrUrl} qrRef={qrRef} name="ghost"
        badge={revealLabel ? <div className="flex items-center gap-1.5 text-purple-400 text-xs font-semibold bg-purple-500/10 border border-purple-500/20 px-3 py-1.5 rounded-full"><Lock size={11} /> {revealLabel}</div> : undefined}
        placeholder={{ icon: <Ghost size={40} className="text-purple-400/40" />, title: "Set content & reveal time", desc: "Scanners see a countdown until the hidden content is unlocked." }} />
    </div>
  );
}

// ─── Main OtherQR Component ──────────────────────────────────────────────────
export function OtherQR({ primaryColor }: { primaryColor: string }) {
  const [sub, setSub] = useState<SubTab>("hacker");
  const { toast } = useToast();
  const panelProps: PanelProps = { primaryColor, toast };

  return (
    <div className="space-y-5">
      {/* Sub-tab navigation */}
      <div className="overflow-x-auto pb-1 scrollbar-hide">
        <div className="flex gap-2 w-max">
          {SUBS.map(({ id, icon: Icon, label, desc }) => (
            <button
              key={id}
              onClick={() => setSub(id)}
              className={cn(
                "flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all duration-200 whitespace-nowrap",
                sub === id
                  ? "bg-primary/15 border-primary/50 text-primary shadow-[0_0_12px_var(--primary-glow,rgba(0,255,255,0.25))]"
                  : "bg-secondary/30 border-border/40 text-muted-foreground hover:text-foreground hover:border-border/70 hover:bg-secondary/50"
              )}
              title={desc}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Active panel description */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        {(() => { const s = SUBS.find(s => s.id === sub)!; const Icon = s.icon; return <><Icon size={15} className="text-primary" /><span>{s.desc}</span></>; })()}
      </div>

      {/* Panels */}
      {sub === "hacker"  && <HackerPanel   {...panelProps} />}
      {sub === "music"   && <MusicPanel    {...panelProps} />}
      {sub === "gallery" && <GalleryPanel  {...panelProps} />}
      {sub === "destruct"&& <DestructPanel {...panelProps} />}
      {sub === "counter" && <CounterPanel  {...panelProps} />}
      {sub === "location"&& <LocationPanel {...panelProps} />}
      {sub === "design"  && <DesignPanel   {...panelProps} />}
      {sub === "wifi"    && <WiFiPanel     {...panelProps} />}
      {sub === "pdf"     && <PdfPanel      {...panelProps} />}
      {sub === "video"   && <VideoPanel    {...panelProps} />}
      {sub === "ghost"   && <GhostPanel    {...panelProps} />}
    </div>
  );
}

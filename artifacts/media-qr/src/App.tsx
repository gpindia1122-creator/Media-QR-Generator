import React, { useState, useRef, useEffect } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  UploadCloud, QrCode, Download, RefreshCw, AlertCircle,
  FileImage, FileVideo, Type, Image, Link, ScanLine,
  Camera, CameraOff, UploadIcon, CheckCircle2, ExternalLink, XCircle,
  Sun, Moon, Lock, LockOpen, ShieldCheck, Layers
} from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { Html5Qrcode } from "html5-qrcode";
import { cn } from "@/lib/utils";
import NotFound from "@/pages/not-found";
import { OtherQR } from "./OtherQR";

// Helper: download a canvas element as PNG
function downloadCanvas(canvas: HTMLCanvasElement, name: string) {
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = `neoqr-${name}-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

const queryClient = new QueryClient();

// ─── Theme System ────────────────────────────────────────────────────────────

const THEMES = [
  { id: "cyan",       name: "Cyan",       h: 180, s: 100, l: 50, bg: "hsl(180,100%,50%)" },
  { id: "mint",       name: "Mint",       h: 158, s: 100, l: 45, bg: "hsl(158,100%,45%)" },
  { id: "red",        name: "Neo Red",    h: 0,   s: 100, l: 60, bg: "hsl(0,100%,60%)"   },
  { id: "purple",     name: "Violet",     h: 270, s: 100, l: 65, bg: "hsl(270,100%,65%)" },
  { id: "orange",     name: "Amber",      h: 28,  s: 100, l: 55, bg: "hsl(28,100%,55%)"  },
  { id: "pink",       name: "Magenta",    h: 320, s: 100, l: 65, bg: "hsl(320,100%,65%)" },
  { id: "gold",       name: "Gold",       h: 48,  s: 100, l: 55, bg: "hsl(48,100%,55%)"  },
] as const;

type ThemeId = typeof THEMES[number]["id"];

function applyTheme(h: number, s: number, l: number, dark = true) {
  const r = document.documentElement;
  const set = (k: string, v: string) => r.style.setProperty(k, v);
  if (dark) {
    r.classList.add("dark"); r.classList.remove("light");
    set("--background",          `${h} 95% 5%`);
    set("--card",                `${h} 85% 8%`);
    set("--popover",             `${h} 85% 8%`);
    set("--primary",             `${h} ${s}% ${l}%`);
    set("--primary-foreground",  `220 50% 5%`);
    set("--secondary",           `${h} 80% 15%`);
    set("--secondary-foreground",`${h} 80% 90%`);
    set("--muted",               `${h} 60% 10%`);
    set("--muted-foreground",    `${h} 40% 60%`);
    set("--accent",              `${h} 80% 20%`);
    set("--accent-foreground",   `${h} 80% 90%`);
    set("--border",              `${h} 80% 22%`);
    set("--input",               `${h} 80% 22%`);
    set("--ring",                `${h} ${s}% ${l}%`);
    set("--foreground",          `${h} 80% 90%`);
    set("--card-foreground",     `${h} 80% 90%`);
    set("--popover-foreground",  `${h} 80% 90%`);
    set("--destructive",         `0 72% 51%`);
    set("--destructive-foreground", `0 0% 100%`);
  } else {
    r.classList.remove("dark"); r.classList.add("light");
    const pl = Math.max(l - 15, 30);
    set("--background",          `${h} 25% 96%`);
    set("--card",                `0 0% 100%`);
    set("--popover",             `0 0% 100%`);
    set("--primary",             `${h} ${s}% ${pl}%`);
    set("--primary-foreground",  `0 0% 100%`);
    set("--secondary",           `${h} 30% 91%`);
    set("--secondary-foreground",`${h} 50% 18%`);
    set("--muted",               `${h} 20% 92%`);
    set("--muted-foreground",    `${h} 15% 44%`);
    set("--accent",              `${h} 30% 89%`);
    set("--accent-foreground",   `${h} 50% 18%`);
    set("--border",              `${h} 20% 80%`);
    set("--input",               `${h} 20% 84%`);
    set("--ring",                `${h} ${s}% ${pl}%`);
    set("--foreground",          `${h} 30% 8%`);
    set("--card-foreground",     `${h} 30% 8%`);
    set("--popover-foreground",  `${h} 30% 8%`);
    set("--destructive",         `0 72% 50%`);
    set("--destructive-foreground", `0 0% 100%`);
  }
}

// ─── Main Component ───────────────────────────────────────────────────────────

type Tab = "media" | "link" | "text" | "scanner" | "other";
type UploadStatus = "idle" | "uploading" | "success" | "error";

// ─── Scanner Panel ────────────────────────────────────────────────────────────

function ScannerPanel({ primaryColor }: { primaryColor: string }) {
  const [cameraActive, setCameraActive] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
      }
    };
  }, []);

  const startCamera = async () => {
    setResult(null);
    setError(null);
    const scanner = new Html5Qrcode("neoqr-camera-view");
    scannerRef.current = scanner;
    try {
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (text) => {
          setResult(text);
          stopCamera();
        },
        () => {}
      );
      setCameraActive(true);
    } catch {
      setError("Camera not available or permission was denied.");
      scannerRef.current = null;
    }
  };

  const stopCamera = () => {
    if (scannerRef.current) {
      scannerRef.current.stop().catch(() => {});
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setResult(null);
    setError(null);
    setScanning(true);
    const tempId = `neoqr-file-scanner-${Date.now()}`;
    const tempDiv = document.createElement("div");
    tempDiv.id = tempId;
    tempDiv.style.cssText = "position:absolute;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none";
    document.body.appendChild(tempDiv);
    const scanner = new Html5Qrcode(tempId);
    try {
      const text = await scanner.scanFile(file, true);
      setResult(text);
    } catch {
      setError("No QR code or barcode found in this image. Try a clearer photo.");
    } finally {
      setScanning(false);
      try { document.body.removeChild(tempDiv); } catch { /* ignore */ }
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const isUrl = (text: string) => /^https?:\/\//i.test(text.trim());
  const resetScan = () => { setResult(null); setError(null); };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

      {/* Input Side */}
      <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl flex flex-col">
        <CardContent className="p-6 flex-1 flex flex-col gap-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <span className="text-primary font-mono">01.</span> Scan a Code
          </h2>

          {/* Camera Section */}
          <div className="flex flex-col gap-3">
            <p className="text-xs text-muted-foreground uppercase tracking-widest font-medium">Live Camera</p>
            <div
              id="neoqr-camera-view"
              className={cn(
                "w-full rounded-xl overflow-hidden transition-all duration-300 bg-secondary/30 border border-border/50",
                cameraActive ? "min-h-[280px]" : "min-h-0 h-0 border-0"
              )}
            />
            {!cameraActive ? (
              <Button
                className="w-full"
                style={{ boxShadow: `0 0 14px ${primaryColor}40` }}
                onClick={startCamera}
              >
                <Camera className="mr-2 h-4 w-4" /> Start Camera
              </Button>
            ) : (
              <Button variant="outline" className="w-full" onClick={stopCamera}>
                <CameraOff className="mr-2 h-4 w-4" /> Stop Camera
              </Button>
            )}
          </div>

          <div className="flex items-center gap-3 text-muted-foreground/40">
            <div className="flex-1 h-px bg-border/50" />
            <span className="text-xs">or</span>
            <div className="flex-1 h-px bg-border/50" />
          </div>

          {/* Upload Section */}
          <div className="flex flex-col gap-3">
            <p className="text-xs text-muted-foreground uppercase tracking-widest font-medium">Upload Image</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
              data-testid="input-scan-file"
            />
            <Button
              variant="outline"
              className="w-full"
              disabled={scanning}
              onClick={() => fileInputRef.current?.click()}
            >
              {scanning ? (
                <><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Scanning…</>
              ) : (
                <><UploadIcon className="mr-2 h-4 w-4" /> Upload QR / Barcode Image</>
              )}
            </Button>
            <p className="text-xs text-muted-foreground text-center">
              Supports QR codes, barcodes, Data Matrix, and more
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Result Side */}
      <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl flex flex-col relative overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(0,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,255,255,0.03)_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />
        <CardContent className="p-6 flex-1 flex flex-col relative z-10">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <span className="text-primary font-mono">02.</span> Result
          </h2>

          <div className="flex-1 flex flex-col items-center justify-center">
            {!result && !error && (
              <div className="flex flex-col items-center text-center">
                <div className="h-20 w-20 rounded-2xl bg-secondary flex items-center justify-center text-muted-foreground/40 mb-4 border border-border/50">
                  <ScanLine size={38} />
                </div>
                <h3 className="text-base font-medium text-foreground mb-2">Waiting for scan</h3>
                <p className="text-sm text-muted-foreground max-w-[220px]">
                  Use your camera or upload an image to decode any QR code or barcode.
                </p>
              </div>
            )}

            {error && (
              <div className="flex flex-col items-center text-center w-full gap-4">
                <div className="h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">
                  <XCircle size={36} />
                </div>
                <p className="text-sm text-muted-foreground max-w-[260px]">{error}</p>
                <Button variant="outline" size="sm" onClick={resetScan}>
                  <RefreshCw className="mr-2 h-4 w-4" /> Try Again
                </Button>
              </div>
            )}

            {result && (
              <div className="w-full flex flex-col gap-4">
                <div className="flex items-center gap-2 text-primary">
                  <CheckCircle2 size={20} />
                  <span className="text-sm font-semibold">Code decoded!</span>
                </div>
                <div
                  className="w-full rounded-xl border border-primary/30 bg-secondary/40 p-4 break-all"
                  style={{ boxShadow: `0 0 18px ${primaryColor}15` }}
                >
                  <p className="text-sm font-mono text-foreground leading-relaxed">{result}</p>
                </div>
                <div className="flex flex-col gap-2">
                  {isUrl(result) && (
                    <Button
                      className="w-full"
                      style={{ boxShadow: `0 0 14px ${primaryColor}40` }}
                      onClick={() => window.open(result, "_blank", "noopener,noreferrer")}
                    >
                      <ExternalLink className="mr-2 h-4 w-4" /> Open Link
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => { navigator.clipboard?.writeText(result); }}
                  >
                    Copy Text
                  </Button>
                  <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={resetScan}>
                    <RefreshCw className="mr-2 h-4 w-4" /> Scan Again
                  </Button>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

function NeoQR() {
  const [activeThemeId, setActiveThemeId] = useState<ThemeId>("cyan");
  const [tab, setTab] = useState<Tab>("media");

  // Media state
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>("idle");
  const [mediaQrUrl, setMediaQrUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaQrCanvasRef = useRef<HTMLCanvasElement>(null);

  // Link state
  const [linkInput, setLinkInput] = useState("");
  const linkQrCanvasRef = useRef<HTMLCanvasElement>(null);
  const [linkProtected, setLinkProtected] = useState(false);
  const [linkPassword, setLinkPassword] = useState("");
  const [linkProtectedUrl, setLinkProtectedUrl] = useState<string | null>(null);
  const [linkProtecting, setLinkProtecting] = useState(false);

  // Text state
  const [textInput, setTextInput] = useState("");
  const textQrCanvasRef = useRef<HTMLCanvasElement>(null);
  const [textProtected, setTextProtected] = useState(false);
  const [textPassword, setTextPassword] = useState("");
  const [textProtectedUrl, setTextProtectedUrl] = useState<string | null>(null);
  const [textProtecting, setTextProtecting] = useState(false);

  // Media password state
  const [mediaProtected, setMediaProtected] = useState(false);
  const [mediaPassword, setMediaPassword] = useState("");

  // Dark mode
  const [isDark, setIsDark] = useState<boolean>(() => {
    try { return localStorage.getItem("neoqr-dark") !== "false"; } catch { return true; }
  });

  const { toast } = useToast();

  useEffect(() => {
    const t = THEMES.find(t => t.id === "cyan")!;
    applyTheme(t.h, t.s, t.l, isDark);
  }, []);

  const handleThemeChange = (themeId: ThemeId) => {
    setActiveThemeId(themeId);
    const t = THEMES.find(t => t.id === themeId)!;
    applyTheme(t.h, t.s, t.l, isDark);
  };

  const toggleDark = () => {
    const next = !isDark;
    setIsDark(next);
    try { localStorage.setItem("neoqr-dark", String(next)); } catch { /* ignore */ }
    const t = THEMES.find(t => t.id === activeThemeId)!;
    applyTheme(t.h, t.s, t.l, next);
  };

  const activeTheme = THEMES.find(t => t.id === activeThemeId)!;
  const primaryColor = `hsl(${activeTheme.h}, ${activeTheme.s}%, ${activeTheme.l}%)`;

  // ── Media handlers ──────────────────────────────────────────────────────────

  const processFile = (f: File) => {
    if (!f.type.startsWith("image/") && !f.type.startsWith("video/")) {
      setErrorMsg("Only image and video files are allowed.");
      setUploadStatus("error");
      return;
    }
    setFile(f);
    setUploadStatus("idle");
    setErrorMsg(null);
    setMediaQrUrl(null);
    setPreview(URL.createObjectURL(f));
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) processFile(f);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const f = e.dataTransfer.files?.[0];
    if (f) processFile(f);
  };

  const createProtectedQr = async (content: string, contentType: "url" | "text", password: string) => {
    const res = await fetch("/api/protected", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, contentType, password }),
    });
    if (!res.ok) throw new Error("Failed to create protected QR");
    const d = await res.json();
    return d.url as string;
  };

  const handleGenerate = async () => {
    if (!file) return;
    setUploadStatus("uploading");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      if (!res.ok) throw new Error(`Upload failed (${res.status})`);
      const data = await res.json();
      if (!data.url) throw new Error("No URL returned");
      let finalUrl = data.url;
      if (mediaProtected && mediaPassword.trim()) {
        finalUrl = await createProtectedQr(data.url, "url", mediaPassword);
        toast({ title: "Protected QR Ready", description: "Password protection is active." });
      } else {
        toast({ title: "QR Ready", description: "Your media QR code is ready to share." });
      }
      setMediaQrUrl(finalUrl);
      setUploadStatus("success");
    } catch (err) {
      setUploadStatus("error");
      setErrorMsg(err instanceof Error ? err.message : "Unknown error");
      toast({ variant: "destructive", title: "Upload Failed", description: "Could not upload your file." });
    }
  };

  const handleCreateLinkProtectedQr = async () => {
    if (!linkInput.trim() || !linkPassword.trim()) return;
    setLinkProtecting(true);
    try {
      const url = await createProtectedQr(linkInput.trim(), "url", linkPassword);
      setLinkProtectedUrl(url);
      toast({ title: "Protected QR Ready", description: "Password protection is active." });
    } catch {
      toast({ variant: "destructive", title: "Error", description: "Could not create protected QR." });
    } finally {
      setLinkProtecting(false);
    }
  };

  const handleCreateTextProtectedQr = async () => {
    if (!textInput.trim() || !textPassword.trim()) return;
    setTextProtecting(true);
    try {
      const url = await createProtectedQr(textInput.trim(), "text", textPassword);
      setTextProtectedUrl(url);
      toast({ title: "Protected QR Ready", description: "Password protection is active." });
    } catch {
      toast({ variant: "destructive", title: "Error", description: "Could not create protected QR." });
    } finally {
      setTextProtecting(false);
    }
  };

  const resetMedia = () => {
    setFile(null);
    setPreview(null);
    setUploadStatus("idle");
    setMediaQrUrl(null);
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };


  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-background relative overflow-hidden">
      {/* Ambient orbs */}
      <div className="absolute top-[-15%] left-[-10%] w-[45%] h-[45%] rounded-full bg-primary/20 blur-[130px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[40%] h-[40%] rounded-full bg-primary/10 blur-[110px] pointer-events-none" />

      <div className="w-full max-w-4xl relative z-10">

        {/* ── Header ── */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-primary/10 text-primary mb-4 border border-primary/25 shadow-lg">
            <QrCode size={34} className="drop-shadow-[0_0_10px_var(--tw-shadow-color)] shadow-primary" />
          </div>
          <h1 className="text-5xl md:text-6xl font-bold tracking-tight text-foreground mb-1">
            Neo<span className="text-primary" style={{ textShadow: `0 0 20px ${primaryColor}55` }}>QR</span>
          </h1>
          <p className="text-sm text-muted-foreground tracking-widest uppercase mb-1">by UN</p>
          <p className="text-muted-foreground text-base max-w-md mx-auto mt-2">
            Generate QR codes from media files or any text — instantly.
          </p>

          {/* ── Theme Picker + Dark Mode ── */}
          <div className="flex items-center justify-center gap-3 mt-5 flex-wrap" data-testid="theme-picker">
            {THEMES.map(theme => (
              <button
                key={theme.id}
                onClick={() => handleThemeChange(theme.id)}
                title={theme.name}
                data-testid={`theme-${theme.id}`}
                className={cn(
                  "w-7 h-7 rounded-full border-2 transition-all duration-200 hover:scale-110",
                  activeThemeId === theme.id
                    ? "border-white scale-110 shadow-[0_0_10px_2px_rgba(255,255,255,0.3)]"
                    : "border-transparent opacity-70 hover:opacity-100"
                )}
                style={{ background: theme.bg }}
              />
            ))}
            <div className="w-px h-6 bg-border/60" />
            <button
              onClick={toggleDark}
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              data-testid="toggle-dark"
              className="w-9 h-9 rounded-full border border-border/60 bg-secondary/50 flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/50 transition-all duration-200 hover:scale-110"
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>

        {/* ── Tabs ── */}
        <div className="flex gap-1 bg-secondary/30 rounded-xl p-1 mb-6 w-fit mx-auto border border-border/40" data-testid="tab-switcher">
          <button
            onClick={() => setTab("media")}
            data-testid="tab-media"
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium text-sm transition-all duration-200",
              tab === "media"
                ? "bg-primary text-primary-foreground shadow-[0_0_12px_rgba(0,255,255,0.3)]"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Image size={16} /> Media QR
          </button>
          <button
            onClick={() => setTab("link")}
            data-testid="tab-link"
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium text-sm transition-all duration-200",
              tab === "link"
                ? "bg-primary text-primary-foreground shadow-[0_0_12px_rgba(0,255,255,0.3)]"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Link size={16} /> Link QR
          </button>
          <button
            onClick={() => setTab("text")}
            data-testid="tab-text"
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium text-sm transition-all duration-200",
              tab === "text"
                ? "bg-primary text-primary-foreground shadow-[0_0_12px_rgba(0,255,255,0.3)]"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Type size={16} /> Text QR
          </button>
          <button
            onClick={() => setTab("scanner")}
            data-testid="tab-scanner"
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium text-sm transition-all duration-200",
              tab === "scanner"
                ? "bg-primary text-primary-foreground shadow-[0_0_12px_rgba(0,255,255,0.3)]"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ScanLine size={16} /> Scanner
          </button>
          <button
            onClick={() => setTab("other")}
            data-testid="tab-other"
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium text-sm transition-all duration-200",
              tab === "other"
                ? "bg-primary text-primary-foreground shadow-[0_0_12px_rgba(0,255,255,0.3)]"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Layers size={16} /> Other QR
          </button>
        </div>

        {/* ── Media Tab ── */}
        {tab === "media" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Upload Side */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl flex flex-col">
              <CardContent className="p-6 flex-1 flex flex-col">
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <span className="text-primary font-mono">01.</span> Select Media
                </h2>

                <div
                  className={cn(
                    "flex-1 min-h-[220px] border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-8 transition-all duration-300 relative group cursor-pointer overflow-hidden",
                    file ? "border-primary/50 bg-primary/5" : "border-border hover:border-primary hover:bg-primary/5",
                    uploadStatus === "uploading" && "opacity-50 pointer-events-none"
                  )}
                  onDragOver={e => { e.preventDefault(); e.stopPropagation(); }}
                  onDrop={handleDrop}
                  onClick={() => uploadStatus !== "uploading" && fileInputRef.current?.click()}
                  data-testid="upload-dropzone"
                >
                  <input type="file" ref={fileInputRef} className="hidden" accept="image/*,video/*" onChange={handleFileSelect} data-testid="input-file" />

                  {!file ? (
                    <>
                      <div className="h-16 w-16 rounded-full bg-secondary flex items-center justify-center text-primary mb-4 group-hover:scale-110 transition-transform">
                        <UploadCloud size={30} />
                      </div>
                      <p className="text-base font-medium text-foreground mb-1 text-center">Click or drag & drop</p>
                      <p className="text-sm text-muted-foreground text-center">Images or Videos</p>
                    </>
                  ) : (
                    <div className="absolute inset-0 w-full h-full">
                      {preview && file.type.startsWith("image/") && (
                        <img src={preview} alt="Preview" className="w-full h-full object-contain p-4" />
                      )}
                      {preview && file.type.startsWith("video/") && (
                        <video src={preview} className="w-full h-full object-contain p-4" controls={false} />
                      )}
                      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center">
                        <UploadCloud size={28} className="text-primary mb-2" />
                        <p className="font-medium text-sm">Change File</p>
                      </div>
                    </div>
                  )}
                </div>

                {file && (
                  <div className="mt-4 flex items-center justify-between p-3 rounded-lg bg-secondary/50 border border-border/50">
                    <div className="flex items-center gap-3 overflow-hidden">
                      {file.type.startsWith("image/") ? <FileImage className="text-primary shrink-0" size={18} /> : <FileVideo className="text-primary shrink-0" size={18} />}
                      <div className="truncate">
                        <p className="text-sm font-medium truncate">{file.name}</p>
                        <p className="text-xs text-muted-foreground">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                      </div>
                    </div>
                    {uploadStatus !== "uploading" && uploadStatus !== "success" && (
                      <Button size="sm" variant="ghost" className="shrink-0 text-xs" onClick={e => { e.stopPropagation(); resetMedia(); }} data-testid="button-clear-file">Clear</Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Result Side */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl flex flex-col relative overflow-hidden">
              <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(0,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,255,255,0.03)_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />
              <CardContent className="p-6 flex-1 flex flex-col relative z-10">
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <span className="text-primary font-mono">02.</span> Generate & Share
                </h2>

                <div className="flex-1 flex flex-col items-center justify-center">
                  {uploadStatus === "idle" && (
                    <div className="flex flex-col items-center text-center p-4 w-full">
                      <div className="h-20 w-20 rounded-2xl bg-secondary flex items-center justify-center text-muted-foreground/40 mb-5 border border-border/50">
                        <QrCode size={40} />
                      </div>
                      <h3 className="text-lg font-medium text-foreground mb-2">Ready to generate</h3>
                      <p className="text-muted-foreground mb-4 text-sm">Upload a file first, then tap the button below.</p>

                      {/* Password Protection toggle */}
                      <div className="w-full mb-4 border border-border/50 rounded-xl p-3 bg-secondary/20">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {mediaProtected ? <Lock size={14} className="text-primary" /> : <LockOpen size={14} className="text-muted-foreground" />}
                            <span className="text-sm font-medium">Password Protect</span>
                          </div>
                          <button
                            onClick={() => { setMediaProtected(p => !p); setMediaPassword(""); }}
                            className={cn("relative w-10 h-5 rounded-full transition-all duration-200", mediaProtected ? "bg-primary" : "bg-border/60")}
                          >
                            <span className={cn("absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all duration-200", mediaProtected ? "left-5" : "left-0.5")} />
                          </button>
                        </div>
                        {mediaProtected && (
                          <input
                            type="password"
                            placeholder="Set a password…"
                            className="mt-3 w-full bg-secondary/50 border border-border/60 rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary transition-colors"
                            value={mediaPassword}
                            onChange={e => setMediaPassword(e.target.value)}
                          />
                        )}
                      </div>

                      <Button
                        size="lg"
                        className="w-full"
                        style={{ boxShadow: `0 0 18px ${primaryColor}40` }}
                        disabled={!file || (mediaProtected && !mediaPassword.trim())}
                        onClick={handleGenerate}
                        data-testid="button-generate-qr"
                      >
                        {mediaProtected ? <><Lock className="mr-2 h-4 w-4" /> Generate Protected QR</> : "Generate QR Code"}
                      </Button>
                    </div>
                  )}

                  {uploadStatus === "uploading" && (
                    <div className="flex flex-col items-center text-center p-6 space-y-5">
                      <div className="relative">
                        <div className="h-20 w-20 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <UploadCloud className="text-primary animate-pulse" size={22} />
                        </div>
                      </div>
                      <div>
                        <h3 className="text-base font-medium text-foreground mb-1">Uploading...</h3>
                        <p className="text-sm text-muted-foreground">Hold on while we host your file.</p>
                      </div>
                    </div>
                  )}

                  {uploadStatus === "error" && (
                    <div className="flex flex-col items-center text-center p-6 space-y-4 w-full">
                      <div className="h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">
                        <AlertCircle size={36} />
                      </div>
                      <h3 className="text-base font-medium text-destructive">Upload Failed</h3>
                      <p className="text-sm text-muted-foreground max-w-[240px]">{errorMsg}</p>
                      <Button variant="outline" onClick={handleGenerate} data-testid="button-retry">
                        <RefreshCw className="mr-2 h-4 w-4" /> Try Again
                      </Button>
                    </div>
                  )}

                  {uploadStatus === "success" && mediaQrUrl && (
                    <div className="flex flex-col items-center w-full">
                      <div
                        className="bg-white p-5 rounded-2xl mb-5 transition-transform hover:scale-105"
                        style={{ boxShadow: `0 0 30px ${primaryColor}30` }}
                      >
                        <QRCodeCanvas ref={mediaQrCanvasRef} value={mediaQrUrl} size={220} level="H" includeMargin={true} marginSize={4} fgColor="#000" bgColor="#fff" />
                      </div>
                      <div className="flex gap-3 w-full max-w-xs mb-4">
                        <Button className="flex-1" style={{ boxShadow: `0 0 15px ${primaryColor}40` }} onClick={() => mediaQrCanvasRef.current && downloadCanvas(mediaQrCanvasRef.current, "media")} data-testid="button-download-qr">
                          <Download className="mr-2 h-4 w-4" /> Download
                        </Button>
                        <Button variant="outline" className="flex-1" onClick={resetMedia} data-testid="button-create-new">
                          <RefreshCw className="mr-2 h-4 w-4" /> New
                        </Button>
                      </div>
                      <div className="w-full text-center">
                        <p className="text-xs text-muted-foreground mb-1">File URL</p>
                        <div className="bg-secondary/50 border border-border/50 p-2 rounded-lg">
                          <p className="text-xs text-primary truncate font-mono select-all">{mediaQrUrl}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ── Link Tab ── */}
        {tab === "link" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Input Side */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl flex flex-col">
              <CardContent className="p-6 flex-1 flex flex-col">
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <span className="text-primary font-mono">01.</span> Enter URL
                </h2>
                <Textarea
                  placeholder="https://example.com"
                  className="flex-1 min-h-[180px] resize-none bg-secondary/30 border-border/50 focus:border-primary text-sm font-mono leading-relaxed"
                  value={linkInput}
                  onChange={e => { setLinkInput(e.target.value); setLinkProtectedUrl(null); }}
                  data-testid="input-link"
                />
                {linkInput.length > 0 && (
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-xs text-muted-foreground">{linkInput.length} chars</span>
                    <Button size="sm" variant="ghost" className="text-xs" onClick={() => { setLinkInput(""); setLinkProtectedUrl(null); }} data-testid="button-clear-link">Clear</Button>
                  </div>
                )}

                {/* Password Protection */}
                <div className="mt-3 border border-border/50 rounded-xl p-3 bg-secondary/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {linkProtected ? <Lock size={13} className="text-primary" /> : <LockOpen size={13} className="text-muted-foreground" />}
                      <span className="text-sm font-medium">Password Protect</span>
                    </div>
                    <button
                      onClick={() => { setLinkProtected(p => !p); setLinkPassword(""); setLinkProtectedUrl(null); }}
                      className={cn("relative w-10 h-5 rounded-full transition-all duration-200", linkProtected ? "bg-primary" : "bg-border/60")}
                    >
                      <span className={cn("absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all duration-200", linkProtected ? "left-5" : "left-0.5")} />
                    </button>
                  </div>
                  {linkProtected && (
                    <div className="mt-3 flex flex-col gap-2">
                      <input
                        type="password"
                        placeholder="Set a password…"
                        className="w-full bg-secondary/50 border border-border/60 rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary transition-colors"
                        value={linkPassword}
                        onChange={e => { setLinkPassword(e.target.value); setLinkProtectedUrl(null); }}
                      />
                      <Button
                        size="sm"
                        className="w-full"
                        disabled={!linkInput.trim() || !linkPassword.trim() || linkProtecting}
                        onClick={handleCreateLinkProtectedQr}
                        style={{ boxShadow: `0 0 12px ${primaryColor}35` }}
                      >
                        {linkProtecting ? <><RefreshCw className="mr-2 h-3 w-3 animate-spin" /> Creating…</> : <><ShieldCheck className="mr-2 h-3 w-3" /> Create Protected QR</>}
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* QR Side */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl flex flex-col relative overflow-hidden">
              <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(0,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,255,255,0.03)_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />
              <CardContent className="p-6 flex-1 flex flex-col items-center justify-center relative z-10">
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2 self-start">
                  <span className="text-primary font-mono">02.</span> Your QR Code
                </h2>

                {!linkInput.trim() ? (
                  <div className="flex flex-col items-center text-center flex-1 justify-center">
                    <div className="h-20 w-20 rounded-2xl bg-secondary flex items-center justify-center text-muted-foreground/40 mb-4 border border-border/50">
                      <Link size={38} />
                    </div>
                    <h3 className="text-base font-medium text-foreground mb-2">Paste a URL</h3>
                    <p className="text-sm text-muted-foreground max-w-[220px]">Your QR code appears here the moment you paste a link.</p>
                  </div>
                ) : linkProtected && !linkProtectedUrl ? (
                  <div className="flex flex-col items-center text-center flex-1 justify-center">
                    <div className="h-20 w-20 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-4 border border-primary/25">
                      <Lock size={38} />
                    </div>
                    <h3 className="text-base font-medium text-foreground mb-2">Enter password &amp; generate</h3>
                    <p className="text-sm text-muted-foreground max-w-[220px]">Set a password on the left and click "Create Protected QR".</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center w-full flex-1 justify-center">
                    {linkProtected && linkProtectedUrl && (
                      <div className="flex items-center gap-1.5 text-primary text-xs font-semibold mb-3 bg-primary/10 border border-primary/20 px-3 py-1.5 rounded-full">
                        <Lock size={11} /> Password Protected
                      </div>
                    )}
                    <div
                      className="bg-white p-5 rounded-2xl mb-5 transition-transform hover:scale-105"
                      style={{ boxShadow: `0 0 30px ${primaryColor}30` }}
                    >
                      <QRCodeCanvas
                        ref={linkQrCanvasRef}
                        value={linkProtected && linkProtectedUrl ? linkProtectedUrl : linkInput}
                        size={220}
                        level="H"
                        includeMargin={true}
                        marginSize={4}
                        fgColor="#000"
                        bgColor="#fff"
                      />
                    </div>
                    <Button
                      className="w-full max-w-xs"
                      style={{ boxShadow: `0 0 15px ${primaryColor}40` }}
                      onClick={() => linkQrCanvasRef.current && downloadCanvas(linkQrCanvasRef.current, "link")}
                      data-testid="button-download-link-qr"
                    >
                      <Download className="mr-2 h-4 w-4" /> Download QR
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ── Text Tab ── */}
        {tab === "text" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Input Side */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl flex flex-col">
              <CardContent className="p-6 flex-1 flex flex-col">
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <span className="text-primary font-mono">01.</span> Enter Text
                </h2>
                <Textarea
                  placeholder="A message, a phone number, any plain text…"
                  className="flex-1 min-h-[180px] resize-none bg-secondary/30 border-border/50 focus:border-primary text-sm font-mono leading-relaxed"
                  value={textInput}
                  onChange={e => { setTextInput(e.target.value); setTextProtectedUrl(null); }}
                  data-testid="input-text"
                />
                {textInput.length > 0 && (
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-xs text-muted-foreground">{textInput.length} chars</span>
                    <Button size="sm" variant="ghost" className="text-xs" onClick={() => { setTextInput(""); setTextProtectedUrl(null); }} data-testid="button-clear-text">Clear</Button>
                  </div>
                )}

                {/* Password Protection */}
                <div className="mt-3 border border-border/50 rounded-xl p-3 bg-secondary/20">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {textProtected ? <Lock size={13} className="text-primary" /> : <LockOpen size={13} className="text-muted-foreground" />}
                      <span className="text-sm font-medium">Password Protect</span>
                    </div>
                    <button
                      onClick={() => { setTextProtected(p => !p); setTextPassword(""); setTextProtectedUrl(null); }}
                      className={cn("relative w-10 h-5 rounded-full transition-all duration-200", textProtected ? "bg-primary" : "bg-border/60")}
                    >
                      <span className={cn("absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all duration-200", textProtected ? "left-5" : "left-0.5")} />
                    </button>
                  </div>
                  {textProtected && (
                    <div className="mt-3 flex flex-col gap-2">
                      <input
                        type="password"
                        placeholder="Set a password…"
                        className="w-full bg-secondary/50 border border-border/60 rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary transition-colors"
                        value={textPassword}
                        onChange={e => { setTextPassword(e.target.value); setTextProtectedUrl(null); }}
                      />
                      <Button
                        size="sm"
                        className="w-full"
                        disabled={!textInput.trim() || !textPassword.trim() || textProtecting}
                        onClick={handleCreateTextProtectedQr}
                        style={{ boxShadow: `0 0 12px ${primaryColor}35` }}
                      >
                        {textProtecting ? <><RefreshCw className="mr-2 h-3 w-3 animate-spin" /> Creating…</> : <><ShieldCheck className="mr-2 h-3 w-3" /> Create Protected QR</>}
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* QR Side */}
            <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl flex flex-col relative overflow-hidden">
              <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(0,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(0,255,255,0.03)_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />
              <CardContent className="p-6 flex-1 flex flex-col items-center justify-center relative z-10">
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2 self-start">
                  <span className="text-primary font-mono">02.</span> Your QR Code
                </h2>

                {!textInput.trim() ? (
                  <div className="flex flex-col items-center text-center flex-1 justify-center">
                    <div className="h-20 w-20 rounded-2xl bg-secondary flex items-center justify-center text-muted-foreground/40 mb-4 border border-border/50">
                      <Type size={38} />
                    </div>
                    <h3 className="text-base font-medium text-foreground mb-2">Start typing</h3>
                    <p className="text-sm text-muted-foreground max-w-[220px]">Your QR code appears here in real time as you type.</p>
                  </div>
                ) : textProtected && !textProtectedUrl ? (
                  <div className="flex flex-col items-center text-center flex-1 justify-center">
                    <div className="h-20 w-20 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-4 border border-primary/25">
                      <Lock size={38} />
                    </div>
                    <h3 className="text-base font-medium text-foreground mb-2">Enter password &amp; generate</h3>
                    <p className="text-sm text-muted-foreground max-w-[220px]">Set a password on the left and click "Create Protected QR".</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center w-full flex-1 justify-center">
                    {textProtected && textProtectedUrl && (
                      <div className="flex items-center gap-1.5 text-primary text-xs font-semibold mb-3 bg-primary/10 border border-primary/20 px-3 py-1.5 rounded-full">
                        <Lock size={11} /> Password Protected
                      </div>
                    )}
                    <div
                      className="bg-white p-5 rounded-2xl mb-5 transition-transform hover:scale-105"
                      style={{ boxShadow: `0 0 30px ${primaryColor}30` }}
                    >
                      <QRCodeCanvas
                        ref={textQrCanvasRef}
                        value={textProtected && textProtectedUrl ? textProtectedUrl : textInput}
                        size={220}
                        level="H"
                        includeMargin={true}
                        marginSize={4}
                        fgColor="#000"
                        bgColor="#fff"
                      />
                    </div>
                    <Button
                      className="w-full max-w-xs"
                      style={{ boxShadow: `0 0 15px ${primaryColor}40` }}
                      onClick={() => textQrCanvasRef.current && downloadCanvas(textQrCanvasRef.current, "text")}
                      data-testid="button-download-text-qr"
                    >
                      <Download className="mr-2 h-4 w-4" /> Download QR
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ── Scanner Tab ── */}
        {tab === "scanner" && <ScannerPanel primaryColor={primaryColor} />}

        {/* ── Other Unique QR Tab ── */}
        {tab === "other" && <OtherQR primaryColor={primaryColor} />}

        {/* Footer */}
        <p className="text-center text-xs text-muted-foreground mt-8 opacity-60 tracking-wider uppercase">
          NeoQR &nbsp;·&nbsp; by UN
        </p>
      </div>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={NeoQR} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;

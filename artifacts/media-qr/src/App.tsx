import React, { useState, useRef, useEffect } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { UploadCloud, QrCode, Download, RefreshCw, AlertCircle, FileImage, FileVideo } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { cn } from "@/lib/utils";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

function QrGenerator() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { toast } = useToast();
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const qrCanvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.type.startsWith('image/') && !selectedFile.type.startsWith('video/')) {
      setErrorMsg("Please select an image or video file.");
      setStatus("error");
      return;
    }

    setFile(selectedFile);
    setStatus("idle");
    setErrorMsg(null);
    setQrUrl(null);
    
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreview(objectUrl);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const droppedFile = e.dataTransfer.files?.[0];
    if (!droppedFile) return;
    
    if (!droppedFile.type.startsWith('image/') && !droppedFile.type.startsWith('video/')) {
      setErrorMsg("Please select an image or video file.");
      setStatus("error");
      return;
    }

    setFile(droppedFile);
    setStatus("idle");
    setErrorMsg(null);
    setQrUrl(null);
    
    const objectUrl = URL.createObjectURL(droppedFile);
    setPreview(objectUrl);
  };

  const handleGenerate = async () => {
    if (!file) return;

    setStatus("uploading");
    
    try {
      const formData = new FormData();
      formData.append("file", file);
      
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData
      });
      
      if (!response.ok) {
        throw new Error(`Upload failed with status ${response.status}`);
      }
      
      const data = await response.json();
      
      if (!data.url) {
        throw new Error("No URL returned from server");
      }
      
      setQrUrl(data.url);
      setStatus("success");
      toast({
        title: "QR Code Ready",
        description: "Your file has been uploaded successfully.",
      });
    } catch (err) {
      console.error("Upload error:", err);
      setStatus("error");
      setErrorMsg(err instanceof Error ? err.message : "An unknown error occurred during upload");
      toast({
        variant: "destructive",
        title: "Upload Failed",
        description: "There was a problem uploading your file.",
      });
    }
  };

  const handleDownloadQR = () => {
    if (!qrCanvasRef.current) return;
    
    const canvas = qrCanvasRef.current.querySelector('canvas');
    if (!canvas) return;
    
    const dataUrl = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `media-qr-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const resetAll = () => {
    setFile(null);
    setPreview(null);
    setStatus("idle");
    setQrUrl(null);
    setErrorMsg(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-background relative overflow-hidden">
      {/* Ambient glowing orbs */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-primary/20 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[40%] h-[40%] rounded-full bg-primary/10 blur-[100px] pointer-events-none" />
      
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
        
        {/* Header Section */}
        <div className="col-span-1 md:col-span-2 text-center mb-4">
          <div className="inline-flex items-center justify-center p-3 rounded-xl bg-primary/10 text-primary mb-4 border border-primary/20 shadow-lg">
            <QrCode size={32} className="drop-shadow-[0_0_8px_rgba(0,255,255,0.8)]" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground mb-2 drop-shadow-md">
            Media <span className="text-primary drop-shadow-[0_0_10px_rgba(0,255,255,0.5)]">QR</span> Generator
          </h1>
          <p className="text-muted-foreground text-lg max-w-xl mx-auto">
            Upload a photo or video and instantly generate a scannable QR code to share it anywhere.
          </p>
        </div>

        {/* Upload/Preview Side */}
        <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col">
          <CardContent className="p-6 flex-1 flex flex-col">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <span className="text-primary">01.</span> Select Media
            </h2>
            
            <div 
              className={cn(
                "flex-1 border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-8 transition-all duration-300 relative group cursor-pointer overflow-hidden",
                file ? "border-primary/50 bg-primary/5" : "border-border hover:border-primary hover:bg-primary/5",
                status === "uploading" && "opacity-50 pointer-events-none"
              )}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={() => status !== "uploading" && fileInputRef.current?.click()}
              data-testid="upload-dropzone"
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*,video/*" 
                onChange={handleFileSelect}
                data-testid="input-file"
              />

              {!file ? (
                <>
                  <div className="h-16 w-16 rounded-full bg-secondary flex items-center justify-center text-primary mb-4 group-hover:scale-110 transition-transform">
                    <UploadCloud size={32} />
                  </div>
                  <p className="text-lg font-medium text-foreground mb-1 text-center">Click or drag & drop</p>
                  <p className="text-sm text-muted-foreground text-center">SVG, PNG, JPG or MP4</p>
                </>
              ) : (
                <div className="absolute inset-0 w-full h-full">
                  {preview && file.type.startsWith('image/') && (
                    <img src={preview} alt="Preview" className="w-full h-full object-contain p-4" />
                  )}
                  {preview && file.type.startsWith('video/') && (
                    <video src={preview} className="w-full h-full object-contain p-4" controls={false} />
                  )}
                  <div className="absolute inset-0 bg-background/80 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center">
                    <UploadCloud size={32} className="text-primary mb-2" />
                    <p className="font-medium">Change File</p>
                  </div>
                </div>
              )}
            </div>

            {file && (
              <div className="mt-4 flex items-center justify-between p-3 rounded-lg bg-secondary/50 border border-border/50">
                <div className="flex items-center gap-3 overflow-hidden">
                  {file.type.startsWith('image/') ? <FileImage className="text-primary shrink-0" /> : <FileVideo className="text-primary shrink-0" />}
                  <div className="truncate">
                    <p className="text-sm font-medium truncate">{file.name}</p>
                    <p className="text-xs text-muted-foreground">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                  </div>
                </div>
                {status !== "uploading" && status !== "success" && (
                  <Button size="sm" variant="ghost" className="shrink-0" onClick={(e) => { e.stopPropagation(); resetAll(); }} data-testid="button-clear-file">
                    Clear
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Generate/Result Side */}
        <Card className="border-border/50 bg-card/50 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col relative">
          
          {/* Subtle grid pattern overlay */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#00ffff0a_1px,transparent_1px),linear-gradient(to_bottom,#00ffff0a_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />
          
          <CardContent className="p-6 flex-1 flex flex-col relative z-10">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <span className="text-primary">02.</span> Generate & Share
            </h2>

            <div className="flex-1 flex flex-col items-center justify-center">
              
              {status === "idle" && (
                <div className="flex flex-col items-center text-center p-6">
                  <div className="h-24 w-24 rounded-2xl bg-secondary flex items-center justify-center text-muted-foreground/50 mb-6 border border-border/50">
                    <QrCode size={48} />
                  </div>
                  <h3 className="text-xl font-medium text-foreground mb-2">Ready to generate</h3>
                  <p className="text-muted-foreground mb-8 text-sm">
                    Upload a file first, then generate its unique QR code.
                  </p>
                  <Button 
                    size="lg" 
                    className="w-full text-lg shadow-[0_0_15px_rgba(0,255,255,0.3)]" 
                    disabled={!file}
                    onClick={handleGenerate}
                    data-testid="button-generate-qr"
                  >
                    Generate QR Code
                  </Button>
                </div>
              )}

              {status === "uploading" && (
                <div className="flex flex-col items-center text-center p-6 space-y-6">
                  <div className="relative">
                    <div className="h-24 w-24 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <UploadCloud className="text-primary animate-pulse" size={24} />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-lg font-medium text-foreground mb-1">Uploading Media...</h3>
                    <p className="text-sm text-muted-foreground">Preparing your file for the world.</p>
                  </div>
                </div>
              )}

              {status === "error" && (
                <div className="flex flex-col items-center text-center p-6 space-y-4">
                  <div className="h-20 w-20 rounded-full bg-destructive/10 flex items-center justify-center text-destructive mb-2">
                    <AlertCircle size={40} />
                  </div>
                  <h3 className="text-lg font-medium text-destructive">Generation Failed</h3>
                  <p className="text-sm text-muted-foreground max-w-[250px]">{errorMsg}</p>
                  <Button variant="outline" className="mt-4" onClick={handleGenerate} data-testid="button-retry-generate">
                    <RefreshCw className="mr-2 h-4 w-4" /> Try Again
                  </Button>
                </div>
              )}

              {status === "success" && qrUrl && (
                <div className="flex flex-col items-center w-full animate-in fade-in zoom-in duration-500">
                  <div 
                    className="bg-white p-6 rounded-2xl shadow-[0_0_30px_rgba(0,255,255,0.2)] mb-6 transition-transform hover:scale-105"
                    ref={qrCanvasRef}
                  >
                    <QRCodeCanvas 
                      value={qrUrl} 
                      size={250}
                      level="H"
                      includeMargin={false}
                      fgColor="#000000"
                      bgColor="#ffffff"
                    />
                  </div>
                  
                  <div className="flex flex-col sm:flex-row gap-3 w-full max-w-sm">
                    <Button 
                      className="flex-1 shadow-[0_0_15px_rgba(0,255,255,0.4)]" 
                      onClick={handleDownloadQR}
                      data-testid="button-download-qr"
                    >
                      <Download className="mr-2 h-4 w-4" /> Download QR
                    </Button>
                    <Button 
                      variant="outline" 
                      className="flex-1"
                      onClick={resetAll}
                      data-testid="button-create-new"
                    >
                      <RefreshCw className="mr-2 h-4 w-4" /> Create New
                    </Button>
                  </div>
                  
                  <div className="mt-6 w-full text-center">
                    <p className="text-xs text-muted-foreground mb-1">Direct Link:</p>
                    <div className="bg-secondary/50 border border-border/50 p-2 rounded-lg overflow-hidden flex items-center">
                      <p className="text-xs text-primary truncate w-full select-all font-mono">{qrUrl}</p>
                    </div>
                  </div>
                </div>
              )}

            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={QrGenerator} />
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

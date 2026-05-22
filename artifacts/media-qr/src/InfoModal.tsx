import React, { useState, useEffect, useCallback } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

// ─── Feature data ─────────────────────────────────────────────────────────────
export interface FeatureInfo {
  icon: string;
  name: string;
  color: string;          // Tailwind CSS color value for glow/accent
  glowHex: string;        // raw hex for box-shadow glow
  what: string;
  example: string;
  why: string;
}

export const FEATURES: Record<string, FeatureInfo> = {
  media: {
    icon: "🖼️",
    name: "Media QR",
    color: "text-cyan-400",
    glowHex: "#00ffff",
    what: "Uploads any image or video to the cloud, then turns the file's link into a scannable QR code — no app required.",
    example: "You take a photo at a birthday party → upload it here → share the QR on a card. Anyone who scans it instantly sees the photo on their phone! 🎉",
    why: "Share any media file instantly — just scan & see.",
  },
  link: {
    icon: "🔗",
    name: "Link QR",
    color: "text-emerald-400",
    glowHex: "#34d399",
    what: "Converts any website URL into a QR code. When someone scans it, their browser opens that exact page — no typing needed.",
    example: "You have a YouTube video → paste the link → generate QR → print it on a flyer. People scan the flyer to watch your video instantly! 📺",
    why: "Turn any link into a scan-and-go experience.",
  },
  text: {
    icon: "💬",
    name: "Text QR",
    color: "text-violet-400",
    glowHex: "#a78bfa",
    what: "Encodes any plain text — a message, phone number, address, or secret note — directly into a QR code.",
    example: "Write your Wi-Fi password as plain text → generate QR → guests scan it to read the password without you saying it out loud! 🤫",
    why: "Share any text instantly without people needing to type it.",
  },
  password: {
    icon: "🔐",
    name: "Password Protect",
    color: "text-amber-400",
    glowHex: "#fbbf24",
    what: "Locks your QR code behind a secret password. Whoever scans the QR first sees a password prompt — only people who know the password see the content.",
    example: "Share an invitation QR on social media → only people with the password `VIPGUEST` can see your secret event location! 🎭",
    why: "Keep your QR private — only share with people you trust.",
  },
  hacker: {
    icon: "💻",
    name: "Hacker QR",
    color: "text-green-400",
    glowHex: "#4ade80",
    what: "Shows a dramatic Matrix-style 'hacker' animation first — green falling code, ACCESS GRANTED flashing — before redirecting to your actual URL.",
    example: "Send a QR to your friend → they scan it → see green Matrix rain + 'SYSTEM BREACH DETECTED' + 'ACCESS GRANTED' → then your photo opens. Their reaction? Priceless 😎",
    why: "Makes any QR feel cinematic and unforgettable.",
  },
  music: {
    icon: "🎵",
    name: "Music QR",
    color: "text-purple-400",
    glowHex: "#c084fc",
    what: "Uploads your audio file and creates a stylish music player page. When someone scans the QR, music starts playing automatically with a cool waveform visualizer.",
    example: "You record a voice message for your grandma → create a Music QR → print it on a greeting card. She scans it and hears your voice! 💝",
    why: "Turn any audio into a scan-to-play experience.",
  },
  gallery: {
    icon: "🖼️",
    name: "Gallery QR",
    color: "text-pink-400",
    glowHex: "#f472b6",
    what: "Uploads multiple photos and creates a beautiful swipeable photo slideshow. Scanners can browse through all your photos like an Instagram story.",
    example: "After a school trip, collect everyone's best photos → create a Gallery QR → share it in the group chat. Everyone swipes through all 20 photos! 📸",
    why: "Share a whole photo album with just one QR scan.",
  },
  destruct: {
    icon: "💥",
    name: "Self-Destruct QR",
    color: "text-orange-400",
    glowHex: "#fb923c",
    what: "The QR automatically stops working after a certain number of scans OR after a set time. Once expired, it shows a 'DESTROYED' page instead of the content.",
    example: "Sharing an exam answer sheet with your study group of 5 → set max scans to 5 → after 5 people scan it, it disappears forever 👻",
    why: "Adds privacy — your content can't spread further than you want.",
  },
  counter: {
    icon: "📊",
    name: "Scan Counter QR",
    color: "text-cyan-400",
    glowHex: "#22d3ee",
    what: "Tracks exactly how many times your QR code has been scanned. Each scan is recorded, and you get a private stats page to see the count.",
    example: "You print a QR on 100 flyers for your business → check the stats page → see that 47 people scanned it this week. Now you know your flyers are working! 📈",
    why: "Know exactly how many people are engaging with your QR.",
  },
  location: {
    icon: "📍",
    name: "Live Location QR",
    color: "text-emerald-400",
    glowHex: "#34d399",
    what: "Captures your current GPS location and creates a QR that opens Google Maps with a pin at that exact spot.",
    example: "You're at a park for a picnic → generate a Location QR on your phone → share it in the group chat. Everyone who scans it gets exact directions to where you are! 🗺️",
    why: "Share your exact location without typing any address.",
  },
  design: {
    icon: "✨",
    name: "AI Design QR",
    color: "text-yellow-400",
    glowHex: "#facc15",
    what: "Creates the same QR code in 6 stunning visual themes — Neon, Matrix, Cyberpunk, Gaming, Anime, and Cosmic. Pick the style that matches your vibe.",
    example: "You run a gaming YouTube channel → encode your channel URL → pick the 'Gaming' red-on-black theme → use it as your thumbnail watermark. Looks super pro! 🎮",
    why: "Make your QR code match your personal style or brand.",
  },
  wifi: {
    icon: "📶",
    name: "WiFi QR",
    color: "text-blue-400",
    glowHex: "#60a5fa",
    what: "Generates a special WiFi QR code. When someone scans it, their phone automatically connects to your Wi-Fi network — no password typing required.",
    example: "Your family arrives for a holiday dinner → instead of telling everyone the WiFi password, you print a WiFi QR on the fridge. They scan it, phone connects instantly! 📱",
    why: "Guests join your WiFi instantly — no typing, no asking.",
  },
  pdf: {
    icon: "📄",
    name: "PDF / Notes QR",
    color: "text-amber-400",
    glowHex: "#fbbf24",
    what: "Upload a PDF document OR type any notes/text. Creates a clean reading page that opens when scanned — like a digital document viewer.",
    example: "You have a restaurant menu as a PDF → create a PDF QR → put it on each table. Customers scan to see the full menu on their phone — no physical menus needed! 🍽️",
    why: "Share any document or notes with a single scan.",
  },
  video: {
    icon: "🎬",
    name: "Video Preview QR",
    color: "text-violet-400",
    glowHex: "#8b5cf6",
    what: "Uploads your video and creates a cinematic player page with a dramatic loading overlay before the video plays. Looks like a premium streaming experience.",
    example: "You make a surprise birthday video for your friend → create a Video QR → hide it in their birthday card. They scan it and see a cinematic video play! 🎂",
    why: "Turn any video into a cinematic scan-to-watch experience.",
  },
  ghost: {
    icon: "👻",
    name: "Ghost QR",
    color: "text-purple-400",
    glowHex: "#a78bfa",
    what: "The content is completely hidden until a specific time or date arrives. Before the reveal, scanners only see a countdown timer — no hints about what's inside.",
    example: "It's your friend's birthday in 3 days → create a Ghost QR with a surprise message → send it now. They scan it but see only a countdown ⏳ → exactly at midnight it reveals 'HAPPY BIRTHDAY! 🎉'",
    why: "Build suspense and excitement — perfect for surprises and reveals.",
  },
};

// ─── InfoButton ───────────────────────────────────────────────────────────────
interface InfoButtonProps {
  featureKey: keyof typeof FEATURES;
  className?: string;
}

export function InfoButton({ featureKey, className }: InfoButtonProps) {
  const [open, setOpen] = useState(false);
  const feature = FEATURES[featureKey];

  return (
    <>
      <button
        onClick={e => { e.stopPropagation(); setOpen(true); }}
        title={`Learn about ${feature.name}`}
        aria-label={`Info: ${feature.name}`}
        className={cn(
          "inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold",
          "border border-border/60 text-muted-foreground/60",
          "hover:border-primary/70 hover:text-primary hover:scale-110",
          "transition-all duration-150 cursor-pointer select-none shrink-0",
          "bg-secondary/40 hover:bg-primary/10",
          className
        )}
        style={{ lineHeight: 1 }}
      >
        i
      </button>
      {open && <InfoModal feature={feature} onClose={() => setOpen(false)} />}
    </>
  );
}

// ─── InfoModal ────────────────────────────────────────────────────────────────
interface InfoModalProps {
  feature: FeatureInfo;
  onClose: () => void;
}

function InfoModal({ feature, onClose }: InfoModalProps) {
  // Close on Escape key
  const handleKey = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") onClose();
  }, [onClose]);

  useEffect(() => {
    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [handleKey]);

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center p-4"
      style={{ animation: "neoqr-fade-in 0.18s ease-out" }}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-md"
        onClick={onClose}
      />

      {/* Modal card */}
      <div
        className={cn(
          "relative w-full max-w-md rounded-2xl sm:rounded-3xl overflow-hidden",
          "border border-white/10",
          "bg-[rgba(10,12,20,0.92)] backdrop-blur-2xl",
        )}
        style={{
          boxShadow: `0 0 0 1px ${feature.glowHex}22, 0 0 40px ${feature.glowHex}25, 0 24px 64px rgba(0,0,0,0.6)`,
          animation: "neoqr-slide-up 0.22s cubic-bezier(0.22,1,0.36,1)",
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Glow strip at top */}
        <div
          className="absolute top-0 inset-x-0 h-px"
          style={{ background: `linear-gradient(90deg, transparent, ${feature.glowHex}99, transparent)` }}
        />
        {/* Subtle grid background */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />

        <div className="relative p-6 sm:p-7 flex flex-col gap-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 border"
                style={{
                  background: `${feature.glowHex}15`,
                  borderColor: `${feature.glowHex}35`,
                  boxShadow: `0 0 20px ${feature.glowHex}20`,
                }}
              >
                {feature.icon}
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/50 mb-0.5">Feature Guide</p>
                <h2
                  className="text-lg font-bold leading-tight"
                  style={{ color: feature.glowHex, textShadow: `0 0 20px ${feature.glowHex}60` }}
                >
                  {feature.name}
                </h2>
              </div>
            </div>
            <button
              onClick={onClose}
              className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground/50 hover:text-foreground hover:bg-white/10 transition-all duration-150 mt-0.5"
            >
              <X size={16} />
            </button>
          </div>

          {/* Divider */}
          <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

          {/* What it does */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-sm">🔍</span>
              <span
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: feature.glowHex }}
              >
                What it does
              </span>
            </div>
            <p className="text-sm text-foreground/85 leading-relaxed pl-6">
              {feature.what}
            </p>
          </div>

          {/* Example */}
          <div
            className="rounded-xl p-4 space-y-2 border"
            style={{
              background: `${feature.glowHex}08`,
              borderColor: `${feature.glowHex}25`,
            }}
          >
            <div className="flex items-center gap-2">
              <span className="text-sm">💡</span>
              <span
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: feature.glowHex }}
              >
                Real-Life Example
              </span>
            </div>
            <p className="text-sm text-foreground/80 leading-relaxed pl-6">
              {feature.example}
            </p>
          </div>

          {/* Why it's useful */}
          <div
            className="flex items-start gap-3 rounded-xl p-3.5 border"
            style={{
              background: `${feature.glowHex}06`,
              borderColor: `${feature.glowHex}20`,
            }}
          >
            <span className="text-base shrink-0">⚡</span>
            <div>
              <span
                className="text-[10px] font-bold uppercase tracking-wider block mb-0.5"
                style={{ color: feature.glowHex }}
              >
                Why it's useful
              </span>
              <p className="text-sm text-foreground/75 leading-snug">{feature.why}</p>
            </div>
          </div>

          {/* Close CTA */}
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 border mt-1"
            style={{
              background: `${feature.glowHex}18`,
              borderColor: `${feature.glowHex}40`,
              color: feature.glowHex,
              boxShadow: `0 0 16px ${feature.glowHex}20`,
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.background = `${feature.glowHex}28`;
              (e.currentTarget as HTMLButtonElement).style.boxShadow = `0 0 24px ${feature.glowHex}35`;
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.background = `${feature.glowHex}18`;
              (e.currentTarget as HTMLButtonElement).style.boxShadow = `0 0 16px ${feature.glowHex}20`;
            }}
          >
            Got it! ✓
          </button>
        </div>
      </div>

      {/* Keyframe animations injected once */}
      <style>{`
        @keyframes neoqr-fade-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes neoqr-slide-up {
          from { opacity: 0; transform: translateY(24px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0)     scale(1);    }
        }
      `}</style>
    </div>
  );
}

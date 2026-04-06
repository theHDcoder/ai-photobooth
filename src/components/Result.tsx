import { useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, Sparkles } from 'lucide-react';
import type { AppData } from '../types';

interface ResultProps {
  data: AppData;
  onRetake: () => void;
}

export function Result({ data, onRetake }: ResultProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [composedImageUrl, setComposedImageUrl] = useState<string | null>(null);
  const [composing, setComposing] = useState(true);

  useEffect(() => {
    let mounted = true;

    const composeImages = async () => {
      if (!data.finalImageUri || !canvasRef.current) return;

      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      try {
        // Load YOUR background image from /public/bg.jpeg
        const bgImg = new Image();
        bgImg.src = '/bg.jpeg';
        await new Promise<void>((resolve, reject) => {
          bgImg.onload = () => resolve();
          bgImg.onerror = reject;
        });

        // Load the rembg output (transparent PNG blob URL)
        const charImg = new Image();
        charImg.src = data.finalImageUri;
        await new Promise<void>((resolve, reject) => {
          charImg.onload = () => resolve();
          charImg.onerror = reject;
        });

        if (!mounted) return;

        // Match canvas to background image's natural size for best quality
        canvas.width = bgImg.naturalWidth;
        canvas.height = bgImg.naturalHeight;

        // 1. Draw background covering the entire canvas
        ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);

        // 2. Overlay character — fit inside canvas preserving aspect ratio,
        //    aligned to the bottom-center (looks most natural for full-body)
        const maxCharW = canvas.width;
        const maxCharH = canvas.height;
        const charRatio = Math.min(maxCharW / charImg.naturalWidth, maxCharH / charImg.naturalHeight);
        const finalCharW = charImg.naturalWidth * charRatio;
        const finalCharH = charImg.naturalHeight * charRatio;
        const charX = (canvas.width - finalCharW) / 2;
        const charY = canvas.height - finalCharH; // bottom-aligned

        ctx.drawImage(charImg, charX, charY, finalCharW, finalCharH);

        // 3. Export as JPEG
        const finalImage = canvas.toDataURL('image/jpeg', 0.95);
        if (mounted) {
          setComposedImageUrl(finalImage);
          setComposing(false);
        }

      } catch (err) {
        console.error('Error composing image:', err);
        if (mounted) setComposing(false);
      }
    };

    composeImages();
    return () => { mounted = false; };
  }, [data.finalImageUri]);

  const handleDownload = () => {
    if (!composedImageUrl) return;
    const a = document.createElement('a');
    a.href = composedImageUrl;
    a.download = `photobooth-${data.name}-${Date.now()}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="result-container animate-fade-in">
      {/* Hidden canvas for compositing */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      <div className="header-section" style={{ gap: '0.4rem', paddingTop: '0.5rem' }}>
        <h2>Here's your photo, <span className="name-highlight">{data.name}</span>!</h2>
      </div>

      <div className="result-image-wrapper glass-panel">
        {composing ? (
          <div className="result-composing">
            <div className="loading-orb-wrapper" style={{ width: 100, height: 100 }}>
              <div className="loading-orb-ring ring-1" style={{ width: 100, height: 100 }} />
              <div className="loading-orb-ring ring-2" style={{ width: 72, height: 72 }} />
              <div className="loading-orb-ring ring-3" style={{ width: 48, height: 48 }} />
              <div className="loading-orb-core" style={{ width: 36, height: 36 }}>
                <Sparkles size={18} color="#c77dff" />
              </div>
            </div>
            <p style={{ color: 'var(--text-secondary)', marginTop: '1rem', fontSize: '0.9rem' }}>Compositing…</p>
          </div>
        ) : composedImageUrl ? (
          <img src={composedImageUrl} alt="Your AI Photobooth result" className="final-image" />
        ) : (
          <p style={{ color: 'var(--text-secondary)' }}>Compositing failed. Please try again.</p>
        )}
      </div>

      <div className="result-actions">
        <button className="btn-secondary result-action-btn" onClick={onRetake}>
          <RefreshCw size={20} />
          Start Over
        </button>
        <button
          className="btn-primary result-action-btn"
          onClick={handleDownload}
          disabled={!composedImageUrl}
          style={{ opacity: composedImageUrl ? 1 : 0.45 }}
        >
          <Download size={20} />
          Download
        </button>
      </div>
    </div>
  );
}

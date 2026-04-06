import React, { useRef, useState, useEffect, useCallback } from 'react';
import { RefreshCw, Check, ArrowLeft } from 'lucide-react';
import type { AppData } from '../types';

interface CameraProps {
  data: AppData;
  setData: React.Dispatch<React.SetStateAction<AppData>>;
  onNext: () => void;
  onBack: () => void;
}

export function Camera({ setData, onNext, onBack }: CameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);

  const startCamera = useCallback(async () => {
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { 
          facingMode: 'user',
        },
        audio: false,
      });
      
      setStream(newStream);
      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      alert("Could not access camera. Please check permissions.");
    }
  }, []);

  useEffect(() => {
    startCamera();
    return () => {
      stream?.getTracks().forEach(track => track.stop());
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-attach stream to video when returning from preview (Retake)
  useEffect(() => {
    if (!previewUri && stream && videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [previewUri, stream]);


  const handleCapture = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Un-mirror for saving
        ctx.scale(-1, 1);
        ctx.translate(-canvas.width, 0);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const dataUri = canvas.toDataURL('image/jpeg', 0.9);
        setPreviewUri(dataUri);
        
        canvas.toBlob((blob) => {
          if (blob) {
            setData(prev => ({ ...prev, imageBlob: blob }));
          }
        }, 'image/jpeg', 0.9);
      }
    }
  };

  const handleRetake = () => {
    setPreviewUri(null);
    setData(prev => ({ ...prev, imageBlob: null }));
  };

  const handleSubmit = () => {
    stream?.getTracks().forEach(track => track.stop());
    onNext();
  };

  return (
    <div className="camera-fullscreen animate-fade-in">
      {/* Hidden canvas for snapshot */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* Full-screen video or preview */}
      {!previewUri ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="camera-fullscreen-video"
          style={{ transform: 'scaleX(-1)' }}
        />
      ) : (
        <img src={previewUri} alt="Preview" className="camera-fullscreen-video" />
      )}

      {/* Gradient overlay at top for back button */}
      <div className="camera-top-bar">
        <button className="camera-icon-btn" onClick={onBack}>
          <ArrowLeft size={22} />
        </button>
        <span className="camera-label">Selfie</span>
        <div style={{ width: 44 }} /> {/* spacer */}
      </div>

      {/* Gradient overlay at bottom for controls */}
      <div className="camera-bottom-bar">
        {!previewUri ? (
          <button className="camera-shutter-btn" onClick={handleCapture}>
            <div className="shutter-inner" />
          </button>
        ) : (
          <div className="camera-confirm-controls">
            <button className="camera-icon-btn large" onClick={handleRetake}>
              <RefreshCw size={24} />
              <span>Retake</span>
            </button>
            <button className="camera-use-btn" onClick={handleSubmit}>
              <Check size={24} />
              Use Photo
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

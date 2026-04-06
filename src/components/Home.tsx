import React from 'react';
import { Camera as CameraIcon, Sparkles } from 'lucide-react';
import type { AppData } from '../types';

interface HomeProps {
  data: AppData;
  setData: React.Dispatch<React.SetStateAction<AppData>>;
  onNext: () => void;
}

export function Home({ data, setData, onNext }: HomeProps) {
  const isFormValid = data.name.trim() !== '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isFormValid) {
      onNext();
    }
  };

  return (
    <div className="home-container animate-fade-in">
      <div className="header-section">
        <div className="icon-wrapper glass-panel">
          <Sparkles className="header-icon pulse" size={32} color="#c77dff" />
        </div>
        <h1>AI Photobooth</h1>
        <p>Transform yourself into any character using AI.</p>
      </div>

      <form className="glass-panel form-box" onSubmit={handleSubmit}>
        <div className="input-group">
          <label htmlFor="name">Your Name</label>
          <input
            id="name"
            type="text"
            placeholder="Enter your name"
            value={data.name}
            onChange={(e) => setData({ ...data, name: e.target.value })}
            required
            className="modern-input"
          />
        </div>

        <button 
          type="submit" 
          className="btn-primary" 
          disabled={!isFormValid}
          style={{ opacity: isFormValid ? 1 : 0.5, marginTop: '1rem' }}
        >
          <CameraIcon size={20} />
          Start Camera
        </button>
      </form>
    </div>
  );
}

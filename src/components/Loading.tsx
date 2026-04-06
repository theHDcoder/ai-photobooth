import { useEffect, useState } from 'react';
import { Sparkles, AlertCircle, RefreshCw } from 'lucide-react';
import type { AppData } from '../types';
import { HARDCODED_PROMPT, NANO_BANANA_API_KEY, FAPIHUB_API_KEY } from '../constants';

interface LoadingProps {
  data: AppData;
  setData: React.Dispatch<React.SetStateAction<AppData>>;
  onNext: () => void;
  onError: () => void;
}

// ─── Step 1: Upload selfie to a public temp host ──────────────────────────────
async function uploadImageToPublicUrl(blob: Blob): Promise<string> {
  const formData = new FormData();
  formData.append('file', blob, 'selfie.jpg');

  const res = await fetch('https://tmpfiles.org/api/v1/upload', {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    throw new Error(`Image upload failed (HTTP ${res.status})`);
  }

  const json = await res.json();
  console.log('[Upload] Response:', json);

  const uploadedUrl: string = json?.data?.url;
  if (!uploadedUrl) throw new Error('Upload succeeded but no URL returned');

  // tmpfiles returns https://tmpfiles.org/XXXX/file — dl/ makes it directly downloadable
  return uploadedUrl.replace('tmpfiles.org/', 'tmpfiles.org/dl/');
}

// ─── Step 2: Submit Nano Banana task ──────────────────────────────────────────
async function submitNanoBananaTask(imageUrl: string): Promise<string> {
  const body = {
    prompt: HARDCODED_PROMPT,
    type: 'IMAGETOIAMGE',
    imageUrls: [imageUrl],
    numImages: 1,
    image_size: '9:16',
    callBackUrl: 'https://placeholder.callback/cb',
  };

  const res = await fetch('https://api.nanobananaapi.ai/api/v1/nanobanana/generate', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${NANO_BANANA_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const json = await res.json().catch(() => null);
  console.log('[Nano Banana Submit] HTTP:', res.status, '| Body:', json);

  // HTTP-level error
  if (!res.ok) {
    const msg = json?.msg ?? `HTTP ${res.status}`;
    throw new Error(`Nano Banana error: ${msg}`);
  }

  // API-level error (HTTP 200 but code !== 200)
  if (json?.code !== 200) {
    throw new Error(`Nano Banana rejected request: "${json?.msg ?? 'Unknown error'}" (code ${json?.code})`);
  }

  const taskId = json?.data?.taskId;
  if (!taskId) {
    throw new Error(`Nano Banana returned no taskId. Full response: ${JSON.stringify(json)}`);
  }

  console.log('[Nano Banana Submit] Task ID:', taskId);
  return taskId;
}

// ─── Step 3: Poll until task completes ────────────────────────────────────────
async function pollNanoBananaResult(taskId: string, signal: AbortSignal): Promise<string> {
  const POLL_INTERVAL_MS = 4000;
  const MAX_ATTEMPTS = 60; // ~4 min

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    if (signal.aborted) throw new Error('Aborted');

    await new Promise(r => setTimeout(r, POLL_INTERVAL_MS));

    const res = await fetch(
      `https://api.nanobananaapi.ai/api/v1/nanobanana/record-info?taskId=${taskId}`,
      { headers: { 'Authorization': `Bearer ${NANO_BANANA_API_KEY}` }, signal }
    );

    const json = await res.json().catch(() => null);
    console.log(`[Nano Banana Poll #${attempt}] HTTP:`, res.status, '| Body:', json);

    if (!res.ok || json?.code !== 200) {
      // Don't abort on transient poll errors, just keep trying
      console.warn('[Nano Banana Poll] Transient error, retrying…');
      continue;
    }

    const { successFlag, errorCode, errorMessage, response } = json?.data ?? {};

    // 0 = still generating
    if (successFlag === 0) continue;

    // 1 = success
    if (successFlag === 1) {
      const url: string = response?.resultImageUrl || response?.originImageUrl;
      if (!url) throw new Error('Generation succeeded but no image URL found in response');
      console.log('[Nano Banana Poll] Done! Image URL:', url);
      return url;
    }

    // 2 = task creation failed, 3 = generation failed
    if (successFlag === 2 || successFlag === 3) {
      throw new Error(
        `Nano Banana generation failed (flag ${successFlag}): ${errorMessage || errorCode || 'Unknown reason'}`
      );
    }

    console.warn('[Nano Banana Poll] Unexpected successFlag:', successFlag);
  }

  throw new Error('Nano Banana timed out — generation took too long. Please try again.');
}

// ─── Step 4: Remove background via Fapihub ────────────────────────────────────
async function removeBackground(imageUrl: string): Promise<Blob> {
  // Fetch the generated image as a blob first
  const imgRes = await fetch(imageUrl);
  if (!imgRes.ok) {
    throw new Error(`Could not download generated image (HTTP ${imgRes.status})`);
  }
  const imgBlob = await imgRes.blob();
  console.log('[Rembg] Downloaded image, size:', imgBlob.size, 'type:', imgBlob.type);

  const formData = new FormData();
  formData.append('image', imgBlob, 'character.jpg');
  formData.append('model', 'falcon');

  const res = await fetch('https://fapihub.com/v2/rembg/', {
    method: 'POST',
    headers: { 'ApiKey': FAPIHUB_API_KEY },
    body: formData,
  });

  console.log('[Rembg] HTTP:', res.status, 'Content-Type:', res.headers.get('content-type'));

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Background removal failed (HTTP ${res.status}): ${body || 'No details'}`);
  }

  const resultBlob = await res.blob();
  console.log('[Rembg] Done! Result size:', resultBlob.size);
  return resultBlob;
}

// ─── Component ─────────────────────────────────────────────────────────────────
export function Loading({ data, setData, onNext, onError }: LoadingProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const run = async () => {
      try {
        if (!data.imageBlob) throw new Error('No image captured. Please go back and take a photo.');

        const publicUrl = await uploadImageToPublicUrl(data.imageBlob);
        if (controller.signal.aborted) return;

        const taskId = await submitNanoBananaTask(publicUrl);
        if (controller.signal.aborted) return;

        const resultUrl = await pollNanoBananaResult(taskId, controller.signal);
        if (controller.signal.aborted) return;

        const finalBlob = await removeBackground(resultUrl);
        if (controller.signal.aborted) return;

        setData(prev => ({ ...prev, finalImageUri: URL.createObjectURL(finalBlob) }));
        onNext();

      } catch (err) {
        if ((err as Error).message === 'Aborted') return;
        const message = (err as Error).message ?? 'Unknown error';
        console.error('[Processing Error]', err);
        setErrorMsg(message);
      }
    };

    run();
    return () => controller.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Error state ──
  if (errorMsg) {
    return (
      <div className="loading-container animate-fade-in">
        <div className="error-icon-wrapper">
          <AlertCircle size={52} color="#ff4d6d" />
        </div>
        <div className="loading-text">
          <h2 style={{ color: '#ff4d6d', fontSize: '1.5rem' }}>Something went wrong</h2>
          <p className="error-detail">{errorMsg}</p>
        </div>
        <button className="btn-primary" onClick={onError} style={{ maxWidth: 280 }}>
          <RefreshCw size={18} />
          Try Again
        </button>
      </div>
    );
  }

  // ── Loading state ──
  return (
    <div className="loading-container animate-fade-in">
      <div className="loading-orb-wrapper">
        <div className="loading-orb-ring ring-1" />
        <div className="loading-orb-ring ring-2" />
        <div className="loading-orb-ring ring-3" />
        <div className="loading-orb-core">
          <Sparkles size={36} color="#c77dff" />
        </div>
      </div>

      <div className="loading-text">
        <h2>Hang tight, {data.name}!</h2>
        <p>Our AI is crafting your character.<br />This may take a minute…</p>
      </div>
    </div>
  );
}

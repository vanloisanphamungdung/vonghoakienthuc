const audioCache = new Map<string, string>();
let activeAudio: HTMLAudioElement | null = null;
let activeAbortController: AbortController | null = null;

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export function stopAiSpeech(): void {
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio = null;
  }
}

export async function speakWithAiVoice(params: {
  text: string;
  voiceId: string;
  onStartPlay?: () => void;
  onEnded?: () => void;
}): Promise<void> {
  const cleanText = params.text.trim();
  if (!cleanText) {
    throw new Error('Không có nội dung văn bản để đọc.');
  }

  stopAiSpeech();

  const cacheKey = `${params.voiceId}::${cleanText}`;
  let audioUrl = audioCache.get(cacheKey);

  if (!audioUrl) {
    const controller = new AbortController();
    activeAbortController = controller;

    const response = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanText, voiceId: params.voiceId }),
      signal: controller.signal,
    });

    if (activeAbortController === controller) {
      activeAbortController = null;
    }

    const payload = (await response.json().catch(() => ({}))) as {
      audioBase64?: string;
      mimeType?: string;
      error?: string;
    };

    if (!response.ok || !payload.audioBase64) {
      throw new Error(payload.error || 'Không thể tạo giọng đọc AI. Vui lòng thử lại.');
    }

    audioUrl = base64ToBlobUrl(payload.audioBase64, payload.mimeType || 'audio/wav');

    if (audioCache.size >= 40) {
      const oldestKey = audioCache.keys().next().value;
      if (oldestKey) {
        const oldUrl = audioCache.get(oldestKey);
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        audioCache.delete(oldestKey);
      }
    }
    audioCache.set(cacheKey, audioUrl);
  }

  const audio = new Audio(audioUrl);
  activeAudio = audio;

  audio.onended = () => {
    if (activeAudio === audio) activeAudio = null;
    params.onEnded?.();
  };

  audio.onerror = () => {
    if (activeAudio === audio) activeAudio = null;
    params.onEnded?.();
  };

  params.onStartPlay?.();
  await audio.play();
}

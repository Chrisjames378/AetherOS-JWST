import { useEffect, useState } from 'react';

export interface IngestedSpaceImage {
  id: string;
  title: string;
  instrument: string;
  source: string;
  category: 'solar' | 'earth' | 'target' | 'corona';
  capturedAt: string;
  description: string;
  remoteUrl: string;
  imageUrl: string;
  externalUrl: string;
  nasaId?: string;
}

export interface LiveImageryBundle {
  generatedAt: string;
  query: string;
  rawTarget: string;
  sourceStatus: {
    sdoLive: boolean;
    epicLive: boolean;
    nasaLibraryLive: boolean;
  };
  earthLive: IngestedSpaceImage | null;
  liveFeeds: IngestedSpaceImage[];
  targetImages: IngestedSpaceImage[];
}

const clientCache = new Map<string, { bundle: LiveImageryBundle; fetchedAt: number }>();

export async function fetchLiveImagery(
  targetOrQuery: string,
  forceRefresh = false
): Promise<LiveImageryBundle> {
  const normalized = (targetOrQuery || 'jwst').trim();
  const cacheKey = normalized.toLowerCase();
  const now = Date.now();
  const cached = clientCache.get(cacheKey);
  if (!forceRefresh && cached && now - cached.fetchedAt < 60_000) {
    return cached.bundle;
  }

  const res = await fetch(
    `/api/space/live-imagery?target=${encodeURIComponent(normalized)}`
  );
  if (!res.ok) {
    throw new Error(`Imagery ingestion failed (${res.status})`);
  }
  const bundle: LiveImageryBundle = await res.json();
  clientCache.set(cacheKey, { bundle, fetchedAt: now });
  return bundle;
}

export function useLiveImagery(targetOrQuery: string): {
  bundle: LiveImageryBundle | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
} {
  const [bundle, setBundle] = useState<LiveImageryBundle | null>(() => {
    const cached = clientCache.get((targetOrQuery || 'jwst').trim().toLowerCase());
    return cached ? cached.bundle : null;
  });
  const [loading, setLoading] = useState<boolean>(!bundle);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState<number>(0);

  useEffect(() => {
    let active = true;
    const key = (targetOrQuery || 'jwst').trim().toLowerCase();
    const cached = nonce === 0 ? clientCache.get(key) : undefined;
    if (cached && Date.now() - cached.fetchedAt < 60_000) {
      setBundle(cached.bundle);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    fetchLiveImagery(targetOrQuery, nonce > 0)
      .then((res) => {
        if (!active) return;
        setBundle(res);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to ingest live imagery');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [targetOrQuery, nonce]);

  return {
    bundle,
    loading,
    error,
    refresh: () => setNonce((n) => n + 1),
  };
}

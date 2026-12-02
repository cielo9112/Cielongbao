import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const AUTH_STORAGE_KEY = '@cloudberry/v3/spotifyAuth';
const SCOPES = 'streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state';

export type SpotifyAuthState = {
  clientId: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
};

type SpotifySdkState = {
  paused: boolean;
  position: number;
  duration: number;
  track_window?: {
    current_track?: {
      id?: string | null;
    };
  };
};

type SpotifyPlayerInstance = {
  connect: () => Promise<boolean>;
  disconnect: () => void;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  seek: (ms: number) => Promise<void>;
  getCurrentState: () => Promise<SpotifySdkState | null>;
  addListener: (event: string, cb: (payload: unknown) => void) => void;
};

declare global {
  interface Window {
    Spotify?: {
      Player: new (options: {
        name: string;
        getOAuthToken: (cb: (token: string) => void) => void;
        volume?: number;
      }) => SpotifyPlayerInstance;
    };
    onSpotifyWebPlaybackSDKReady?: () => void;
  }
}

let sdkPlayer: SpotifyPlayerInstance | null = null;
let sdkDeviceId: string | null = null;
let sdkLoadPromise: Promise<string | null> | null = null;

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function createPkcePair(): Promise<{ verifier: string; challenge: string }> {
  const randomBytes = new Uint8Array(48);
  globalThis.crypto.getRandomValues(randomBytes);
  const verifier = base64UrlEncode(randomBytes);
  const encoded = new TextEncoder().encode(verifier);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  const challenge = base64UrlEncode(new Uint8Array(digest));
  return { verifier, challenge };
}

export async function getStoredSpotifyAuth(): Promise<SpotifyAuthState | null> {
  try {
    const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SpotifyAuthState;
  } catch {
    return null;
  }
}

export async function clearSpotifyAuth(): Promise<void> {
  disconnectSpotifyPlayer();
  await AsyncStorage.removeItem(AUTH_STORAGE_KEY).catch(() => {});
}

async function saveSpotifyAuth(auth: SpotifyAuthState): Promise<void> {
  await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth)).catch(() => {});
}

export async function refreshSpotifyTokenIfNeeded(
  auth: SpotifyAuthState,
): Promise<SpotifyAuthState | null> {
  if (Date.now() < auth.expiresAt - 60_000) {
    return auth;
  }
  if (!auth.refreshToken) return null;

  try {
    const body = new URLSearchParams({
      client_id: auth.clientId,
      grant_type: 'refresh_token',
      refresh_token: auth.refreshToken,
    });
    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };
    const next: SpotifyAuthState = {
      clientId: auth.clientId,
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? auth.refreshToken,
      expiresAt: Date.now() + data.expires_in * 1000,
    };
    await saveSpotifyAuth(next);
    return next;
  } catch {
    return null;
  }
}

export async function startSpotifyLogin(clientId: string): Promise<void> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  const cleanId = clientId.trim();
  if (!cleanId) return;

  const { verifier, challenge } = await createPkcePair();
  const redirectUri = `${window.location.origin}/`;

  window.sessionStorage.setItem('cb_sp_verifier', verifier);
  window.sessionStorage.setItem('cb_sp_client', cleanId);

  const params = new URLSearchParams({
    client_id: cleanId,
    response_type: 'code',
    redirect_uri: redirectUri,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: SCOPES,
  });

  window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
}

export async function handleSpotifyCallbackIfPresent(): Promise<SpotifyAuthState | null> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;

  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  if (!code) return null;

  const verifier = window.sessionStorage.getItem('cb_sp_verifier');
  const clientId = window.sessionStorage.getItem('cb_sp_client');
  if (!verifier || !clientId) return null;

  try {
    const body = new URLSearchParams({
      client_id: clientId,
      grant_type: 'authorization_code',
      code,
      redirect_uri: `${window.location.origin}/`,
      code_verifier: verifier,
    });
    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };
    const auth: SpotifyAuthState = {
      clientId,
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + data.expires_in * 1000,
    };
    await saveSpotifyAuth(auth);
    window.history.replaceState({}, document.title, window.location.pathname);
    window.sessionStorage.removeItem('cb_sp_verifier');
    return auth;
  } catch {
    return null;
  }
}

export function disconnectSpotifyPlayer(): void {
  if (sdkPlayer) {
    try {
      sdkPlayer.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }
  sdkPlayer = null;
  sdkDeviceId = null;
  sdkLoadPromise = null;
}

export async function ensureSpotifySdkReady(): Promise<string | null> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  if (sdkDeviceId && sdkPlayer) return sdkDeviceId;
  if (sdkLoadPromise) return sdkLoadPromise;

  sdkLoadPromise = new Promise<string | null>((resolve) => {
    const initPlayer = () => {
      if (!window.Spotify?.Player) {
        resolve(null);
        return;
      }
      const instance = new window.Spotify.Player({
        name: 'Cloudberry',
        volume: 0.9,
        getOAuthToken: async (cb) => {
          const stored = await getStoredSpotifyAuth();
          if (!stored) return;
          const valid = await refreshSpotifyTokenIfNeeded(stored);
          if (valid) cb(valid.accessToken);
        },
      });

      instance.addListener('ready', (payload) => {
        const info = payload as { device_id?: string };
        sdkDeviceId = info.device_id ?? null;
        sdkPlayer = instance;
        resolve(sdkDeviceId);
      });

      instance.addListener('initialization_error', () => resolve(null));
      instance.addListener('authentication_error', () => resolve(null));
      instance.addListener('account_error', () => resolve(null));

      instance.connect().catch(() => resolve(null));
    };

    if (window.Spotify?.Player) {
      initPlayer();
      return;
    }

    window.onSpotifyWebPlaybackSDKReady = initPlayer;
    if (!document.getElementById('spotify-player-sdk')) {
      const script = document.createElement('script');
      script.id = 'spotify-player-sdk';
      script.src = 'https://sdk.scdn.co/spotify-player.js';
      script.async = true;
      script.onerror = () => resolve(null);
      document.body.appendChild(script);
    }
  });

  return sdkLoadPromise;
}

export async function playSpotifyTrackUri(spotifyId: string): Promise<boolean> {
  const stored = await getStoredSpotifyAuth();
  if (!stored) return false;
  const auth = await refreshSpotifyTokenIfNeeded(stored);
  if (!auth) return false;

  const deviceId = await ensureSpotifySdkReady();
  if (!deviceId) return false;

  try {
    const res = await fetch(
      `https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(deviceId)}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          uris: [`spotify:track:${spotifyId}`],
        }),
      },
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function pauseSpotifySdk(): Promise<void> {
  await sdkPlayer?.pause().catch(() => {});
}

export async function resumeSpotifySdk(): Promise<void> {
  await sdkPlayer?.resume().catch(() => {});
}

export async function seekSpotifySdk(seconds: number): Promise<void> {
  await sdkPlayer?.seek(Math.max(0, Math.round(seconds * 1000))).catch(() => {});
}

export async function getSpotifySdkState(): Promise<{
  playing: boolean;
  currentTime: number;
  duration: number;
  trackId: string | null;
} | null> {
  if (!sdkPlayer) return null;
  try {
    const st = await sdkPlayer.getCurrentState();
    if (!st) return null;
    return {
      playing: !st.paused,
      currentTime: st.position / 1000,
      duration: st.duration / 1000,
      trackId: st.track_window?.current_track?.id ?? null,
    };
  } catch {
    return null;
  }
}

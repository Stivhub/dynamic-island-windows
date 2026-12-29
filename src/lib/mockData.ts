import type {
  HudEventPayload,
  MediaPayload,
  NotificationPayload,
  ShelfItem,
} from "../types";

function makeAlbumSvg(bg1: string, bg2: string, accent: string, glyph: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="120" height="120" rx="22" fill="url(#g)"/>
    <circle cx="84" cy="34" r="34" fill="${accent}" opacity="0.45"/>
    <circle cx="38" cy="86" r="28" fill="#ffffff" opacity="0.16"/>
    <text x="60" y="72" text-anchor="middle" font-family="system-ui, sans-serif" font-size="40" font-weight="700" fill="#ffffff" opacity="0.92">${glyph}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const MOCK_TRACKS: MediaPayload[] = [
  {
    available: true,
    title: "Midnight City",
    artist: "M83",
    album: "Hurry Up, We're Dreaming",
    sourceApp: "Spotify",
    isPlaying: true,
    positionSecs: 86,
    durationSecs: 243,
    thumbnail: makeAlbumSvg("#4f46e5", "#ec4899", "#38bdf8", "✦"),
    updatedAtMs: Date.now(),
  },
  {
    available: true,
    title: "Resonance",
    artist: "HOME",
    album: "Odyssey",
    sourceApp: "Apple Music",
    isPlaying: true,
    positionSecs: 52,
    durationSecs: 212,
    thumbnail: makeAlbumSvg("#f97316", "#7c3aed", "#fde047", "◈"),
    updatedAtMs: Date.now(),
  },
  {
    available: true,
    title: "Nights",
    artist: "Frank Ocean",
    album: "Blonde",
    sourceApp: "Chrome",
    isPlaying: true,
    positionSecs: 141,
    durationSecs: 307,
    thumbnail: makeAlbumSvg("#10b981", "#0f766e", "#a7f3d0", "◉"),
    updatedAtMs: Date.now(),
  },
];

const VOLUME_STEPS = [0.24, 0.52, 0.78, 0.96];
let volumeStepIdx = 1;
let mockMuteState = false;
let mockMicMuteState = false;
const BATTERY_STATES: Array<{ value: number; charging: boolean; label: string }> = [
  { value: 0.88, charging: true, label: "Charging · 88%" },
  { value: 0.64, charging: false, label: "On Battery · 64%" },
  { value: 0.14, charging: false, label: "Low Battery · 14%" },
];
let batteryIdx = 0;

export const MOCK_HUD_EVENTS: Record<
  "volume" | "mute" | "mic" | "battery",
  () => HudEventPayload
> = {
  volume: () => {
    const val = VOLUME_STEPS[volumeStepIdx % VOLUME_STEPS.length];
    volumeStepIdx += 1;
    mockMuteState = false;
    return {
      kind: "volume",
      value: val,
      muted: false,
      charging: false,
      label: `${Math.round(val * 100)}%`,
      timestampMs: Date.now(),
    };
  },
  mute: () => {
    mockMuteState = !mockMuteState;
    const vol = VOLUME_STEPS[(volumeStepIdx - 1 + VOLUME_STEPS.length) % VOLUME_STEPS.length];
    return {
      kind: "mute",
      value: mockMuteState ? 0 : vol,
      muted: mockMuteState,
      charging: false,
      label: mockMuteState ? "Muted" : `${Math.round(vol * 100)}%`,
      timestampMs: Date.now(),
    };
  },
  mic: () => {
    mockMicMuteState = !mockMicMuteState;
    return {
      kind: "mic",
      value: mockMicMuteState ? 0 : 1,
      muted: mockMicMuteState,
      charging: false,
      label: mockMicMuteState ? "Mic Muted" : "Mic Live",
      timestampMs: Date.now(),
    };
  },
  battery: () => {
    const st = BATTERY_STATES[batteryIdx % BATTERY_STATES.length];
    batteryIdx += 1;
    return {
      kind: "battery",
      value: st.value,
      muted: false,
      charging: st.charging,
      label: st.label,
      timestampMs: Date.now(),
    };
  },
};

export const makeMockNotification = (): NotificationPayload => ({
  id: `mock-${Date.now()}`,
  appName: "Messages",
  title: "Alex Rivera",
  body: "Are we still on for the demo at 4:30 PM?",
  timestampMs: Date.now(),
});

export const MOCK_SHELF_ITEMS: ShelfItem[] = [
  {
    id: "mock-file-1",
    name: "roadmap-q4.pdf",
    path: "C:\\Users\\Demo\\Documents\\roadmap-q4.pdf",
    ext: "pdf",
    addedAtMs: Date.now(),
    isMock: true,
  },
  {
    id: "mock-file-2",
    name: "island-shot.png",
    path: "C:\\Users\\Demo\\Pictures\\island-shot.png",
    ext: "png",
    addedAtMs: Date.now(),
    isMock: true,
  },
];

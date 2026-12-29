import { motion } from "framer-motion";
import { Music2, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { formatTime } from "../lib/color";
import type { MediaPayload } from "../types";
import { EqualizerBars } from "./EqualizerBars";

interface MediaViewProps {
  media: MediaPayload;
  accentColor: string;
  onAction: (
    cmd:
      | { action: "play_pause" }
      | { action: "next" }
      | { action: "previous" }
      | { action: "seek"; seconds: number }
  ) => void;
  onLoadDemoTrack: () => void;
}

export function MediaView({
  media,
  accentColor,
  onAction,
  onLoadDemoTrack,
}: MediaViewProps) {
  if (!media.available) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2.5 px-6 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.08]">
          <Music2 className="h-5 w-5 text-white/45" />
        </div>
        <div>
          <p className="text-[13px] font-medium text-white/85">Nothing Playing</p>
          <p className="text-[11px] text-white/45 mt-0.5">
            Start Spotify, YouTube, Apple Music, or VLC to control it here.
          </p>
        </div>
        <button
          type="button"
          onClick={onLoadDemoTrack}
          className="mt-1 rounded-full bg-white/[0.1] px-3 py-1 text-[11px] font-medium text-white/85 transition hover:bg-white/[0.18]"
        >
          Preview Now Playing
        </button>
      </div>
    );
  }

  const progress =
    media.durationSecs > 0
      ? Math.max(0, Math.min(100, (media.positionSecs / media.durationSecs) * 100))
      : 0;

  return (
    <div className="relative flex h-full flex-col justify-between px-4 pb-3 pt-1">
      {/* Ambient accent wash derived from album art */}
      <div
        className="pointer-events-none absolute -top-6 left-4 h-24 w-48 rounded-full opacity-25 blur-3xl transition-colors duration-700"
        style={{ backgroundColor: accentColor }}
      />

      <div className="relative flex items-center gap-3.5">
        <motion.div
          className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[14px] ring-1 ring-white/15 shadow-lg"
          animate={media.isPlaying ? { scale: 1 } : { scale: 0.94 }}
          transition={{ type: "spring", stiffness: 360, damping: 28 }}
        >
          {media.thumbnail ? (
            <img
              src={media.thumbnail}
              alt={media.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center"
              style={{
                background: `linear-gradient(135deg, ${accentColor}, #111827)`,
              }}
            >
              <Music2 className="h-6 w-6 text-white/85" />
            </div>
          )}
        </motion.div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[14.5px] font-semibold tracking-[-0.015em] text-white">
              {media.title || "Unknown Title"}
            </p>
            <EqualizerBars
              playing={media.isPlaying}
              color={accentColor}
              barCount={5}
              height={16}
            />
          </div>
          <p className="truncate text-[12px] text-white/60">
            {media.artist || media.sourceApp || "Media"}
            {media.album ? ` · ${media.album}` : ""}
          </p>
          <span className="mt-1 inline-flex items-center rounded-full bg-white/[0.08] px-2 py-[1px] text-[10px] font-medium text-white/60">
            {media.sourceApp || "Windows Media"}
          </span>
        </div>
      </div>

      {/* Seek / progress bar */}
      <div className="relative mt-2.5 flex items-center gap-2.5">
        <span className="w-8 text-[10.5px] font-medium text-white/50 tabular-nums">
          {formatTime(media.positionSecs)}
        </span>
        <div className="group relative flex flex-1 items-center h-4">
          <div className="pointer-events-none absolute inset-x-0 h-[4px] overflow-hidden rounded-full bg-white/[0.16]">
            <div
              className="h-full rounded-full transition-[width] duration-200"
              style={{ width: `${progress}%`, backgroundColor: accentColor }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.floor(media.durationSecs))}
            value={Math.min(
              Math.floor(media.positionSecs),
              Math.max(1, Math.floor(media.durationSecs))
            )}
            onChange={(e) =>
              onAction({ action: "seek", seconds: Number(e.target.value) })
            }
            aria-label="Seek position"
            className="island-slider relative z-10 w-full opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
          />
        </div>
        <span className="w-8 text-right text-[10.5px] font-medium text-white/50 tabular-nums">
          {media.durationSecs > 0 ? formatTime(media.durationSecs) : "--:--"}
        </span>
      </div>

      {/* Playback controls */}
      <div className="relative mt-1 flex items-center justify-center gap-6">
        <button
          type="button"
          onClick={() => onAction({ action: "previous" })}
          className="flex h-8 w-8 items-center justify-center rounded-full text-white/75 transition hover:bg-white/[0.08] hover:text-white active:scale-90"
          aria-label="Previous track"
        >
          <SkipBack className="h-[18px] w-[18px] fill-current" />
        </button>

        <button
          type="button"
          onClick={() => onAction({ action: "play_pause" })}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black shadow-md transition hover:scale-105 active:scale-95"
          aria-label={media.isPlaying ? "Pause" : "Play"}
        >
          {media.isPlaying ? (
            <Pause className="h-[18px] w-[18px] fill-current" />
          ) : (
            <Play className="h-[18px] w-[18px] fill-current ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onAction({ action: "next" })}
          className="flex h-8 w-8 items-center justify-center rounded-full text-white/75 transition hover:bg-white/[0.08] hover:text-white active:scale-90"
          aria-label="Next track"
        >
          <SkipForward className="h-[18px] w-[18px] fill-current" />
        </button>
      </div>
    </div>
  );
}

import { motion } from "framer-motion";
import { Paperclip, Timer } from "lucide-react";
import { formatTime } from "../lib/color";
import type { MediaPayload, ShelfItem, TimerState } from "../types";
import { EqualizerBars } from "./EqualizerBars";

interface CompactSplitProps {
  hasMedia: boolean;
  hasTimer: boolean;
  hasShelf: boolean;
  media: MediaPayload;
  accentColor: string;
  timer: TimerState;
  shelfItems: ShelfItem[];
}

export function CompactSplit({
  hasMedia,
  hasTimer,
  hasShelf,
  media,
  accentColor,
  timer,
  shelfItems,
}: CompactSplitProps) {
  // Primary live activity: Media + Equalizer (with mini timer badge if also running)
  if (hasMedia) {
    return (
      <div className="flex h-full w-full items-center justify-between px-2.5 gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative h-[22px] w-[22px] shrink-0 overflow-hidden rounded-[6px] ring-1 ring-white/10">
            {media.thumbnail ? (
              <motion.img
                src={media.thumbnail}
                alt={media.title}
                className="h-full w-full object-cover"
                animate={media.isPlaying ? { scale: [1, 1.04, 1] } : { scale: 1 }}
                transition={
                  media.isPlaying
                    ? { duration: 2.8, repeat: Infinity, ease: "easeInOut" }
                    : undefined
                }
              />
            ) : (
              <div
                className="h-full w-full"
                style={{
                  background: `linear-gradient(135deg, ${accentColor}, #1f2937)`,
                }}
              />
            )}
          </div>
          <span className="truncate text-[11.5px] font-medium text-white/90 max-w-[92px]">
            {media.title || media.sourceApp}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 pr-0.5">
          {hasTimer && (
            <span className="text-[11px] font-semibold text-amber-300 tabular-nums">
              {formatTime(timer.remainingSecs)}
            </span>
          )}
          <EqualizerBars
            playing={media.isPlaying}
            color={accentColor}
            barCount={4}
            height={14}
          />
        </div>
      </div>
    );
  }

  // Secondary live activity: Timer / Pomodoro countdown
  if (hasTimer) {
    const isBreak = timer.mode === "shortBreak" || timer.mode === "longBreak";
    const tint = timer.completedFlash
      ? "#34d399"
      : isBreak
      ? "#38bdf8"
      : "#fbbf24";

    return (
      <div className="flex h-full w-full items-center justify-between px-3">
        <div className="flex items-center gap-1.5">
          <Timer className="h-[14px] w-[14px]" style={{ color: tint }} />
          <span className="text-[11px] font-medium text-white/65">
            {timer.completedFlash
              ? "Done"
              : timer.mode === "focus"
              ? "Focus"
              : isBreak
              ? "Break"
              : "Timer"}
          </span>
        </div>

        <motion.span
          key={timer.completedFlash ? "done" : "tick"}
          className="text-[12.5px] font-semibold tabular-nums tracking-[-0.01em]"
          style={{ color: tint }}
          animate={timer.completedFlash ? { opacity: [1, 0.35, 1] } : { opacity: 1 }}
          transition={
            timer.completedFlash
              ? { duration: 0.75, repeat: Infinity }
              : { duration: 0.2 }
          }
        >
          {timer.completedFlash ? "0:00" : formatTime(timer.remainingSecs)}
        </motion.span>
      </div>
    );
  }

  // Tertiary live activity: Files resting on the shelf
  if (hasShelf) {
    return (
      <div className="flex h-full w-full items-center justify-between px-3">
        <div className="flex items-center gap-1.5">
          <Paperclip className="h-[13.5px] w-[13.5px] text-sky-400" />
          <span className="text-[11.5px] font-medium text-white/85">Shelf</span>
        </div>
        <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-semibold text-white/90 tabular-nums">
          {shelfItems.length}
        </span>
      </div>
    );
  }

  return null;
}

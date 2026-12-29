import { motion } from "framer-motion";
import {
  Battery,
  BatteryCharging,
  BatteryLow,
  Mic,
  MicOff,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { HUD_BAR_SPRING } from "../lib/springs";
import type { HudEventPayload } from "../types";

interface SystemHudPopupProps {
  event: HudEventPayload;
}

export function SystemHudPopup({ event }: SystemHudPopupProps) {
  const isBattery = event.kind === "battery";
  const isMic = event.kind === "mic";
  const isMute = event.kind === "mute" || (event.kind === "volume" && event.muted);

  const pct = Math.max(0, Math.min(100, Math.round(event.value * 100)));

  let icon = <Volume2 className="h-[17px] w-[17px] text-white" />;
  let accent = "#ffffff";
  let showBar = true;

  if (isMute) {
    icon = <VolumeX className="h-[17px] w-[17px] text-rose-400" />;
    accent = "#fb7185";
  } else if (event.kind === "volume") {
    icon =
      pct < 45 ? (
        <Volume1 className="h-[17px] w-[17px] text-white" />
      ) : (
        <Volume2 className="h-[17px] w-[17px] text-white" />
      );
    accent = "#ffffff";
  } else if (isMic) {
    showBar = false;
    icon = event.muted ? (
      <MicOff className="h-[17px] w-[17px] text-rose-400" />
    ) : (
      <Mic className="h-[17px] w-[17px] text-emerald-400" />
    );
    accent = event.muted ? "#fb7185" : "#34d399";
  } else if (isBattery) {
    if (event.charging) {
      icon = <BatteryCharging className="h-[18px] w-[18px] text-emerald-400" />;
      accent = "#34d399";
    } else if (pct <= 20) {
      icon = <BatteryLow className="h-[18px] w-[18px] text-rose-400" />;
      accent = "#fb7185";
    } else {
      icon = <Battery className="h-[18px] w-[18px] text-white/90" />;
      accent = "#e2e8f0";
    }
  }

  return (
    <div className="flex h-full w-full items-center gap-3 px-4">
      <motion.div
        key={`${event.kind}-${event.muted}-${event.charging}`}
        initial={{ scale: 0.72, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={HUD_BAR_SPRING}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.08]"
      >
        {icon}
      </motion.div>

      <div className="flex flex-1 flex-col justify-center gap-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[12px] font-medium text-white/90">
            {event.kind === "volume"
              ? "Volume"
              : event.kind === "mute"
              ? event.muted
                ? "Audio Muted"
                : "Audio On"
              : event.kind === "mic"
              ? event.muted
                ? "Microphone Muted"
                : "Microphone Live"
              : event.charging
              ? "Charging"
              : pct <= 20
              ? "Low Battery"
              : "Battery"}
          </span>
          <span
            className="text-[11.5px] font-semibold tabular-nums shrink-0"
            style={{ color: isBattery || isMic || isMute ? accent : "rgba(255,255,255,0.75)" }}
          >
            {event.kind === "battery" ? `${pct}%` : event.label}
          </span>
        </div>

        {showBar && (
          <div className="relative h-[5px] w-full overflow-hidden rounded-full bg-white/[0.14]">
            <motion.div
              className="h-full rounded-full"
              style={{ backgroundColor: accent }}
              initial={{ width: 0 }}
              animate={{ width: `${isMute ? 0 : pct}%` }}
              transition={HUD_BAR_SPRING}
            />
          </div>
        )}
      </div>
    </div>
  );
}

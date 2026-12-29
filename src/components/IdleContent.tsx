import { motion } from "framer-motion";
import { useClock } from "../hooks/useClock";

interface IdleContentProps {
  showClock: boolean;
  isNotch: boolean;
}

export function IdleContent({ showClock, isNotch }: IdleContentProps) {
  const clock = useClock();

  return (
    <div
      className={`flex h-full w-full items-center justify-between px-3.5 ${
        isNotch ? "pt-0.5" : ""
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="relative flex h-2 w-2 items-center justify-center">
          <motion.span
            className="absolute inline-flex h-full w-full rounded-full bg-emerald-400/35"
            animate={{ scale: [1, 1.85, 1], opacity: [0.55, 0, 0.55] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
          />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
        </span>
        {showClock ? (
          <span className="text-[11.5px] font-medium tracking-[-0.01em] text-white/80 tabular-nums">
            {clock}
          </span>
        ) : (
          <span className="h-[6px] w-[6px] rounded-full bg-white/15" />
        )}
      </div>

      {/* Subtle iPhone TrueDepth-style optical lens accent */}
      <span
        className="flex h-[11px] w-[11px] items-center justify-center rounded-full border border-white/[0.08]"
        style={{
          background:
            "radial-gradient(circle at 38% 35%, rgba(56,189,248,0.42) 0%, rgba(30,58,138,0.48) 38%, #07090f 75%)",
        }}
        aria-hidden="true"
      />
    </div>
  );
}

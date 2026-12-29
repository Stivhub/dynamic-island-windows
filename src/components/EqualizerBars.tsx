import { motion } from "framer-motion";

interface EqualizerBarsProps {
  playing: boolean;
  color: string;
  barCount?: number;
  height?: number;
}

const PROFILES = [
  [0.32, 0.92, 0.45, 0.78, 0.35],
  [0.72, 0.34, 1.0, 0.48, 0.85],
  [0.44, 0.88, 0.36, 0.95, 0.42],
  [0.86, 0.4, 0.74, 0.32, 0.8],
  [0.38, 0.76, 0.56, 0.88, 0.44],
];

export function EqualizerBars({
  playing,
  color,
  barCount = 4,
  height = 14,
}: EqualizerBarsProps) {
  const bars = Array.from({ length: barCount }, (_, i) => PROFILES[i % PROFILES.length]);

  return (
    <div
      className="flex items-center justify-center gap-[2.5px]"
      style={{ height }}
      aria-hidden="true"
    >
      {bars.map((keyframes, idx) => (
        <motion.span
          key={idx}
          className="w-[2.6px] rounded-full origin-center"
          style={{
            backgroundColor: color,
            height: "100%",
          }}
          animate={
            playing
              ? {
                  scaleY: keyframes,
                  opacity: 0.95,
                }
              : {
                  scaleY: 0.24,
                  opacity: 0.45,
                }
          }
          transition={
            playing
              ? {
                  duration: 0.95 + idx * 0.14,
                  repeat: Infinity,
                  repeatType: "mirror",
                  ease: "easeInOut",
                }
              : { duration: 0.25 }
          }
        />
      ))}
    </div>
  );
}

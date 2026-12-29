/**
 * Lightweight dominant saturated color extractor for album art.
 * Samples into a 16x16 offscreen canvas and picks a vivid accent color.
 */
export function extractAccentColor(
  imageUrl: string | null,
  fallback = "#6ee7b7"
): Promise<string> {
  if (!imageUrl || typeof document === "undefined") {
    return Promise.resolve(fallback);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    const timer = window.setTimeout(() => resolve(fallback), 1200);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 16;
        canvas.height = 16;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          resolve(fallback);
          return;
        }
        ctx.drawImage(img, 0, 0, 16, 16);
        const { data } = ctx.getImageData(0, 0, 16, 16);

        let bestScore = -1;
        let bestR = 110;
        let bestG = 231;
        let bestB = 183;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const l = (max + min) / 510;
          const s = max === min ? 0 : (max - min) / (max + min > 255 ? 510 - max - min : max + min);
          // Favor vibrant mid-bright hues that pop cleanly on pure black.
          const lumScore = 1 - Math.abs(l - 0.58) * 1.9;
          const score = s * 1.6 + Math.max(0, lumScore) * 0.7;

          if (score > bestScore && l > 0.2 && l < 0.88) {
            bestScore = score;
            bestR = r;
            bestG = g;
            bestB = b;
          }
        }

        // Lift slightly so it never looks muddy against #000000.
        const lift = (c: number) => Math.min(255, Math.round(c * 0.85 + 38));
        resolve(`rgb(${lift(bestR)}, ${lift(bestG)}, ${lift(bestB)})`);
      } catch {
        resolve(fallback);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(fallback);
    };

    img.src = imageUrl;
  });
}

export function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"SF Pro Text"',
          "Inter",
          '"Segoe UI Variable Text"',
          '"Segoe UI"',
          "system-ui",
          "sans-serif",
        ],
      },
      colors: {
        island: {
          bg: "#000000",
          surface: "rgba(255, 255, 255, 0.08)",
          border: "rgba(255, 255, 255, 0.09)",
          muted: "rgba(255, 255, 255, 0.56)",
        },
      },
      boxShadow: {
        island:
          "0 14px 38px -8px rgba(0, 0, 0, 0.65), 0 4px 12px -2px rgba(0, 0, 0, 0.45), inset 0 0 0 1px rgba(255, 255, 255, 0.08)",
        "island-notch":
          "0 12px 30px -6px rgba(0, 0, 0, 0.72), 0 2px 8px rgba(0, 0, 0, 0.5)",
      },
    },
  },
  plugins: [],
} satisfies Config;

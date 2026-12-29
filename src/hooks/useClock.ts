import { useEffect, useState } from "react";

export function useClock(): string {
  const format = () => {
    const now = new Date();
    return now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  };

  const [clock, setClock] = useState(format);

  useEffect(() => {
    const tick = () => setClock(format());
    const now = Date.now();
    const delay = 60_000 - (now % 60_000) + 50;
    let intervalId: number | undefined;
    const timeoutId = window.setTimeout(() => {
      tick();
      intervalId = window.setInterval(tick, 60_000);
    }, delay);
    return () => {
      window.clearTimeout(timeoutId);
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, []);

  return clock;
}

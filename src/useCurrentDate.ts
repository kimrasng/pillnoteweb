import { useEffect, useState } from "react";
import { showcaseManifest } from "./showcase";

function initialClockDate(): Date {
  const parsed = Date.parse(showcaseManifest.generatedAt);
  return Number.isNaN(parsed) ? new Date(2026, 11, 24, 9, 41) : new Date(parsed);
}

export function useCurrentDate(): Date {
  const [now, setNow] = useState<Date>(initialClockDate);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      const current = new Date();
      setNow(current);
      timer = setTimeout(
        refresh,
        60_000 - current.getSeconds() * 1000 - current.getMilliseconds() + 20,
      );
    };
    const onVisible = () => {
      if (!document.hidden) refresh();
    };
    refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return now;
}

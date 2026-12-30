export interface Sky { top: string; bottom: string }

/** Sky colors for the visitor's local hour. Light tones keep the navy text readable. */
export function skyFor(hour: number): Sky {
  if (hour >= 5 && hour < 9) return { top: "#9fd3ff", bottom: "#ffe2c2" }; // morning
  if (hour >= 9 && hour < 17) return { top: "#8fd0ff", bottom: "#e6f7ff" }; // day
  if (hour >= 17 && hour < 20) return { top: "#f7a58c", bottom: "#ffe7a8" }; // evening
  return { top: "#7c8fd6", bottom: "#d9e1ff" }; // night
}

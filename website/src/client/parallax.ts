/** Vertical offset in px for a background layer. A speed of 0 keeps it still, 0.3 moves it slower than the page. */
export function parallaxOffset(scrollY: number, speed: number): number {
  return Math.round(-scrollY * speed) || 0; // "|| 0" turns -0 into 0
}

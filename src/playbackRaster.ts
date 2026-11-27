import { getFilmState } from "./film.ts";
import { sampleDemo, type DemoTimeline } from "./demo.ts";
import { getScrollState } from "./scroll.ts";
import { scenes } from "./story.ts";
import { notificationScreens } from "./notificationScreens.ts";
import {
  loadRasterFrame,
  rasterFrameSettled,
  warmRasterFrames,
} from "./rasterFrames.ts";

function filmAt(position: number) {
  const state = getScrollState(position, 1, scenes.length);
  return getFilmState(
    scenes[state.activeIndex],
    state.progress,
    false,
    scenes[state.activeIndex + 1],
    state.transition,
  );
}

function stills(film: ReturnType<typeof filmAt>) {
  const images = film.frames
    .filter((frame) => frame.opacity > 0)
    .map((frame) => frame.image);
  if (film.pinnedHeader > 0) images.push(film.pinnedImage);
  images.push(film.backgroundImage);
  return [...new Set(images)]
    .filter((image) => !notificationScreens.has(image))
    .map((image) => ({ image: `/images/app/${image}.png`, date: image }));
}

export function playbackRasterReady(
  position: number,
  mode: "exact" | "autoplay" = "exact",
) {
  const film = filmAt(position);
  if (film.native && mode === "autoplay") return true;
  const frames = film.native ? [film.native.frame] : stills(film);
  const ready = frames.every((frame) => rasterFrameSettled(frame.image));
  for (const frame of frames) {
    if (!rasterFrameSettled(frame.image))
      void Promise.resolve(loadRasterFrame(frame)).catch(() => {
        // A failed file counts as settled; it must not block the clock.
      });
  }
  if (film.native) warmRasterFrames(film.native.neighbors);
  return ready;
}

// Sample the authored clock rather than requesting raw neighbors, including
// frames the clock would skip at the current playback speed.
export function warmDemoPlayback(
  demo: DemoTimeline,
  elapsed: number,
  playbackRate: number,
  loop: boolean,
) {
  const endpoints = [];
  const intermediate = [];
  let previousPosition: number | undefined;
  for (let ahead = 0; ahead <= 600; ahead += 24) {
    const time = elapsed + ahead * playbackRate;
    if (!loop && time > demo.duration) break;
    const position = sampleDemo(demo, loop ? time % demo.duration : time);
    if (position === previousPosition) continue;
    previousPosition = position;
    const film = filmAt(position);
    if (film.native) intermediate.push(film.native.frame);
    else endpoints.push(...stills(film));
  }
  // A destination image is more important than any intermediate frame.
  warmRasterFrames([...endpoints, ...intermediate]);
}

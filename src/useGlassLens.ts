import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

type Spring = { value: number; velocity: number; target: number };

type Rect = { left: number; width: number; top: number; height: number };

const STIFFNESS = 420;
const DAMPING = 28;
const SUBSTEP = 1 / 240;
const PRESSED_SCALE = 1.1;
const STRETCH_SPEED = 2400;
const MAX_STRETCH = 0.14;

function createSpring(value = 0): Spring {
  return { value, velocity: 0, target: value };
}

function advance(spring: Spring, seconds: number) {
  let remaining = seconds;
  while (remaining > 0) {
    const dt = Math.min(SUBSTEP, remaining);
    const force =
      STIFFNESS * (spring.target - spring.value) - DAMPING * spring.velocity;
    spring.velocity += force * dt;
    spring.value += spring.velocity * dt;
    remaining -= dt;
  }
}

function isSettled(spring: Spring) {
  return (
    Math.abs(spring.target - spring.value) < 0.04 &&
    Math.abs(spring.velocity) < 0.4
  );
}

function snap(spring: Spring) {
  spring.value = spring.target;
  spring.velocity = 0;
}

export function useGlassLens({
  list,
  lens,
  selectedIndex,
  reducedMotion,
  layoutKey,
}: {
  list: RefObject<HTMLElement | null>;
  lens: RefObject<HTMLElement | null>;
  selectedIndex: number;
  reducedMotion: boolean;
  layoutKey: string;
}) {
  const state = useRef({
    x: createSpring(),
    width: createSpring(),
    scale: createSpring(1),
    pointer: null as number | null,
    rects: [] as Rect[],
    frame: 0,
    last: 0,
    ready: false,
    selected: selectedIndex,
    reduced: reducedMotion,
  });
  state.current.selected = selectedIndex;
  state.current.reduced = reducedMotion;

  const measure = useCallback(() => {
    const element = list.current;
    if (!element) return;
    state.current.rects = Array.from(
      element.querySelectorAll<HTMLElement>("button"),
    ).map((button) => ({
      left: button.offsetLeft,
      width: button.offsetWidth,
      top: button.offsetTop,
      height: button.offsetHeight,
    }));
  }, [list]);

  const retarget = useCallback(() => {
    const current = state.current;
    const rects = current.rects;
    const selected = rects[current.selected];
    if (!selected) return false;
    let targetX = selected.left;
    let targetWidth = selected.width;
    if (current.pointer !== null) {
      const pointer = current.pointer;
      let nearest = rects[0];
      let nearestDistance = Infinity;
      for (const rect of rects) {
        const distance =
          pointer < rect.left
            ? rect.left - pointer
            : pointer > rect.left + rect.width
              ? pointer - rect.left - rect.width
              : 0;
        if (distance < nearestDistance) {
          nearest = rect;
          nearestDistance = distance;
        }
      }
      targetWidth = nearest.width;
      const first = rects[0];
      const last = rects[rects.length - 1];
      targetX = Math.min(
        Math.max(pointer - targetWidth / 2, first.left),
        last.left + last.width - targetWidth,
      );
    }
    current.x.target = targetX;
    current.width.target = targetWidth;
    current.scale.target = current.pointer !== null ? PRESSED_SCALE : 1;
    return true;
  }, []);

  const paint = useCallback(() => {
    const element = lens.current;
    const current = state.current;
    const selected = current.rects[current.selected];
    if (!element || !selected) return;
    const stretch = current.reduced
      ? 0
      : Math.min(Math.abs(current.x.velocity) / STRETCH_SPEED, MAX_STRETCH);
    const scaleX = current.scale.value * (1 + stretch);
    const scaleY = current.scale.value * (1 - stretch * 0.45);
    element.style.width = `${current.width.value}px`;
    element.style.height = `${selected.height}px`;
    element.style.top = `${selected.top}px`;
    element.style.transform = `translate3d(${current.x.value}px, 0, 0) scale(${scaleX}, ${scaleY})`;
    element.dataset.pressed = String(current.pointer !== null);
    if (!current.ready) {
      current.ready = true;
      element.dataset.ready = "true";
    }
  }, [lens]);

  const snapAll = useCallback(() => {
    const current = state.current;
    snap(current.x);
    snap(current.width);
    snap(current.scale);
  }, []);

  const tick = useCallback(
    (now: number) => {
      const current = state.current;
      current.frame = 0;
      if (!retarget()) return;
      if (current.reduced) {
        snapAll();
        paint();
        return;
      }
      const seconds = Math.min(Math.max((now - current.last) / 1000, 0), 0.05);
      current.last = now;
      advance(current.x, seconds);
      advance(current.width, seconds);
      advance(current.scale, seconds);
      const moving =
        current.pointer !== null ||
        !isSettled(current.x) ||
        !isSettled(current.width) ||
        !isSettled(current.scale);
      if (!moving) snapAll();
      paint();
      if (moving) current.frame = requestAnimationFrame(tick);
    },
    [paint, retarget, snapAll],
  );

  const kick = useCallback(() => {
    const current = state.current;
    if (current.frame) return;
    current.last = performance.now();
    current.frame = requestAnimationFrame(tick);
  }, [tick]);

  const sync = useCallback(() => {
    const current = state.current;
    measure();
    if (!retarget()) return;
    if (!current.ready) {
      snapAll();
      paint();
      return;
    }
    kick();
  }, [kick, measure, paint, retarget, snapAll]);

  useLayoutEffect(() => {
    sync();
  }, [sync, layoutKey, selectedIndex]);

  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const observer = new ResizeObserver(sync);
    observer.observe(element);
    element
      .querySelectorAll("button")
      .forEach((button) => observer.observe(button));
    return () => observer.disconnect();
  }, [list, sync, layoutKey]);

  useEffect(
    () => () => {
      if (state.current.frame) cancelAnimationFrame(state.current.frame);
      state.current.frame = 0;
    },
    [],
  );

  const localX = useCallback(
    (clientX: number) => {
      const element = list.current;
      if (!element) return clientX;
      return (
        clientX - element.getBoundingClientRect().left + element.scrollLeft
      );
    },
    [list],
  );

  const press = useCallback(
    (clientX: number) => {
      state.current.pointer = localX(clientX);
      kick();
    },
    [kick, localX],
  );

  const move = useCallback(
    (clientX: number) => {
      if (state.current.pointer === null) return;
      state.current.pointer = localX(clientX);
      kick();
    },
    [kick, localX],
  );

  const release = useCallback(() => {
    state.current.pointer = null;
    kick();
  }, [kick]);

  return { press, move, release };
}

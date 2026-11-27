import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { NativeFrame, NativeSample } from "./native";
import CaptureDates from "./CaptureDates";
import { createRasterQueue } from "./rasterQueue";

import {
  canLoadRasterFrame,
  getDecodedFrame,
  loadRasterFrame,
} from "./rasterFrames";

type RasterFrame = NativeFrame & { clipId: string; index: number };
type ReadyFrame = { frame: RasterFrame; image: HTMLImageElement };

export default function NativeRaster({
  sample,
  now,
}: {
  sample: NativeSample | null;
  now: Date;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState<ReadyFrame | null>(null);
  const queue = useMemo(
    () =>
      createRasterQueue<RasterFrame, HTMLImageElement>(
        loadRasterFrame,
        (frame, image) => setReady({ frame, image }),
      ),
    [],
  );
  useLayoutEffect(() => {
    if (!sample) {
      queue.cancel();
      return;
    }
    if (!getDecodedFrame(sample.frame.image)) {
      const firstNeighbor = Math.max(0, sample.index - 4);
      // Keep the closest decoded earlier capture while a frame is loading.
      for (let index = sample.index - 1; index >= firstNeighbor; index--) {
        if (ready?.frame.clipId === sample.id && ready.frame.index === index)
          break;
        const frame = sample.neighbors[index - firstNeighbor + 1];
        const image = getDecodedFrame(frame.image);
        if (image) {
          setReady({ frame: { ...frame, clipId: sample.id, index }, image });
          break;
        }
      }
    }
    if (canLoadRasterFrame(sample.frame.image))
      queue.select({ ...sample.frame, clipId: sample.id, index: sample.index });
    return () => queue.cancel();
  }, [queue, sample?.id, sample?.index, sample?.frame.image, sample?.frame.date]);
  const image = ready?.image;
  useLayoutEffect(() => {
    if (image)
      canvas.current
        ?.getContext("2d", { alpha: false })
        ?.drawImage(image, 0, 0, 780, 1688);
  }, [image]);
  const displayed =
    sample &&
    ready?.frame.clipId === sample.id &&
    ready.frame.index <= sample.index
      ? ready.frame
      : null;
  return (
    <div
      className="native-raster"
      data-native-clip={sample?.id}
      data-native-index={sample?.index}
      data-native-count={sample?.count}
      data-native-displayed={displayed?.image}
      data-native-displayed-clip={displayed?.clipId}
      data-native-date={displayed?.date}
      style={{ opacity: displayed ? 1 : 0 }}
      aria-hidden="true"
    >
      <canvas ref={canvas} width={780} height={1688} />
      {displayed && <CaptureDates image={displayed.date} now={now} />}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import NotificationScreen, { LockWallpaper } from "./NotificationScreen";
import { useLocale } from "./LocaleProvider";
import {
  POWER_BLACK_MS,
  POWER_OFF_MS,
  needsPowerCycle,
  type ShowcaseFeature,
  type ShowcaseStep,
} from "./showcase";
import { useCurrentDate } from "./useCurrentDate";

function ClipVideo({
  src,
  poster,
  alt,
  current,
  playing,
}: {
  src: string;
  poster: string;
  alt: string;
  current: boolean;
  playing: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (current && video.current) video.current.currentTime = 0;
  }, [current]);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (!current) {
      element.pause();
      const reset = setTimeout(() => {
        element.currentTime = 0;
      }, 400);
      return () => clearTimeout(reset);
    }
    if (!playing) {
      element.pause();
      return;
    }
    element.play().catch(() => undefined);
  }, [current, playing]);
  return (
    <video
      ref={video}
      className="app-capture"
      src={src}
      poster={poster}
      aria-label={current ? alt : undefined}
      aria-hidden={!current}
      muted
      playsInline
      preload="auto"
    />
  );
}

function renderStepSurface(
  step: ShowcaseStep,
  now: Date,
  alt: string,
  visible: boolean,
  playing: boolean,
) {
  if (step.kind === "clip") {
    return (
      <ClipVideo
        src={step.src}
        poster={step.poster}
        alt={alt}
        current={visible}
        playing={playing}
      />
    );
  }
  if (step.kind === "notification") {
    const image =
      step.variant === "guardian"
        ? "guardian-notification"
        : "dose-notification";
    return <NotificationScreen image={image} now={now} />;
  }
  return (
    <img
      className="app-capture"
      src={step.src}
      alt={visible ? alt : ""}
      aria-hidden={!visible}
      draggable={false}
      decoding="async"
    />
  );
}

export default function ShowcasePhone({
  feature,
  stepIndex,
  playing = false,
}: {
  feature: ShowcaseFeature;
  stepIndex: number;
  playing?: boolean;
}) {
  const { locale, copy } = useLocale();
  const now = useCurrentDate();
  const safeStepIndex = Math.max(
    0,
    Math.min(stepIndex, feature.steps.length - 1),
  );
  const activeStep = feature.steps[safeStepIndex];
  const [shown, setShown] = useState({ feature, index: safeStepIndex });
  const [powered, setPowered] = useState(true);

  useEffect(() => {
    if (shown.feature === feature && shown.index === safeStepIndex) return;
    const from = shown.feature.steps[shown.index];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (
      reduced ||
      shown.feature.id !== feature.id ||
      !needsPowerCycle(from, activeStep)
    ) {
      setShown({ feature, index: safeStepIndex });
      setPowered(true);
      return;
    }
    setPowered(false);
    const wake = setTimeout(() => {
      setShown({ feature, index: safeStepIndex });
      setPowered(true);
    }, POWER_OFF_MS + POWER_BLACK_MS);
    return () => clearTimeout(wake);
  }, [activeStep, feature, safeStepIndex, shown]);

  const shownFeature = shown.feature;
  const shownIndex = Math.min(shown.index, shownFeature.steps.length - 1);
  const shownStep = shownFeature.steps[shownIndex];
  const isNotification = shownStep.kind === "notification";
  const featureLabel = feature.copy[locale].label;
  const stepCaption = activeStep.caption[locale];
  const screenAlt = `${featureLabel} — ${stepCaption}`;

  return (
    <figure
      className="phone-film"
      data-feature={feature.id}
      data-step={activeStep.id}
      aria-label={`${screenAlt} (${activeStep.kind === "notification" ? copy.notification.example : copy.appScreen})`}
    >
      <div className="phone-shell">
        <div className="phone-display">
          <div className="phone-bleed" aria-hidden="true">
            {isNotification ? (
              <LockWallpaper />
            ) : shownStep.kind === "image" ? (
              <img
                className="app-capture"
                src={shownStep.src}
                alt=""
                draggable={false}
                decoding="async"
              />
            ) : null}
          </div>
          <div className="phone-content">
            {shownFeature.steps.map((step, index) => {
              const isCurrent = index === shownIndex;
              return (
                <div
                  key={step.id}
                  className={`showcase-screen-layer ${isCurrent ? "is-current" : ""}`}
                  aria-hidden={!isCurrent}
                >
                  {renderStepSurface(
                    step,
                    now,
                    `${shownFeature.copy[locale].label} — ${step.caption[locale]}`,
                    isCurrent,
                    playing && powered,
                  )}
                </div>
              );
            })}
            <div
              className={`phone-status ${isNotification ? "is-locked" : ""}`}
              aria-hidden="true"
            >
              <span style={{ opacity: isNotification ? 0 : 1 }}>
                {shownFeature.statusTime}
              </span>
              <div className="phone-signals">
                <span className="phone-bars">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <span className="phone-wifi" />
                <span className="phone-battery" />
              </div>
            </div>
            <div
              className={`phone-home-line ${isNotification ? "is-locked" : ""}`}
              aria-hidden="true"
            />
          </div>
          <div
            className="phone-power"
            data-power={powered ? "on" : "off"}
            aria-hidden="true"
          />
        </div>
        <img
          className="phone-device-art"
          src="/images/device/iphone-18-pro-silver.webp"
          width="1332"
          height="2748"
          alt=""
          aria-hidden="true"
          draggable={false}
        />
      </div>
    </figure>
  );
}

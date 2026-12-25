import { useEffect, useRef } from "react";
import NotificationScreen, { LockWallpaper } from "./NotificationScreen";
import { useLocale } from "./LocaleProvider";
import type { ShowcaseFeature, ShowcaseStep } from "./showcase";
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
    const element = video.current;
    if (!element) return;
    if (!current) {
      element.pause();
      element.currentTime = 0;
      return;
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
      preload={current ? "auto" : "metadata"}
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
  const isNotification = activeStep.kind === "notification";
  const featureLabel = feature.copy[locale].label;
  const stepCaption = activeStep.caption[locale];
  const screenAlt = `${featureLabel} — ${stepCaption}`;

  return (
    <figure
      className="phone-film"
      data-feature={feature.id}
      data-step={activeStep.id}
      aria-label={`${screenAlt} (${isNotification ? copy.notification.example : copy.appScreen})`}
    >
      <div className="phone-shell">
        <div className="phone-display">
          <div className="phone-bleed" aria-hidden="true">
            {isNotification ? (
              <LockWallpaper />
            ) : activeStep.kind === "image" ? (
              <img
                className="app-capture"
                src={activeStep.src}
                alt=""
                draggable={false}
                decoding="async"
              />
            ) : null}
          </div>
          <div className="phone-content">
            {feature.steps.map((step, index) => {
              const isCurrent = index === safeStepIndex;
              return (
                <div
                  key={step.id}
                  className={`showcase-screen-layer ${isCurrent ? "is-current" : ""}`}
                  aria-hidden={!isCurrent}
                >
                  {renderStepSurface(
                    step,
                    now,
                    `${featureLabel} — ${step.caption[locale]}`,
                    isCurrent,
                    playing,
                  )}
                </div>
              );
            })}
            <div
              className={`phone-status ${isNotification ? "is-locked" : ""}`}
              aria-hidden="true"
            >
              <span style={{ opacity: isNotification ? 0 : 1 }}>
                {feature.statusTime}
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

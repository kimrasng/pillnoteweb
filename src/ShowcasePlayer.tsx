import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { demoTranslations } from "./demoCopy";
import { LocaleText, useLocale } from "./LocaleProvider";
import {
  POWER_CYCLE_MS,
  getNextStepTarget,
  getPrevStepTarget,
  needsPowerCycle,
  type ShowcaseManifest,
  type ShowcaseStep,
} from "./showcase";
import ShowcasePhone from "./ShowcasePhone";

export default function ShowcasePlayer({
  manifest,
  intro,
}: {
  manifest: ShowcaseManifest;
  intro?: ReactNode;
}) {
  const { locale } = useLocale();
  const text = demoTranslations[locale];
  const features = manifest.features;
  const [featureIndex, setFeatureIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  const previousStep = useRef<{ featureId: string; step: ShowcaseStep } | null>(
    null,
  );
  const preloaded = useRef(new Map<string, HTMLVideoElement>());
  const container = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const chapterList = useRef<HTMLDivElement>(null);
  const chapterIndicator = useRef<HTMLSpanElement>(null);
  const pickerHintId = useId();

  const activeFeature = features[featureIndex] ?? features[0];
  const activeStep = activeFeature.steps[stepIndex] ?? activeFeature.steps[0];
  const description = activeFeature.copy[locale];

  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReducedMotion(media.matches);
    const updateVisibility = () => setPageVisible(!document.hidden);
    updateMotion();
    updateVisibility();
    media.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateVisibility);
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    if (container.current) observer.observe(container.current);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (paused || reducedMotion || !visible || !pageVisible) return;
    const previous = previousStep.current;
    const powerCycle =
      previous?.featureId === activeFeature.id &&
      needsPowerCycle(previous.step, activeStep)
        ? POWER_CYCLE_MS
        : 0;
    const timer = setTimeout(() => {
      const next = getNextStepTarget(features, featureIndex, stepIndex);
      setFeatureIndex(next.featureIndex);
      setStepIndex(next.stepIndex);
    }, activeStep.durationMs + powerCycle);
    return () => clearTimeout(timer);
  }, [
    activeFeature.id,
    activeStep,
    featureIndex,
    features,
    pageVisible,
    paused,
    reducedMotion,
    stepIndex,
    visible,
  ]);

  useEffect(() => {
    previousStep.current = { featureId: activeFeature.id, step: activeStep };
  }, [activeFeature.id, activeStep]);

  useEffect(() => {
    const next = getNextStepTarget(features, featureIndex, stepIndex);
    const nextStep = features[next.featureIndex]?.steps[next.stepIndex];
    if (nextStep?.kind === "image") {
      const preload = new Image();
      preload.src = nextStep.src;
    }
    if (nextStep?.kind === "clip" && !preloaded.current.has(nextStep.src)) {
      const preload = document.createElement("video");
      preload.preload = "auto";
      preload.muted = true;
      preload.src = nextStep.src;
      preload.load();
      preloaded.current.set(nextStep.src, preload);
    }
  }, [featureIndex, features, stepIndex]);

  useLayoutEffect(() => {
    const list = chapterList.current;
    const indicator = chapterIndicator.current;
    if (!list || !indicator) return;
    const updateIndicator = () => {
      const selected = list.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!selected) return;
      indicator.style.setProperty("--chapter-x", `${selected.offsetLeft}px`);
      indicator.style.setProperty("--chapter-y", `${selected.offsetTop}px`);
      indicator.style.setProperty(
        "--chapter-width",
        `${selected.offsetWidth}px`,
      );
      indicator.style.setProperty(
        "--chapter-height",
        `${selected.offsetHeight}px`,
      );
      indicator.dataset.ready = "true";

      if (list.scrollWidth <= list.clientWidth) return;
      const bounds = list.getBoundingClientRect();
      const button = selected.getBoundingClientRect();
      const offset =
        button.left < bounds.left
          ? button.left - bounds.left
          : button.right > bounds.right
            ? button.right - bounds.right
            : 0;
      if (offset) {
        list.scrollTo({
          left: list.scrollLeft + offset,
          behavior: reducedMotion ? "instant" : "smooth",
        });
      }
    };
    updateIndicator();
    const observer = new ResizeObserver(updateIndicator);
    observer.observe(list);
    list
      .querySelectorAll("button")
      .forEach((button) => observer.observe(button));
    return () => observer.disconnect();
  }, [featureIndex, locale, reducedMotion]);

  function selectFeature(index: number) {
    setFeatureIndex(index);
    setStepIndex(0);
    setPaused(true);
    if (intro && matchMedia("(max-width: 740px)").matches) {
      stage.current?.closest(".tour-showcase")?.scrollIntoView({
        block: "start",
        behavior: "instant",
      });
    }
  }

  function moveStep(direction: -1 | 1) {
    const target =
      direction === 1
        ? getNextStepTarget(features, featureIndex, stepIndex)
        : getPrevStepTarget(features, featureIndex, stepIndex);
    setFeatureIndex(target.featureIndex);
    setStepIndex(target.stepIndex);
    setPaused(true);
  }

  return (
    <div
      className={`demo-player demo-player-full ${intro ? "demo-player-integrated" : ""}`}
      data-showcase-version={manifest.appVersion}
      data-playing={!paused && !reducedMotion && visible && pageVisible}
    >
      {intro}
      <div
        className={intro ? "tour-showcase" : undefined}
        id={intro ? "features" : undefined}
        ref={container}
        tabIndex={intro ? -1 : undefined}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === "ArrowRight") {
            event.preventDefault();
            moveStep(1);
          } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            moveStep(-1);
          }
        }}
      >
        <div className="tour-picker">
          {intro && (
            <h2 className="tour-stage-title">
              <LocaleText>{text.tourTitle}</LocaleText>
            </h2>
          )}
          {intro && (
            <p className="tour-picker-hint" id={pickerHintId}>
              <LocaleText>{text.chooseHint}</LocaleText>
            </p>
          )}
        </div>
        <div className="tour-scene" ref={stage}>
          <div className="tour-scene-copy" key={activeFeature.id}>
            <p className="scene-label">
              <LocaleText>{description.label}</LocaleText>
            </p>
            <p className="showcase-description">
              <LocaleText>{description.description}</LocaleText>
            </p>
            <div className="showcase-step-bar">
              <p className="showcase-step-caption" key={activeStep.id}>
                <LocaleText>{activeStep.caption[locale]}</LocaleText>
              </p>
              <div className="showcase-step-controls">
                {activeFeature.steps.length > 1 && (
                  <div
                    className="showcase-step-dots"
                    role="group"
                    aria-label={
                      locale === "ko" ? "단계별 화면 선택" : "Select feature step"
                    }
                  >
                    {activeFeature.steps.map((step, index) => (
                      <button
                        key={step.id}
                        type="button"
                        className="showcase-step-dot"
                        aria-label={step.caption[locale]}
                        aria-pressed={index === stepIndex}
                        onClick={() => {
                          setStepIndex(index);
                          setPaused(true);
                        }}
                      >
                        <span aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}
                <div className="showcase-step-actions">
                  <button
                    type="button"
                    className="showcase-icon-button"
                    aria-label={locale === "ko" ? "이전 화면" : "Previous screen"}
                    onClick={() => moveStep(-1)}
                  >
                    <ChevronLeft size={16} aria-hidden="true" />
                  </button>
                  {!reducedMotion && (
                    <button
                      type="button"
                      className="showcase-icon-button"
                      aria-label={paused ? text.play : text.pause}
                      onClick={() => setPaused((value) => !value)}
                    >
                      {paused ? (
                        <Play size={14} aria-hidden="true" />
                      ) : (
                        <Pause size={14} aria-hidden="true" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    className="showcase-icon-button"
                    aria-label={locale === "ko" ? "다음 화면" : "Next screen"}
                    onClick={() => moveStep(1)}
                  >
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
            {activeFeature.attribution && (
              <a
                className="map-credit"
                href={activeFeature.attribution.url}
                target="_blank"
                rel="noreferrer"
              >
                {activeFeature.attribution.label}
              </a>
            )}
          </div>
          <ShowcasePhone
            feature={activeFeature}
            stepIndex={stepIndex}
            playing={!reducedMotion && visible && pageVisible}
          />
        </div>
        <div
          ref={chapterList}
          className="tour-chapters"
          role="group"
          aria-label={text.chapters}
          aria-describedby={intro ? pickerHintId : undefined}
        >
          <span
            ref={chapterIndicator}
            className="tour-chapter-indicator"
            aria-hidden="true"
          />
          {features.map((feature, index) => (
            <button
              key={feature.id}
              type="button"
              aria-pressed={featureIndex === index}
              onClick={() => selectFeature(index)}
            >
              <LocaleText>{feature.copy[locale].label}</LocaleText>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

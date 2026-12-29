import rawShowcase from "./generated/showcase.json" with { type: "json" };

export type ShowcaseLocale = "ko" | "en";

export type ShowcaseLocalizedText = {
  readonly ko: string;
  readonly en: string;
};

export type ShowcaseFeatureCopy = {
  readonly label: string;
  readonly title: string;
  readonly description: string;
  readonly detail: string;
};

export type ShowcaseAttribution = {
  readonly label: string;
  readonly url: string;
};

export type ShowcaseImageStep = {
  readonly id: string;
  readonly kind: "image";
  readonly src: string;
  readonly durationMs: number;
  readonly caption: ShowcaseLocalizedText;
};

export type ShowcaseClipStep = {
  readonly id: string;
  readonly kind: "clip";
  readonly src: string;
  readonly poster: string;
  readonly durationMs: number;
  readonly caption: ShowcaseLocalizedText;
};

export type ShowcaseNotificationStep = {
  readonly id: string;
  readonly kind: "notification";
  readonly variant: "dose" | "guardian";
  readonly durationMs: number;
  readonly caption: ShowcaseLocalizedText;
};

export type ShowcaseStep =
  | ShowcaseImageStep
  | ShowcaseClipStep
  | ShowcaseNotificationStep;

export type ShowcaseFeature = {
  readonly id: string;
  readonly statusTime: string;
  readonly attribution?: ShowcaseAttribution;
  readonly copy: Readonly<Record<ShowcaseLocale, ShowcaseFeatureCopy>>;
  readonly steps: readonly ShowcaseStep[];
};

export type ShowcaseManifest = {
  readonly schemaVersion: 1;
  readonly generatedAt: string;
  readonly appVersion: string;
  readonly sourceCommit: string;
  readonly viewport: {
    readonly width: number;
    readonly height: number;
  };
  readonly features: readonly ShowcaseFeature[];
};

export type ShowcasePosition = {
  readonly featureIndex: number;
  readonly stepIndex: number;
};

export const showcaseManifest = rawShowcase as ShowcaseManifest;

export function validateShowcaseManifest(manifest: ShowcaseManifest): string[] {
  const errors: string[] = [];
  if (manifest.schemaVersion !== 1) {
    errors.push(`Unsupported schemaVersion: ${String(manifest.schemaVersion)}`);
  }
  if (!manifest.features.length) {
    errors.push("Manifest must contain at least one feature.");
  }
  const featureIds = new Set<string>();
  const stepIds = new Set<string>();
  for (const feature of manifest.features) {
    if (!feature.id.trim()) errors.push("Feature id must not be empty.");
    if (featureIds.has(feature.id)) {
      errors.push(`Duplicate feature id: ${feature.id}`);
    }
    featureIds.add(feature.id);
    if (!feature.steps.length) {
      errors.push(`Feature ${feature.id} must have at least one step.`);
    }
    for (const locale of ["ko", "en"] as const) {
      const copy = feature.copy[locale];
      if (!copy?.label.trim() || !copy.description.trim()) {
        errors.push(`Feature ${feature.id} is missing ${locale} copy.`);
      }
    }
    for (const step of feature.steps) {
      if (stepIds.has(step.id)) {
        errors.push(`Duplicate step id: ${step.id}`);
      }
      stepIds.add(step.id);
      if (step.durationMs <= 0) {
        errors.push(`Step ${step.id} must have positive durationMs.`);
      }
      if (step.kind === "image" || step.kind === "clip") {
        if (!step.src.startsWith("/")) {
          errors.push(`Step ${step.id} has invalid media path: ${step.src}`);
        }
        if (step.kind === "clip" && !step.poster.startsWith("/")) {
          errors.push(`Step ${step.id} has invalid poster path: ${step.poster}`);
        }
      } else if (
        step.kind === "notification" &&
        step.variant !== "dose" &&
        step.variant !== "guardian"
      ) {
        errors.push(`Step ${step.id} has invalid notification variant.`);
      }
    }
  }
  return errors;
}

export function getNextStepTarget(
  features: readonly ShowcaseFeature[],
  featureIndex: number,
  stepIndex: number,
): ShowcasePosition {
  if (!features.length) return { featureIndex: 0, stepIndex: 0 };
  const safeFeature = Math.max(0, Math.min(featureIndex, features.length - 1));
  const current = features[safeFeature];
  if (stepIndex + 1 < current.steps.length) {
    return { featureIndex: safeFeature, stepIndex: stepIndex + 1 };
  }
  return {
    featureIndex: (safeFeature + 1) % features.length,
    stepIndex: 0,
  };
}

export function getPrevStepTarget(
  features: readonly ShowcaseFeature[],
  featureIndex: number,
  stepIndex: number,
): ShowcasePosition {
  if (!features.length) return { featureIndex: 0, stepIndex: 0 };
  const safeFeature = Math.max(0, Math.min(featureIndex, features.length - 1));
  if (stepIndex > 0) {
    return { featureIndex: safeFeature, stepIndex: stepIndex - 1 };
  }
  const prevFeature = (safeFeature - 1 + features.length) % features.length;
  return {
    featureIndex: prevFeature,
    stepIndex: Math.max(0, features[prevFeature].steps.length - 1),
  };
}


export const POWER_OFF_MS = 240;
export const POWER_BLACK_MS = 280;
export const POWER_ON_MS = 460;
export const POWER_CYCLE_MS = POWER_OFF_MS + POWER_BLACK_MS;

export function needsPowerCycle(
  from: ShowcaseStep,
  to: ShowcaseStep,
): boolean {
  return (from.kind === "notification") !== (to.kind === "notification");
}

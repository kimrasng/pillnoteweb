import assert from "node:assert/strict";
import test from "node:test";
import { build } from "vite";
import { translations } from "../src/i18n.ts";
import { LATEST_RELEASE_URL } from "../src/links.ts";
import { existsSync } from "node:fs";
import {
  showcaseManifest,
  validateShowcaseManifest,
} from "../src/showcase.ts";

test("the generated showcase references local media for every captured step", () => {
  assert.deepEqual(validateShowcaseManifest(showcaseManifest), []);
  for (const feature of showcaseManifest.features) {
    for (const step of feature.steps) {
      if (step.kind !== "image") continue;
      assert.match(step.src, /^\/showcase\/screens\/[a-z0-9-]+\.(png|webp)$/);
      assert.ok(existsSync(new URL(`../public${step.src}`, import.meta.url)), step.src);
    }
  }
});

test("the production home exposes its metadata, main content and download link before JavaScript runs", async () => {
  const result = await build({
    logLevel: "silent",
    build: { write: false, copyPublicDir: false },
  });
  const html = result.output.find((entry) => entry.fileName === "index.html");
  assert.equal(html?.type, "asset");
  assert.equal(typeof html.source, "string");

  const title = html.source.match(/<title>([^<]+)<\/title>/)?.[1];
  const description = html.source.match(
    /<meta\s+name="description"\s+content="([^"]+)"/,
  )?.[1];
  assert.equal(title, translations.ko.pageTitle);
  assert.equal(description, translations.ko.pageDescription);

  const main = html.source.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
  assert.ok(main, "the app body should be in the initial HTML");
  assert.equal((main.match(/<h1\b/g) ?? []).length, 1);
  for (const section of ["features", "download", "about"])
    assert.ok(main.includes(`id="${section}"`), `missing section: ${section}`);
  assert.ok(main.includes(`href="${LATEST_RELEASE_URL}"`));
  assert.equal(
    (main.match(/class="tour-chapters"[\s\S]*?<\/div>/)?.[0].match(/aria-pressed=/g) ?? []).length,
    showcaseManifest.features.length,
  );
  assert.ok(main.includes("data-showcase-version"));
});

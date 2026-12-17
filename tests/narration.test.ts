import assert from "node:assert/strict";
import test from "node:test";
import { renderPodcastNarration, speechChunks } from "../src/pipeline.js";
import type { PodcastScript } from "../src/types.js";

test("the transcript and speech chunks share deduplicated narration without show-note fields", () => {
  const repeated = "The new scheduler delays background work until the browser is idle.";
  const script: PodcastScript = {
    title: "Episode",
    description: "Show summary",
    narration: "Welcome to Web Platform Weekly.",
    segments: [{
      title: "Article title",
      sourceUrl: "https://example.com/article",
      description: "Article summary",
      whyItMatters: "Engineering impact",
      followUps: "Further reading",
      narration: `${repeated}\n\nTry it first on a busy page. THE NEW SCHEDULER DELAYS BACKGROUND WORK UNTIL THE BROWSER IS IDLE!`
    }]
  };

  const narration = renderPodcastNarration(script);
  assert.equal(narration, `Welcome to Web Platform Weekly.\n\n${repeated}\n\nTry it first on a busy page.`);
  const chunks = speechChunks(script, 45);
  assert.ok(chunks.every((chunk) => chunk.length <= 45));
  assert.equal(chunks.join(" "), narration.replaceAll("\n\n", " "));
});

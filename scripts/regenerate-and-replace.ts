import "dotenv/config";
import { readFile } from "node:fs/promises";
import { createBuzzsproutClient, readGeneratedEpisode } from "../src/buzzsprout.js";
import { executeRun } from "../src/pipeline.js";
import type { Run } from "../src/types.js";

const TARGET_WEEKS = [
  "week-august-11-19-2026",
  "week-august-25-2026-september-2-2026",
  "week-september-1-9-2026",
  "week-september-8-16-2026",
  "week-september-15-23-2026",
  "week-september-22-23-2026"
] as const;

async function latestRunInputs(): Promise<Map<string, Run>> {
  const runs = JSON.parse(await readFile("./data/runs.json", "utf8")) as Run[];
  const latest = new Map<string, Run>();
  for (const run of runs) {
    if (run.status !== "completed" || !run.artifactFolder || !run.requestedUrls?.length) continue;
    const previous = latest.get(run.artifactFolder);
    if (!previous || run.updatedAt > previous.updatedAt) latest.set(run.artifactFolder, run);
  }
  return latest;
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const listOnly = process.argv.includes("--list");
  const localOnly = process.argv.includes("--local-only");
  const fromWeek = process.argv.find((argument) => argument.startsWith("--from="))?.slice("--from=".length);
  const onlyWeek = process.argv.find((argument) => argument.startsWith("--only="))?.slice("--only=".length);
  const selectedWeek = onlyWeek ?? fromWeek;
  if (selectedWeek && !TARGET_WEEKS.includes(selectedWeek as typeof TARGET_WEEKS[number])) {
    throw new Error(`Unknown week selector: ${selectedWeek}`);
  }
  const weeks = onlyWeek
    ? [onlyWeek as typeof TARGET_WEEKS[number]]
    : fromWeek
      ? TARGET_WEEKS.slice(TARGET_WEEKS.indexOf(fromWeek as typeof TARGET_WEEKS[number]))
      : TARGET_WEEKS;
  const client = await createBuzzsproutClient();
  const remoteEpisodes = await client.listEpisodes();
  if (listOnly) {
    for (const episode of remoteEpisodes) console.log(JSON.stringify(episode));
    return;
  }
  const inputsByWeek = await latestRunInputs();

  const replacements: Array<{ week: string; episodeId: number; oldTitle: string; run: Run }> = [];
  const unresolved: Array<{ week: string; oldTitle: string; run: Run }> = [];
  const usedEpisodeIds = new Set<number>();
  for (const week of TARGET_WEEKS) {
    const localEpisode = await readGeneratedEpisode(week);
    const matches = remoteEpisodes.filter((episode) => episode.title.trim() === localEpisode.title);
    if (matches.length > 1) {
      throw new Error(`${week}: expected exactly one Buzzsprout episode titled ${JSON.stringify(localEpisode.title)}, found ${matches.length}`);
    }
    const run = inputsByWeek.get(week);
    if (!run?.requestedUrls || run.requestedUrls.length < 2) {
      throw new Error(`${week}: no complete source URL pair found in data/runs.json`);
    }
    if (matches.length === 1) {
      replacements.push({ week, episodeId: matches[0].id, oldTitle: localEpisode.title, run });
      usedEpisodeIds.add(matches[0].id);
    } else {
      unresolved.push({ week, oldTitle: localEpisode.title, run });
    }
  }
  const remainingEpisodes = remoteEpisodes.filter((episode) => !usedEpisodeIds.has(episode.id));
  if (unresolved.length !== remainingEpisodes.length) {
    throw new Error(`Could not map ${unresolved.length} local episodes without title matches to ${remainingEpisodes.length} remaining Buzzsprout episodes`);
  }
  if (unresolved.length > 1) {
    throw new Error(`Multiple local episodes have no title match; refusing an ambiguous replacement: ${unresolved.map(({ week }) => week).join(", ")}`);
  }
  for (const [index, episode] of unresolved.entries()) {
    replacements.push({ ...episode, episodeId: remainingEpisodes[index].id });
  }

  const selectedWeeks = new Set(weeks);
  for (const replacement of replacements.filter(({ week }) => selectedWeeks.has(week))) {
    const urls = replacement.run.requestedUrls;
    console.log(`${dryRun ? "[dry-run]" : "[regenerate]"} ${replacement.week} -> Buzzsprout ${replacement.episodeId}: ${replacement.oldTitle}`);
    if (dryRun) continue;

    const regenerated = await executeRun({
      source: "both",
      requestedUrls: urls,
      bypass: true
    });
    if (regenerated.status !== "completed") {
      throw new Error(`${replacement.week}: regeneration failed: ${regenerated.error ?? "unknown error"}`);
    }
    if (localOnly) {
      console.log(`Local regeneration complete for ${replacement.week}; upload skipped.`);
      continue;
    }
    const uploaded = await client.replaceGeneratedEpisode(replacement.week, replacement.episodeId);
    console.log(`Replaced Buzzsprout episode ${uploaded.episodeId} with ${uploaded.title}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

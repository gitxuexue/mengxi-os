// Generate the browser's sixteen deterministic language-specific volume files from the complete
// frozen bank. Keep the original file unchanged for offline corpus exchange.
import { readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildJourney,
  questionEntries,
  installQuestionShard,
} from "../src/journey/journey-core.mjs";

export async function buildQuestionShards(dataDir) {
  const read = async (name) =>
    JSON.parse(await readFile(join(
      ["catalog", "journey-questions"].includes(name) ? join(dataDir, "../../data/generated") : dataDir,
      name + ".json",
    ), "utf8"));
  const [catalog, zh, en, bank] = await Promise.all(
    ["catalog", "vernacular", "english", "journey-questions"].map(read),
  );
  // The same chapter order and full-bank validation used by the curriculum
  // determines shard boundaries, including any future routing corrections.
  const course = buildJourney(catalog, zh, en, bank);
  for (const chapter of course.chapters) {
    const volume = chapter.index + 1;
    const records = Object.fromEntries(
      questionEntries(course, volume).map((id) => [id, bank[id]]),
    );
    installQuestionShard(course, volume, records);
    for (const language of ["zh", "en"]) {
      const localized = Object.fromEntries(Object.entries(records).map(([id, record]) => {
        // The archived bank remains byte-identical. The browser needs
        // authored variants and source, not duplicate recall or originalBasis.
        const {type, entryId, source, variants} = record;
        return [id, {
          type, entryId, source,
          variants: Object.fromEntries(Object.entries(variants).map(([mode, variant]) => [
            mode, { choiceEntries: variant.choiceEntries, [language]: variant[language] },
          ])),
        }];
      }));
      installQuestionShard(course, volume, localized, language);
      await writeFile(
        join(dataDir, "journey-questions-v" + volume + "-" + language + ".json"),
        JSON.stringify(localized) + "\n",
      );
    }
    await rm(join(dataDir, "journey-questions-v" + volume + ".json"), {force:true});
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  await buildQuestionShards(
    fileURLToPath(new URL("../../docs/data", import.meta.url)),
  );

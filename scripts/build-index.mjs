import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { buildIndex } from "./catalog.mjs";

const index = await buildIndex(fileURLToPath(new URL("../subtitles", import.meta.url)));
await writeFile(new URL("../index.json", import.meta.url), JSON.stringify(index, null, 2) + "\n");
console.log(`index.json: ${Object.keys(index.subtitles).length} video`);

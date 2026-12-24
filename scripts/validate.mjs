import { fileURLToPath } from "node:url";
import { validateDirectory } from "./catalog.mjs";

const { problems, files } = await validateDirectory(fileURLToPath(new URL("../subtitles", import.meta.url)));
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${files.length} altyazı dosyası geçerli.`);

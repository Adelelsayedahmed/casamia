// `pnpm words` writes the sheet of words as words.html, or as the file it is given (README.md).
import { writeFileSync } from "node:fs";
import { sheet } from "./sheet.ts";
import { shopWords } from "./words.ts";

const [, , file = "words.html"] = process.argv;
const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Africa/Cairo" });
writeFileSync(file, sheet(shopWords(), day.format(new Date())));
console.log(`The sheet of words is in ${file}. Open it in a browser.`);

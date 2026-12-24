import { loadConfig } from "./config.ts";
import { openDatabase } from "./db.ts";
import { resetDatabase } from "./seed.ts";

const { dbPath } = loadConfig();
resetDatabase(openDatabase(dbPath));
console.log(`Restored the sample family in ${dbPath}`);

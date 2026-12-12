import {
    readdirSync,
    readFileSync,
    writeFileSync
} from "node:fs";

import { join, extname } from "node:path";

function fixImports(directory: string): void {

    for (const entry of readdirSync(directory, {
        withFileTypes: true
    })) {

        const path = join(directory, entry.name);

        if (entry.isDirectory()) {
            fixImports(path);
            continue;
        }

        if (!entry.name.endsWith(".ts")) {
            continue;
        }

        const original = readFileSync(path, "utf8");

        const updated = original.replace(
            /(\bfrom\s*["'])(\.{1,2}\/[^"']+)(["'])/g,

            (match, prefix, modulePath, suffix) => {

                if (extname(modulePath)) {
                    return match;
                }

                return `${prefix}${modulePath}.js${suffix}`;
            }
        );

        if (original !== updated) {
            writeFileSync(path, updated);
            console.log(`Updated: ${path}`);
        }
    }
}

fixImports("lib");
fixImports("types");

console.log("Relative imports updated.");

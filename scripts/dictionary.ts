
import { performance } from "node:perf_hooks";

import { Dictionary } from "../lib/dictionary";

import type {
    SearchMode
} from "../types/dictionary";

const started = performance.now();

const dictionary = Dictionary.fromFile(
    "normalized/lexical/dataset.json"
);

console.log(
    `Dictionary initialized in ${
        (performance.now() - started).toFixed(2)
    } ms`
);

const args = process.argv.slice(2);

const command = args[0];
const query = args[1] ?? "";

switch (command) {

    case "stats": {

        console.table(dictionary.getStats());

        break;
    }

    case "search":
    case "prefix":
    case "contains":
    case "gloss": {

        if (!query.trim()) {
            console.error("Search query required.");
            process.exit(1);
        }

        const mode: SearchMode =
            command === "prefix"
                ? "prefix"
                : command === "contains"
                    ? "contains"
                    : "exact";

        const response = dictionary.search({
            query,

            mode,

            field: command === "gloss"
                ? "gloss"
                : "word",

            varietyId: args[2],

            limit: 50
        });

        console.table(
            response.results.map(result => ({
                word: result.word,

                gloss: result.glosses
                    .map(g => g.text)
                    .join(", "),

                variety:
                    result.language.varietyId
                    ?? "unspecified",

                pos:
                    result.partOfSpeech ?? "-",

                source:
                    result.provenance[0]?.sourceId,

                status: result.status
            }))
        );

        console.log(
            `Matches: ${response.meta.total}`
        );

        console.log(
            `Search time: ${
                response.meta.elapsedMs.toFixed(3)
            } ms`
        );

        break;
    }

    case "concept": {

        const concept = dictionary.getConcept(
            query
        );

        if (!concept) {
            console.error("Concept not found.");
            process.exit(1);
        }

        console.log(concept);

        console.table(
            dictionary.getConceptWords(query)
                .map(result => ({
                    word: result.word,

                    variety:
                        result.language.varietyId
                        ?? "unspecified",

                    source:
                        result.provenance[0]?.sourceId
                }))
        );

        break;
    }

    case "observation": {

        const observation =
            dictionary.getObservation(query);

        if (!observation) {
            console.error("Observation not found.");
            process.exit(1);
        }

        console.log(
            JSON.stringify(observation, null, 2)
        );

        break;
    }

    default: {

        console.log(`
OpenLezgi Dictionary CLI

Commands:

  stats
  search <word> [variety]
  prefix <word> [variety]
  contains <word> [variety]
  gloss <meaning> [variety]
  concept <concept-id>
  observation <observation-id>

Examples:

  search вил
  prefix кь
  gloss world
  gloss world lez-mikrakh
  concept concepticon-965
        `);
    }
}


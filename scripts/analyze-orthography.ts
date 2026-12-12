
import {
    readFileSync,
    writeFileSync,
    mkdirSync
} from "node:fs";

import { normalizeText } from "../lib/normalize";
import type { LanguageReference } from "../types/language";

const datasets = [
    {
        id: "ids-lezgian",
        path: "extracted/ids/lezgian.json"
    },
    {
        id: "ids-quba",
        path: "extracted/ids/quba.json",
        varietyId: "lez-quba"
    },
    {
        id: "ids-mikrakh",
        path: "extracted/ids/mikrakh.json",
        varietyId: "lez-mikrakh"
    },
    {
        id: "northeuralex",
        path: "extracted/northeuralex/lezgian.json"
    }
];

interface LexicalRecord {
    ID: string;
    Value: string;
    Form: string;
    Segments?: string;
    AlternativeValues?: string;
}

type Counter = Map<string, number>;

const originalCharacters: Counter = new Map();
const normalizedCharacters: Counter = new Map();
const unusualCharacters: Counter = new Map();
const bigrams: Counter = new Map();
const phoneticSegments: Counter = new Map();

const unusualExamples = new Map<string, Set<string>>();

function increment(map: Counter, value: string) {
    map.set(value, (map.get(value) ?? 0) + 1);
}

function codepoints(text: string): string {
    return Array.from(text)
        .map(character =>
            "U+" + character.codePointAt(0)!
                .toString(16)
                .toUpperCase()
                .padStart(4, "0")
        )
        .join(" ");
}

function sortedCounter(map: Counter) {
    return Array.from(map.entries())
        .sort((a, b) =>
            b[1] - a[1] || a[0].localeCompare(b[0])
        )
        .map(([value, count]) => ({
            value,
            unicode: codepoints(value),
            count
        }));
}

const reports = [];

for (const dataset of datasets) {

    console.log(`Analyzing ${dataset.id}...`);

    const data = JSON.parse(
        readFileSync(dataset.path, "utf8")
    );

    const records: LexicalRecord[] = data.records;

    const language: LanguageReference = {
        languageId: "lez",
        varietyId: dataset.varietyId,
        script: "Cyrl"
    };

    let normalizedCount = 0;
    let repairedCount = 0;
    let unusualCount = 0;
    let emptyCount = 0;

    const uniqueForms = new Set<string>();

    for (const record of records) {

        const original = record.Value;

        if (!original?.trim()) {
            emptyCount++;
            continue;
        }

        for (const character of original) {
            increment(originalCharacters, character);
        }

        const result = normalizeText(
            original,
            language,
            { repairPalochka: true }
        );

        if (result.normalized !== original) {
            normalizedCount++;
        }

        if (result.changes.some(change =>
            change.ruleId === "palochka-contextual-repair"
        )) {
            repairedCount++;
        }

        uniqueForms.add(result.searchKey);

        const characters = Array.from(
            result.searchKey
        );

        let containsUnusual = false;

        for (const character of result.normalized) {

            increment(
                normalizedCharacters,
                character
            );

            if (
                !/[\p{Script=Cyrillic}\p{M}\s]/u
                    .test(character)
            ) {

                containsUnusual = true;

                increment(
                    unusualCharacters,
                    character
                );

                if (!unusualExamples.has(character)) {
                    unusualExamples.set(
                        character,
                        new Set()
                    );
                }

                const examples =
                    unusualExamples.get(character)!;

                if (examples.size < 10) {
                    examples.add(original);
                }
            }
        }

        if (containsUnusual) {
            unusualCount++;
        }

        // Collect adjacent Cyrillic characters.
        // Do not cross whitespace or punctuation.

        for (
            let i = 0;
            i < characters.length - 1;
            i++
        ) {

            const pair =
                characters[i] + characters[i + 1];

            if (
                /^\p{Script=Cyrillic}{2}$/u.test(pair)
            ) {
                increment(bigrams, pair);
            }
        }

        // Preserve source-defined phonetic segments.

        if (record.Segments?.trim()) {

            for (const segment of
                record.Segments.trim().split(/\s+/u)
            ) {
                increment(
                    phoneticSegments,
                    segment
                );
            }
        }
    }

    reports.push({
        dataset: dataset.id,
        records: records.length,
        uniqueForms: uniqueForms.size,
        normalized: normalizedCount,
        repaired: repairedCount,
        unusual: unusualCount,
        empty: emptyCount
    });
}

const report = {
    specificationVersion: "0.1.0",

    datasets: reports,

    originalCharacters:
        sortedCounter(originalCharacters),

    normalizedCharacters:
        sortedCounter(normalizedCharacters),

    unusualCharacters:
        sortedCounter(unusualCharacters)
            .map(entry => ({
                ...entry,
                examples: Array.from(
                    unusualExamples.get(entry.value) ?? []
                )
            })),

    bigrams: sortedCounter(bigrams),

    phoneticSegments:
        sortedCounter(phoneticSegments)
};

mkdirSync("reports", { recursive: true });

writeFileSync(
    "reports/orthography-analysis.json",
    JSON.stringify(report, null, 2) + "\n"
);

console.log("\nDATASETS");
console.table(reports);

console.log("\nNORMALIZED CHARACTERS");
console.table(report.normalizedCharacters);

console.log("\nUNUSUAL CHARACTERS");
console.table(report.unusualCharacters);

console.log("\nMOST FREQUENT CYRILLIC BIGRAMS");
console.table(report.bigrams.slice(0, 40));

console.log("\nPHONETIC SEGMENTS");
console.table(report.phoneticSegments);

console.log(
    "\nSaved to reports/orthography-analysis.json"
);


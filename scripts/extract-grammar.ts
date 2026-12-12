
import {
    readFileSync,
    writeFileSync,
    mkdirSync,
    existsSync,
    copyFileSync
} from "node:fs";

import { execFileSync } from "node:child_process";
import { parse } from "csv-parse/sync";

type Row = Record<string, string>;

const datasets = [
    {
        name: "grambank",
        languageId: "lezg1247",
        url: "https://github.com/grambank/grambank"
    },
    {
        name: "wals",
        languageId: "lez",
        url: "https://github.com/cldf-datasets/wals"
    }
];

function readCSV(path: string): Row[] {
    return parse(
        readFileSync(path, "utf8"),
        {
            columns: true,
            skip_empty_lines: true,
            bom: true
        }
    );
}

function indexRows(rows: Row[]) {
    return new Map(
        rows.map(row => [row.ID, row])
    );
}

for (const dataset of datasets) {

    const root = `raw/grammar/${dataset.name}`;
    const source = `${root}/cldf`;
    const output = `extracted/grammar/${dataset.name}`;

    const languages = readCSV(
        `${source}/languages.csv`
    );

    const parameters = indexRows(
        readCSV(`${source}/parameters.csv`)
    );

    const codes = indexRows(
        readCSV(`${source}/codes.csv`)
    );

    const values = readCSV(
        `${source}/values.csv`
    );

    const language = languages.find(
        row => row.ID === dataset.languageId
    );

    if (!language) {
        throw new Error(
            `Language not found: ${dataset.name}`
        );
    }

    const records = values
        .filter(row =>
            row.Language_ID === dataset.languageId
        )
        .map(row => ({
            ...row,

            feature:
                parameters.get(row.Parameter_ID)
                ?? null,

            code:
                codes.get(row.Code_ID)
                ?? null
        }));

    const stats = {
        records: records.length,

        uniqueFeatures: new Set(
            records.map(row => row.Parameter_ID)
        ).size,

        unknownValues: records.filter(
            row => row.Value === "?" ||
                   !row.Value
        ).length,

        unresolvedFeatures: records.filter(
            row => row.feature === null
        ).length,

        unresolvedCodes: records.filter(
            row => row.Code_ID &&
                   row.code === null
        ).length
    };

    const revision = execFileSync(
        "git",
        ["-C", root, "rev-parse", "HEAD"],
        { encoding: "utf8" }
    ).trim();

    mkdirSync(output, { recursive: true });

    writeFileSync(
        `${output}/lezgian.json`,
        JSON.stringify({
            source: dataset.name,
            sourceUrl: dataset.url,
            sourceRevision: revision,
            language,
            statistics: stats,
            records
        }, null, 2),
        "utf8"
    );

    // Preserve the original bibliography.

    if (existsSync(`${source}/sources.bib`)) {
        copyFileSync(
            `${source}/sources.bib`,
            `${output}/sources.bib`
        );
    }

    console.log(`\n${dataset.name.toUpperCase()}`);
    console.table(stats);
}

console.log("\nGrammar extraction complete.");


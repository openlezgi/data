
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { parse } from "csv-parse/sync";

type Row = Record<string, string>;

const SOURCE = "./raw/northeuralex/cldf";
const OUTPUT = "./extracted/northeuralex";

function readCSV(filename: string): Row[] {
    return parse(
        readFileSync(`${SOURCE}/${filename}`, "utf8"),
        {
            columns: true,
            skip_empty_lines: true,
            bom: true
        }
    );
}

const languages = readCSV("languages.csv");
const parameters = readCSV("parameters.csv");
const forms = readCSV("forms.csv");

const parameterMap = new Map(
    parameters.map(row => [row.ID, row])
);

const language = languages.find(
    row => row.ID === "lez"
);

const records = forms
    .filter(row => row.Language_ID === "lez")
    .map(row => ({
        ...row,
        concept: parameterMap.get(row.Parameter_ID) ?? null
    }));

const dataset = {
    source: "NorthEuraLex",
    sourceUrl:
        "https://github.com/lexibank/northeuralex",
    language,
    recordCount: records.length,
    records
};

mkdirSync(OUTPUT, { recursive: true });

writeFileSync(
    `${OUTPUT}/lezgian.json`,
    JSON.stringify(dataset, null, 2),
    "utf8"
);

console.log(
    `NorthEuraLex: ${records.length} records extracted`
);

console.log(
    `Unique concepts: ${
        new Set(records.map(row => row.Parameter_ID)).size
    }`
);

console.log(
    `Unresolved concepts: ${
        records.filter(row => row.concept === null).length
    }`
);


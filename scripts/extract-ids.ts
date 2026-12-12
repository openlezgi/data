
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { parse } from "csv-parse/sync";

type Row = Record<string, string>;

const SOURCE = "./raw/ids/cldf";
const OUTPUT = "./extracted/ids";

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

const languageMap = new Map(
    languages.map(row => [row.ID, row])
);

const parameterMap = new Map(
    parameters.map(row => [row.ID, row])
);

const collections = [
    { id: "64", name: "lezgian" },
    { id: "65", name: "mikrakh" },
    { id: "165", name: "quba" }
];

mkdirSync(OUTPUT, { recursive: true });

for (const collection of collections) {
    const records = forms
        .filter(row => row.Language_ID === collection.id)
        .map(row => ({
            ...row,
            concept: parameterMap.get(row.Parameter_ID) ?? null
        }));

    const dataset = {
        source: "Intercontinental Dictionary Series",
        sourceUrl:
            "https://github.com/intercontinental-dictionary-series/ids",
        language: languageMap.get(collection.id),
        recordCount: records.length,
        records
    };

    writeFileSync(
        `${OUTPUT}/${collection.name}.json`,
        JSON.stringify(dataset, null, 2),
        "utf8"
    );

    console.log(
        `${collection.name}: ${records.length} records extracted`
    );
}

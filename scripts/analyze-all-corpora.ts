
import {
    createReadStream,
    readFileSync,
    writeFileSync,
    readdirSync,
    mkdirSync
} from "node:fs";

import { createHash } from "node:crypto";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { parse } from "csv-parse";

type Language = "lez" | "ru" | "az" | "en";

type Format = "csv" | "tsv" | "txt";

type CorpusConfig = {
    id: string;
    path?: string;
    directory?: string;
    format: Format;
    split: string;
    columns?: Partial<Record<Language, string>>;
    language?: Language;
    sourceColumn?: string;
};

type CorpusRecord = {
    lez?: string;
    ru?: string;
    az?: string;
    en?: string;
    source?: string;
};

const config: CorpusConfig[] = JSON.parse(
    readFileSync("./config/corpora.json", "utf8")
);

const evaluationTexts = new Set<string>();

const globalTexts = new Set<string>();

const globalVocabulary = new Map<string, number>();

function normalize(text: string): string {
    return text
        .normalize("NFC")
        .toLowerCase()
        .replace(/Ӏ/g, "ӏ")
        .replace(/\s+/g, " ")
        .trim();
}

function hash(text: string): string {
    return createHash("sha256")
        .update(text)
        .digest("base64");
}

function tokenize(text: string): string[] {
    return text.match(
        /[\p{L}\p{M}]+(?:[-’'][\p{L}\p{M}]+)*/gu
    ) ?? [];
}

async function* readRecords(
    cfg: CorpusConfig
): AsyncGenerator<CorpusRecord> {

    if (!cfg.path) {
        throw new Error(`Missing path: ${cfg.id}`);
    }

    if (cfg.format === "txt") {

        const reader = createInterface({
            input: createReadStream(cfg.path),
            crlfDelay: Infinity
        });

        for await (const line of reader) {
            if (!line.trim()) continue;

            yield {
                [cfg.language ?? "lez"]: line,
                source: cfg.id
            };
        }

        return;
    }

    const parser = createReadStream(cfg.path)
        .pipe(parse({
            columns: true,
            delimiter: cfg.format === "tsv" ? "\t" : ",",
            skip_empty_lines: true,
            bom: true,
            relax_quotes: cfg.format === "tsv"
        }));

    for await (const row of parser) {

        const record: CorpusRecord = {};

        for (const [language, column] of Object.entries(
            cfg.columns ?? {}
        )) {
            record[language as Language] =
                row[column] ?? "";
        }

        record.source = cfg.sourceColumn
            ? row[cfg.sourceColumn] || cfg.id
            : cfg.id;

        yield record;
    }
}

function expandConfig(
    entries: CorpusConfig[]
): CorpusConfig[] {

    const result: CorpusConfig[] = [];

    for (const entry of entries) {

        if (!entry.directory) {
            result.push(entry);
            continue;
        }

        const files = readdirSync(entry.directory)
            .filter(file =>
                file.endsWith(`.${entry.format}`)
            )
            .sort();

        for (const file of files) {
            result.push({
                ...entry,
                id: `${entry.id}/${file}`,
                path: join(entry.directory, file),
                directory: undefined
            });
        }
    }

    return result;
}

async function analyze(cfg: CorpusConfig) {

    const localTexts = new Set<string>();
    const vocabulary = new Map<string, number>();

    const stats = {
        id: cfg.id,
        path: cfg.path,
        split: cfg.split,
        records: 0,
        emptyLezgian: 0,
        words: 0,
        uniqueWords: 0,
        localDuplicates: 0,
        crossDatasetOverlap: 0,
        evaluationOverlap: 0,
        languages: {
            lez: 0,
            ru: 0,
            az: 0,
            en: 0
        },
        pairs: {
            lez_ru: 0,
            lez_az: 0,
            lez_en: 0,
            ru_az: 0
        },
        sources: {} as Record<string, number>
    };

    console.log(`Analyzing ${cfg.id}...`);

    for await (const record of readRecords(cfg)) {

        stats.records++;

        const lez = normalize(record.lez ?? "");
        const ru = normalize(record.ru ?? "");
        const az = normalize(record.az ?? "");
        const en = normalize(record.en ?? "");

        const source = record.source ?? cfg.id;

        stats.sources[source] =
            (stats.sources[source] ?? 0) + 1;

        if (lez) stats.languages.lez++;
        if (ru) stats.languages.ru++;
        if (az) stats.languages.az++;
        if (en) stats.languages.en++;

        if (lez && ru) stats.pairs.lez_ru++;
        if (lez && az) stats.pairs.lez_az++;
        if (lez && en) stats.pairs.lez_en++;
        if (ru && az) stats.pairs.ru_az++;

        if (!lez) {
            stats.emptyLezgian++;
            continue;
        }

        const fingerprint = hash(lez);

        if (localTexts.has(fingerprint)) {
            stats.localDuplicates++;
        }

        if (globalTexts.has(fingerprint)) {
            stats.crossDatasetOverlap++;
        }

        if (
            cfg.split !== "test" &&
            evaluationTexts.has(fingerprint)
        ) {
            stats.evaluationOverlap++;
        }

        if (cfg.split === "test") {
            evaluationTexts.add(fingerprint);
        }

        localTexts.add(fingerprint);

        const words = tokenize(lez);

        stats.words += words.length;

        for (const word of words) {

            vocabulary.set(
                word,
                (vocabulary.get(word) ?? 0) + 1
            );

            globalVocabulary.set(
                word,
                (globalVocabulary.get(word) ?? 0) + 1
            );
        }
    }

    // Add texts only after completing this dataset.
    // This keeps cross-dataset and local duplicates separate.

    if (cfg.split !== "test") {
        for (const fingerprint of localTexts) {
            globalTexts.add(fingerprint);
        }
    }

    stats.uniqueWords = vocabulary.size;

    const frequentWords = [...vocabulary.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 100)
        .map(([word, count]) => ({
            word,
            count
        }));

    return {
        ...stats,
        frequentWords
    };
}

async function main() {

    const datasets = expandConfig(config);

    // Evaluation data must be loaded first.

    datasets.sort(
        (a, b) =>
            Number(b.split === "test") -
            Number(a.split === "test")
    );

    const results = [];

    for (const dataset of datasets) {
        results.push(await analyze(dataset));
    }

    const totals = {
        datasets: results.length,

        records: results.reduce(
            (sum, r) => sum + r.records, 0
        ),

        words: results.reduce(
            (sum, r) => sum + r.words, 0
        ),

        uniqueWords: globalVocabulary.size,

        localDuplicates: results.reduce(
            (sum, r) => sum + r.localDuplicates, 0
        ),

        crossDatasetOverlap: results.reduce(
            (sum, r) => sum + r.crossDatasetOverlap, 0
        ),

        evaluationOverlap: results.reduce(
            (sum, r) => sum + r.evaluationOverlap, 0
        ),

        uniqueNonTestTexts: globalTexts.size,

        evaluationTexts: evaluationTexts.size,

        lez_ru: results.reduce(
            (sum, r) => sum + r.pairs.lez_ru, 0
        ),

        lez_az: results.reduce(
            (sum, r) => sum + r.pairs.lez_az, 0
        ),

        lez_en: results.reduce(
            (sum, r) => sum + r.pairs.lez_en, 0
        )
    };

    const frequentWords = [...globalVocabulary.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 100)
        .map(([word, count]) => ({
            word,
            count
        }));

    mkdirSync("./reports", { recursive: true });

    writeFileSync(
        "./reports/all-corpora-analysis.json",
        JSON.stringify({
            totals,
            datasets: results,
            frequentWords
        }, null, 2)
    );

    console.table(
        results.map(r => ({
            dataset: r.id,
            records: r.records,
            words: r.words,
            unique: r.uniqueWords,
            duplicates: r.localDuplicates,
            overlap: r.crossDatasetOverlap,
            testOverlap: r.evaluationOverlap
        }))
    );

    console.log("\nGLOBAL STATISTICS");

    console.table(totals);

    console.log("\nMOST FREQUENT WORDS");

    console.table(frequentWords.slice(0, 20));

    console.log(
        "\nSaved to reports/all-corpora-analysis.json"
    );
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});


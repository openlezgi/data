
import { createReadStream, writeFileSync, mkdirSync } from "node:fs";
import { parse } from "csv-parse";

const ROOT = "./raw/lezgi-rus-azer-corpus";

type Row = Record<string, string>;

function normalize(text: string): string {
    return text
        .normalize("NFC")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

async function analyze(
    path: string,
    referenceTexts?: Set<string>,
    collectedTexts?: Set<string>
) {
    const vocabulary = new Map<string, number>();
    const seen = collectedTexts ?? new Set<string>();

    const stats = {
        file: path,
        records: 0,
        sources: {} as Record<string, number>,
        languages: {
            lez: 0,
            ru: 0,
            az: 0
        },
        pairs: {
            lez_ru: 0,
            lez_az: 0,
            ru_az: 0
        },
        totalWords: 0,
        uniqueWords: 0,
        duplicateTexts: 0,
        overlappingTexts: 0,
        emptyLezgian: 0
    };

    const parser = createReadStream(`${ROOT}/${path}`)
        .pipe(parse({
            columns: true,
            skip_empty_lines: true,
            bom: true
        }));

    for await (const row of parser as AsyncIterable<Row>) {
        stats.records++;

        const lez = normalize(row.lez ?? "");
        const ru = normalize(row.ru ?? "");
        const az = normalize(row.az ?? "");

        const source = row.source?.trim() || "unspecified";

        stats.sources[source] =
            (stats.sources[source] ?? 0) + 1;

        if (lez) stats.languages.lez++;
        if (ru) stats.languages.ru++;
        if (az) stats.languages.az++;

        if (lez && ru) stats.pairs.lez_ru++;
        if (lez && az) stats.pairs.lez_az++;
        if (ru && az) stats.pairs.ru_az++;

        if (!lez) {
            stats.emptyLezgian++;
            continue;
        }

        if (seen.has(lez)) {
            stats.duplicateTexts++;
        }

        if (referenceTexts?.has(lez)) {
            stats.overlappingTexts++;
        }

        seen.add(lez);

        const words = lez.match(
            /[\p{L}\p{M}]+/gu
        ) ?? [];

        stats.totalWords += words.length;

        for (const word of words) {
            vocabulary.set(
                word,
                (vocabulary.get(word) ?? 0) + 1
            );
        }
    }

    stats.uniqueWords = vocabulary.size;

    const frequentWords = [...vocabulary.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 100)
        .map(([word, count]) => ({ word, count }));

    return {
        ...stats,
        frequentWords
    };
}

async function main() {
    const trainingTexts = new Set<string>();

    console.log("Analyzing training corpus...");

    const train = await analyze(
        "parallel/train.csv",
        undefined,
        trainingTexts
    );

    console.log("Analyzing testing corpus...");

    const test = await analyze(
        "parallel/test.csv",
        trainingTexts
    );

    trainingTexts.clear();

    console.log("Analyzing monolingual corpus...");

    const mono = await analyze(
        "mono/lezgi_gazet_05102025.csv"
    );

    mkdirSync("./reports", { recursive: true });

    const results = { train, test, mono };

    writeFileSync(
        "./reports/corpus-analysis.json",
        JSON.stringify(results, null, 2)
    );

    console.table(
        Object.values(results).map(s => ({
            file: s.file,
            records: s.records,
            words: s.totalWords,
            uniqueWords: s.uniqueWords,
            duplicates: s.duplicateTexts,
            overlap: s.overlappingTexts
        }))
    );

    console.log("\nTraining sources:");
    console.table(train.sources);

    console.log("\nTraining translation coverage:");
    console.table(train.pairs);

    console.log("\nTesting sources:");
    console.table(test.sources);

    console.log("\nMost frequent monolingual words:");
    console.table(mono.frequentWords.slice(0, 20));

    console.log("\nSaved to reports/corpus-analysis.json");
}

main().catch(console.error);


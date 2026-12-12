
import {
    readFileSync,
    writeFileSync,
    readdirSync,
    existsSync
} from "node:fs";

import { join } from "node:path";

import type {
    Language,
    LanguageVariety,
    LanguageRegistry
} from "../types/language";

import type {
    Source,
    Provenance
} from "../types/source";

const registry = JSON.parse(
    readFileSync("config/sources.json", "utf8")
);

const sources: Source[] = registry.sources;

const inventory = JSON.parse(
    readFileSync(
        "reports/source-inventory.json",
        "utf8"
    )
);

function provenance(
    sourceId: string,
    originalRecordId?: string,
    locator?: string
): Provenance {

    const source = sources.find(
        s => s.id === sourceId
    );

    const snapshot = inventory.sources.find(
        (s: any) => s.sourceId === sourceId
    );

    const version = source?.versions.find(
        v => v.checksum === snapshot?.checksum
    );

    if (!version || !snapshot?.downloaded) {
        throw new Error(
            `No current version for ${sourceId}`
        );
    }

    return {
        sourceId,
        sourceVersionId: version.id,
        originalRecordId,
        locator
    };
}

const languages: Language[] = [
    {
        id: "lez",
        name: "Lezgian",
        nativeName: "Лезги чӀал",
        identifiers: {
            iso6393: "lez",
            glottocode: "lezg1247"
        },
        scripts: ["Cyrl", "Latn"],
        primaryScript: "Cyrl",
        provenance: [
            provenance(
                "glottolog",
                "lezg1247"
            )
        ]
    },
    {
        id: "ru",
        name: "Russian",
        nativeName: "Русский",
        identifiers: {
            iso6391: "ru",
            iso6393: "rus"
        },
        scripts: ["Cyrl"],
        primaryScript: "Cyrl",
        provenance: []
    },
    {
        id: "az",
        name: "Azerbaijani",
        nativeName: "Azərbaycan dili",
        identifiers: {
            iso6391: "az",
            iso6393: "aze"
        },
        scripts: ["Latn", "Cyrl", "Arab"],
        primaryScript: "Latn",
        provenance: []
    },
    {
        id: "en",
        name: "English",
        nativeName: "English",
        identifiers: {
            iso6391: "en",
            iso6393: "eng"
        },
        scripts: ["Latn"],
        primaryScript: "Latn",
        provenance: []
    }
];

const dialectIds: Record<string, string> = {
    gjun1238: "gjunej",
    stal1238: "stal",
    quba1246: "quba",
    anyx1238: "anykh",
    akht1238: "akhty",
    kuba1249: "kubachi",
    kiur1238: "kiuri",
    gark1239: "garkin"
};

const root =
    "extracted/dialects/glottolog/lezg1247";

function readCoreINI(path: string) {

    const result: Record<string, string> = {};

    let section = "";

    for (const line of readFileSync(
        path, "utf8"
    ).split(/\r?\n/)) {

        const sectionMatch = line.match(
            /^\s*\[([^\]]+)\]\s*$/
        );

        if (sectionMatch) {
            section = sectionMatch[1];
            continue;
        }

        if (section !== "core") {
            continue;
        }

        const match = line.match(
            /^\s*([^=]+?)\s*=\s*(.*?)\s*$/
        );

        if (match) {
            result[match[1]] = match[2];
        }
    }

    return result;
}

function extractDialects(): LanguageVariety[] {

    const varieties: LanguageVariety[] = [];

    for (const entry of readdirSync(root, {
        withFileTypes: true
    })) {

        if (!entry.isDirectory()) continue;

        const glottocode = entry.name;

        const path = join(
            root,
            glottocode,
            "md.ini"
        );

        if (!existsSync(path)) continue;

        const metadata = readCoreINI(path);

        if (metadata.level !== "dialect") {
            continue;
        }

        if (!metadata.name) {
            throw new Error(
                `Missing dialect name: ${glottocode}`
            );
        }

        const slug = dialectIds[glottocode];

        if (!slug) {
            throw new Error(
                `Unregistered dialect: ${glottocode}`
            );
        }

        varieties.push({
            id: `lez-${slug}`,
            languageId: "lez",

            name: metadata.name,
            kind: "dialect",

            identifiers: {
                glottocode
            },

            alternativeNames: [],

            provenance: [
                provenance(
                    "glottolog",
                    glottocode
                )
            ]
        });
    }

    return varieties;
}

const varieties: LanguageVariety[] = [
    {
        id: "lez-standard",
        languageId: "lez",
        name: "Standard Lezgian",
        kind: "standard",
        identifiers: {},
        alternativeNames: [],
        provenance: []
    },
    {
        id: "lez-mikrakh",
        languageId: "lez",
        name: "Mikrakh",
        kind: "dialect",
        identifiers: {},
        alternativeNames: [],
        provenance: [
            provenance(
                "ids",
                "65",
                "cldf/languages.csv"
            )
        ]
    },
    ...extractDialects()
];

varieties.sort(
    (a, b) => a.id.localeCompare(b.id)
);

const result: LanguageRegistry = {
    specificationVersion: "0.1.0",
    languages,
    varieties
};

writeFileSync(
    "config/languages.json",
    JSON.stringify(result, null, 2) + "\n"
);

console.table(languages.map(l => ({
    id: l.id,
    name: l.name,
    iso6393: l.identifiers.iso6393,
    script: l.primaryScript
})));

console.table(varieties.map(v => ({
    id: v.id,
    name: v.name,
    kind: v.kind,
    glottocode: v.identifiers.glottocode ?? "-"
})));

console.log(
    `Registered languages: ${languages.length}`
);

console.log(
    `Registered varieties: ${varieties.length}`
);

console.log("\nLanguage registry generated.");



import {
    readFileSync,
    writeFileSync,
    mkdirSync
} from "node:fs";

import type {
    LexicalDataset,
    LexicalObservation,
    LexicalCandidate,
    Concept,
    PartOfSpeech,
    SourceRepresentation
} from "../types/lexical";

import type {
    LanguageReference,
    LanguageRegistry
} from "../types/language";

import type {
    Source,
    Provenance
} from "../types/source";

import { normalizeText } from "../lib/normalize";
import { splitLexicalAlternatives } from "../lib/lexical";

import {
    observationId,
    candidateId,
    conceptId,
    stableId
} from "../lib/identifiers";

function readJSON(path: string) {
    return JSON.parse(readFileSync(path, "utf8"));
}

// Load existing registries.

const sourceRegistry = readJSON("config/sources.json");

const languageRegistry: LanguageRegistry =
    readJSON("config/languages.json");

const inventory =
    readJSON("reports/source-inventory.json");

const sources: Source[] = sourceRegistry.sources;

// Input format.

interface RawRecord {
    ID: string;
    Language_ID: string;
    Parameter_ID: string;
    Value: string;
    Form: string;

    Segments?: string;
    AlternativeValues?: string;
    Transcriptions?: string;

    concept?: {
        ID: string;
        Name: string;
        Concepticon_ID?: string;
        Concepticon_Gloss?: string;
        NorthEuralex_Gloss?: string;
    };

    [key: string]: unknown;
}

interface DatasetConfig {
    id: string;
    sourceId: string;
    path: string;
    language: LanguageReference;
    splitAlternatives: boolean;
}

// Configure each lexical dataset.

const datasets: DatasetConfig[] = [
    {
        id: "ids-lezgian",
        sourceId: "ids",
        path: "extracted/ids/lezgian.json",
        language: {
            languageId: "lez",
            script: "Cyrl"
        },
        splitAlternatives: true
    },
    {
        id: "ids-quba",
        sourceId: "ids",
        path: "extracted/ids/quba.json",
        language: {
            languageId: "lez",
            varietyId: "lez-quba",
            script: "Cyrl"
        },
        splitAlternatives: true
    },
    {
        id: "ids-mikrakh",
        sourceId: "ids",
        path: "extracted/ids/mikrakh.json",
        language: {
            languageId: "lez",
            varietyId: "lez-mikrakh",
            script: "Cyrl"
        },
        splitAlternatives: true
    },
    {
        id: "northeuralex",
        sourceId: "northeuralex",
        path: "extracted/northeuralex/lezgian.json",
        language: {
            languageId: "lez",
            script: "Cyrl"
        },
        splitAlternatives: false
    }
];

// Resolve the current source snapshot.

function currentVersion(sourceId: string): string {

    const source = sources.find(
        s => s.id === sourceId
    );

    const snapshot = inventory.sources.find(
        (s: any) => s.sourceId === sourceId
    );

    if (!source || !snapshot?.downloaded) {
        throw new Error(
            `Source unavailable: ${sourceId}`
        );
    }

    const version = source.versions.find(
        v => v.checksum === snapshot.checksum
    );

    if (!version) {
        throw new Error(
            `Source version unavailable: ${sourceId}`
        );
    }

    return version.id;
}

// Validate references before importing.

function validateLanguage(
    reference: LanguageReference
) {
    const language = languageRegistry.languages.find(
        l => l.id === reference.languageId
    );

    if (!language) {
        throw new Error(
            `Unknown language: ${reference.languageId}`
        );
    }

    if (
        reference.script &&
        !language.scripts.includes(reference.script)
    ) {
        throw new Error(
            `Unknown script: ${reference.script}`
        );
    }

    if (reference.varietyId) {

        const variety =
            languageRegistry.varieties.find(
                v => v.id === reference.varietyId
            );

        if (
            !variety ||
            variety.languageId !== reference.languageId
        ) {
            throw new Error(
                `Invalid variety: ${reference.varietyId}`
            );
        }
    }
}

// Preserve source part-of-speech labels.
// Map only unambiguous categories.

const posMap: Record<string, PartOfSpeech> = {
    N: "NOUN",
    V: "VERB",
    ADJ: "ADJ",
    ADV: "ADV",
    PRON: "PRON",
    NUM: "NUM",
    DET: "DET",
    INTJ: "INTJ"
};

function extractSourcePOS(
    record: RawRecord
): string | undefined {

    const gloss = record.concept?.NorthEuralex_Gloss;

    if (!gloss?.includes("::")) {
        return undefined;
    }

    return gloss.split("::").at(-1)?.trim()
        || undefined;
}

// Global output collections.

const observations: LexicalObservation[] = [];

const concepts = new Map<string, Concept>();

const observationIds = new Set<string>();

const conceptConflicts: {
    id: string;
    existingName: string;
    incomingName: string;
    provenance: Provenance;
}[] = [];

// Import or reuse a semantic concept.

function importConcept(
    record: RawRecord,
    config: DatasetConfig,
    version: string
): string | undefined {

    const sourceConcept = record.concept;

    if (!sourceConcept) {
        return undefined;
    }

    const externalId =
        sourceConcept.Concepticon_ID?.trim();

    const hasConcepticon =
        !!externalId &&
        /^[1-9][0-9]*$/.test(externalId);

    const id = hasConcepticon
        ? conceptId(externalId!)
        : stableId(
            "concept",
            config.sourceId,
            version,
            sourceConcept.ID
        );

    const provenance: Provenance = {
        sourceId: config.sourceId,
        sourceVersionId: version,
        originalRecordId: sourceConcept.ID,
        locator: "cldf/parameters.csv"
    };

    const name =
        sourceConcept.Concepticon_Gloss?.trim()
        || sourceConcept.Name;

    const existing = concepts.get(id);

    if (existing) {

        if (existing.name !== name) {
            conceptConflicts.push({
                id,
                existingName: existing.name,
                incomingName: name,
                provenance
            });
        }

        const alreadyRegistered =
            existing.provenance.some(p =>
                p.sourceId === provenance.sourceId &&
                p.sourceVersionId ===
                    provenance.sourceVersionId &&
                p.originalRecordId ===
                    provenance.originalRecordId
            );

        if (!alreadyRegistered) {
            existing.provenance.push(provenance);
        }

        return id;
    }

    concepts.set(id, {
        id,
        name,
        identifiers: hasConcepticon
            ? { concepticon: externalId }
            : {},
        provenance: [provenance]
    });

    return id;
}

// Preserve source-specific representations.

function extractRepresentations(
    record: RawRecord
): SourceRepresentation[] {

    const representations: SourceRepresentation[] = [];

    if (record.Form?.trim()) {
        representations.push({
            text: record.Form,
            kind: "processed-form",
            notation: record.Transcriptions
                || "source-specific"
        });
    }

    if (record.AlternativeValues?.trim()) {
        representations.push({
            text: record.AlternativeValues,
            kind: "alternative",
            notation: "source-specific"
        });
    }

    if (record.Segments?.trim()) {
        representations.push({
            text: record.Segments,
            kind: "segmentation",
            notation: "source-specific",
            segments: record.Segments
                .trim()
                .split(/\s+/u)
        });
    }

    return representations;
}

// Import one lexical observation.

function importObservation(
    record: RawRecord,
    config: DatasetConfig,
    version: string
): LexicalObservation {

    const id = observationId(
        config.sourceId,
        version,
        record.ID
    );

    if (observationIds.has(id)) {
        throw new Error(
            `Duplicate observation: ${record.ID}`
        );
    }

    observationIds.add(id);

    const provenance: Provenance = {
        sourceId: config.sourceId,
        sourceVersionId: version,
        originalRecordId: record.ID,
        locator: "cldf/forms.csv"
    };

    const alternatives = config.splitAlternatives
        ? splitLexicalAlternatives(record.Value)
        : record.Value.trim()
            ? [record.Value]
            : [];

    const candidates: LexicalCandidate[] =
        alternatives.map((text, index) => ({
            id: candidateId(id, index),

            form: normalizeText(
                text,
                config.language,
                { repairPalochka: true }
            ),

            status: "unreviewed"
        }));

    const sourcePOS = extractSourcePOS(record);

    return {
        id,

        language: config.language,

        originalValue: record.Value,

        candidates,

        representations:
            extractRepresentations(record),

        glosses: record.concept?.Name
            ? [{
                text: record.concept.Name,
                languageId: "en"
            }]
            : [],

        conceptId:
            importConcept(record, config, version),

        partOfSpeech: sourcePOS
            ? posMap[sourcePOS]
            : undefined,

        sourcePartOfSpeech: sourcePOS,

        status: "unreviewed",

        provenance: [provenance],

        raw: record
    };
}

// Import all datasets.

const reports = [];

for (const config of datasets) {

    validateLanguage(config.language);

    const version = currentVersion(config.sourceId);

    const data = readJSON(config.path);

    const records: RawRecord[] = data.records;

    let candidateCount = 0;
    let normalizedCount = 0;
    let multiCandidateCount = 0;
    let missingConceptCount = 0;
    let emptyCandidateCount = 0;

    const uniqueForms = new Set<string>();

    for (const record of records) {

        const observation = importObservation(
            record,
            config,
            version
        );

        observations.push(observation);

        candidateCount +=
            observation.candidates.length;

        if (observation.candidates.length > 1) {
            multiCandidateCount++;
        }

        if (observation.candidates.length === 0) {
            emptyCandidateCount++;
        }

        if (!observation.conceptId) {
            missingConceptCount++;
        }

        for (const candidate of observation.candidates) {

            if (
                candidate.form.original !==
                candidate.form.normalized
            ) {
                normalizedCount++;
            }

            uniqueForms.add(
                candidate.form.searchKey
            );
        }
    }

    reports.push({
        dataset: config.id,
        observations: records.length,
        candidates: candidateCount,
        uniqueForms: uniqueForms.size,
        normalizedCandidates: normalizedCount,
        multiCandidateRecords: multiCandidateCount,
        missingConcepts: missingConceptCount,
        emptyCandidateRecords: emptyCandidateCount
    });
}

// Generate final dataset.

const result: LexicalDataset = {
    specificationVersion: "0.1.0",

    observations,

    concepts: Array.from(concepts.values())
        .sort((a, b) => a.id.localeCompare(b.id))
};

const allCandidates = observations.flatMap(
    observation => observation.candidates
);

const report = {
    specificationVersion: "0.1.0",

    datasets: reports,

    totals: {
        observations: observations.length,
        candidates: allCandidates.length,
        concepts: concepts.size,

        uniqueSearchKeys: new Set(
            allCandidates.map(c => c.form.searchKey)
        ).size,

        conceptConflicts: conceptConflicts.length
    },

    conceptConflicts
};

mkdirSync("normalized/lexical", {
    recursive: true
});

mkdirSync("reports", {
    recursive: true
});

writeFileSync(
    "normalized/lexical/dataset.json",
    JSON.stringify(result, null, 2) + "\n"
);

writeFileSync(
    "reports/lexical-import.json",
    JSON.stringify(report, null, 2) + "\n"
);

console.log("\nLEXICAL IMPORT RESULTS");

console.table(reports);

console.log("\nTOTALS");

console.table(report.totals);

console.log(
    "\nSaved to normalized/lexical/dataset.json"
);

console.log(
    "Saved to reports/lexical-import.json"
);


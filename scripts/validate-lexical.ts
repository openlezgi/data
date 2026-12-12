
import {
    readFileSync,
    writeFileSync,
    mkdirSync
} from "node:fs";

import { isDeepStrictEqual } from "node:util";
import Ajv2020 from "ajv/dist/2020.js";

import type {
    LexicalDataset
} from "../types/lexical";

import type {
    Source,
    Provenance
} from "../types/source";

import type {
    LanguageRegistry,
    LanguageReference
} from "../types/language";

import { normalizeText } from "../lib/normalize";

import {
    splitLexicalAlternatives
} from "../lib/lexical";

import {
    observationId,
    candidateId,
    conceptId,
    stableId
} from "../lib/identifiers";

import {
    unknownGraphemes
} from "../lib/graphemes";

function readJSON(path: string) {
    return JSON.parse(readFileSync(path, "utf8"));
}

// Load data and registries.

const dataset: LexicalDataset = readJSON(
    "normalized/lexical/dataset.json"
);

const schema = readJSON(
    "schemas/lexical-dataset.schema.json"
);

const sourceRegistry = readJSON(
    "config/sources.json"
);

const languageRegistry: LanguageRegistry =
    readJSON("config/languages.json");

// Structural validation.

const ajv = new Ajv2020({
    allErrors: true,
    strict: true
});

const validate = ajv.compile(schema);

if (!validate(dataset)) {
    console.error("JSON Schema validation failed.");
    console.error(validate.errors);
    process.exit(1);
}

console.log("JSON Schema validation passed.");

// Build reference indexes.

const sources = new Map<string, Source>(
    sourceRegistry.sources.map(
        (source: Source) => [source.id, source]
    )
);

const languages = new Map(
    languageRegistry.languages.map(
        language => [language.id, language]
    )
);

const varieties = new Map(
    languageRegistry.varieties.map(
        variety => [variety.id, variety]
    )
);

const concepts = new Map(
    dataset.concepts.map(
        concept => [concept.id, concept]
    )
);

const errors: string[] = [];
const warnings: string[] = [];

const identifiers = new Set<string>();

const searchKeys = new Set<string>();
const usedConcepts = new Set<string>();

let candidateCount = 0;
let verifiedCount = 0;
let unknownGraphemeCount = 0;
let parentheticalCount = 0;
let missingConceptCount = 0;

function registerId(id: string) {
    if (identifiers.has(id)) {
        errors.push(`Duplicate identifier: ${id}`);
    }

    identifiers.add(id);
}

function validateLanguage(
    owner: string,
    reference: LanguageReference
) {
    const language = languages.get(
        reference.languageId
    );

    if (!language) {
        errors.push(
            `${owner}: Unknown language`
        );

        return;
    }

    if (
        reference.script &&
        !language.scripts.includes(reference.script)
    ) {
        errors.push(
            `${owner}: Invalid script`
        );
    }

    if (reference.varietyId) {
        const variety = varieties.get(
            reference.varietyId
        );

        if (
            !variety ||
            variety.languageId !== reference.languageId
        ) {
            errors.push(
                `${owner}: Invalid variety`
            );
        }
    }
}

function validateProvenance(
    owner: string,
    records: Provenance[]
) {
    for (const record of records) {

        const source = sources.get(
            record.sourceId
        );

        if (!source) {
            errors.push(
                `${owner}: Unknown source ${record.sourceId}`
            );

            continue;
        }

        if (!source.versions.some(
            version =>
                version.id === record.sourceVersionId
        )) {
            errors.push(
                `${owner}: Unknown source version`
            );
        }
    }
}

// Specification compatibility.

if (
    dataset.specificationVersion !==
        sourceRegistry.specificationVersion ||
    dataset.specificationVersion !==
        languageRegistry.specificationVersion
) {
    errors.push("Specification version mismatch");
}

// Validate semantic concepts.

for (const concept of dataset.concepts) {

    registerId(concept.id);

    validateProvenance(
        concept.id,
        concept.provenance
    );

    if (concept.identifiers.concepticon) {

        const expected = conceptId(
            concept.identifiers.concepticon
        );

        if (concept.id !== expected) {
            errors.push(
                `${concept.id}: Invalid Concepticon identifier`
            );
        }

    } else {

        const p = concept.provenance[0];

        if (p.originalRecordId) {
            const expected = stableId(
                "concept",
                p.sourceId,
                p.sourceVersionId,
                p.originalRecordId
            );

            if (concept.id !== expected) {
                errors.push(
                    `${concept.id}: Invalid source concept ID`
                );
            }
        }
    }
}

// Validate lexical observations.

for (const observation of dataset.observations) {

    registerId(observation.id);

    validateLanguage(
        observation.id,
        observation.language
    );

    validateProvenance(
        observation.id,
        observation.provenance
    );

    const p = observation.provenance[0];

    if (!p.originalRecordId) {

        errors.push(
            `${observation.id}: Missing original record ID`
        );

    } else {

        const expectedId = observationId(
            p.sourceId,
            p.sourceVersionId,
            p.originalRecordId
        );

        if (observation.id !== expectedId) {
            errors.push(
                `${observation.id}: Invalid observation ID`
            );
        }

        if (
            observation.raw.ID !==
            p.originalRecordId
        ) {
            errors.push(
                `${observation.id}: Raw record ID mismatch`
            );
        }
    }

    // Verify preservation of source text.

    if (
        observation.raw.Value !==
        observation.originalValue
    ) {
        errors.push(
            `${observation.id}: Original text mismatch`
        );
    }

    // Validate semantic relationship.

    if (observation.conceptId) {

        if (!concepts.has(observation.conceptId)) {
            errors.push(
                `${observation.id}: Unknown concept`
            );
        }

        usedConcepts.add(observation.conceptId);

    } else {
        missingConceptCount++;
    }

    // Validate gloss languages.

    for (const gloss of observation.glosses) {

        if (!languages.has(gloss.languageId)) {
            errors.push(
                `${observation.id}: Unknown gloss language`
            );
        }
    }

    // Reproduce candidate extraction.

    const alternatives = p.sourceId === "ids"
        ? splitLexicalAlternatives(
            observation.originalValue
        )
        : observation.originalValue.trim()
            ? [observation.originalValue]
            : [];

    if (
        alternatives.length !==
        observation.candidates.length
    ) {
        errors.push(
            `${observation.id}: Candidate count mismatch`
        );
    }

    for (
        let i = 0;
        i < observation.candidates.length;
        i++
    ) {

        const candidate =
            observation.candidates[i];

        candidateCount++;

        registerId(candidate.id);

        if (
            candidate.id !==
            candidateId(observation.id, i)
        ) {
            errors.push(
                `${candidate.id}: Invalid candidate ID`
            );
        }

        if (
            candidate.form.original !==
            alternatives[i]
        ) {
            errors.push(
                `${candidate.id}: Original alternative mismatch`
            );
        }

        // Reproduce normalization.

        const expected = normalizeText(
            candidate.form.original,
            observation.language,
            { repairPalochka: true }
        );

        if (!isDeepStrictEqual(
            expected,
            candidate.form
        )) {
            errors.push(
                `${candidate.id}: Normalization mismatch`
            );
        }

        searchKeys.add(candidate.form.searchKey);

        if (candidate.status === "verified") {
            verifiedCount++;
        }

        // Orthographic diagnostics.

        if (
            observation.language.languageId === "lez" &&
            observation.language.script === "Cyrl" &&
            unknownGraphemes(
                candidate.form.normalized
            ).length > 0
        ) {
            unknownGraphemeCount++;
        }

        if (/[()]/u.test(
            candidate.form.normalized
        )) {
            parentheticalCount++;
        }
    }
}

// Dataset-level diagnostics.

if (missingConceptCount > 0) {
    warnings.push(
        `${missingConceptCount} observations lack concepts`
    );
}

if (unknownGraphemeCount > 0) {
    warnings.push(
        `${unknownGraphemeCount} candidates contain unknown graphemes`
    );
}

if (parentheticalCount > 0) {
    warnings.push(
        `${parentheticalCount} candidates contain parentheses`
    );
}

const unusedConcepts = dataset.concepts.length
    - usedConcepts.size;

if (unusedConcepts > 0) {
    warnings.push(
        `${unusedConcepts} concepts are unused`
    );
}

// Generate validation report.

const report = {
    specificationVersion:
        dataset.specificationVersion,

    valid: errors.length === 0,

    totals: {
        observations: dataset.observations.length,
        candidates: candidateCount,
        concepts: dataset.concepts.length,
        uniqueSearchKeys: searchKeys.size,
        verifiedCandidates: verifiedCount,
        unknownGraphemeCandidates: unknownGraphemeCount,
        parentheticalCandidates: parentheticalCount,
        missingConcepts: missingConceptCount,
        unusedConcepts,
        warnings: warnings.length,
        errors: errors.length
    },

    warnings,
    errors
};

mkdirSync("reports", {
    recursive: true
});

writeFileSync(
    "reports/lexical-validation.json",
    JSON.stringify(report, null, 2) + "\n"
);

console.log("\nVALIDATION RESULTS");
console.table(report.totals);

for (const warning of warnings) {
    console.warn(`WARNING: ${warning}`);
}

for (const error of errors) {
    console.error(`ERROR: ${error}`);
}

if (errors.length > 0) {
    console.error("\nLexical validation failed.");
    process.exit(1);
}

console.log("\nLexical validation passed.");


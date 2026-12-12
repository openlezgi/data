
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";

import type {
    LanguageRegistry
} from "../types/language";

import type {
    Source,
    Provenance
} from "../types/source";

function readJSON(path: string) {
    return JSON.parse(readFileSync(path, "utf8"));
}

const registry: LanguageRegistry = readJSON(
    "config/languages.json"
);

const schema = readJSON(
    "schemas/language-registry.schema.json"
);

const sourceRegistry = readJSON(
    "config/sources.json"
);

const ajv = new Ajv2020({
    allErrors: true,
    strict: true
});

const validate = ajv.compile(schema);

if (!validate(registry)) {
    console.error("Schema validation failed.");
    console.error(validate.errors);
    process.exit(1);
}

console.log("JSON Schema validation passed.");

const sources = new Map<string, Source>(
    sourceRegistry.sources.map((source: Source) => [
        source.id,
        source
    ])
);

const languages = new Map(
    registry.languages.map(language => [
        language.id,
        language
    ])
);

const varieties = new Map(
    registry.varieties.map(variety => [
        variety.id,
        variety
    ])
);

const errors: string[] = [];
const warnings: string[] = [];

const identifiers = new Set<string>();
const glottocodes = new Set<string>();
const iso6391 = new Set<string>();
const iso6393 = new Set<string>();

function registerUnique(
    set: Set<string>,
    value: string | undefined,
    description: string
) {
    if (!value) return;

    if (set.has(value)) {
        errors.push(
            `Duplicate ${description}: ${value}`
        );
    }

    set.add(value);
}

function validateProvenance(
    ownerId: string,
    records: Provenance[]
) {

    if (records.length === 0) {
        warnings.push(
            `${ownerId}: No registered provenance`
        );
    }

    for (const record of records) {

        const source = sources.get(
            record.sourceId
        );

        if (!source) {
            errors.push(
                `${ownerId}: Unknown source ${record.sourceId}`
            );

            continue;
        }

        const versionExists = source.versions.some(
            version =>
                version.id === record.sourceVersionId
        );

        if (!versionExists) {
            errors.push(
                `${ownerId}: Unknown source version ` +
                record.sourceVersionId
            );
        }
    }
}

// Validate languages.

for (const language of registry.languages) {

    registerUnique(
        identifiers,
        language.id,
        "internal identifier"
    );

    registerUnique(
        iso6391,
        language.identifiers.iso6391,
        "ISO 639-1 code"
    );

    registerUnique(
        iso6393,
        language.identifiers.iso6393,
        "ISO 639-3 code"
    );

    registerUnique(
        glottocodes,
        language.identifiers.glottocode,
        "Glottocode"
    );

    if (!language.scripts.includes(
        language.primaryScript
    )) {
        errors.push(
            `${language.id}: Primary script not registered`
        );
    }

    validateProvenance(
        language.id,
        language.provenance
    );
}

// Validate varieties.

for (const variety of registry.varieties) {

    registerUnique(
        identifiers,
        variety.id,
        "internal identifier"
    );

    registerUnique(
        glottocodes,
        variety.identifiers.glottocode,
        "Glottocode"
    );

    if (!languages.has(variety.languageId)) {
        errors.push(
            `${variety.id}: Unknown language ${variety.languageId}`
        );
    }

    if (variety.parentVarietyId) {

        const parent = varieties.get(
            variety.parentVarietyId
        );

        if (!parent) {
            errors.push(
                `${variety.id}: Unknown parent variety`
            );
        } else if (
            parent.languageId !== variety.languageId
        ) {
            errors.push(
                `${variety.id}: Parent belongs to another language`
            );
        }
    }

    validateProvenance(
        variety.id,
        variety.provenance
    );

    // Detect circular parent relationships.

    const visited = new Set<string>();

    let current = varieties.get(variety.id);

    while (current) {

        if (visited.has(current.id)) {
            errors.push(
                `${variety.id}: Circular variety relationship`
            );

            break;
        }

        visited.add(current.id);

        current = current.parentVarietyId
            ? varieties.get(current.parentVarietyId)
            : undefined;
    }
}

if (
    registry.specificationVersion !==
    sourceRegistry.specificationVersion
) {
    errors.push("Specification version mismatch");
}

console.log("\nWARNINGS");

for (const warning of warnings) {
    console.warn(`- ${warning}`);
}

console.log("\nERRORS");

for (const error of errors) {
    console.error(`- ${error}`);
}

console.table({
    languages: registry.languages.length,
    varieties: registry.varieties.length,
    glottocodes: glottocodes.size,
    warnings: warnings.length,
    errors: errors.length
});

if (errors.length > 0) {
    console.error("\nLanguage validation failed.");
    process.exit(1);
}

console.log("\nLanguage validation passed.");


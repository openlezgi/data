
import { readFileSync } from "node:fs";

import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

import type { Source } from "../types/source";

const registry = JSON.parse(
    readFileSync("config/sources.json", "utf8")
);

const schema = JSON.parse(
    readFileSync(
        "schemas/source-registry.schema.json",
        "utf8"
    )
);

const ajv = new Ajv2020({
    allErrors: true,
    strict: true
});

addFormats(ajv);

const validate = ajv.compile(schema);

if (!validate(registry)) {

    console.error("Schema validation failed.");

    for (const error of validate.errors ?? []) {
        console.error(
            `${error.instancePath}: ${error.message}`
        );
    }

    process.exit(1);
}

console.log("JSON Schema validation passed.");

const sources: Source[] = registry.sources;

const sourceIds = new Set<string>();
const versionIds = new Set<string>();

const errors: string[] = [];
const warnings: string[] = [];

for (const source of sources) {

    if (sourceIds.has(source.id)) {
        errors.push(
            `Duplicate source ID: ${source.id}`
        );
    }

    sourceIds.add(source.id);

    for (const version of source.versions) {

        if (versionIds.has(version.id)) {
            errors.push(
                `Duplicate version ID: ${version.id}`
            );
        }

        versionIds.add(version.id);

        if (!version.checksum) {
            warnings.push(
                `${version.id}: Missing checksum`
            );
        }
    }

    if (!source.license.reviewed) {

        const permissions = Object.values(
            source.license.permissions
        );

        if (permissions.some(p => p === "allowed")) {
            errors.push(
                `${source.id}: Allowed permission without review`
            );
        }

        warnings.push(
            `${source.id}: License not reviewed`
        );
    }

    if (source.versions.length === 0) {
        warnings.push(
            `${source.id}: No downloaded version`
        );
    }

    if (source.authors.length === 0) {
        warnings.push(
            `${source.id}: No registered authors`
        );
    }
}

for (const source of sources) {

    for (const dependency of source.derivedFrom) {

        if (!sourceIds.has(dependency)) {
            errors.push(
                `${source.id}: Unknown source ${dependency}`
            );
        }

        if (dependency === source.id) {
            errors.push(
                `${source.id}: Self-referencing source`
            );
        }
    }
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
    sources: sources.length,
    versions: versionIds.size,
    warnings: warnings.length,
    errors: errors.length
});

if (errors.length > 0) {
    console.error("\nRegistry validation failed.");
    process.exit(1);
}

console.log("\nRegistry validation passed.");


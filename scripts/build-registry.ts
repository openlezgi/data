
import {
    existsSync,
    readFileSync,
    writeFileSync,
    readdirSync,
    statSync,
    createReadStream,
    mkdirSync
} from "node:fs";

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { join, relative, basename } from "node:path";

import type {
    Source,
    SourceCategory,
    SourceLicense,
    Contributor
} from "../types/source";

interface SourceDefinition {
    id: string;
    name: string;
    url: string;
    doi?: string;
    localPath: string;
    categories: SourceCategory[];
    languages: string[];
    formats: string[];
    declaredLicense: string | null;
    authors?: Contributor[];
    restricted?: boolean;
}

interface FileEntry {
    path: string;
    bytes: number;
    sha256: string;
}

const definitions: SourceDefinition[] = JSON.parse(
    readFileSync(
        "config/source-definitions.json",
        "utf8"
    )
);

const ignoredNames = new Set([
    ".git",
    ".cache",
    ".DS_Store",
    "__MACOSX",
    "node_modules"
]);

function listFiles(path: string): string[] {
    if (!existsSync(path)) return [];

    const stats = statSync(path);

    if (stats.isFile()) return [path];

    const files: string[] = [];

    for (const entry of readdirSync(path, {
        withFileTypes: true
    })) {
        if (ignoredNames.has(entry.name)) {
            continue;
        }

        const fullPath = join(path, entry.name);

        if (entry.isSymbolicLink()) {
            continue;
        }

        if (entry.isDirectory()) {
            files.push(...listFiles(fullPath));
        } else if (entry.isFile()) {
            files.push(fullPath);
        }
    }

    return files.sort();
}

async function sha256(path: string): Promise<string> {
    const hash = createHash("sha256");

    for await (const chunk of createReadStream(path)) {
        hash.update(chunk);
    }

    return hash.digest("hex");
}

function getGitRevision(
    path: string
): string | undefined {

    if (!existsSync(join(path, ".git"))) {
        return undefined;
    }

    try {
        return execFileSync(
            "git",
            ["-C", path, "rev-parse", "HEAD"],
            { encoding: "utf8" }
        ).trim();
    } catch {
        return undefined;
    }
}

function getDeclaredLicense(
    definition: SourceDefinition
): string | null {

    const path = join(
        definition.localPath,
        "README.md"
    );

    if (existsSync(path)) {

        const content = readFileSync(path, "utf8");

        const frontmatter = content.match(
            /^---\r?\n([\s\S]*?)\r?\n---/
        );

        if (frontmatter) {

            const match = frontmatter[1].match(
                /^license:\s*([^\r\n]+)$/m
            );

            if (match) {

                const value = match[1]
                    .trim()
                    .replace(/^["']|["']$/g, "");

                const knownLicenses:
                    Record<string, string> = {
                        "mit": "MIT",
                        "cc-by-4.0": "CC-BY-4.0",
                        "cc-by-sa-4.0": "CC-BY-SA-4.0",
                        "apache-2.0": "Apache-2.0",
                        "cc0-1.0": "CC0-1.0"
                    };

                return knownLicenses[
                    value.toLowerCase()
                ] ?? value;
            }
        }
    }

    return definition.declaredLicense;
}

function createLicense(
    definition: SourceDefinition
): SourceLicense {

    return {
        declared: getDeclaredLicense(definition),
        reviewed: false,

        permissions: {
            research: "unknown",
            redistribution: "unknown",
            modification: "unknown",
            commercialUse: "unknown",
            modelTraining: "unknown"
        },

        attributionRequired: null,
        shareAlike: null,

        evidence: [
            definition.url
        ],

        notes: [
            "Declared license is not independently verified."
        ]
    };
}

async function buildSource(
    definition: SourceDefinition
) {

    console.log(`Processing ${definition.id}...`);

    const files = listFiles(definition.localPath);

    const manifest: FileEntry[] = [];

    const isDirectory =
        existsSync(definition.localPath) &&
        statSync(definition.localPath).isDirectory();

    for (const file of files) {

        manifest.push({
            path: isDirectory
                ? relative(definition.localPath, file)
                : basename(file),

            bytes: statSync(file).size,

            sha256: await sha256(file)
        });
    }

    const revision = getGitRevision(
        definition.localPath
    );

    const snapshotChecksum = createHash("sha256")
        .update(JSON.stringify(manifest))
        .digest("hex");

    const downloaded =
        manifest.length > 0 &&
        !definition.restricted;

    const source: Source = {
        id: definition.id,
        name: definition.name,
        url: definition.url,
        doi: definition.doi,

        authors: definition.authors ?? [],
        categories: definition.categories,
        languages: definition.languages,
        formats: definition.formats,

        license: createLicense(definition),

        versions: downloaded ? [
            {
                id: `${definition.id}-${snapshotChecksum.slice(0, 16)}`,
                revision,
                checksum: snapshotChecksum
            }
        ] : [],

        derivedFrom: []
    };

    const inventory = {
        sourceId: definition.id,
        localPath: definition.localPath,
        downloaded,
        restricted: definition.restricted ?? false,
        revision,

        fileCount: manifest.length,

        totalBytes: manifest.reduce(
            (total, file) => total + file.bytes,
            0
        ),

        checksum: downloaded
            ? snapshotChecksum
            : null,

        files: manifest
    };

    return { source, inventory };
}

function loadPreviousRegistry(): Source[] {
    const path = "config/sources.json";

    if (!existsSync(path)) {
        return [];
    }

    const registry = JSON.parse(
        readFileSync(path, "utf8")
    );

    if (!Array.isArray(registry.sources)) {
        throw new Error("Invalid previous registry");
    }

    return registry.sources;
}

function mergeSourceVersions(
    current: Source,
    previous?: Source
): Source {
    if (!previous) {
        return current;
    }

    const versions = new Map(
        previous.versions.map(version => [
            version.id,
            version
        ])
    );

    for (const version of current.versions) {
        const existing = versions.get(version.id);

        if (
            existing &&
            existing.checksum !== version.checksum
        ) {
            throw new Error(
                `Version ID collision: ${version.id}`
            );
        }

        if (!existing) {
            versions.set(version.id, version);
        }
    }

    return {
        ...current,
        versions: Array.from(versions.values())
    };
}

type LicenseReviews = Record<string, SourceLicense>;

function loadLicenseReviews(): LicenseReviews {
    const path = "licensing/reviews.json";

    if (!existsSync(path)) {
        return {};
    }

    return JSON.parse(
        readFileSync(path, "utf8")
    );
}

function applyLicenseReview(
    source: Source,
    currentVersionId: string | undefined,
    reviews: LicenseReviews
): Source {
    if (!currentVersionId) {
        return source;
    }

    const review = reviews[currentVersionId];

    if (!review) {
        return source;
    }

    if (!review.reviewed) {
        throw new Error(
            `Invalid license review: ${currentVersionId}`
        );
    }

    if (review.declared !== source.license.declared) {
        throw new Error(
            `License declaration mismatch: ${currentVersionId}`
        );
    }

    return {
        ...source,
        license: review
    };
}

async function main() {

    const sources: Source[] = [];
    const inventory = [];

    const previousSources = new Map(
        loadPreviousRegistry().map(source => [
            source.id,
            source
        ])
    );

    const licenseReviews = loadLicenseReviews();

    const ids = new Set<string>();

    for (const definition of definitions) {

        if (ids.has(definition.id)) {
            throw new Error(
                `Duplicate source ID: ${definition.id}`
            );
        }

        ids.add(definition.id);
    }

    for (const definition of definitions) {
        const result = await buildSource(definition);

        const currentVersionId =
            result.source.versions[0]?.id;

        let source = mergeSourceVersions(
            result.source,
            previousSources.get(definition.id)
        );

        source = applyLicenseReview(
            source,
            currentVersionId,
            licenseReviews
        );

        sources.push(source);
        inventory.push(result.inventory);
    }

    for (const previous of previousSources.values()) {
        if (!ids.has(previous.id)) {
            throw new Error(
                `Previously registered source removed: ${previous.id}`
            );
        }
    }

    mkdirSync("config", { recursive: true });
    mkdirSync("reports", { recursive: true });

    writeFileSync(
        "config/sources.json",
        JSON.stringify({
            specificationVersion: "0.1.0",
            sources
        }, null, 2)
    );

    writeFileSync(
        "reports/source-inventory.json",
        JSON.stringify({
            generatedAt: new Date().toISOString(),
            sources: inventory
        }, null, 2)
    );

    console.table(
        inventory.map(entry => ({
            source: entry.sourceId,
            downloaded: entry.downloaded,
            files: entry.fileCount,
            MB: (
                entry.totalBytes / 1024 / 1024
            ).toFixed(2)
        }))
    );

    const totalBytes = inventory.reduce(
        (total, entry) => total + entry.totalBytes,
        0
    );

    console.log(
        `\nRegistered sources: ${sources.length}`
    );

    console.log(
        `Downloaded sources: ${
            inventory.filter(s => s.downloaded).length
        }`
    );

    console.log(
        `Total data: ${
            (totalBytes / 1024 / 1024).toFixed(2)
        } MiB`
    );

    console.log("\nRegistry generated successfully.");
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});



import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";

import type {
    LexicalDataset,
    LexicalObservation,
    LexicalCandidate,
    Concept
} from "../types/lexical.js";

import type {
    SearchOptions,
    SearchResponse,
    SearchMode,
    DictionaryResult
} from "../types/dictionary.js";

import { normalizeText } from "./normalize.js";
import { compareLezgianWords } from "./graphemes.js";

interface IndexedCandidate {
    candidate: LexicalCandidate;
    observation: LexicalObservation;
}

type SearchIndex =
    Map<string, IndexedCandidate[]>;

function normalizeGloss(text: string): string {
    return text
        .normalize("NFC")
        .toLowerCase()
        .trim()
        .replace(/\s+/gu, " ");
}

export class Dictionary {

    private readonly wordIndex: SearchIndex =
        new Map();

    private readonly glossIndex: SearchIndex =
        new Map();

    private readonly observationIndex =
        new Map<string, LexicalObservation>();

    private readonly conceptIndex =
        new Map<string, Concept>();

    private readonly conceptCandidates =
        new Map<string, IndexedCandidate[]>();

    constructor(
        private readonly dataset: LexicalDataset
    ) {
        this.buildIndexes();
    }

    static fromFile(path: string): Dictionary {

        const dataset: LexicalDataset =
            JSON.parse(
                readFileSync(path, "utf8")
            );

        return new Dictionary(dataset);
    }

    private addToIndex(
        index: SearchIndex,
        key: string,
        value: IndexedCandidate
    ): void {

        if (!index.has(key)) {
            index.set(key, []);
        }

        index.get(key)!.push(value);
    }

    private buildIndexes(): void {

        for (const concept of this.dataset.concepts) {
            this.conceptIndex.set(
                concept.id,
                concept
            );
        }

        for (const observation of
            this.dataset.observations
        ) {

            this.observationIndex.set(
                observation.id,
                observation
            );

            if (observation.status === "rejected") {
                continue;
            }

            for (const candidate of
                observation.candidates
            ) {

                if (candidate.status === "rejected") {
                    continue;
                }

                const entry: IndexedCandidate = {
                    candidate,
                    observation
                };

                this.addToIndex(
                    this.wordIndex,
                    candidate.form.searchKey,
                    entry
                );

                for (const gloss of
                    observation.glosses
                ) {

                    this.addToIndex(
                        this.glossIndex,
                        normalizeGloss(gloss.text),
                        entry
                    );
                }

                if (observation.conceptId) {

                    this.addToIndex(
                        this.conceptCandidates,
                        observation.conceptId,
                        entry
                    );
                }
            }
        }
    }

    private toResult(
        entry: IndexedCandidate,
        match: SearchMode
    ): DictionaryResult {

        const {
            candidate,
            observation
        } = entry;

        return {
            candidateId: candidate.id,
            observationId: observation.id,

            word: candidate.form.normalized,
            original: candidate.form.original,
            searchKey: candidate.form.searchKey,

            language: observation.language,

            glosses: observation.glosses,

            conceptId: observation.conceptId,

            partOfSpeech: observation.partOfSpeech,

            status: candidate.status,

            provenance: observation.provenance,

            match
        };
    }

    search(
        options: SearchOptions
    ): SearchResponse {

        const started = performance.now();

        const {
            query,
            languageId = "lez",
            varietyId,
            mode = "exact",
            field = "word",
            verifiedOnly = false,
            limit = 50,
            offset = 0
        } = options;

        if (!Number.isInteger(limit) ||
            limit < 1 || limit > 200
        ) {
            throw new RangeError(
                "Limit must be between 1 and 200"
            );
        }

        if (!Number.isInteger(offset) || offset < 0) {
            throw new RangeError(
                "Offset must be a non-negative integer"
            );
        }

        const index = field === "word"
            ? this.wordIndex
            : this.glossIndex;

        const key = field === "word"
            ? normalizeText(
                query,
                {
                    languageId,
                    script: "Cyrl"
                },
                { repairPalochka: true }
            ).searchKey
            : normalizeGloss(query);

        const matches: IndexedCandidate[] = [];

        if (key) {

            if (mode === "exact") {

                matches.push(
                    ...(index.get(key) ?? [])
                );

            } else {

                for (const [indexedKey, entries] of index) {

                    const matched = mode === "prefix"
                        ? indexedKey.startsWith(key)
                        : indexedKey.includes(key);

                    if (matched) {
                        matches.push(...entries);
                    }
                }
            }
        }

        const seen = new Set<string>();

        const filtered = matches.filter(entry => {

            const { observation, candidate } = entry;

            if (
                observation.language.languageId !==
                languageId
            ) {
                return false;
            }

            if (varietyId) {

                const actual =
                    observation.language.varietyId
                    ?? "unspecified";

                if (actual !== varietyId) {
                    return false;
                }
            }

            if (
                verifiedOnly &&
                candidate.status !== "verified"
            ) {
                return false;
            }

            if (seen.has(candidate.id)) {
                return false;
            }

            seen.add(candidate.id);

            return true;
        });

        const results = filtered
            .map(entry => this.toResult(entry, mode))
            .sort((a, b) => {

                // Prioritize exact written matches.
                if (field === "word") {

                    const rankA =
                        a.searchKey === key ? 0 : 1;

                    const rankB =
                        b.searchKey === key ? 0 : 1;

                    if (rankA !== rankB) {
                        return rankA - rankB;
                    }
                }

                return compareLezgianWords(
                    a.word,
                    b.word
                ) || a.candidateId.localeCompare(
                    b.candidateId
                );
            });

        return {
            query,

            results: results.slice(
                offset,
                offset + limit
            ),

            meta: {
                total: results.length,
                limit,
                offset,

                elapsedMs:
                    performance.now() - started
            }
        };
    }

    getObservation(
        id: string
    ): LexicalObservation | undefined {

        return this.observationIndex.get(id);
    }

    getConcept(
        id: string
    ): Concept | undefined {

        return this.conceptIndex.get(id);
    }

    getConceptWords(
        id: string
    ): DictionaryResult[] {

        return (
            this.conceptCandidates.get(id) ?? []
        ).map(entry =>
            this.toResult(entry, "exact")
        );
    }

    getStats() {

        return {
            observations:
                this.dataset.observations.length,

            candidates:
                this.dataset.observations.reduce(
                    (sum, observation) =>
                        sum + observation.candidates.length,
                    0
                ),

            concepts:
                this.conceptIndex.size,

            indexedWords:
                this.wordIndex.size,

            indexedGlosses:
                this.glossIndex.size
        };
    }
}


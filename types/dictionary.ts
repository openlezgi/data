
import type {
    LanguageReference
} from "./language.js";

import type {
    Provenance
} from "./source.js";

import type {
    Gloss,
    PartOfSpeech,
    ReviewStatus
} from "./lexical.js";

export type SearchMode =
    | "exact"
    | "prefix"
    | "contains";

export interface SearchOptions {
    query: string;

    languageId?: string;
    varietyId?: string;

    mode?: SearchMode;

    field?: "word" | "gloss";

    verifiedOnly?: boolean;

    limit?: number;
    offset?: number;
}

export interface DictionaryResult {
    candidateId: string;
    observationId: string;

    word: string;
    original: string;
    searchKey: string;

    language: LanguageReference;

    glosses: Gloss[];

    conceptId?: string;
    partOfSpeech?: PartOfSpeech;

    status: ReviewStatus;

    provenance: Provenance[];

    match: SearchMode;
}

export interface SearchResponse {
    query: string;

    results: DictionaryResult[];

    meta: {
        total: number;
        limit: number;
        offset: number;
        elapsedMs: number;
    };
}


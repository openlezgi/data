
import type {
    LanguageReference
} from "./language.js";

import type {
    Provenance
} from "./source.js";

export interface Grapheme {
    id: string;
    text: string;

    category:
        | "vowel"
        | "consonant"
        | "modifier"
        | "other";

    provenance: Provenance[];
}

export interface Orthography {
    id: string;
    language: LanguageReference;

    name: string;
    graphemes: Grapheme[];

    provenance: Provenance[];
}

export interface NormalizationChange {
    ruleId: string;
    original: string;
    replacement: string;
}

export interface NormalizedText {
    original: string;
    normalized: string;
    searchKey: string;

    language: LanguageReference;

    normalizationVersion: string;
    changes: NormalizationChange[];
}

export interface PhoneticTranscription {
    text: string;

    notation:
        | "IPA"
        | "source-specific"
        | "other";

    level:
        | "phonemic"
        | "phonetic"
        | "unspecified";

    language: LanguageReference;

    provenance: Provenance[];
}


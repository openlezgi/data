
import type {
    LanguageReference
} from "./language.js";

import type {
    Provenance
} from "./source.js";

import type {
    NormalizedText,
    PhoneticTranscription
} from "./orthography.js";

export type PartOfSpeech =
    | "NOUN"
    | "VERB"
    | "ADJ"
    | "ADV"
    | "PRON"
    | "DET"
    | "NUM"
    | "ADP"
    | "AUX"
    | "CCONJ"
    | "SCONJ"
    | "PART"
    | "INTJ"
    | "PROPN"
    | "SYM"
    | "PUNCT"
    | "X";

export type ReviewStatus =
    | "unreviewed"
    | "verified"
    | "disputed"
    | "rejected";

export interface Concept {
    id: string;

    name: string;

    identifiers: {
        concepticon?: string;
    };

    description?: string;

    provenance: Provenance[];
}

export interface Gloss {
    text: string;
    languageId: string;
}

export interface LexicalCandidate {
    id: string;

    form: NormalizedText;

    status: ReviewStatus;
}

export interface SourceRepresentation {
    text: string;

    kind:
        | "processed-form"
        | "transcription"
        | "alternative"
        | "segmentation";

    notation?: string;
    segments?: string[];
}

export interface LexicalObservation {
    id: string;

    language: LanguageReference;

    originalValue: string;

    candidates: LexicalCandidate[];

    representations: SourceRepresentation[];

    glosses: Gloss[];

    conceptId?: string;

    partOfSpeech?: PartOfSpeech;

    sourcePartOfSpeech?: string;

    status: ReviewStatus;

    provenance: Provenance[];

    raw: Record<string, unknown>;
}

export interface LexicalForm {
    id: string;
    lexemeId: string;

    language: LanguageReference;

    text: NormalizedText;

    kind:
        | "lemma"
        | "inflected"
        | "variant"
        | "alternative";

    features: Record<string, string>;

    pronunciations: PhoneticTranscription[];

    observationIds: string[];

    provenance: Provenance[];
}

export interface Lexeme {
    id: string;

    language: LanguageReference;

    lemmaFormId: string;

    partOfSpeech?: PartOfSpeech;

    formIds: string[];
    senseIds: string[];

    observationIds: string[];

    status: ReviewStatus;

    provenance: Provenance[];
}

export interface Sense {
    id: string;
    lexemeId: string;

    conceptIds: string[];

    glosses: Gloss[];
    definitions: Gloss[];

    observationIds: string[];

    status: ReviewStatus;

    provenance: Provenance[];
}

export interface Translation {
    id: string;

    sourceSenseId: string;
    targetSenseId: string;

    relation:
        | "exact"
        | "approximate"
        | "contextual";

    status: ReviewStatus;

    provenance: Provenance[];
}

export interface LexicalDataset {
    specificationVersion: string;

    observations: LexicalObservation[];

    concepts: Concept[];
}


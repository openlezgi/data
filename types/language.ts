
import type { Provenance } from "./source.js";

export type LanguageId = string;
export type VarietyId = string;
export type ScriptCode = string;

export interface Language {
    id: LanguageId;

    name: string;
    nativeName?: string;

    identifiers: {
        iso6391?: string;
        iso6393: string;
        glottocode?: string;
    };

    scripts: ScriptCode[];
    primaryScript: ScriptCode;

    provenance: Provenance[];
}

export type VarietyKind =
    | "dialect"
    | "subdialect"
    | "standard"
    | "regional"
    | "unspecified";

export interface LanguageVariety {
    id: VarietyId;

    languageId: LanguageId;
    parentVarietyId?: VarietyId;

    name: string;
    nativeName?: string;

    kind: VarietyKind;

    identifiers: {
        glottocode?: string;
    };

    alternativeNames: string[];

    provenance: Provenance[];
}

export interface LanguageReference {
    languageId: LanguageId;
    varietyId?: VarietyId;
    script?: ScriptCode;
}

export interface LanguageRegistry {
    specificationVersion: string;

    languages: Language[];
    varieties: LanguageVariety[];
}


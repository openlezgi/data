
export type SourceCategory =
    | "lexicon"
    | "grammar"
    | "morphology"
    | "phonology"
    | "parallel-corpus"
    | "monolingual-corpus"
    | "annotated-corpus"
    | "dialect"
    | "speech"
    | "literature"
    | "research";

export type Permission =
    | "allowed"
    | "conditional"
    | "prohibited"
    | "unknown";

export interface Contributor {
    name: string;
    role?: string;
    orcid?: string;
}

export interface SourceLicense {
    declared: string | null;
    reviewed: boolean;

    permissions: {
        research: Permission;
        redistribution: Permission;
        modification: Permission;
        commercialUse: Permission;
        modelTraining: Permission;
    };

    attributionRequired: boolean | null;
    shareAlike: boolean | null;

    evidence: string[];
    notes: string[];
}

export interface SourceVersion {
    id: string;
    version?: string;
    revision?: string;
    doi?: string;
    retrievedAt?: string;
    checksum?: string;
    localPath?: string;
}

export interface Source {
    id: string;
    name: string;
    description?: string;

    url: string;
    doi?: string;

    authors: Contributor[];
    categories: SourceCategory[];
    languages: string[];
    formats: string[];

    license: SourceLicense;
    versions: SourceVersion[];

    derivedFrom: string[];
}

export interface Provenance {
    sourceId: string;
    sourceVersionId: string;

    originalRecordId?: string;
    locator?: string;

    derivedFrom?: string[];
}


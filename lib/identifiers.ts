
import { createHash } from "node:crypto";

export function stableId(
    prefix: string,
    ...components: string[]
): string {

    const hash = createHash("sha256")
        .update(JSON.stringify(components))
        .digest("hex");

    return `${prefix}-${hash.slice(0, 32)}`;
}

export function observationId(
    sourceId: string,
    sourceVersionId: string,
    originalRecordId: string
): string {

    return stableId(
        "obs",
        sourceId,
        sourceVersionId,
        originalRecordId
    );
}

export function candidateId(
    observation: string,
    index: number
): string {

    return stableId(
        "candidate",
        observation,
        index.toString()
    );
}

export function conceptId(
    concepticonId: string
): string {

    if (!/^[1-9][0-9]*$/.test(concepticonId)) {
        throw new Error(
            `Invalid Concepticon ID: ${concepticonId}`
        );
    }

    return `concepticon-${concepticonId}`;
}


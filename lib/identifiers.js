import { createHash } from "node:crypto";
export function stableId(prefix, ...components) {
    const hash = createHash("sha256")
        .update(JSON.stringify(components))
        .digest("hex");
    return `${prefix}-${hash.slice(0, 32)}`;
}
export function observationId(sourceId, sourceVersionId, originalRecordId) {
    return stableId("obs", sourceId, sourceVersionId, originalRecordId);
}
export function candidateId(observation, index) {
    return stableId("candidate", observation, index.toString());
}
export function conceptId(concepticonId) {
    if (!/^[1-9][0-9]*$/.test(concepticonId)) {
        throw new Error(`Invalid Concepticon ID: ${concepticonId}`);
    }
    return `concepticon-${concepticonId}`;
}


import assert from "node:assert/strict";
import { test } from "node:test";

import {
    stableId,
    observationId,
    candidateId,
    conceptId
} from "../lib/identifiers";

test("Stable deterministic identifiers", () => {
    assert.equal(
        stableId("test", "a", "b"),
        stableId("test", "a", "b")
    );
});

test("Different records have different IDs", () => {
    assert.notEqual(
        observationId("ids", "v1", "100"),
        observationId("ids", "v1", "101")
    );
});

test("Source versions remain distinguishable", () => {
    assert.notEqual(
        observationId("ids", "v1", "100"),
        observationId("ids", "v2", "100")
    );
});

test("Candidate identifiers are distinct", () => {
    assert.notEqual(
        candidateId("obs-example", 0),
        candidateId("obs-example", 1)
    );
});

test("Concepticon identifier", () => {
    assert.equal(
        conceptId("965"),
        "concepticon-965"
    );
});

test("Reject malformed Concepticon identifiers", () => {
    assert.throws(() => conceptId("abc"));
});


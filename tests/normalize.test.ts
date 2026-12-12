
import assert from "node:assert/strict";
import { test } from "node:test";

import { normalizeText } from "../lib/normalize";

const lez = {
    languageId: "lez",
    script: "Cyrl"
};

const en = {
    languageId: "en",
    script: "Latn"
};

const repair = {
    repairPalochka: true
};

test("Canonical palochka", () => {

    assert.equal(
        normalizeText("чӏал", lez).normalized,
        "чӀал"
    );
});

test("Contextual palochka repair", () => {
    for (const substitute of ["I", "l", "1", "|", "І", "і"]) {
        assert.equal(
            normalizeText(
                `ч${substitute}ал`,
                lez,
                repair
            ).normalized,
            "чӀал"
        );
    }
});

test("Search key is case-insensitive", () => {

    assert.equal(
        normalizeText("ЧӀАЛ", lez).searchKey,
        "чӏал"
    );
});

test("Preserve original spelling", () => {

    const result = normalizeText(
        "ч1ал", lez, repair
    );

    assert.equal(result.original, "ч1ал");
    assert.equal(result.normalized, "чӀал");
    assert.ok(result.changes.length > 0);
});

test("Repair disabled by default", () => {

    assert.equal(
        normalizeText("ч1ал", lez).normalized,
        "ч1ал"
    );
});

test("Do not modify numbers", () => {

    assert.equal(
        normalizeText("2026", lez, repair).normalized,
        "2026"
    );
});

test("Do not repair English", () => {

    assert.equal(
        normalizeText("Hello I", en, repair).normalized,
        "Hello I"
    );
});

test("Preserve mixed-script identifiers", () => {

    assert.equal(
        normalizeText("к1Test", lez, repair).normalized,
        "к1Test"
    );
});

test("Normalize decomposed Unicode", () => {

    assert.equal(
        normalizeText("\u0438\u0306", lez).normalized,
        "й"
    );
});

test("Normalization is idempotent", () => {

    const first = normalizeText(
        " Ч1ал ", lez, repair
    );

    const second = normalizeText(
        first.normalized, lez, repair
    );

    assert.equal(
        first.normalized,
        second.normalized
    );
});

test("Normalize IDS palochka representation", () => {
    assert.equal(
        normalizeText("кІунтІ", lez, repair).normalized,
        "кӀунтӀ"
    );
});

test("Preserve Cyrillic I in other languages", () => {
    assert.equal(
        normalizeText(
            "Україна Іван",
            {
                languageId: "uk",
                script: "Cyrl"
            },
            repair
        ).normalized,
        "Україна Іван"
    );
});
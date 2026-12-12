
import assert from "node:assert/strict";
import { test } from "node:test";

import { Dictionary } from "../lib/dictionary";

const dictionary = Dictionary.fromFile(
    "normalized/lexical/dataset.json"
);

test("Dictionary loads successfully", () => {
    const stats = dictionary.getStats();

    assert.equal(stats.observations, 5726);
    assert.equal(stats.candidates, 7502);
    assert.equal(stats.concepts, 1734);
    assert.equal(stats.indexedWords, 3063);
});

test("Exact word search", () => {

    const response = dictionary.search({
        query: "вил"
    });

    assert.ok(response.meta.total > 0);

    assert.ok(response.results.every(
        result => result.searchKey === "вил"
    ));
});

test("Case insensitive search", () => {

    const a = dictionary.search({
        query: "вил"
    });

    const b = dictionary.search({
        query: "ВИЛ"
    });

    assert.deepEqual(a.results, b.results);
});

test("English gloss search", () => {

    const response = dictionary.search({
        query: "world",
        field: "gloss"
    });

    assert.ok(response.meta.total > 0);
});

test("Dialect filtering", () => {

    const response = dictionary.search({
        query: "world",
        field: "gloss",
        varietyId: "lez-mikrakh"
    });

    assert.ok(response.meta.total > 0);

    assert.ok(response.results.every(
        result =>
            result.language.varietyId ===
            "lez-mikrakh"
    ));
});

test("Prefix search", () => {

    const response = dictionary.search({
        query: "кь",
        mode: "prefix"
    });

    assert.ok(response.meta.total > 0);

    assert.ok(response.results.every(
        result =>
            result.searchKey.startsWith("кь")
    ));
});

test("Empty search returns no results", () => {

    const response = dictionary.search({
        query: "",
        mode: "contains"
    });

    assert.equal(response.meta.total, 0);
});

test("Pagination", () => {

    const first = dictionary.search({
        query: "к",
        mode: "prefix",
        limit: 5
    });

    const second = dictionary.search({
        query: "к",
        mode: "prefix",
        limit: 5,
        offset: 5
    });

    assert.equal(first.results.length, 5);
    assert.equal(second.results.length, 5);

    const ids = new Set(
        first.results.map(r => r.candidateId)
    );

    assert.ok(second.results.every(
        r => !ids.has(r.candidateId)
    ));
});

test("Concept lookup", () => {

    const concept = dictionary.getConcept(
        "concepticon-1248"
    );

    assert.equal(concept?.name, "EYE");

    assert.ok(
        dictionary.getConceptWords(
            "concepticon-1248"
        ).length > 0
    );
});

test("Verified-only search", () => {

    const response = dictionary.search({
        query: "вил",
        verifiedOnly: true
    });

    assert.equal(response.meta.total, 0);
});

test("Equivalent palochka queries", () => {

    const words = [
        "чIал",
        "чӀал",
        "ч1ал",
        "чІал"
    ];

    const expected = dictionary.search({
        query: words[0],
        mode: "prefix"
    }).results;

    for (const word of words.slice(1)) {

        assert.deepEqual(
            dictionary.search({
                query: word,
                mode: "prefix"
            }).results,
            expected
        );
    }
});


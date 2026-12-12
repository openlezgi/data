
import assert from "node:assert/strict";
import { test } from "node:test";

import {
    splitLexicalAlternatives
} from "../lib/lexical";

test("Single lexical form", () => {

    assert.deepEqual(
        splitLexicalAlternatives("вил"),
        ["вил"]
    );
});

test("Comma-separated alternatives", () => {

    assert.deepEqual(
        splitLexicalAlternatives("чил, уьлкве"),
        ["чил", "уьлкве"]
    );
});

test("Preserve parenthetical alternatives", () => {

    assert.deepEqual(
        splitLexicalAlternatives("а (б, в), г"),
        ["а (б, в)", "г"]
    );
});

test("Preserve optional endings", () => {

    assert.deepEqual(
        splitLexicalAlternatives("кӀеп(ер)"),
        ["кӀеп(ер)"]
    );
});

test("Preserve multiword expressions", () => {

    assert.deepEqual(
        splitLexicalAlternatives(
            "тик чарх, тик кьвал"
        ),
        ["тик чарх", "тик кьвал"]
    );
});

test("Ignore empty alternatives", () => {

    assert.deepEqual(
        splitLexicalAlternatives("а, , б,"),
        ["а", "б"]
    );
});


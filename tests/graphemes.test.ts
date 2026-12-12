
import assert from "node:assert/strict";
import { test } from "node:test";

import {
    tokenizeGraphemes,
    countGraphemes,
    isGrapheme,
    unknownGraphemes,
    compareLezgianWords
} from "../lib/graphemes";

test("Single-character letters", () => {
    assert.equal(countGraphemes("вил"), 3);
});

test("Multi-character letters", () => {

    for (const letter of [
        "гъ", "гь", "къ", "кь",
        "кӀ", "пӀ", "тӀ", "уь",
        "хъ", "хь", "цӀ", "чӀ"
    ]) {
        assert.equal(
            countGraphemes(letter),
            1
        );
    }
});

test("Tokenize a Lezgian word", () => {

    const tokens = tokenizeGraphemes("кьвал");

    assert.deepEqual(
        tokens.map(token => token.text),
        ["кь", "в", "а", "л"]
    );
});

test("Case insensitive graphemes", () => {
    assert.equal(countGraphemes("ЧӀАЛ"), 3);
});

test("Lowercase palochka", () => {
    assert.equal(countGraphemes("чӏал"), 3);
});

test("Recognize valid graphemes", () => {
    assert.equal(isGrapheme("Гь"), true);
    assert.equal(isGrapheme("уь"), true);
    assert.equal(isGrapheme("аб"), false);
});

test("Preserve unknown characters", () => {

    const unknown = unknownGraphemes("вилA");

    assert.equal(unknown.length, 1);
    assert.equal(unknown[0].text, "a");
});

test("Exclude whitespace from grapheme count", () => {

    assert.equal(
        countGraphemes("вил вил"),
        6
    );
});

test("Lezgian alphabetical sorting", () => {

    const words = [
        "кьвал",
        "къван",
        "кӀвал",
        "вил",
        "чил"
    ];

    assert.deepEqual(
        words.sort(compareLezgianWords),
        [
            "вил",
            "къван",
            "кьвал",
            "кӀвал",
            "чил"
        ]
    );
});

test("Shorter words precede extensions", () => {
    assert.ok(compareLezgianWords("чил", "чилар") < 0);
});

test("Alphabetical comparison is case insensitive", () => {
    assert.equal(compareLezgianWords("ВИЛ", "вил"), 0);
});


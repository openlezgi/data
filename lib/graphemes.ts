
import { readFileSync } from "node:fs";
import { normalizeText } from "./normalize.js";

interface Alphabet {
    letters: string[];
    vowels: string[];
    multiCharacterLetters: string[];
}

const alphabet: Alphabet = JSON.parse(
    readFileSync(
        new URL(
            "../config/orthographies/lez-cyrl.json",
            import.meta.url
        ),
        "utf8"
    )
);

const language = {
    languageId: "lez",
    script: "Cyrl"
};

const letters = [...alphabet.letters].sort(
    (a, b) => b.length - a.length
);

const letterSet = new Set(alphabet.letters);

export interface GraphemeToken {
    text: string;
    type: "letter" | "separator" | "unknown";
    offset: number;
}

export function tokenizeGraphemes(
    text: string
): GraphemeToken[] {

    const normalized = normalizeText(
        text,
        language,
        {
            trimWhitespace: false,
            repairPalochka: false
        }
    ).normalized
        .toLowerCase()
        .replace(/\u04CF/g, "\u04C0");

    const tokens: GraphemeToken[] = [];

    let offset = 0;

    while (offset < normalized.length) {

        const match = letters.find(letter =>
            normalized.startsWith(letter, offset)
        );

        if (match) {

            tokens.push({
                text: match,
                type: "letter",
                offset
            });

            offset += match.length;

            continue;
        }

        const character = String.fromCodePoint(
            normalized.codePointAt(offset)!
        );

        tokens.push({
            text: character,

            type: /[\s\p{P}]/u.test(character)
                ? "separator"
                : "unknown",

            offset
        });

        offset += character.length;
    }

    return tokens;
}

export function countGraphemes(
    text: string
): number {

    return tokenizeGraphemes(text)
        .filter(token => token.type === "letter")
        .length;
}

export function isGrapheme(
    text: string
): boolean {

    const normalized = normalizeText(
        text,
        language
    ).normalized
        .toLowerCase()
        .replace(/\u04CF/g, "\u04C0");

    return letterSet.has(normalized);
}

export function unknownGraphemes(
    text: string
): GraphemeToken[] {

    return tokenizeGraphemes(text)
        .filter(token => token.type === "unknown");
}

const alphabetOrder = new Map(
    alphabet.letters.map(
        (letter, index) => [letter, index]
    )
);

export function compareLezgianWords(
    a: string,
    b: string
): number {

    const tokensA = tokenizeGraphemes(a);
    const tokensB = tokenizeGraphemes(b);

    const length = Math.min(
        tokensA.length,
        tokensB.length
    );

    for (let i = 0; i < length; i++) {

        const left = tokensA[i].text;
        const right = tokensB[i].text;

        const rankA =
            alphabetOrder.get(left) ?? Infinity;

        const rankB =
            alphabetOrder.get(right) ?? Infinity;

        if (rankA !== rankB) {
            return rankA < rankB ? -1 : 1;
        }

        if (left !== right) {
            return left < right ? -1 : 1;
        }
    }

    return tokensA.length - tokensB.length;
}

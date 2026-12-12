
import type {
    LanguageReference
} from "../types/language.js";

import type {
    NormalizedText,
    NormalizationChange
} from "../types/orthography.js";

export const NORMALIZATION_VERSION = "0.2.0";

export interface NormalizationOptions {
    repairPalochka?: boolean;
    trimWhitespace?: boolean;
}

export function normalizeText(
    text: string,
    language: LanguageReference,
    options: NormalizationOptions = {}
): NormalizedText {

    const changes: NormalizationChange[] = [];

    let normalized = text;

    function apply(
        ruleId: string,
        transform: (value: string) => string
    ) {
        const result = transform(normalized);

        if (result !== normalized) {
            changes.push({
                ruleId,
                original: normalized,
                replacement: result
            });
        }

        normalized = result;
    }

    // Standard Unicode normalization.

    apply("unicode-nfc", value =>
        value.normalize("NFC")
    );

    // Lezgian-specific normalization.

    if (
        language.languageId === "lez" &&
        language.script === "Cyrl"
    ) {

        // Canonical palochka representation.

        apply("palochka-canonical", value =>
            value.replace(/\u04CF/g, "\u04C0")
        );

        // Optional repair of ambiguous substitutes.
        // Only inside otherwise Cyrillic words.

        if (options.repairPalochka) {

            apply("palochka-contextual-repair", value =>
                value.replace(
                    /(?<![\p{L}\p{M}\p{N}])[\p{L}\p{M}\p{N}|]+(?![\p{L}\p{M}\p{N}])/gu,
                    token => {

                        if (
                            !/^[\p{Script=Cyrillic}\p{M}Il1|]+$/u
                                .test(token)
                        ) {
                            return token;
                        }

                        return token.replace(
                            /(?<=[гкптхцчГКПТХЦЧ])[Il1|Іі]/gu,
                            "\u04C0"
                        );
                    }
                )
            );
        }
    }

    if (options.trimWhitespace ?? true) {

        apply("whitespace-trim", value =>
            value.trim()
        );
    }

    let searchKey = normalized
        .toLowerCase()
        .normalize("NFC");

    if (
        language.languageId === "lez" &&
        language.script === "Cyrl"
    ) {
        searchKey = searchKey.replace(
            /\u04C0/g,
            "\u04CF"
        );
    }

    return {
        original: text,
        normalized,
        searchKey,

        language,

        normalizationVersion:
            NORMALIZATION_VERSION,

        changes
    };
}


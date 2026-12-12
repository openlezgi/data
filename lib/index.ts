export { Dictionary } from "./dictionary.js";

export {
    normalizeText,
    NORMALIZATION_VERSION
} from "./normalize.js";

export {
    tokenizeGraphemes,
    countGraphemes,
    isGrapheme,
    unknownGraphemes,
    compareLezgianWords
} from "./graphemes.js";

export {
    splitLexicalAlternatives
} from "./lexical.js";

export type * from "../types/dictionary.js";
export type * from "../types/lexical.js";
export type * from "../types/language.js";
export type * from "../types/orthography.js";
export type * from "../types/source.js";

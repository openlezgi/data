export function splitLexicalAlternatives(
    text: string
): string[] {

    const alternatives: string[] = [];

    let current = "";
    let depth = 0;

    for (const character of text) {

        if (character === "(") {
            depth++;
        }

        if (character === ")") {
            depth = Math.max(0, depth - 1);
        }

        if (character === "," && depth === 0) {

            if (current.trim()) {
                alternatives.push(current.trim());
            }

            current = "";

        } else {
            current += character;
        }
    }

    if (current.trim()) {
        alternatives.push(current.trim());
    }

    return alternatives;
}

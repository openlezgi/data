# OpenLezgi Data Specification

## 04 — Lexical Architecture

Version: 0.1.0  
Status: Draft

### Lexical Observations

A lexical observation represents information documented by an individual linguistic source.

Observations must preserve their original content, source identifiers, source versions, and provenance.

Imported observations must not automatically be considered verified dictionary entries.

### Lexical Candidates

A source observation may contain multiple lexical candidates.

Candidate extraction must preserve the original observation and document its derived normalized representations.

### Lexemes

A lexeme represents an abstract lexical unit.

A lexeme may possess multiple written forms, pronunciations, and senses.

Identical written forms must not automatically be treated as identical lexemes.

### Lexical Forms

Lexical forms must distinguish original spelling, normalized spelling, and search representations.

Forms may represent lemmas, inflections, variants, and alternative spellings.

### Senses and Concepts

A sense represents an individual meaning associated with a lexeme.

A concept represents a semantic category that may be shared across languages.

Concepticon identifiers must be preserved when available.

Shared concept identifiers must not automatically establish synonymy or exact translation equivalence.

### Translations

Translations must be represented as relationships between lexical senses.

Translation relationships may express exact, approximate, or contextual equivalence.

Translation claims must preserve supporting evidence and review status.

### Pronunciation

Pronunciations must remain independent of orthographic forms and preserve their original notation.

Unverified source transcriptions must not automatically be classified as IPA.

### Verification

Lexical records must support unreviewed, verified, disputed, and rejected states.

Automated normalization and structural validation do not constitute linguistic verification.

### Licensing

Every imported observation must retain its source provenance.

Redistribution must respect the applicable source licenses and documented permission reviews.

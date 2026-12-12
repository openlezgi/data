# OpenLezgi Data Specification

## 02 — Languages and Linguistic Varieties

Version: 0.1.0  
Status: Draft

### Purpose

This specification defines the representation of languages, linguistic varieties, dialects, and script references within OpenLezgi.

### Language Identification

Every language must have a stable internal identifier.

Standardized external identifiers, including ISO 639 language codes and Glottocodes, must be retained where available.

Internal identifiers must remain stable independently of changes to names or external classifications.

### Linguistic Varieties

A language may contain multiple linguistic varieties, including dialects, subdialects, regional varieties, and standardized forms.

Each variety must have a unique internal identifier and reference its associated language.

A variety may reference a parent variety when supported by linguistic evidence.

External dialect classifications must not be treated as exhaustive.

### Writing Systems

Writing systems must be represented independently of languages and linguistic varieties.

Scripts should be identified using ISO 15924 codes.

A language may support multiple scripts and may designate a primary script.

Script support does not imply that every script represents an officially standardized orthography.

### Unknown Information

An unspecified dialect must not be automatically classified as the standard variety.

Unknown identifiers and relationships must not be fabricated.

### Provenance

Imported linguistic classifications must preserve references to their original sources and source versions.

Project-defined categories must remain distinguishable from externally documented classifications.

### Language References

Linguistic records must identify their associated language.

A linguistic record may additionally identify its variety and script when this information is known.

### Extensibility

The language registry must support additional languages, regional varieties, historical forms, and external classifications without requiring destructive changes to existing identifiers.

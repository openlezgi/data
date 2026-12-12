# OpenLezgi Data Specification

## 01 — Sources and Provenance

Version: 0.1.0  
Status: Draft

### Purpose

The source registry establishes a standardized mechanism for identifying, documenting, versioning, and referencing the linguistic resources used by OpenLezgi.

### Principles

1. Every imported linguistic assertion must reference its original source.
2. Source identifiers must be unique, stable, and independent of storage locations.
3. Original data must be preserved without destructive modification.
4. Imported observations must remain distinguishable from independently verified OpenLezgi data.
5. Conflicting linguistic observations must be preserved until they can be appropriately evaluated.
6. All applicable licenses, permissions, attribution requirements, and restrictions must be documented.
7. Unknown permissions must not be interpreted as authorization.
8. Processing operations must be reproducible whenever the original resources remain available.

### Source Identification

Every source is assigned a permanent internal identifier. External identifiers, including DOIs, repository identifiers, and academic references, are retained where available.

### Versioning

A source may have multiple versions. Each version represents a specific release, repository revision, or independently identified snapshot of the original resource.

Existing source versions must not be silently overwritten.

### Provenance

Every imported linguistic observation must reference a source version and, where available, its original record identifier or location.

Derived observations must retain references to the information from which they were produced.

### Licensing

Declared licenses and independently reviewed permissions must be represented separately.

Redistribution, modification, commercial use, and machine learning usage must be evaluated according to applicable licenses, underlying source rights, privacy requirements, and consent conditions.

### Storage Independence

The source registry specification is independent of any database engine, programming language, serialization format, or application interface.

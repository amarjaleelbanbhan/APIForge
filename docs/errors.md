Here's the **complete list of all 45 diagnostic codes** in English, organized by category:

---

## 1. LEX (Lexical) Errors — 4 total
*These come from the lexer, when it reads the raw text.*

| Code | Error | Example Trigger |
|---|---|---|
| LEX001 | Invalid character | A character the language doesn't recognize, e.g. a stray `@` or `#` |
| LEX002 | Unterminated string | A text value opened with `"` but never closed |
| LEX003 | Invalid number format | A malformed number, e.g. `12.34.56` |
| LEX004 | Unexpected end of file | The file ends abruptly in the middle of a token |

---

## 2. PAR (Parser/Syntax) Errors — 7 total
*These come from the parser, when tokens don't match the grammar.*

| Code | Error | Example Trigger |
|---|---|---|
| PAR001 | Unexpected token | A token appears where the grammar doesn't allow it |
| PAR002 | Missing closing brace | A `{` is opened but never closed with `}` |
| PAR003 | Missing required keyword | e.g. an endpoint without `METHOD` |
| PAR004 | Invalid field declaration | A `FIELD` statement that doesn't follow the correct pattern |
| PAR005 | Missing semicolon/separator | Where a separator is expected but absent |
| PAR006 | Invalid API declaration | The top-level `API` statement is malformed |
| PAR007 | Unexpected end of input | Parser expected more tokens but the file ended |

---

## 3. SEM (Semantic) Errors — 26 total
*These come from the semantic analyzer, when meaning is logically wrong.*

| Code | Error | Example Trigger |
|---|---|---|
| SEM001 | Duplicate endpoint name | Two endpoints declared with the same name |
| SEM002 | Undeclared path parameter | Path has `{bookId}` but no matching `PARAM bookId` declared |
| SEM003 | Constraint on incompatible type | e.g. `EMAIL` applied to an `INTEGER` field |
| SEM004 | Invalid range | `RANGE` minimum is greater than maximum |
| SEM005 | Duplicate field name | Two fields with the same name in one object |
| SEM006 | Undefined model reference | A field references a `MODEL` that was never declared |
| SEM007 | Invalid HTTP method | Method is not one of GET/POST/PUT/PATCH/DELETE/HEAD/OPTIONS |
| SEM008 | Invalid status code | Response status code isn't a valid HTTP status code |
| SEM009 | Duplicate model name | Two models declared with the same name |
| SEM010 | Invalid constraint combination | Two constraints that contradict each other on the same field |
| SEM011 | Missing required path segment | A declared `PARAM` doesn't appear in the path |
| SEM012 | Undefined type reference | A type name used that was never defined |
| SEM013 | Invalid array item type | `ARRAY OF` references an invalid or undefined type |
| SEM014 | Invalid enum values | `ENUM` list is empty or contains duplicate values |
| SEM015 | Invalid min/max length | `MIN_LENGTH` greater than `MAX_LENGTH` |
| SEM016 | Invalid min/max items | `MIN_ITEMS` greater than `MAX_ITEMS` |
| SEM017 | Negative length/range value | A negative number used where only positive values make sense |
| SEM018 | Duplicate API declaration | More than one `API` block in a single file |
| SEM019 | Invalid version format | `VERSION` string doesn't follow expected format |
| SEM020 | Field required conflict | A field marked both `REQUIRED` and `OPTIONAL` |
| SEM021 | Invalid object nesting | An `OBJECT` definition malformed internally |
| SEM022 | Circular model reference | A model indirectly references itself (recursive model) |
| SEM023 | Missing endpoint body | An `ENDPOINT` block declared with no content |
| SEM024 | Invalid description format | `DESCRIPTION` value isn't a valid string |
| SEM025 | Conflicting response codes | Same status code declared more than once for one endpoint |
| SEM026 | Reserved keyword used as name | A field, model, or endpoint uses a reserved language keyword as its name |

---

## 4. SEM Warnings — 6 total
*Less severe; shown to the user but do not block compilation.*

| Code | Warning | Example Trigger |
|---|---|---|
| WARN001 | Missing description | A field or endpoint has no `DESCRIPTION`, which is good practice but not required |
| WARN002 | Unused model | A `MODEL` is declared but never referenced anywhere |
| WARN003 | Very permissive constraint | A `RANGE` or `MAX_LENGTH` set unusually wide (e.g. essentially unlimited) |
| WARN004 | Naming convention mismatch | A field/endpoint name doesn't follow the recommended casing convention |
| WARN005 | Deprecated pattern used | A construct still supported but discouraged |
| WARN006 | No response declared | An endpoint has no `RESPONSE` specified |

---

## 5. Generation/Validation Errors — 2 total
*These come from the final code-generation and output-validation stage (your part).*

| Code | Error | Example Trigger |
|---|---|---|
| GEN001 | Generated artifact fails official validation | e.g. the generated OpenAPI document doesn't pass the official OpenAPI 3.1 schema check |
| GEN002 | Test scenario result mismatch | A generated test scenario's actual pass/fail result doesn't match its expected result |

---

### Quick summary line for presentation:

> "In total, the compiler can detect 45 distinct problems, split across four stages: 4 lexical errors, 7 syntax errors, 26 semantic errors plus 6 semantic warnings, and 2 errors specific to the final generation and validation stage, which is the part I worked on."

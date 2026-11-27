import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { DIAGNOSTIC_CODES, HTTP_METHODS, KEYWORDS } from "@/compiler";
import { AppShell } from "@/components/layout/app-shell";
import { DOC_EXAMPLES } from "@/config/doc-examples";
import { GRAMMAR } from "@/config/grammar";
import { SAMPLES } from "@/config/samples";

export const metadata: Metadata = { title: "Documentation" };

const SECTIONS = [
  ["getting-started", "Getting started"],
  ["syntax", "Language syntax"],
  ["api", "API declaration"],
  ["endpoints", "Endpoints"],
  ["methods", "HTTP methods"],
  ["fields", "Fields"],
  ["types", "Types"],
  ["constraints", "Constraints"],
  ["parameters", "Parameters"],
  ["responses", "Responses"],
  ["models", "Models"],
  ["grammar", "Grammar (EBNF)"],
  ["pipeline", "Compilation stages"],
  ["artifacts", "Generated artifacts"],
  ["errors", "Error codes"],
  ["examples", "Examples"],
  ["limitations", "Limitations"],
] as const;

function Code({ children }: { children: string }) {
  return <pre className="my-2 overflow-x-auto rounded-sm border border-line bg-surface p-3 font-mono text-xs leading-5">{children}</pre>;
}

function C({ children }: { children: ReactNode }) {
  return <code className="rounded-sm bg-surface-2 px-1 font-mono text-[12px]">{children}</code>;
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-4 border-b border-line py-6 last:border-b-0">
      <h2 id={`${id}-h`} className="mb-2 text-lg font-semibold">
        {title}
      </h2>
      <div className="flex flex-col gap-2 text-sm leading-6 text-fg">{children}</div>
    </section>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="border-b border-line text-2xs uppercase tracking-wider text-muted-strong">
            {head.map((h) => (
              <th key={h} className="py-1.5 pr-4 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line align-top last:border-b-0">
              {r.map((c, j) => (
                <td key={j} className="py-1.5 pr-4">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DocumentationPage() {
  return (
    <AppShell title="Documentation">
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Documentation sections" className="hidden w-52 shrink-0 overflow-y-auto border-r border-line bg-surface py-3 md:block">
          <ul>
            {SECTIONS.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="block px-4 py-1 text-xs text-muted-strong hover:text-fg">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <article className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl px-4 py-2 sm:px-6">
            <Section id="getting-started" title="Getting started">
              <p>
                APIForge compiles API contracts written in its own language into OpenAPI 3.1, JSON Schema (draft 2020-12), TypeScript types, Ajv validator modules and test
                scenarios. Everything runs in your browser; contracts are stored in this browser&apos;s local storage and never sent anywhere.
              </p>
              <ol className="list-decimal pl-5">
                <li>
                  Open the <Link className="text-accent-ink underline underline-offset-2" href="/workspace">Workspace</Link> and select a contract (samples are provided).
                </li>
                <li>
                  Edit it. Squiggles come from a live check that runs the lexer, parser and semantic analyser 400 ms after you stop typing.
                </li>
                <li>
                  Press <strong>Compile</strong> (<C>Ctrl/⌘ + Enter</C>) to run the full pipeline and generate artifacts. Save with <C>Ctrl/⌘ + S</C>.
                </li>
                <li>
                  Inspect tokens, the AST, the IR and diagnostics in the bottom panel; download artifacts from the right panel or the Artifacts page.
                </li>
                <li>
                  Validate example JSON in the <Link className="text-accent-ink underline underline-offset-2" href="/playground">Playground</Link>.
                </li>
              </ol>
              <Code>{DOC_EXAMPLES.minimal}</Code>
            </Section>

            <Section id="syntax" title="Language syntax">
              <p>
                A contract is a sequence of tokens separated by whitespace or line breaks; layout is not significant. Keywords are upper case and case-sensitive (<C>api</C> is an
                identifier, not a keyword). Comments start with <C>{"//"}</C> and run to the end of the line.
              </p>
              <Table
                head={["Token", "Form", "Examples"]}
                rows={[
                  ["Keyword", "one of the reserved words below", <C key="k">ENDPOINT</C>],
                  ["Identifier", "letter or _ followed by letters, digits or _", <C key="i">studentId</C>],
                  ["String", "double-quoted, single line; escapes \\\" \\\\ \\/ \\n \\t \\r", <C key="s">&quot;/students/&#123;id&#125;&quot;</C>],
                  ["Integer", "optional -, digits", <C key="n">-3</C>],
                  ["Number", "integer with fraction and/or exponent", <C key="d">9.99, 1e3</C>],
                  ["Punctuation", "{ } [ ] ,", <C key="p">ENUM [&quot;a&quot;, &quot;b&quot;]</C>],
                ]}
              />
              <p className="text-xs text-muted-strong">Reserved keywords: {KEYWORDS.join(", ")}.</p>
            </Section>

            <Section id="api" title="API declaration">
              <p>
                Every file starts with exactly one API declaration: <C>API Name VERSION &quot;1.0.0&quot;</C>, optionally followed by <C>DESCRIPTION &quot;...&quot;</C>. The name
                becomes the OpenAPI <C>info.title</C>. Versions that are not semantic versions produce warning SEM103.
              </p>
            </Section>

            <Section id="endpoints" title="Endpoints">
              <p>
                <C>ENDPOINT Name {"{ ... }"}</C> declares one HTTP operation; the name becomes its <C>operationId</C> and must be unique. Statements must appear in this order
                (otherwise PAR004):
              </p>
              <ol className="list-decimal pl-5">
                <li>
                  <C>METHOD</C> (required, once)
                </li>
                <li>
                  <C>PATH</C> (required, once)
                </li>
                <li>
                  <C>DESCRIPTION</C> (optional, once)
                </li>
                <li>
                  <C>PARAM</C> and <C>QUERY</C> parameters
                </li>
                <li>
                  <C>FIELD</C> request body fields
                </li>
                <li>
                  <C>RESPONSE</C> entries (at least one)
                </li>
              </ol>
              <p>
                Paths start with <C>/</C>, use segments of letters, digits, <C>- _ . ~</C> and <C>{"{name}"}</C> placeholders, and contain no query string or trailing slash.
              </p>
            </Section>

            <Section id="methods" title="HTTP methods">
              <p>
                Supported: {HTTP_METHODS.map((m) => <C key={m}>{m}</C>).reduce<ReactNode[]>((acc, el, i) => (i ? [...acc, " ", el] : [el]), [])}. Anything else is SEM007, with
                a suggestion when the intended method is obvious (e.g. <C>get</C> → <C>GET</C>). A request body on GET, HEAD, DELETE or OPTIONS is allowed but produces warning
                SEM101.
              </p>
            </Section>

            <Section id="fields" title="Fields">
              <p>
                <C>FIELD name TYPE modifiers...</C> declares a property. Fields are optional unless marked <C>REQUIRED</C>; <C>OPTIONAL</C> may be written for clarity. Names must
                be unique within their object. Every generated object schema is closed (<C>additionalProperties: false</C>): a property the contract does not declare is a
                violation.
              </p>
            </Section>

            <Section id="types" title="Types">
              <Table
                head={["DSL type", "JSON Schema", "TypeScript"]}
                rows={[
                  [<C key="1">STRING</C>, "string", "string"],
                  [<C key="2">INTEGER</C>, "integer", "number"],
                  [<C key="3">NUMBER</C>, "number", "number"],
                  [<C key="4">BOOLEAN</C>, "boolean", "boolean"],
                  [<C key="5">OBJECT {"{ FIELD ... }"}</C>, "object (closed)", "inline object type"],
                  [<C key="6">ARRAY OF T</C>, "array with items T", "T[]"],
                  [<C key="7">ModelName</C>, "$ref to the model", "named interface"],
                ]}
              />
              <Code>{DOC_EXAMPLES.nested}</Code>
            </Section>

            <Section id="constraints" title="Constraints">
              <Table
                head={["Constraint", "Applies to", "Generated as", "Rules"]}
                rows={[
                  [<C key="a">REQUIRED</C>, "any field", "required list", "conflicts with OPTIONAL (SEM016)"],
                  [<C key="b">EMAIL</C>, "STRING", 'format: "email"', "MAX_LENGTH must be ≥ 6 when combined"],
                  [<C key="c">RANGE a TO b</C>, "INTEGER, NUMBER", "minimum / maximum (inclusive)", "a ≤ b; integer bounds for INTEGER"],
                  [<C key="d">MIN_LENGTH n</C>, "STRING", "minLength", "0 ≤ n ≤ 65535, integer, ≤ MAX_LENGTH"],
                  [<C key="e">MAX_LENGTH n</C>, "STRING", "maxLength", "0 ≤ n ≤ 65535, integer"],
                  [<C key="f">ENUM [...]</C>, "STRING, INTEGER, NUMBER", "enum", "non-empty, no duplicates, literal type must match, values must satisfy other constraints"],
                  [<C key="g">MIN_ITEMS n</C>, "ARRAY", "minItems", "0 ≤ n ≤ 100, ≤ MAX_ITEMS"],
                  [<C key="h">MAX_ITEMS n</C>, "ARRAY", "maxItems", "0 ≤ n ≤ 10000"],
                  [<C key="i">DESCRIPTION &quot;...&quot;</C>, "any field or parameter", "description / JSDoc", "once"],
                ]}
              />
              <p>
                On an <C>ARRAY OF T</C> field, <C>MIN_ITEMS</C>/<C>MAX_ITEMS</C> constrain the array and every other constraint applies to the elements. A constraint on an
                incompatible type is SEM003; repeated constraints are SEM017.
              </p>
              <p>
                A schema may nest at most 32 <C>OBJECT</C>/<C>ARRAY</C> levels, counting levels inside referenced models (PAR007, SEM025). The name <C>__proto__</C> is
                reserved (SEM026).
              </p>
              <Code>{DOC_EXAMPLES.constraints}</Code>
            </Section>

            <Section id="parameters" title="Parameters">
              <p>
                <C>PARAM name TYPE</C> declares a path parameter. Every <C>{"{placeholder}"}</C> in the path needs a PARAM (SEM002) and every PARAM must appear in the path
                (SEM010). Path parameters are always required; <C>OPTIONAL</C> is an error (SEM020). <C>QUERY name TYPE</C> declares a query parameter, optional unless{" "}
                <C>REQUIRED</C>. Parameters must use primitive types (SEM023).
              </p>
              <Code>{DOC_EXAMPLES.pathParams}</Code>
            </Section>

            <Section id="responses" title="Responses">
              <p>
                <C>RESPONSE code</C> documents a status code (100–599, unique per endpoint). Add <C>DESCRIPTION &quot;...&quot;</C> to override the standard reason phrase, a{" "}
                <C>{"{ FIELD ... }"}</C> block for a JSON object body, or <C>ARRAY {"{ ... }"}</C> for a JSON array of such objects. An endpoint without a 2xx response gets warning
                SEM102; a body on 1xx/204/205/304 gets warning SEM106.
              </p>
              <Code>{DOC_EXAMPLES.listResponse}</Code>
            </Section>

            <Section id="models" title="Models">
              <p>
                <C>MODEL Name {"{ FIELD ... }"}</C> declares a reusable object type, emitted as a component schema and a TypeScript interface. Models may reference each other in
                any order but not recursively (SEM014). Unused models produce warning SEM104. Model names must not collide with generated names such as{" "}
                <C>CreateStudentRequest</C> or TypeScript reserved words (SEM021).
              </p>
            </Section>

            <Section id="grammar" title="Grammar (EBNF)">
              <p>The parser is a hand-written recursive-descent parser with one method per rule below. Anything outside this grammar is a syntax error.</p>
              <Code>{GRAMMAR}</Code>
            </Section>

            <Section id="pipeline" title="Compilation stages">
              <ol className="list-decimal pl-5">
                <li>
                  <strong>Lexical analysis</strong> reads the source character by character and produces tokens with line, column and offsets (LEX codes).
                </li>
                <li>
                  <strong>Syntax analysis</strong> consumes the tokens, builds the AST and recovers at statement boundaries after an error (PAR codes).
                </li>
                <li>
                  <strong>Semantic analysis</strong> builds a symbol table and checks names, references, paths, methods, status codes and constraint/type compatibility (SEM
                  codes). Runs only when lexing and parsing produced no errors.
                </li>
                <li>
                  <strong>Intermediate representation</strong>: a normalised, syntax-free description of the API. Built only from an error-free AST.
                </li>
                <li>
                  <strong>Code generation</strong>: every generator reads the IR, never the source.
                </li>
                <li>
                  <strong>Artifact validation</strong>: the OpenAPI document is checked against the official OpenAPI 3.1 schema; the JSON Schema against the 2020-12 meta-schema and
                  compiled with Ajv in strict mode (GEN codes).
                </li>
              </ol>
              <p>A stage that cannot run because an earlier one failed is reported as skipped. Durations shown in the Pipeline tab are measured, not estimated.</p>
            </Section>

            <Section id="artifacts" title="Generated artifacts">
              <Table
                head={["Artifact", "File", "Contents"]}
                rows={[
                  ["OpenAPI 3.1", <C key="1">name.openapi.yaml / .json</C>, "paths, operations, parameters, request bodies, responses, component schemas"],
                  ["JSON Schema", <C key="2">name.schema.json</C>, "one draft 2020-12 document; every schema under $defs (models, requests, parameters, responses)"],
                  ["TypeScript", <C key="3">name.types.ts</C>, "interfaces and type aliases, constraints as JSDoc, an operations table"],
                  ["Validators", <C key="4">name.validators.ts</C>, "Ajv module compiling each schema from the bundle (not executed by APIForge)"],
                  ["Test scenarios", <C key="5">name.scenarios.json</C>, "valid and invalid inputs with the expected outcome and violation; run them from the Tests tab"],
                ]}
              />
            </Section>

            <Section id="errors" title="Error codes">
              <Table
                head={["Code", "Severity", "Meaning"]}
                rows={Object.entries(DIAGNOSTIC_CODES).map(([code, d]) => [
                  <C key={code}>{code}</C>,
                  d.severity,
                  d.title,
                ])}
              />
            </Section>

            <Section id="examples" title="Examples">
              <p>These samples are available from the Add sample button in the sidebar. The test suite compiles each one.</p>
              <ul className="list-disc pl-5">
                {SAMPLES.map((s) => (
                  <li key={s.id}>
                    <strong>{s.name}</strong> (<C>{s.fileName}</C>): {s.description}
                  </li>
                ))}
              </ul>
            </Section>

            <Section id="limitations" title="Limitations">
              <ul className="list-disc pl-5">
                <li>Request and response bodies are JSON only (application/json). No headers, cookies, authentication schemes, servers or examples are modelled.</li>
                <li>No nullable values, unions (oneOf/anyOf), maps, string patterns or formats other than email.</li>
                <li>Parameters are primitive; array-valued query parameters are not supported.</li>
                <li>Models cannot be recursive.</li>
                <li>
                  The playground validates typed JSON values. Real path and query values arrive as strings; APIForge does not model their serialisation.
                </li>
                <li>Generated TypeScript is type-checked by the project&apos;s test suite, not in the browser.</li>
                <li>Compilation results and history live in memory for the current tab; after a reload, compile again to regenerate artifacts.</li>
                <li>Projects are saved in this browser only. If two tabs edit the same workspace, each picks up the other&apos;s saved changes, but simultaneous writes are last-write-wins.</li>
              </ul>
            </Section>
          </div>
        </article>
      </div>
    </AppShell>
  );
}

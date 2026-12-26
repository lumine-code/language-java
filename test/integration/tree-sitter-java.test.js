const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { Point } = require("lumine");

const highlightsPath = path.join(__dirname, "../..", "grammars", "java-highlights.scm");

describe("WASM Tree-sitter Java grammar", () => {
  let editor;
  let languageMode;

  beforeEach(async () => {
    await lumine.packages.activatePackage("language-java");
  });

  afterEach(() => editor?.destroy());

  async function setUp(text) {
    editor = await lumine.workspace.open();
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.java"));
    editor.setText(text);
    languageMode = editor.getBuffer().languageMode;
    await languageMode.ready;
  }

  async function rawCaptures(startRow, endRow) {
    const options =
      startRow == null
        ? undefined
        : {
            startPosition: new Point(startRow, 0),
            endPosition: new Point(endRow, 0),
          };
    const queryCaptures = (await editor.getGrammar().getQuery("highlightsQuery")).captures(
      editor.languageMode.tree.rootNode,
      options,
    );
    return queryCaptures;
  }

  it("passes grammar tests", async () => {
    await runGrammarTests(path.join(__dirname, "../../spec/fixtures", "sample.java"), /\/\//);
  });

  it("uses the correct context for parameter, argument, and generic delimiters", async () => {
    const text =
      "class Box<T> { void call(int value) { target(value); List<? extends String> names; Map<String, ? super Number> map; } }";
    await setUp(text);

    const scopesAt = (index) =>
      editor
        .scopeDescriptorForBufferPosition(editor.getBuffer().positionForCharacterIndex(index))
        .getScopesArray();

    assert.ok(
      scopesAt(text.indexOf("call(") + 4).includes(
        "punctuation.definition.parameters.begin.bracket.round.java",
      ),
    );
    assert.ok(
      scopesAt(text.indexOf(") {")).includes(
        "punctuation.definition.parameters.end.bracket.round.java",
      ),
    );
    assert.ok(
      scopesAt(text.indexOf("target(") + 6).includes(
        "punctuation.definition.arguments.begin.bracket.round.java",
      ),
    );
    assert.ok(
      scopesAt(text.indexOf(");")).includes(
        "punctuation.definition.arguments.end.bracket.round.java",
      ),
    );
    assert.ok(
      scopesAt(text.indexOf("Box<") + 3).includes(
        "punctuation.definition.type.begin.bracket.angle.java",
      ),
    );
    assert.ok(
      scopesAt(text.indexOf("> {")).includes("punctuation.definition.type.end.bracket.angle.java"),
    );
    assert.ok(
      scopesAt(text.indexOf("List<") + 4).includes(
        "punctuation.definition.type.begin.bracket.angle.java",
      ),
    );
    assert.ok(
      scopesAt(text.indexOf("> names")).includes(
        "punctuation.definition.type.end.bracket.angle.java",
      ),
    );
    assert.ok(scopesAt(text.indexOf("?")).includes("storage.type.generic.wildcard.java"));
    assert.ok(scopesAt(text.indexOf("extends")).includes("storage.modifier.extends.java"));
    assert.ok(scopesAt(text.indexOf("super Number")).includes("storage.modifier.super.java"));
  });

  it("keeps unbounded containers leaf-rooted and trims CRLF line comments", () => {
    const query = fs.readFileSync(highlightsPath, "utf8").replaceAll("\r\n", "\n");

    assert.doesNotMatch(query, /\((?:formal_parameters|argument_list|type_arguments)\s*\n\s*"/);
    assert.ok(query.includes("(#is? test.childOfType formal_parameters)"));
    assert.ok(query.includes("(#is? test.childOfType argument_list)"));
    assert.ok(query.includes('(wildcard\n  "?"'));
    assert.ok(query.includes('("<" @punctuation.definition.type.begin.bracket.angle.java'));
    assert.ok(query.includes('adjust.endBeforeFirstMatchOf "\\\\r?$"'));
  });

  it("keeps leaf-rooted captures viewport-local", async () => {
    await setUp(`class Example {
  void call(
    int first,
    int second
  ) {
    target(
      first,
      second
    );
    List<
      ? extends String
    > names;
  }
}`);

    const parameterCaptures = (await rawCaptures(3, 5)).filter((capture) =>
      capture.name.startsWith("punctuation.definition.parameters."),
    );
    assert.deepEqual(
      parameterCaptures.map((capture) => capture.node.startPosition.row),
      [4],
    );
    assert.equal(
      parameterCaptures.every((capture) => capture.node.startPosition.row >= 3),
      true,
    );

    const argumentCaptures = (await rawCaptures(7, 9)).filter((capture) =>
      capture.name.startsWith("punctuation.definition.arguments."),
    );
    assert.deepEqual(
      argumentCaptures.map((capture) => capture.node.startPosition.row),
      [8],
    );
    assert.equal(
      argumentCaptures.every((capture) => capture.node.startPosition.row >= 7),
      true,
    );

    const typeCaptures = (await rawCaptures(10, 12)).filter(
      (capture) =>
        capture.name.startsWith("punctuation.definition.type.") ||
        capture.name === "storage.type.generic.wildcard.java" ||
        capture.name === "storage.modifier.extends.java",
    );
    assert.deepEqual(
      typeCaptures.map((capture) => capture.node.startPosition.row),
      [10, 10, 11],
    );
    assert.equal(
      typeCaptures.every((capture) => capture.node.startPosition.row >= 10),
      true,
    );
  });

  it("bounds raw work inside a 6000-row argument-list parent", async () => {
    const lines = ["class Example { void call() {", "target("];
    for (let i = 0; i < 6000; i++) {
      lines.push(`  value_${i}${i === 5999 ? "" : ","}`);
    }
    lines.push(");", "} }");
    await setUp(lines.join("\r\n"));

    const tileCaptures = await rawCaptures(2998, 3004);
    assert.ok(tileCaptures.length <= 64);
    assert.equal(
      tileCaptures
        .filter((capture) => capture.name.startsWith("punctuation.definition.arguments."))
        .every(
          (capture) =>
            capture.node.startPosition.row >= 2998 && capture.node.startPosition.row < 3004,
        ),
      true,
    );
  });
});

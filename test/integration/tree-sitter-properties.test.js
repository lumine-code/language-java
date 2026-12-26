const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");

describe("WASM Tree-sitter Java properties grammar", () => {
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-java");
  });

  async function openFixture() {
    const editor = await lumine.workspace.open(
      path.join(__dirname, "../../spec/fixtures", "sample.properties"),
    );
    await editor.languageMode.ready;
    return editor;
  }

  function scopesAt(editor, needle, offset = 0) {
    const index = editor.getText().indexOf(needle);
    assert.notEqual(index, -1);
    const position = editor.getBuffer().positionForCharacterIndex(index + offset);
    return editor.scopeDescriptorForBufferPosition(position).getScopesArray();
  }

  it("selects the properties grammar", async () => {
    const editor = await openFixture();

    assert.equal(editor.getGrammar().scopeName, "source.java-properties");
  });

  it("highlights keys, values, comments, and substitutions", async () => {
    const editor = await openFixture();

    assert.ok(
      scopesAt(editor, "# Application").includes("comment.line.number-sign.java-properties"),
    );
    assert.ok(scopesAt(editor, "app.name").includes("support.constant.java-properties"));
    assert.ok(scopesAt(editor, "Lumine").includes("string.unquoted.java-properties"));
    assert.ok(scopesAt(editor, "HOME").includes("constant.other.placeholder.java-properties"));
  });
});

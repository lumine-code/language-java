const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("Java editing settings", () => {
  let editor;
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-java");
    editor = await lumine.workspace.open("settings.java");
  });
  afterEach(() => editor.destroy());

  it("offers the Javadoc words in the documentation scope actually emitted by the grammar", async () => {
    editor.setText("/**\n * @pa\n */\nclass Test {}\n");
    await editor.whenGrammarSettled();
    const scope = editor.scopeDescriptorForBufferPosition([1, 4]);
    assert.ok(scope.getScopesArray().includes("comment.block.documentation.javadoc.java"));
    assert.ok(lumine.config.get("editor.completions", { scope }).includes("param"));
    assert.ok(lumine.config.get("editor.completions", { scope }).includes("return"));
    const codeScope = editor.scopeDescriptorForBufferPosition([3, 6]);
    assert.ok(
      !(lumine.config.get("editor.completions", { scope: codeScope }) ?? []).includes("param"),
    );
  });

  it("keeps documentation words out of ordinary block comments", async () => {
    editor.setText("/* @pa */\nclass Test {}\n");
    await editor.whenGrammarSettled();
    const scope = editor.scopeDescriptorForBufferPosition([0, 4]);
    assert.ok(scope.getScopesArray().includes("comment.block.java"));
    assert.ok(!(lumine.config.get("editor.completions", { scope }) ?? []).includes("param"));
  });
});

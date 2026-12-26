const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("JUnit report Tree-sitter grammar", () => {
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-java");
    await lumine.packages.activatePackage("language-log");
  });

  it("selects and highlights textual JUnit reports", async () => {
    const editor = await lumine.workspace.open("report.txt");
    editor.setText("Testsuite: com.example.Sample\nTestcase: passes took 0.12 sec\nERROR failed\n");
    lumine.grammars.autoAssignLanguageMode(editor.getBuffer());
    await editor.languageMode.ready;

    assert.equal(editor.getGrammar().scopeName, "text.junit-test-report");
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([0, 2])
        .getScopesArray()
        .includes("entity.name.type.testsuite.junit-test-report"),
    );
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([1, 2])
        .getScopesArray()
        .includes("entity.name.function.testcase.junit-test-report"),
    );
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([2, 2])
        .getScopesArray()
        .includes("invalid.illegal.junit-test-report"),
    );
  });
});

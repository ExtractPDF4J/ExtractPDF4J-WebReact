import assert from "node:assert/strict";
import { after, test } from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import React from "react";
import TestRenderer from "react-test-renderer";

const { act, create } = TestRenderer;
const testDir = dirname(fileURLToPath(import.meta.url));
const temp = await mkdtemp(join(testDir, ".render-"));
const output = join(temp, "demo.mjs");
await build({
  entryPoints: [join(testDir, "../src/components/ExtractPDF4JLanding.jsx")],
  outfile: output,
  bundle: true,
  platform: "node",
  format: "esm",
  jsx: "automatic",
  external: ["lucide-react", "react", "react/jsx-runtime"],
  loader: { ".css": "empty" },
  define: {
    "import.meta.env.VITE_API_BASE_URL": '""',
    "import.meta.env.BASE_URL": '"/"',
  },
});
const { Preview } = await import(pathToFileURL(output));
after(() => rm(temp, { recursive: true, force: true }));

for (const reduced of [false, true]) {
  test("preview rotation and manual views, reduced motion = " + reduced, () => {
    const { setInterval, clearInterval } = globalThis;
    globalThis.window = { matchMedia: () => ({ matches: reduced }) };
    let tick, root;
    globalThis.setInterval = fn => (tick = fn);
    globalThis.clearInterval = () => { tick = undefined; };
    try {
      act(() => { root = create(React.createElement(Preview)); });
      const click = label => act(() => root.root.findAllByType("button")
        .find(b => b.children[0] === label || b.props["aria-label"] === label).props.onClick());
      if (reduced) {
        assert.equal(tick, undefined);
        click("Play examples");
      }
      act(() => tick());
      assert.match(JSON.stringify(root.toJSON()), /Example Medical Centre/);
      act(() => tick());
      assert.match(JSON.stringify(root.toJSON()), /invoice.pdf/);
      click("HYBRID");
      assert.equal(tick, undefined);
      click("OCR");
      click("Text");
      assert.match(root.root.findByType("pre").children[0], /Consultation/);
      click("JSON");
      assert.equal(JSON.parse(root.root.findByType("pre").children[0]).fields.Provider, "Example Medical Centre");
      click("Play examples");
      click("Pause examples");
      assert.equal(tick, undefined);
      click("Play examples");
    } finally {
      act(() => root?.unmount());
      delete globalThis.window;
      Object.assign(globalThis, { setInterval, clearInterval });
    }
    assert.equal(tick, undefined);
  });
}

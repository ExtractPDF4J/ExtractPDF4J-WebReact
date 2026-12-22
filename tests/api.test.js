import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { test } from "node:test";
import { extractionJSON } from "../src/demo/api.js";

test("extraction deadline covers a stalled body after headers arrive", async () => {
  let headersSent = false;
  const server = createServer((req, res) => {
    headersSent = true;
    res.writeHead(200, { "Content-Type": "application/json" });
    res.write('{"tables":');
    // Deliberately never finish the body: the client must abort it.
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const controller = new AbortController();
    await assert.rejects(extractionJSON(
      `http://127.0.0.1:${server.address().port}/extract`, {}, controller, 250,
    ), { name: "AbortError" });
    assert.equal(headersSent, true);
    assert.equal(controller.signal.aborted, true);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test("completed JSON is returned and its deadline is cleared", async () => {
  const server = createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end('{"tables":[]}');
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const controller = new AbortController();
    const { data } = await extractionJSON(
      `http://127.0.0.1:${server.address().port}/extract`, {}, controller, 100,
    );
    assert.deepEqual(data, { tables: [] });
    await new Promise((resolve) => setTimeout(resolve, 150));
    assert.equal(controller.signal.aborted, false);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

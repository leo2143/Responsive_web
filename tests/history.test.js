import assert from "node:assert/strict";
import { mkdtemp, readdir, rm, utimes } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { defaultContent } from "../default-content.js";

const folder = await mkdtemp(join(tmpdir(), "linktree-"));
process.env.LOCAL_CONTENT_DIR = folder;
process.env.LOCAL_CONTENT_NAME = "test";
const { listHistory, readContent, readHistory, writeContent } = await import("../api/_lib/store.js");
const { ConflictError } = await import("../api/_lib/errors.js");

after(() => rm(folder, { recursive: true }));

const named = (name) => ({ ...defaultContent, site: { ...defaultContent.site, name } });

// Cada guardado con su propia fecha, sin esperar
async function save(name, version, minute) {
  const saved = await writeContent(named(name), version);
  const date = new Date(Date.UTC(2026, 0, 1, 0, minute));
  await utimes(join(folder, ".local-content-test.json"), date, date);
  return saved;
}

test("each save archives the previous version and keeps the last ten", async () => {
  let version = await save("Marca 0", null, 0);
  assert.deepEqual(await listHistory(), []);

  for (let i = 1; i <= 12; i += 1) version = await save(`Marca ${i}`, version, i);

  const history = await listHistory();
  assert.equal(history.length, 10);
  assert.equal((await readHistory(history[0])).site.name, "Marca 11");
  assert.equal((await readHistory(history.at(-1))).site.name, "Marca 2");
  assert.equal((await readContent()).content.site.name, "Marca 12");
  assert.equal(await readHistory(1_000_000_000_000), null);
});

test("an outdated save is rejected and archives nothing", async () => {
  const before = await readdir(join(folder, ".local-history-test"));
  await assert.rejects(writeContent(named("Otra"), "vieja"), ConflictError);
  await assert.rejects(writeContent(named("Otra"), null), ConflictError);
  assert.deepEqual(await readdir(join(folder, ".local-history-test")), before);
});

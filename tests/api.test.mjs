// Tests a running app: BASE_URL=http://localhost:3000 ADMIN_PASSWORD=... npm test
// It creates tables and schemas that start with "test_", so use a database you can throw away.
import assert from "node:assert/strict";
import { test } from "node:test";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const auth = "Basic " + Buffer.from(`admin:${process.env.ADMIN_PASSWORD ?? ""}`).toString("base64");
const run = Date.now().toString(36);
const name = (part) => `test_${part}_${run}`;

async function call(path, method = "GET", body, headers = {}) {
  const isForm = body instanceof FormData;
  const response = await fetch(BASE + path, {
    method,
    headers: { authorization: auth, ...(body && !isForm && { "content-type": "application/json" }), ...headers },
    body: isForm ? body : body && JSON.stringify(body),
  });
  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: response.status, json, text, headers: response.headers };
}
async function ok(...args) {
  const result = await call(...args);
  assert.ok(result.status < 300, `${args[1] ?? "GET"} ${args[0]}: ${result.status} ${result.text}`);
  return result.json;
}

const id = { name: "id", type: "text", primary_key: true, auto_generate: true };
const author = {
  name: name("author"),
  type: "component",
  schema_definition: {
    table: { name: name("authors"), display_field: "name" },
    fields: [
      // A number that the database generates, to check that keys needn't be text.
      { name: "id", type: "integer", primary_key: true, auto_generate: true },
      { name: "name", type: "text", required: true },
    ],
  },
};
const tag = {
  name: name("tag"),
  type: "component",
  schema_definition: {
    table: { name: name("tags") },
    fields: [{ ...id, type: "uuid" }, { name: "name", type: "text", required: true }],
  },
};
const line = {
  name: name("line"),
  type: "component",
  schema_definition: {
    table: { name: name("lines") },
    fields: [
      id,
      { name: "chapter_id", type: "text", required: true, foreign_key: { hasura_table: name("chapters"), column: "id" } },
      { name: "words", type: "text", required: true },
    ],
  },
};
const chapter = {
  name: name("chapter"),
  type: "component",
  schema_definition: {
    table: { name: name("chapters") },
    fields: [
      id,
      { name: "book_id", type: "text", required: true, foreign_key: { hasura_table: name("books"), column: "id" } },
      { name: "title", type: "text", required: true },
      { name: "position", type: "integer" },
    ],
  },
  relationships: [
    { name: "lines", type: "one-to-many", source_field: "id", target_component: line.name, target_field: "chapter_id" },
  ],
};
const cover = {
  name: name("cover"),
  type: "component",
  schema_definition: {
    table: { name: name("covers") },
    fields: [
      id,
      { name: "book_id", type: "text", required: true, foreign_key: { hasura_table: name("books"), column: "id" } },
      { name: "color", type: "text", required: true },
    ],
  },
};
const book = {
  name: name("book"),
  type: "page",
  schema_definition: {
    table: { name: name("books"), display_field: "title" },
    fields: [
      id,
      { name: "title", type: "text", required: true, unique: true, validation: { min_length: 2 } },
      { name: "author_id", type: "integer", foreign_key: { hasura_table: name("authors"), column: "id" } },
      { name: "pages", type: "integer", validation: { min: 1 } },
      { name: "price", type: "decimal" },
      { name: "genres", type: "text[]" },
      { name: "extra", type: "jsonb" },
      { name: "released", type: "date" },
      { name: "changed_at", type: "timestamp", auto_populate: { source: "timestamp" } },
      { name: "state", type: "enum", default: "new", ui_config: { options: [{ label: "New", value: "new" }, { label: "Old", value: "old" }] } },
    ],
  },
  relationships: [
    { name: "author", type: "many-to-one", source_field: "author_id", target_component: author.name, target_field: "id" },
    { name: "chapters", type: "one-to-many", source_field: "id", target_component: chapter.name, target_field: "book_id", config: { sort_field: "position" } },
    { name: "cover", type: "one-to-one", source_field: "id", target_component: cover.name, target_field: "book_id" },
    {
      name: "tags", type: "many-to-many", source_field: "id", target_component: tag.name, target_field: "id",
      junction: { table: name("book_tags"), source_field: "book_id", target_field: "tag_id" },
    },
  ],
  ui_schema: { list_view: { columns: ["title", "author", "pages", "tags"], searchable_columns: ["title"] } },
};
const books = `/api/data/${book.name}`;

test("needs the password and refuses other websites", { skip: !process.env.ADMIN_PASSWORD }, async () => {
  assert.equal((await fetch(`${BASE}/api/schemas`)).status, 401);
  assert.equal((await call("/api/schemas", "GET", undefined, { authorization: "Basic YTpi" })).status, 401);
  assert.equal((await call("/api/schemas", "POST", {}, { origin: "https://evil.example" })).status, 403);
  assert.equal((await fetch(`${BASE}/api/healthz`)).status, 200);
});

test("schemas, records and relationships", async (t) => {
  await t.test("saves schemas and creates their tables", async () => {
    // Out of order on purpose: books refers to schemas that don't exist yet.
    for (const schema of [author, tag, book, chapter, line, cover]) await ok("/api/schemas", "POST", schema);
    const names = (await ok("/api/schemas")).map((s) => s.name);
    assert.ok(names.includes(book.name));
    assert.equal((await ok(`/api/schemas?name=${book.name}`)).type, "page");
  });

  await t.test("rejects schemas with unsafe names", async () => {
    const bad = structuredClone(author);
    bad.schema_definition.table.name = 'x"; DROP TABLE y; --';
    assert.equal((await call("/api/schemas", "POST", bad)).status, 400);
  });

  const authorId = (await ok(`/api/data/${author.name}`, "POST", { name: "Ursula" })).id;
  const [t1, t2] = [
    (await ok(`/api/data/${tag.name}`, "POST", { name: "one" })).id,
    (await ok(`/api/data/${tag.name}`, "POST", { name: "two" })).id,
  ];
  let bookId;

  await t.test("creates a record with everything inside it", async () => {
    bookId = (
      await ok(books, "POST", {
        title: "First", author_id: authorId, pages: "300", price: "9.95", genres: ["a", "b"],
        extra: '{"x": 1}', released: "2026-01-31",
        chapters: [{ title: "C1", lines: [{ words: "hello" }] }, { title: "C2" }],
        cover: { color: "red" },
        tags: [t1],
      })
    ).id;
    const saved = await ok(`${books}/${bookId}`);
    assert.equal(saved.pages, 300);
    assert.equal(Number(saved.price), 9.95);
    assert.deepEqual(saved.genres, ["a", "b"]);
    assert.deepEqual(saved.extra, { x: 1 });
    assert.equal(saved.state, "new");
    assert.equal(saved.author.name, "Ursula");
    assert.deepEqual(saved.chapters.map((c) => c.title), ["C1", "C2"]);
    assert.equal(saved.chapters[0].lines[0].words, "hello");
    assert.equal(saved.cover.color, "red");
    assert.deepEqual(saved.tags, [t1]);
    assert.ok(saved.changed_at);
  });

  await t.test("updates fields and children in one go", async () => {
    const before = await ok(`${books}/${bookId}`);
    const [c1, c2] = before.chapters;
    c1.lines = [{ words: "new line" }];
    await ok(`${books}/${bookId}`, "PUT", {
      ...before,
      title: "Second",
      released: null,
      chapters: [c2, { ...c1, title: "C1 changed" }, { title: "C3", lines: [{ words: "deep" }] }],
      cover: { ...before.cover, color: "blue" },
      tags: [t2],
    });
    const after = await ok(`${books}/${bookId}`);
    assert.equal(after.title, "Second");
    assert.equal(after.released, null);
    assert.deepEqual(after.chapters.map((c) => c.title), ["C2", "C1 changed", "C3"]);
    assert.equal(after.chapters[1].id, c1.id);
    assert.deepEqual(after.chapters[1].lines.map((l) => l.words), ["new line"]);
    assert.equal(after.chapters[2].lines[0].words, "deep");
    assert.equal(after.cover.id, before.cover.id);
    assert.equal(after.cover.color, "blue");
    assert.deepEqual(after.tags, [t2]);
  });

  await t.test("leaves out what isn't sent", async () => {
    await ok(`${books}/${bookId}`, "PUT", { pages: 10 });
    const after = await ok(`${books}/${bookId}`);
    assert.equal(after.pages, 10);
    assert.equal(after.title, "Second");
    assert.equal(after.chapters.length, 3);
  });

  await t.test("validates on the server", async () => {
    const missing = await call(books, "POST", { title: "x", pages: 0, state: "odd", chapters: [{}] });
    assert.equal(missing.status, 400);
    for (const part of ["at least 2", "at least 1", "one of", "chapters 1: Title is required"])
      assert.match(missing.json.error, new RegExp(part));
  });

  await t.test("undoes the whole save when one part fails", async () => {
    await ok(books, "POST", { title: "Taken" });
    const current = await ok(`${books}/${bookId}`);
    const failed = await call(`${books}/${bookId}`, "PUT", {
      pages: 99,
      chapters: [],
      tags: [crypto.randomUUID()], // Valid, but no such tag: the last step fails.
    });
    assert.equal(failed.status, 400, failed.text);
    const after = await ok(`${books}/${bookId}`);
    assert.deepEqual(after, current);
    assert.equal((await call(`${books}/${bookId}`, "PUT", { title: "Taken" })).status, 400);
  });

  await t.test("lists, searches, sorts and pages", async () => {
    const found = await ok(`${books}?search=seco`);
    assert.equal(found.total, 1);
    assert.equal(found.data[0].author.name, "Ursula");
    assert.equal((await ok(`${books}?search=%25`)).total, 0);
    const sorted = await ok(`${books}?sort=title&direction=desc&pageSize=1&page=2`);
    assert.equal(sorted.total, 2);
    assert.deepEqual(sorted.data.map((b) => b.title), ["Second"]);
  });

  await t.test("offers options for dropdowns", async () => {
    assert.deepEqual(await ok(`/api/options/${author.name}?search=urs`), [{ value: String(authorId), label: "Ursula" }]);
    assert.equal((await ok(`/api/options/${name("tags")}?ids=${t1}`))[0].label, "one");
  });

  await t.test("deletes a record, and its children only with cascade", async () => {
    assert.equal((await call(`${books}/${bookId}`, "DELETE")).status, 409);
    await ok(`${books}/${bookId}?cascade=true`, "DELETE");
    assert.equal((await call(`${books}/${bookId}`)).status, 404);
    assert.equal((await ok(`/api/data/${chapter.name}`)).total, 0);
    assert.equal((await ok(`/api/data/${line.name}`)).total, 0);
    assert.equal((await ok(`/api/data/${tag.name}`)).total, 2);
  });

  await t.test("adds a column to an existing table", async () => {
    const wider = structuredClone(author);
    wider.schema_definition.fields.push({ name: "country", type: "text" });
    await ok("/api/schemas", "POST", wider);
    await ok(`/api/data/${author.name}/${authorId}`, "PUT", { country: "US" });
    assert.equal((await ok(`/api/data/${author.name}/${authorId}`)).country, "US");
  });

  await t.test("respects operations that are turned off, and hides schemas", async () => {
    const locked = structuredClone(tag);
    locked.schema_definition.operations = { delete: false };
    await ok("/api/schemas", "POST", locked);
    assert.equal((await call(`/api/data/${tag.name}/${t1}`, "DELETE")).status, 403);
    for (const s of [author, tag, book, chapter, line, cover]) await ok(`/api/schemas?name=${s.name}`, "DELETE");
    const names = (await ok("/api/schemas")).map((s) => s.name);
    assert.ok(!names.includes(book.name));
  });
});

test("media library", async () => {
  const folder = await ok("/api/media/folders", "POST", { name: name("folder") });
  const form = new FormData();
  form.append("files", new File(["<svg xmlns='http://www.w3.org/2000/svg'/>"], "pic ture.svg", { type: "image/svg+xml" }));
  // More than 10 MB, which Next.js cuts off unless it's told not to.
  form.append("files", new File([new Uint8Array(12_000_000)], "big.bin", { type: "application/x-test" }));
  form.append("files", new File(["<script>alert(1)</script>"], "page.html", { type: "text/html" }));
  form.append("folderId", folder.id);
  const [picture, big, page] = await ok("/api/media", "POST", form);

  const query = `/api/media?folderId=${folder.id}`;
  assert.equal((await ok(query)).total, 3);
  assert.equal((await ok(`${query}&mimeType=image/*`)).total, 1);
  assert.equal((await ok(`${query}&mimeType=image/*,text/html`)).total, 2);
  assert.equal((await ok(`${query}&search=pic`)).total, 1);
  assert.equal((await ok(`${query}&sortBy=size&sortOrder=desc`)).items[0].id, big.id);
  assert.equal((await ok("/api/media/folders")).find((f) => f.id === folder.id).asset_count, 3);

  if (picture.s3_url.startsWith("/")) {
    // Files are public, but can't run scripts on this site.
    const file = await fetch(BASE + picture.s3_url);
    assert.equal(file.headers.get("content-type"), "image/svg+xml");
    assert.match(file.headers.get("content-security-policy"), /sandbox/);
    assert.equal((await (await fetch(BASE + big.s3_url)).arrayBuffer()).byteLength, 12_000_000);
    assert.equal((await fetch(BASE + page.s3_url)).headers.get("content-disposition"), "attachment");
    assert.equal((await fetch(`${BASE}/uploads/..%2Fpackage.json`)).status, 404);
  }

  const changed = await ok(`/api/media/${picture.id}`, "PUT", { filename: "new.svg", caption: "Hi", folder_id: null });
  assert.deepEqual([changed.filename, changed.caption, changed.folder_id], ["new.svg", "Hi", null]);
  for (const item of [picture, big, page]) await ok(`/api/media/${item.id}`, "DELETE");
  assert.equal((await ok(query)).total, 0);
});

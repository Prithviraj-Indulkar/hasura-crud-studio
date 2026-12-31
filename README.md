# Hasura CRUD Studio

An admin panel for Hasura and Postgres that builds itself from JSON. You describe a table once, as a *schema*, and get:

- the database table, tracked in Hasura with its relationships
- a list with search, sorting and paging
- a form with validation, tabs, rich text, file uploads and related records
- a media library for the uploaded files

## Start it

You need [Docker](https://docs.docker.com/get-docker/).

```bash
git clone https://github.com/Prithviraj-Indulkar/hasura-crud-studio.git
cd hasura-crud-studio
echo "ADMIN_PASSWORD=choose-a-password" > .env
docker compose up -d
```

Open http://localhost:3000 and sign in with any user name and your password. Click **Load the example** to get a small shop that uses every kind of field and relationship.

That one command runs Postgres, Hasura and the app. The Hasura console is at http://localhost:8080, with the same password as its admin secret.

## Add your own table

Go to **Schemas**, then **New schema**, edit the JSON and save:

```json
{
  "name": "articles",
  "type": "page",
  "schema_definition": {
    "table": { "name": "articles", "display_field": "title" },
    "fields": [
      { "name": "id", "type": "text", "primary_key": true, "auto_generate": true },
      { "name": "title", "type": "text", "required": true, "validation": { "max_length": 200 } },
      { "name": "body", "type": "text", "ui_config": { "widget": "rich_text" } },
      { "name": "cover", "type": "image" }
    ]
  }
}
```

Saving creates the table, or adds the columns it doesn't have yet. It never changes or drops what is there, so you can also point a schema at a table you already have. Removing a schema hides it from the list and keeps its data.

[`lib/types.ts`](lib/types.ts) lists every option, and [`lib/example.ts`](lib/example.ts) shows them in use.

**Field types:** `text`, `text[]`, `integer`, `decimal`, `boolean`, `timestamp`, `date`, `time`, `uuid`, `json`, `jsonb`, `enum`, `file`, `image`, `document`

**Relationships:** `many-to-one`, `one-to-one`, `one-to-many` and `many-to-many`, which needs a `junction` table:

```json
{
  "name": "tags",
  "type": "many-to-many",
  "source_field": "id",
  "target_component": "tags",
  "target_field": "id",
  "junction": { "table": "article_tags", "source_field": "article_id", "target_field": "tag_id" }
}
```

A record and its related records are saved together: either all of it is saved or none of it.

## Put it online

**On a server.** Run the same commands as above on any machine with Docker. Then put a reverse proxy with HTTPS, such as Caddy, in front of port 3000, because the password is sent with every request. To update, run `git pull && docker compose up -d --build`.

Your data is in the Docker volumes `postgres` and `uploads`. Back up both. `docker compose down` keeps them, and `docker compose down -v` deletes them.

**With a Hasura you already run.** Deploy the app alone, from the `Dockerfile` or on a Next.js host such as Vercel, and set `ADMIN_PASSWORD`, `HASURA_GRAPHQL_ENDPOINT` and `HASURA_ADMIN_SECRET`. Hasura's Postgres source must be named `default`. Serverless hosts don't keep files, so set up S3 there too. They also limit the size of a request, and so of an upload: check your host's limit.

## Settings

| Variable | What it does |
| --- | --- |
| `ADMIN_PASSWORD` | Password for the admin pages and the API. Required in production. |
| `HASURA_GRAPHQL_ENDPOINT` | Address of Hasura. Docker Compose sets it. |
| `HASURA_ADMIN_SECRET` | Hasura's admin secret. Docker Compose sets it to `ADMIN_PASSWORD`. |
| `UPLOAD_DIR` | Folder for uploads, `./uploads` by default. Docker Compose uses a volume. |
| `MAX_UPLOAD_MB` | Largest upload, 50 by default. |
| `S3_BUCKET` | Keeps uploads in this bucket instead of on disk. |
| `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Access to the bucket. |
| `S3_ENDPOINT` | For other services that speak S3, such as MinIO or R2. |
| `S3_CDN_URL`, `S3_CDN_ROOT_PATH` | Address and path prefix, if files are read through a CDN. |

Uploaded files are public to anyone with their address. With S3, the bucket or the CDN in front of it must allow public reads.

## Change the colors

Every color comes from the variables at the top of `app/globals.css`. Change `--primary`, `--accent` and the `--sidebar` ones to match your brand.

## Work on the code

You need Node.js 20 or newer. With `ADMIN_PASSWORD` set in `.env`, as above:

```bash
docker compose up -d hasura     # Postgres and Hasura only
export HASURA_GRAPHQL_ENDPOINT=http://localhost:8080 HASURA_ADMIN_SECRET=choose-a-password
npm install
npm run dev
```

`npm run lint` and `npm run typecheck` check the code. The tests run against a running app and leave tables that start with `test_`, so use a database you can throw away:

```bash
ADMIN_PASSWORD=choose-a-password npm test
```

| Folder | What's in it |
| --- | --- |
| `app/admin` | The pages |
| `app/api` | The API that the pages use |
| `components` | Forms, the media library and basic UI parts |
| `lib` | Schemas, records, table creation, validation and file storage |

## License

MIT

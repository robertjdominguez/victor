import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  compare{{Plural}},
  {{Entity}}Schema,
  type {{Entity}}Storage,
} from "@victor/{{name}}";

/** JSON on disk: one file per {{noun}}, named by id, in `dir`. */
export function create{{Plural}}JsonStorage(dir: string): {{Entity}}Storage {
  const pathFor = (id: string) => join(dir, `${id}.json`);

  const read = async (id: string) =>
    {{Entity}}Schema.parse(JSON.parse(await readFile(pathFor(id), "utf8")));

  return {
    async save(entity) {
      const valid = {{Entity}}Schema.parse(entity);
      await mkdir(dir, { recursive: true });
      await writeFile(pathFor(valid.id), JSON.stringify(valid, null, 2) + "\n");
    },
    get: (id) => read(id).catch(ifMissing(null)),
    async list() {
      const names = await readdir(dir).catch(ifMissing([] as string[]));
      const all = await Promise.all(
        names
          .filter((name) => name.endsWith(".json"))
          .map((name) => read(name.slice(0, -".json".length))),
      );
      return all.sort(compare{{Plural}});
    },
    delete: (id) =>
      rm(pathFor(id)).then(() => true, ifMissing(false)),
  };
}

/** A missing file is an answer; any other failure is a failure. */
function ifMissing<T>(answer: T) {
  return (err: unknown): T => {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") return answer;
    throw err;
  };
}

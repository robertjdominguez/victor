import { createTask, type Task } from "./schema.ts";

// {{entity}} is not a runtime value — only its name is. This file is
// the domain's public re-export of the factory and the entity's type,
// so external consumers can `import { createTask, Task } from
// "@victor/tasks"`.
export { create{{entity}} };
export type { {{entity}} };

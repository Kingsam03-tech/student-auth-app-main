import type { Config } from "@netlify/functions";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { tasks } from "../../db/schema.js";

type TaskInput = {
  title?: unknown;
  notes?: unknown;
  priority?: unknown;
  dueDate?: unknown;
  completed?: unknown;
};

const priorities = new Set(["low", "normal", "high"]);

const json = (body: unknown, init?: ResponseInit) =>
  Response.json(body, {
    ...init,
    headers: {
      "cache-control": "no-store",
      ...(init?.headers || {}),
    },
  });

const parseId = (pathname: string) => {
  const raw = pathname.split("/").filter(Boolean).at(-1);
  if (!raw || raw === "tasks") return null;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : NaN;
};

const cleanInput = (input: TaskInput, partial = false) => {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const notes = typeof input.notes === "string" ? input.notes.trim() : "";
  const dueDate = typeof input.dueDate === "string" ? input.dueDate : "";
  const priority = typeof input.priority === "string" && priorities.has(input.priority) ? input.priority : "normal";

  if (!partial && !title) {
    return { error: "Task title is required." };
  }

  if (partial && input.title !== undefined && !title) {
    return { error: "Task title cannot be empty." };
  }

  return {
    value: {
      ...(input.title !== undefined || !partial ? { title } : {}),
      ...(input.notes !== undefined || !partial ? { notes } : {}),
      ...(input.priority !== undefined || !partial ? { priority } : {}),
      ...(input.dueDate !== undefined || !partial ? { dueDate } : {}),
      ...(typeof input.completed === "boolean" ? { completed: input.completed } : {}),
      updatedAt: new Date(),
    },
  };
};

export default async (request: Request) => {
  try {
    const url = new URL(request.url);
    const id = parseId(url.pathname);

    if (Number.isNaN(id)) {
      return json({ error: "Invalid task id." }, { status: 400 });
    }

    if (request.method === "GET") {
      const rows = await db.select().from(tasks).orderBy(desc(tasks.createdAt));
      return json({ tasks: rows });
    }

    if (request.method === "POST") {
      const body = (await request.json().catch(() => ({}))) as TaskInput;
      const result = cleanInput(body);
      if ("error" in result) return json({ error: result.error }, { status: 400 });

      const [task] = await db.insert(tasks).values(result.value).returning();
      return json({ task }, { status: 201 });
    }

    if (!id) {
      return json({ error: "Task id is required." }, { status: 400 });
    }

    if (request.method === "PATCH") {
      const body = (await request.json().catch(() => ({}))) as TaskInput;
      const result = cleanInput(body, true);
      if ("error" in result) return json({ error: result.error }, { status: 400 });

      const [task] = await db
        .update(tasks)
        .set(result.value)
        .where(and(eq(tasks.id, id)))
        .returning();

      if (!task) return json({ error: "Task not found." }, { status: 404 });
      return json({ task });
    }

    if (request.method === "DELETE") {
      const [task] = await db.delete(tasks).where(eq(tasks.id, id)).returning();
      if (!task) return json({ error: "Task not found." }, { status: 404 });
      return json({ task });
    }

    return json({ error: "Method not allowed." }, { status: 405 });
  } catch (error) {
    console.error(error);
    return json({ error: "Task service is unavailable." }, { status: 500 });
  }
};

export const config: Config = {
  path: ["/api/tasks", "/api/tasks/:id"],
};

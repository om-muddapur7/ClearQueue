import postgres from "postgres";
import { Problem, type Item, type Entry, type DraftFields } from "./workflow";
const connection = process.env.DATABASE_URL || process.env.POSTGRES_URL;
export const persistent = !!connection;
const sql = connection
  ? postgres(connection, { prepare: false, max: 3 })
  : null;
function seed(): Item[] {
  return [
    "Cloud backup capacity expansion",
    "Onboarding handbook refresh",
    "Customer discovery pilot",
    "Replace failed meeting room display",
    "Regional partner event sponsorship",
    "Temporary reporting access",
  ]
    .map((title, i): Item => ({
      history: [],
      title,
      id: crypto.randomUUID(),
      priority: (["High", "Normal", "Low", "Urgent", "Normal", "Low"] as const)[
        i
      ],
      category: (
        [
          "Technology",
          "People",
          "Marketing",
          "Operations",
          "Finance",
          "Technology",
        ] as const
      )[i],
      dueDate:
        i === 0 || i === 3
          ? new Date(Date.now() + (i + 1) * 86400000).toISOString().slice(0, 10)
          : null,
      description: [
        "Increase backup storage by 2 TB to support the migration deadline.",
        "Update the employee onboarding checklist and publish the new handbook.",
        "Run ten customer interviews to validate the proposed experience.",
        "Replace the display in the main conference room before next week's customer meetings.",
        "Request sponsorship funding for the regional partner showcase.",
        "Grant temporary dashboard access for the cross-functional reporting project.",
      ][i],
      createdBy: "maya",
      createdAt: new Date(Date.now() - 86400000 * i).toISOString(),
      status: (
        [
          "Submitted",
          "Draft",
          "Approved",
          "Submitted",
          "Rejected",
          "Cancelled",
        ] as const
      )[i],
    }))
    .map((item) => {
      const stages: Item["status"][] = ["Draft"];
      if (item.status !== "Draft") stages.push("Submitted");
      if (item.status !== "Draft" && item.status !== "Submitted")
        stages.push(item.status);
      item.history = stages.map((status, i) => ({
        status,
        actor: ["Approved", "Rejected"].includes(status) ? "leo" : "maya",
        at: new Date(
          Date.parse(item.createdAt) - (stages.length - i - 1) * 3600000,
        ).toISOString(),
      }));
      item.createdAt = item.history[0].at;
      return item;
    });
}
const spaces = new Map<string, Item[]>();
function rows(space: string) {
  let items = spaces.get(space);
  if (!items) {
    if (spaces.size >= 300) spaces.delete(spaces.keys().next().value!);
    items = seed();
    spaces.set(space, items);
  }
  return items;
}
export async function list(space: string): Promise<Item[]> {
  return sql
    ? await sql<
        Item[]
      >`select id,title,description,priority,category,"dueDate",status,"createdAt","createdBy",history from requests where workspace=${space} order by "createdAt" desc`
    : rows(space);
}
export async function add(space: string, item: Item) {
  if (sql)
    await sql`insert into requests ${sql({ ...item, workspace: space })}`;
  else {
    const items = rows(space);
    if (items.length >= 100)
      throw new Problem(
        409,
        "This demo workspace has reached its 100-request limit.",
      );
    items.unshift(item);
  }
}
export async function update(
  space: string,
  id: string,
  old: Item["status"],
  entry: Entry,
  revision: number,
) {
  if (sql)
    return (
      (
        await sql`update requests set status=${entry.status}, history=history || ${sql.json([entry])}::jsonb where workspace=${space} and id=${id} and status=${old} and jsonb_array_length(history)=${revision}`
      ).count === 1
    );
  const item = rows(space).find(
    (r) => r.id === id && r.status === old && r.history.length === revision,
  );
  if (!item) return false;
  item.status = entry.status;
  item.history.push(entry);
  return true;
}

export async function editDraft(
  space: string,
  id: string,
  fields: DraftFields,
  entry: Entry,
  revision: number,
) {
  if (sql) {
    const changed =
      await sql`update requests set ${sql(fields)}, history=history || ${sql.json([entry])}::jsonb where workspace=${space} and id=${id} and status='Draft' and jsonb_array_length(history)=${revision}`;
    return changed.count === 1;
  }
  const item = rows(space).find(
    (r) => r.id === id && r.status === "Draft" && r.history.length === revision,
  );
  if (!item) return false;
  Object.assign(item, fields);
  item.history.push(entry);
  return true;
}

// Rebuild empty demo workspaces, including cookies issued before database migration.
// A transaction-scoped lock prevents simultaneous first loads from adding two sets.
export async function demoItems(space: string) {
  const items = await list(space);
  if (!sql || space === "shared" || items.length) return items;
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtextextended(${space},0))`;
    const existing =
      await tx`select 1 from requests where workspace=${space} limit 1`;
    if (!existing.length) {
      const initial = seed().map((item) => ({ ...item, workspace: space }));
      await tx`insert into requests ${tx(initial)}`;
    }
  });
  return list(space);
}
export async function reserveExtraction(space: string) {
  if (!sql) return space === "shared";
  const day = new Date().toISOString().slice(0, 10);
  for (const [key, cap] of [
    [space, 10],
    ["total", 80],
  ] as const) {
    const result =
      await sql`insert into relay_usage (bucket,uses,expires) values (${key + ":" + day},1,now()+interval '2 days') on conflict (bucket) do update set uses=relay_usage.uses+1 where relay_usage.uses < ${cap} returning uses`;
    if (!result.count) return false;
  }
  return true;
}

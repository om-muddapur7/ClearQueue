import { z } from "zod";
export const priorities = z.enum(["Low", "Normal", "High", "Urgent"]);
export const categories = z.enum([
  "Operations",
  "Finance",
  "Technology",
  "People",
  "Marketing",
  "Other",
]);
export const draft = z.strictObject({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(2000),
  priority: priorities.default("Normal"),
  category: categories.default("Other"),
  dueDate: z.iso.date().nullable().default(null),
});
export const actions = z.enum(["Submit", "Cancel", "Approve", "Reject"]);
export type Action = z.infer<typeof actions>;
export type Role = "Creator" | "Reviewer";
export type Status =
  "Draft" | "Submitted" | "Approved" | "Rejected" | "Cancelled";
export type Entry = {
  status: Status;
  actor: string;
  at: string;
  note?: string;
  kind?: "Edit";
};
export type Item = z.infer<typeof draft> & {
  id: string;
  createdBy: string;
  status: Status;
  createdAt: string;
  history: Entry[];
};
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export type User = { role: Role; id: string };
export type DraftFields = z.infer<typeof draft>;
export function assertCanEdit(item: Item, user: User) {
  if (user.role !== "Creator" || user.id !== item.createdBy)
    throw new Problem(403, "Only the owner can edit a draft.");
  if (item.status !== "Draft")
    throw new Problem(409, "Only drafts can be edited.");
}

export function canViewRequest(item: Item, user: User): boolean {
  return user.role === "Creator"
    ? item.createdBy === user.id
    : item.status !== "Draft";
}

export function accountName(id: string): string {
  if (id === "maya") return "Maya Chen";
  if (id === "leo") return "Leo Park";
  return id;
}
const rules: Record<Action, { role: Role; from: Status[]; to: Status }> = {
  Cancel: { role: "Creator", from: ["Draft", "Submitted"], to: "Cancelled" },
  Submit: { role: "Creator", from: ["Draft"], to: "Submitted" },
  Reject: { role: "Reviewer", from: ["Submitted"], to: "Rejected" },
  Approve: { role: "Reviewer", from: ["Submitted"], to: "Approved" },
};
function permitted(item: Item, user: User, action: Action) {
  return (
    rules[action].role === user.role &&
    (user.role === "Reviewer" || user.id === item.createdBy)
  );
}
export function availableActions(item: Item, user: User) {
  return (Object.keys(rules) as Action[]).filter(
    (action) =>
      permitted(item, user, action) && rules[action].from.includes(item.status),
  );
}
export function transition(item: Item, user: User, action: Action): Status {
  if (!permitted(item, user, action))
    throw new Problem(403, "You cannot perform this action.");
  const rule = rules[action];
  if (!rule.from.includes(item.status))
    throw new Problem(
      409,
      "Cannot " +
        action.toLowerCase() +
        " a request with status " +
        item.status +
        ".",
    );
  return rule.to;
}

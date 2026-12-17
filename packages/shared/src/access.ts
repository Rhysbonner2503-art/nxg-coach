export type Role = "coach" | "client";

export type Actor = {
  id: string;
  role: Role;
  clientId: string | null;
  viewOnly: boolean;
};

export class Forbidden extends Error {
  constructor(message = "Not allowed") {
    super(message);
    this.name = "Forbidden";
  }
}

export class NotFound extends Error {
  constructor(message = "Not found") {
    super(message);
    this.name = "NotFound";
  }
}

export function canReadClient(actor: Actor, clientId: string): boolean {
  if (actor.role === "coach" && !actor.viewOnly) return true;
  return actor.clientId === clientId;
}

/** Protocols are coach-only. A view-as session is treated as the client. */
export function canReadProtocol(actor: Actor): boolean {
  return actor.role === "coach" && !actor.viewOnly;
}

export function canMutate(actor: Actor): boolean {
  return !actor.viewOnly;
}

export function assertCanReadClient(actor: Actor, clientId: string): void {
  if (!canReadClient(actor, clientId)) throw new Forbidden("That client is not yours");
}

export function assertCoach(actor: Actor): void {
  if (!canReadProtocol(actor)) throw new Forbidden("Coach only");
}

export function assertCanMutate(actor: Actor): void {
  if (!canMutate(actor)) throw new Forbidden("Viewing as the client is read only");
}

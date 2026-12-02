/** A guest whose reply arrived after the RSVP window shows as "Replied after the RSVP window", not "No reply". */
import { describe, expect, it } from "vitest";
import { LATE_LABEL, lateRepliers, stateLabel } from "@/lib/dashboard/summary";
import type { Guest } from "@/lib/types";

const g = (id: string, state: Guest["state"]) => ({ id, state }) as Guest;
const reply = (guest_id: string, late: boolean) => ({ guest_id, direction: "in" as const, kind: "reply" as const, late });

describe("late repliers", () => {
  it("a guest with no on-time reply but a late one is labelled as replied late", () => {
    const guests = [g("a", "INVITED"), g("b", "INVITED")];
    const late = lateRepliers(guests, [reply("a", true)]);
    expect(stateLabel(guests[0], late)).toBe(LATE_LABEL);
    expect(stateLabel(guests[1], late)).toBe("No reply");
  });
  it("an on-time answer wins: a guest who said yes in time and wrote again late stays 'Coming'", () => {
    const guests = [g("a", "YES")];
    const late = lateRepliers(guests, [reply("a", false), reply("a", true)]);
    expect(stateLabel(guests[0], late)).toBe("Coming");
  });
  it("on-time replies and outbound emails never count as late", () => {
    const late = lateRepliers([g("a", "INVITED")], [reply("a", false), { guest_id: "a", direction: "out", kind: "reminder", late: false }]);
    expect(late.size).toBe(0);
  });
});

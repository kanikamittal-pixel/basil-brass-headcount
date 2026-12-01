/**
 * INTEGRATION: (1) a guest whose reply is read as YES gets one confirmation email with what was recorded;
 * (2) if the AI reader fails, the guest is NOT sent a clarification or marked declined: the reply is held and re-read.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { tick } from "@/lib/scheduler/tick";
import { retryFailedReadings } from "@/lib/guests/retryFailedReadings";
import { unclearReading, type Reader } from "@/lib/reader/readReply";
import { makeDeps, replyAs, sentOut, stubReader, type TestDeps } from "../support";
import { setupEvent } from "../support";

let d: TestDeps;
let readerDown: boolean;
beforeEach(() => {
  readerDown = false;
  const reader: Reader = async (input, opts) => readerDown
    ? { reading: unclearReading("reader_error"), model: "stub", promptVersion: "test", raw: null }
    : stubReader(input, opts);
  d = makeDeps(reader);
});
const kinds = async (eventId: string, guestId: string) => (await sentOut(d, eventId)).filter((m) => m.guest_id === guestId).map((m) => m.kind);

describe("confirmation email", () => {
  it("a YES gets exactly one confirmation with party size and dietary needs; a NO gets none", async () => {
    const { eventId, guests } = await setupEvent(d, { guests: 2 });
    await tick(d);
    await replyAs(d, guests[0], "yes, +1, I'm vegetarian");
    await replyAs(d, guests[1], "no, can't make it");
    await tick(d); await tick(d);
    const conf = (await sentOut(d, eventId)).filter((m) => m.kind === "confirmation");
    expect(conf).toHaveLength(1);
    expect(conf[0].to_email).toBe(guests[0].email);
    expect(conf[0].subject).toContain("Thanks, we've got your RSVP");
    expect(conf[0].body).toContain("Party: 2 people (you + 1)");
    expect(conf[0].body).toContain("you: vegetarian");
    expect(conf[0].body).toContain("just reply to this email");
  });
  it("no confirmation after the window has closed", async () => {
    const { eventId, guests } = await setupEvent(d, { guests: 1, window: 30 });
    await tick(d);
    d.clock.advanceMinutes(31);
    await replyAs(d, guests[0], "yes");
    await tick(d);
    expect(await kinds(eventId, guests[0].id)).not.toContain("confirmation");
  });
});

describe("AI reader failure is the app's problem, not the guest's", () => {
  it("a clear reply that cannot be read gets no clarification, is re-read when the reader is back, then confirmed", async () => {
    const { eventId, guests } = await setupEvent(d, { guests: 1 });
    await tick(d);
    readerDown = true;
    expect((await replyAs(d, guests[0], "Yes, I will come. (Alone)")).action).toBe("reader_failed");
    await retryFailedReadings(d); await tick(d);
    expect((await d.store.getGuest(guests[0].id))!.state).toBe("INVITED");
    expect(await kinds(eventId, guests[0].id)).not.toContain("clarification");
    readerDown = false;
    expect(await retryFailedReadings(d)).toBe(1);
    await tick(d);
    expect((await d.store.getGuest(guests[0].id))!.state).toBe("YES");
    expect(await kinds(eventId, guests[0].id)).toEqual(["invite", "confirmation"]);
  });
  it("two replies that both failed are re-read in order, and the guest is never wrongly declined", async () => {
    const { guests } = await setupEvent(d, { guests: 1 });
    await tick(d);
    readerDown = true;
    await replyAs(d, guests[0], "no, sorry");
    d.clock.advanceMinutes(1);
    await replyAs(d, guests[0], "actually yes, I can come after all");
    expect((await d.store.getGuest(guests[0].id))!).toMatchObject({ state: "INVITED", do_not_contact: false });
    readerDown = false;
    expect(await retryFailedReadings(d)).toBe(2);
    expect((await d.store.getGuest(guests[0].id))!.state).toBe("YES"); // the later reply wins
    expect(await retryFailedReadings(d)).toBe(0); // nothing left to re-read
  });
});

import { createRsvpPayload } from "./rsvp";

describe("createRsvpPayload", () => {
  it("trims the guest name and preserves the idempotency key", () => {
    expect(createRsvpPayload({ guestName: "  Tejas  ", attending: true, partySize: 2 }, "request-1"))
      .toEqual({ request_id: "request-1", guest_name: "Tejas", attending: true, party_size: 2 });
  });

  it("allows a decline with zero guests", () => {
    expect(createRsvpPayload({ guestName: "Guest", attending: false, partySize: 0 }, "request-2").party_size)
      .toBe(0);
  });

  it("rejects blank names and missing request IDs", () => {
    expect(() => createRsvpPayload({ guestName: "  ", attending: true, partySize: 1 }, "request"))
      .toThrow("Enter your name.");
    expect(() => createRsvpPayload({ guestName: "Guest", attending: true, partySize: 1 }, " "))
      .toThrow("A request ID is required.");
  });

  it.each([0, 7, 1.5])("rejects invalid attending party size %s", (partySize) => {
    expect(() => createRsvpPayload({ guestName: "Guest", attending: true, partySize }, "request"))
      .toThrow();
  });

  it("rejects a declined response carrying guests", () => {
    expect(() => createRsvpPayload({ guestName: "Guest", attending: false, partySize: 1 }, "request"))
      .toThrow("Declined RSVPs must have a party size of zero.");
  });
});

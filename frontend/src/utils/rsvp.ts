export type RsvpPayload = {
  request_id: string;
  guest_name: string;
  attending: boolean;
  party_size: number;
};

export function createRsvpPayload(
  input: { guestName: string; attending: boolean; partySize: number },
  requestId: string,
): RsvpPayload {
  const guestName = input.guestName.trim();
  if (!guestName) throw new Error("Enter your name.");
  if (!requestId.trim()) throw new Error("A request ID is required.");
  if (!Number.isInteger(input.partySize)) throw new Error("Party size must be a whole number.");
  if (input.attending && (input.partySize < 1 || input.partySize > 6)) {
    throw new Error("Attending guests must have a party size from 1 to 6.");
  }
  if (!input.attending && input.partySize !== 0) {
    throw new Error("Declined RSVPs must have a party size of zero.");
  }
  return {
    request_id: requestId,
    guest_name: guestName,
    attending: input.attending,
    party_size: input.partySize,
  };
}

CREATE TABLE IF NOT EXISTS guest_rsvps (
    wedding_id UUID NOT NULL REFERENCES weddings(id) ON DELETE CASCADE,
    request_id UUID NOT NULL,
    guest_name VARCHAR(100) NOT NULL,
    attending BOOLEAN NOT NULL,
    party_size INTEGER NOT NULL,
    PRIMARY KEY (wedding_id, request_id),
    CHECK (
        (attending AND party_size BETWEEN 1 AND 6)
        OR (NOT attending AND party_size = 0)
    )
);

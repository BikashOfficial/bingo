export function normalizeRoomCode(code) {
  const normalized = code?.trim().toUpperCase();
  return /^[A-Z0-9]{6}$/.test(normalized || '') ? normalized : '';
}

export function roomInvitePath(section, code) {
  if (!section) return `/?room=${normalizeRoomCode(code)}`;
  return `/join/${section}/${normalizeRoomCode(code)}`;
}

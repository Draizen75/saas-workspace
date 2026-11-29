/**
 * Returns 1-2 uppercase initials for an avatar from a display name or email.
 */
export function getInitials(value: string): string {
  const parts = value.trim().split(/\s+/);
  if (parts.length >= 2 && parts[0] && parts[1]) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return value.slice(0, 2).toUpperCase();
}

/**
 * Formats an ISO timestamp into a compact relative time string.
 */
export function formatRelativeTime(iso: string, compact = false): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return compact ? `${mins}m` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return compact ? `${hrs}h` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return compact ? `${days}d` : `${days}d ago`;
}

import { sha256HexSync } from '@/lib/crypto/sha256';
import type {
  HashedRosterEntry,
  OperationRosterDocument,
} from '@/lib/types/domain';

/**
 * Computes deterministic SHA-256 hash of a normalized email address.
 * Plaintext email addresses are never persisted inside roster.json.
 */
export function hashOperatorEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return '';
  return sha256HexSync(normalized);
}

export function createEmptyOperationRoster(
  operationId: string
): OperationRosterDocument {
  return {
    version: '1.0.0',
    hashAlgorithm: 'sha256',
    operationId,
    entries: [],
  };
}

export function normalizeOperationRoster(
  raw: unknown,
  fallbackOperationId: string
): OperationRosterDocument | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const rec = raw as Partial<OperationRosterDocument>;
  const rawEntries = Array.isArray(rec.entries) ? rec.entries : [];

  const entries: HashedRosterEntry[] = [];
  const seenHashes = new Set<string>();

  for (const item of rawEntries) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Partial<HashedRosterEntry>;
    const emailHash =
      typeof entry.emailHash === 'string'
        ? entry.emailHash.trim().toLowerCase()
        : '';
    const opTeamId =
      typeof entry.opTeamId === 'string' ? entry.opTeamId.trim() : '';

    if (!/^[a-f0-9]{64}$/.test(emailHash) || !opTeamId) continue;
    if (seenHashes.has(emailHash)) continue;
    seenHashes.add(emailHash);

    const callsignHint =
      typeof entry.callsignHint === 'string' && entry.callsignHint.trim()
        ? entry.callsignHint.trim()
        : undefined;

    entries.push({
      emailHash,
      opTeamId,
      ...(callsignHint ? { callsignHint } : {}),
    });
  }

  return {
    version: '1.0.0',
    hashAlgorithm: 'sha256',
    operationId:
      typeof rec.operationId === 'string' && rec.operationId.trim()
        ? rec.operationId.trim()
        : fallbackOperationId,
    entries,
  };
}

export function addHashedEmailToRoster(
  roster: OperationRosterDocument | undefined,
  operationId: string,
  plainEmail: string,
  opTeamId: string,
  callsignHint?: string
): OperationRosterDocument {
  const base = roster ?? createEmptyOperationRoster(operationId);
  const emailHash = hashOperatorEmail(plainEmail);
  if (!emailHash || !opTeamId.trim()) return base;

  const cleanHint = callsignHint?.trim() || undefined;
  const filtered = base.entries.filter((e) => e.emailHash !== emailHash);

  return {
    version: '1.0.0',
    hashAlgorithm: 'sha256',
    operationId,
    entries: [
      ...filtered,
      {
        emailHash,
        opTeamId: opTeamId.trim(),
        ...(cleanHint ? { callsignHint: cleanHint } : {}),
      },
    ],
  };
}

export function removeHashFromRoster(
  roster: OperationRosterDocument | undefined,
  emailHash: string
): OperationRosterDocument | undefined {
  if (!roster) return undefined;
  return {
    ...roster,
    entries: roster.entries.filter((e) => e.emailHash !== emailHash),
  };
}

export function matchEmailAgainstRoster(
  plainEmail: string | null | undefined,
  roster: OperationRosterDocument | undefined
): HashedRosterEntry | null {
  if (!plainEmail || !roster || roster.entries.length === 0) return null;
  const targetHash = hashOperatorEmail(plainEmail);
  if (!targetHash) return null;
  return roster.entries.find((e) => e.emailHash === targetHash) ?? null;
}

export function formatShortHash(emailHash: string): string {
  if (emailHash.length <= 14) return emailHash;
  return `${emailHash.slice(0, 8)}…${emailHash.slice(-6)}`;
}

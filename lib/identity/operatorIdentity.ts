import type { LayerAuthorSignature, OperatorIdentity } from '@/lib/types/domain';

export function sanitizeFilenameSegment(
  value: string,
  fallback: string,
  lowercase = false
): string {
  const normalized = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const result = lowercase ? normalized.toLowerCase() : normalized;
  return result || fallback;
}

export function slugifyIdentityToken(
  value: string,
  fallback = 'operator'
): string {
  return sanitizeFilenameSegment(value, fallback, true);
}

export function normalizeUserId(value: string, fallback = 'usr-local-01'): string {
  return sanitizeFilenameSegment(value, fallback, false);
}

export function resolveFilenameUserName(
  identity: Pick<OperatorIdentity, 'displayName'>
): string {
  const trimmed = identity.displayName.trim();
  if (!trimmed) return 'user';
  return sanitizeFilenameSegment(trimmed, 'user', false);
}

export function createDefaultOperatorIdentity(): OperatorIdentity {
  return {
    uid: 'usr-local-01',
    displayName: '',
    opTeamId: 'zwiad',
    identityMode: 'local_self_asserted',
    publicKeyFingerprint: null,
    centralIssuerUrl: null,
  };
}

export function generateLocalOperatorUid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `usr-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `usr-${Date.now().toString(36)}`;
}

export function resolveOperatorDisplayName(identity: OperatorIdentity): string {
  return identity.displayName.trim() || 'user';
}

export function toLayerAuthorSignature(
  identity: OperatorIdentity
): LayerAuthorSignature {
  return {
    uid: identity.uid,
    displayName: resolveOperatorDisplayName(identity),
    identityMode: identity.identityMode,
    publicKeyFingerprint: identity.publicKeyFingerprint,
    signature: null,
  };
}

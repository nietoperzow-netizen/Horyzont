import type { LayerAuthorSignature, OperatorIdentity } from '@/lib/types/domain';

export function slugifyIdentityToken(
  value: string,
  fallback = 'operator'
): string {
  const normalized = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || fallback;
}

export function normalizeUserId(value: string, fallback = 'usr-local-01'): string {
  return slugifyIdentityToken(value, fallback);
}

export function createDefaultOperatorIdentity(): OperatorIdentity {
  return {
    uid: 'usr-local-01',
    displayName: '',
    teamId: 'zwiad',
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
  return identity.displayName.trim() || identity.uid || 'Operator';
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

import { DEFAULT_TENANT_ID } from '../data/tenants';
import {
  ROLE_LABELS,
  getBrigadeById,
  isDesignatedBastiKohse,
  isDesignatedMartinBehrens,
} from '../data/warnowWest';
import { BrigadeId, TenantConfig, UserRole } from '../types';

export interface IdentitySubject {
  displayName: string;
  username?: string;
  rank?: string;
  brigadeId: BrigadeId;
  departmentName?: string;
  role: UserRole;
}

export interface ScopedOperatorIdentity {
  isOwner: boolean;
  isMaskedForTenant: boolean;
  displayName: string;
  username?: string;
  rank: string;
  unitLabel: string;
  roleLabel: string;
  commanderLine: string;
}

/**
 * Identifies the platform owner (Inhaber).
 */
export function isPlatformOwner(subject: {
  role?: UserRole;
  displayName?: string;
  username?: string;
}): boolean {
  return (
    subject.role === 'amtswehrfuehrer' ||
    isDesignatedMartinBehrens(subject.displayName || '', subject.username || '') ||
    isDesignatedBastiKohse(subject.displayName || '', subject.username || '')
  );
}

/**
 * Resolves how a user's identity is presented and persisted inside a given Amt:
 * - Amt Warnow-West (DEFAULT_TENANT_ID): full personal details (name, username, rank, FF Stäbelow) + role "Inhaber".
 * - All other Ämter: the platform owner appears strictly as "Administrator" without personal Warnow-West details.
 */
export function getScopedOperatorIdentity(
  subject: IdentitySubject,
  activeTenant: Pick<TenantConfig, 'id' | 'name' | 'shortName'>
): ScopedOperatorIdentity {
  const isOwner = isPlatformOwner(subject);
  const isWarnowWest = activeTenant.id === DEFAULT_TENANT_ID;

  if (isOwner && !isWarnowWest) {
    return {
      isOwner: true,
      isMaskedForTenant: true,
      displayName: 'Administrator',
      username: undefined,
      rank: 'Administrator',
      unitLabel: 'Administrator',
      roleLabel: 'Administrator',
      commanderLine: 'Administrator',
    };
  }

  const unitLabel =
    subject.departmentName ||
    (isWarnowWest ? getBrigadeById(subject.brigadeId).name : activeTenant.name);
  const shortUnit =
    subject.departmentName ||
    (isWarnowWest ? getBrigadeById(subject.brigadeId).shortName : activeTenant.shortName);

  return {
    isOwner,
    isMaskedForTenant: false,
    displayName: subject.displayName,
    username: subject.username,
    rank: subject.rank || '',
    unitLabel,
    roleLabel: ROLE_LABELS[subject.role] || 'Einsatzkraft',
    commanderLine: `${subject.displayName} (${shortUnit})`,
  };
}

/**
 * Normalizes stored display names (e.g. announcement authors, chat senders)
 * so the owner's personal name never leaks into other Ämter.
 */
export function maskOwnerNameForTenant(rawName: string, tenantId: string): string {
  if (
    tenantId !== DEFAULT_TENANT_ID &&
    (isDesignatedMartinBehrens(rawName) || isDesignatedBastiKohse(rawName))
  ) {
    return 'Administrator';
  }
  return rawName;
}

/**
 * Normalizes legacy stored role strings (such as "Administrator (Amtswehrführung)").
 */
export function normalizeDisplayedRoleLabel(rawRole: string, tenantId: string): string {
  const lower = (rawRole || '').toLowerCase();
  if (
    lower.includes('amtswehrf') &&
    (lower.includes('admin') || lower === 'amtswehrführung' || lower === 'amtswehrführer')
  ) {
    return tenantId === DEFAULT_TENANT_ID ? 'Inhaber' : 'Administrator';
  }
  return rawRole;
}

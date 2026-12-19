import { ClientProject, User } from '../types';

/**
 * Returns true if the project is not archived.
 */
export function isNonArchivedProject(project: ClientProject): boolean {
  return !project.isArchived && project.status !== 'ARCHIVED';
}

/**
 * Returns true if the project is currently active (not archived and not completed).
 */
export function isActiveProject(project: ClientProject): boolean {
  return (
    isNonArchivedProject(project) &&
    project.status !== 'COMPLETED' &&
    (project.progress ?? 0) < 100
  );
}

/**
 * Checks whether a project belongs to a given client user,
 * preferring the explicit `clientId` foreign key and falling back to email/company/name matching.
 */
export function isProjectOwnedByClient(
  project: ClientProject,
  client: Pick<User, 'id' | 'email' | 'name' | 'company'> | null | undefined
): boolean {
  if (!client) return false;

  if (project.clientId && client.id && project.clientId === client.id) {
    return true;
  }

  // If project is explicitly linked to a different client ID, do not match via fuzzy name/company
  if (project.clientId && client.id && project.clientId !== client.id) {
    return false;
  }

  const emailLower = client.email?.trim().toLowerCase();
  const compLower = client.company?.trim().toLowerCase();
  const nameLower = client.name?.trim().toLowerCase();

  return Boolean(
    (emailLower && project.clientEmail?.trim().toLowerCase() === emailLower) ||
      (compLower && project.clientName?.toLowerCase().includes(compLower)) ||
      (nameLower && project.clientName?.toLowerCase().includes(nameLower))
  );
}

/**
 * Returns active (non-archived, in-progress) projects owned by the given client user.
 */
export function getClientActiveProjects(
  projects: ClientProject[],
  client: Pick<User, 'id' | 'email' | 'name' | 'company'> | null | undefined
): ClientProject[] {
  return projects.filter((p) => isActiveProject(p) && isProjectOwnedByClient(p, client));
}

/**
 * Finds the registered CLIENT user linked to a project.
 */
export function findClientUserForProject(
  project: ClientProject,
  users: User[]
): User | undefined {
  if (project.clientId) {
    const byId = users.find((u) => u.id === project.clientId);
    if (byId) return byId;
  }
  const emailLower = project.clientEmail?.trim().toLowerCase();
  if (!emailLower) return undefined;
  return users.find(
    (u) => u.role === 'CLIENT' && u.email?.trim().toLowerCase() === emailLower
  );
}


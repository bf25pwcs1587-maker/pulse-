export type WorkspaceId = 'pulsecare' | 'assignment2' | 'assignment3';

export interface WorkspaceRouteMeta {
  id: WorkspaceId;
  path: string;
  label: string;
  shortTitle: string;
}

export const WORKSPACE_ROUTES: Record<WorkspaceId, WorkspaceRouteMeta> = {
  pulsecare: {
    id: 'pulsecare',
    path: '/',
    label: 'PulseCare OPD',
    shortTitle: 'PulseCare OPD · Outpatient Clinic Portal',
  },
  assignment2: {
    id: 'assignment2',
    path: '/assignment-2',
    label: 'Assignment #2',
    shortTitle: 'Assignment #2 · Architecture, Patterns & Playbook',
  },
  assignment3: {
    id: 'assignment3',
    path: '/assignment-3',
    label: 'Assignment #3',
    shortTitle: 'Assignment #3 · Testing Strategy & Stage-Wise QA Plan',
  },
};

export function resolveWorkspaceFromUrl(pathname: string, search = ''): WorkspaceId {
  const params = new URLSearchParams(search);
  const queryView = params.get('workspace')?.trim().toLowerCase();
  if (queryView === 'assignment2' || queryView === 'assignment-2') return 'assignment2';
  if (queryView === 'assignment3' || queryView === 'assignment-3') return 'assignment3';
  if (queryView === 'pulsecare') return 'pulsecare';

  const normalized = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  if (normalized === '/assignment-2' || normalized === '/assignment2') return 'assignment2';
  if (normalized === '/assignment-3' || normalized === '/assignment3') return 'assignment3';
  return 'pulsecare';
}

export function getWorkspacePath(id: WorkspaceId): string {
  return WORKSPACE_ROUTES[id].path;
}

export function getWorkspaceDocumentTitle(id: WorkspaceId, projectName: string): string {
  switch (id) {
    case 'assignment2':
      return `Assignment #2 — ${projectName} Architecture & Design Patterns`;
    case 'assignment3':
      return `Assignment #3 — ${projectName} Testing Strategy & QA Plan`;
    case 'pulsecare':
    default:
      return `${projectName} — Outpatient Clinic Portal`;
  }
}

export const ROLE_LABELS = {
  admin: 'Administrateur',
  dg: 'Directeur Général',
  directeur_technique: 'Directeur Technique',
  ingenieur: 'Ingénieur',
  chef_equipe: "Chef d'équipe",
  superviseur: 'Superviseur',
  securite: 'Sécurité',
};

export const ROLE_CONFIG = {
  admin: {
    defaultTab: 'live',
    allowedTabs: ['live', 'map_editor', 'analytics', 'history', 'admin'],
    canEditMap: true,
    canManageTech: true,
    canManageUsers: true,
    executiveOnly: false,
    showTechDiag: true,
  },
  dg: {
    defaultTab: 'analytics',
    allowedTabs: ['analytics'],
    canEditMap: false,
    canManageTech: false,
    canManageUsers: false,
    executiveOnly: true,
    showTechDiag: false,
  },
  directeur_technique: {
    defaultTab: 'analytics',
    allowedTabs: ['analytics', 'live', 'map_editor', 'history'],
    canEditMap: true,
    canManageTech: false,
    canManageUsers: false,
    executiveOnly: false,
    showTechDiag: false,
  },
  ingenieur: {
    defaultTab: 'live',
    allowedTabs: ['live', 'map_editor', 'history', 'admin'],
    canEditMap: true,
    canManageTech: true,
    canManageUsers: false,
    executiveOnly: false,
    showTechDiag: true,
  },
  chef_equipe: {
    defaultTab: 'live',
    allowedTabs: ['live', 'analytics', 'history'],
    canEditMap: false,
    canManageTech: false,
    canManageUsers: false,
    executiveOnly: false,
    showTechDiag: false,
  },
  superviseur: {
    defaultTab: 'live',
    allowedTabs: ['live', 'analytics', 'history'],
    canEditMap: false,
    canManageTech: false,
    canManageUsers: false,
    executiveOnly: false,
    showTechDiag: false,
  },
  securite: {
    defaultTab: 'live',
    allowedTabs: ['live', 'history'],
    canEditMap: false,
    canManageTech: false,
    canManageUsers: false,
    executiveOnly: false,
    showTechDiag: false,
  },
};

export function getRoleConfig(role) {
  return ROLE_CONFIG[role] || ROLE_CONFIG.chef_equipe;
}

export const ROLE_LABELS = {
  super_admin: 'Super Administrateur',
  admin: 'Administrateur',
  dg: 'Directeur Général',
  directeur_technique: 'Directeur Technique',
  ingenieur: 'Ingénieur',
  chef_equipe: "Chef d'équipe",
  superviseur: 'Superviseur',
  securite: 'Sécurité',
};

export const LAYOUT_MODES = [
  { id: 'cockpit', label: 'Cockpit Split-View', description: 'Header ancré, ruban KPI et plan + panneau latéral' },
  { id: 'sidebar', label: 'Sidebar Technique', description: 'Navigation latérale sombre et plein espace métier' },
  { id: 'scada', label: 'Terminal SCADA', description: 'Haute densité, angles nets et télémétrie monospace' },
  { id: 'map_first', label: 'Map-First (SIG)', description: 'Plan prioritaire plein écran et tiroir latéral' },
  { id: 'editorial', label: 'Éditorial Industriel', description: 'Vue aérée sans ombres, orientée KPI & Direction' },
  { id: 'command_center', label: 'Centre de Commandement (NOC)', description: 'Bandeau Super Admin, santé système et console Audit & Logs' },
];

export const ROLE_CONFIG = {
  super_admin: {
    layoutMode: 'command_center',
    defaultTab: 'live',
    allowedTabs: ['live', 'map_editor', 'analytics', 'history', 'admin'],
    canEditMap: true,
    canManageTech: true,
    canManageUsers: true,
    canViewLogs: true,
    executiveOnly: false,
    showTechDiag: true,
  },
  admin: {
    layoutMode: 'sidebar',
    defaultTab: 'live',
    allowedTabs: ['live', 'map_editor', 'analytics', 'history', 'admin'],
    canEditMap: true,
    canManageTech: true,
    canManageUsers: true,
    executiveOnly: false,
    showTechDiag: true,
  },
  dg: {
    layoutMode: 'editorial',
    defaultTab: 'analytics',
    allowedTabs: ['analytics'],
    canEditMap: false,
    canManageTech: false,
    canManageUsers: false,
    executiveOnly: true,
    showTechDiag: false,
  },
  directeur_technique: {
    layoutMode: 'editorial',
    defaultTab: 'analytics',
    allowedTabs: ['analytics', 'live', 'map_editor', 'history'],
    canEditMap: true,
    canManageTech: false,
    canManageUsers: false,
    executiveOnly: false,
    showTechDiag: false,
  },
  ingenieur: {
    layoutMode: 'scada',
    defaultTab: 'live',
    allowedTabs: ['live', 'map_editor', 'history', 'admin'],
    canEditMap: true,
    canManageTech: true,
    canManageUsers: false,
    executiveOnly: false,
    showTechDiag: true,
  },
  chef_equipe: {
    layoutMode: 'cockpit',
    defaultTab: 'live',
    allowedTabs: ['live', 'analytics', 'history'],
    canEditMap: false,
    canManageTech: false,
    canManageUsers: false,
    executiveOnly: false,
    showTechDiag: false,
  },
  superviseur: {
    layoutMode: 'cockpit',
    defaultTab: 'live',
    allowedTabs: ['live', 'analytics', 'history'],
    canEditMap: false,
    canManageTech: false,
    canManageUsers: false,
    executiveOnly: false,
    showTechDiag: false,
  },
  securite: {
    layoutMode: 'map_first',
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

export function resolveRoleConfig(user, rolesList = []) {
  const fromList = Array.isArray(rolesList) ? rolesList.find((r) => r.code === user?.role) : null;
  const src = fromList || user?.role_config;
  if (src) {
    return {
      layoutMode: src.layout_mode || 'cockpit',
      defaultTab: src.default_tab || 'live',
      allowedTabs: Array.isArray(src.allowed_tabs) && src.allowed_tabs.length > 0 ? src.allowed_tabs : ['live'],
      canEditMap: Boolean(src.can_edit_map),
      canManageTech: Boolean(src.can_manage_tech),
      canManageUsers: Boolean(src.can_manage_users),
      canViewLogs: Boolean(src.can_view_logs) || user?.role === 'super_admin',
      executiveOnly: Boolean(src.executive_only),
      showTechDiag: Boolean(src.show_tech_diag),
      label: src.label || ROLE_LABELS[user?.role] || user?.role,
    };
  }
  const fallback = getRoleConfig(user?.role);
  return { ...fallback, label: ROLE_LABELS[user?.role] || user?.role };
}

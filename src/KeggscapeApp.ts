import type { AppContext, CyAppWithLifecycle } from 'cyweb/ApiTypes'
// From package.json. Do not import that file itself: all of it would end up in
// the browser bundle.
import { description, displayName, id, version } from 'virtual:cyweb-app-meta'

import { registerContextMenus } from './contextMenus'
import { openImportDialog } from './ImportDialog'

export const KeggscapeApp: CyAppWithLifecycle = {
  id,
  name: displayName,
  description,
  version,
  apiVersion: '1.0',

  resources: [
    {
      slot: 'apps-menu',
      id: 'ImportKgml',
      label: 'Import KEGG Pathway (KGML)...',
      tooltip: 'Create a network from KEGG pathway files',
      onClick: (apis) => openImportDialog(apis),
    },
  ],

  mount(context: AppContext): void {
    registerContextMenus(context)
  },

  // The host removes the menu items.
  unmount(): void {},
}

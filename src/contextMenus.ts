import type { AppContext } from 'cyweb/ApiTypes'

import { openImportDialog, openMessage } from './ImportDialog'
import { normalizePathwayId } from './kgml/keggId'
import { addLinkOut } from './recipes/link-out-from-node'

const NOT_A_PAGE = 'about:blank'

/**
 * KEGG_LINK holds a whole address, and comes from the user's file: open web
 * pages only. Old files have http links, which KEGG redirects to https.
 */
export const keggPage = (encodedLink: string): string => {
  const link = decodeURIComponent(encodedLink)
  return /^https?:\/\//i.test(link)
    ? link.replace(/^http:/i, 'https:')
    : NOT_A_PAGE
}

export function registerContextMenus({ apis }: AppContext): void {
  const results = [
    addLinkOut(apis, {
      label: 'KEGG: View details in web browser',
      column: 'KEGG_LINK',
      url: keggPage,
    }),
    apis.contextMenu.addContextMenuItem({
      label: 'KEGG: Import this linked pathway...',
      targetTypes: ['node'],
      handler: ({ networkId, id }) => {
        if (id === undefined) return
        const row = apis.table.getRow(networkId, 'node', id)
        const { KEGG_NODE_TYPE: type, KEGG_ID: ids } = row.success
          ? row.data.row
          : {}
        const pathwayId =
          type === 'map' && Array.isArray(ids)
            ? normalizePathwayId(String(ids[0]))
            : undefined
        if (pathwayId === undefined) {
          openMessage(
            apis,
            'This node does not link to another KEGG pathway. Choose one of the rounded pathway nodes.',
          )
        } else openImportDialog(apis, pathwayId)
      },
    }),
  ]
  for (const result of results) {
    if (!result.success) console.error('[KEGGscape]', result.error.message)
  }
}

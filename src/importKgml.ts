import type { ApiResult, AppContextApis } from 'cyweb/ApiTypes'

import { buildCx2 } from './kgml/buildCx2'
import { mapPathway } from './kgml/mapPathway'
import { KgmlError, parseKgml } from './kgml/parseKgml'

export interface ImportedPathway {
  networkId: string
  name: string
  nodeCount: number
  edgeCount: number
}

/** Create a network from the text of a KGML file, and show it. */
export async function importKgml(
  apis: Pick<AppContextApis, 'network'>,
  xml: string,
): Promise<ApiResult<ImportedPathway>> {
  try {
    const pathway = parseKgml(xml)
    // Loaded on first use: it is much larger than the rest of the app.
    const { default: compoundNames } = await import('./data/compoundNames.json')
    const mapped = mapPathway(pathway, compoundNames)
    const created = apis.network.createNetworkFromCx2({
      cxData: buildCx2(mapped),
    })
    if (!created.success) return created
    return {
      success: true,
      data: {
        networkId: created.data.networkId,
        name: String(mapped.attributes.name),
        nodeCount: mapped.nodes.length,
        edgeCount: mapped.edges.length,
      },
    }
  } catch (error) {
    return {
      success: false,
      error: {
        code: error instanceof KgmlError ? 'KEGGSCAPE_KGML' : 'KEGGSCAPE_IMPORT',
        severity: 'error',
        message: error instanceof Error ? error.message : String(error),
      },
    }
  }
}

/** Mapped pathway -> CX2, the format Cytoscape Web creates networks from. */
import type { Cx2 } from 'cyweb/ApiTypes'

import { keggStyle } from './keggStyle'
import type { Attributes, MappedPathway } from './mapPathway'

const declare = (
  columns: Record<string, string>,
): Record<string, { d: string }> =>
  Object.fromEntries(Object.entries(columns).map(([name, d]) => [name, { d }]))

// Every column is declared, also when this pathway has no value for it: the
// style's mappings refer to them.
const NODE_COLUMNS = declare({
  name: 'string',
  KEGG_ID: 'list_of_string',
  KEGG_NODE_TYPE: 'string',
  KEGG_NODE_LABEL: 'string',
  KEGG_NODE_LABEL_LIST: 'list_of_string',
  KEGG_NODE_LABEL_LIST_FIRST: 'string',
  KEGG_NODE_REACTIONID: 'string',
  KEGG_LINK: 'string',
  KEGG_GROUP_MEMBERS: 'list_of_string',
  KEGG_NODE_X: 'double',
  KEGG_NODE_Y: 'double',
  KEGG_NODE_WIDTH: 'double',
  KEGG_NODE_HEIGHT: 'double',
  KEGG_NODE_SHAPE: 'string',
  KEGG_NODE_LABEL_COLOR: 'string',
  KEGG_NODE_FILL_COLOR: 'string',
})

const EDGE_COLUMNS = declare({
  name: 'string',
  interaction: 'string',
  KEGG_RELATION_TYPE: 'string',
  KEGG_REACTION_TYPE: 'string',
  KEGG_REACTION_GENE: 'string',
  KEGG_EDGE_SUBTYPES: 'list_of_string',
  KEGG_EDGE_LABEL: 'string',
  KEGG_EDGE_LINE_STYLE: 'string',
  KEGG_EDGE_ARROW: 'string',
  KEGG_EDGE_COLOR: 'string',
  KEGG_EDGE_COLOR_BG: 'string',
})

const declareStrings = (attributes: Attributes): Record<string, { d: string }> =>
  Object.fromEntries(Object.keys(attributes).map((key) => [key, { d: 'string' }]))

export function buildCx2(pathway: MappedPathway): Cx2 {
  const { nodes, edges } = pathway
  return [
    { CXVersion: '2.0', hasFragments: false },
    {
      metaData: [
        { name: 'attributeDeclarations', elementCount: 1 },
        { name: 'networkAttributes', elementCount: 1 },
        { name: 'nodes', elementCount: nodes.length },
        { name: 'edges', elementCount: edges.length },
        { name: 'visualProperties', elementCount: 1 },
        { name: 'visualEditorProperties', elementCount: 1 },
      ],
    },
    {
      attributeDeclarations: [
        {
          networkAttributes: declareStrings(pathway.attributes),
          nodes: NODE_COLUMNS,
          edges: EDGE_COLUMNS,
        },
      ],
    },
    { networkAttributes: [pathway.attributes] },
    { nodes: nodes.map(({ id, x, y, attributes: v }) => ({ id, x, y, v })) },
    {
      edges: edges.map(({ id, source: s, target: t, attributes: v }) => ({
        id,
        s,
        t,
        v,
      })),
    },
    { visualProperties: [keggStyle(pathway.isGlobal)] },
    {
      visualEditorProperties: [
        { properties: { nodeSizeLocked: false, arrowColorMatchesEdge: true } },
      ],
    },
    { status: [{ success: true }] },
  ]
}

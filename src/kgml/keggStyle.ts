/**
 * KEGGscape's two visual styles, as CX2 visual properties. A port of
 * KGMLVisualStyleBuilder.java. Opacity is 0-1 here, and 0-255 there.
 *
 * Cytoscape Web has one kind of dash, so LONG_DASH is `dashed` and DOT is
 * `dotted`. It has no half arrow: "indirect effect" gets a full one.
 */

type Value = string | number | Record<string, string | number>
type Mapping = {
  type: 'PASSTHROUGH' | 'DISCRETE'
  definition: {
    attribute: string
    type: string
    map?: Array<{ v: string; vp: Value }>
  }
}

const passthrough = (attribute: string, type = 'string'): Mapping => ({
  type: 'PASSTHROUGH',
  definition: { attribute, type },
})

const discrete = (
  attribute: string,
  type: string,
  values: Record<string, Value>,
): Mapping => ({
  type: 'DISCRETE',
  definition: {
    attribute,
    type,
    map: Object.entries(values).map(([v, vp]) => ({ v, vp })),
  },
})

const byType = (values: Record<string, Value>): Mapping =>
  discrete('KEGG_NODE_TYPE', 'string', values)

/** A list is looked up by its first value, as in Cytoscape Desktop. */
const bySubtype = (values: Record<string, Value>): Mapping =>
  discrete('KEGG_EDGE_SUBTYPES', 'list_of_string', values)

const labelPosition = (below: boolean): Value => ({
  HORIZONTAL_ALIGN: 'center',
  VERTICAL_ALIGN: below ? 'top' : 'center',
  HORIZONTAL_ANCHOR: 'center',
  VERTICAL_ANCHOR: below ? 'bottom' : 'center',
  MARGIN_X: 0,
  MARGIN_Y: below ? 4 : 0,
  JUSTIFICATION: 'center',
})

const opacity = (of255: number): number => Math.round((of255 / 255) * 100) / 100

export function keggStyle(isGlobal: boolean) {
  const node: Record<string, Value> = {
    NODE_SHAPE: 'rectangle',
    NODE_WIDTH: 70,
    NODE_HEIGHT: 70,
    NODE_BACKGROUND_COLOR: isGlobal ? '#FFFFFF' : '#0066BB',
    NODE_BACKGROUND_OPACITY: opacity(240),
    NODE_BORDER_WIDTH: 0,
    NODE_BORDER_COLOR: '#000000',
    NODE_BORDER_OPACITY: 1,
    NODE_LABEL: '',
    NODE_LABEL_COLOR: isGlobal ? '#505050' : '#000000',
    NODE_LABEL_FONT_SIZE: 8,
    NODE_LABEL_MAX_WIDTH: isGlobal ? 150 : 110,
    NODE_LABEL_OPACITY: isGlobal ? opacity(100) : 1,
    NODE_LABEL_POSITION: labelPosition(false),
    NODE_Z_LOCATION: 0,
  }
  const edge: Record<string, Value> = {
    EDGE_WIDTH: isGlobal ? 7 : 1,
    EDGE_LINE_COLOR: '#404040',
    EDGE_TARGET_ARROW_COLOR: '#404040',
    EDGE_LINE_STYLE: 'solid',
    EDGE_TARGET_ARROW_SHAPE: 'none',
    EDGE_SOURCE_ARROW_SHAPE: 'none',
    EDGE_OPACITY: opacity(isGlobal ? 200 : 180),
    EDGE_LABEL: '',
    EDGE_LABEL_COLOR: '#DC143C',
    EDGE_LABEL_FONT_SIZE: 10,
    EDGE_LABEL_OPACITY: 1,
  }

  const nodeMapping: Record<string, Mapping> = {
    NODE_WIDTH: passthrough('KEGG_NODE_WIDTH', 'double'),
    NODE_HEIGHT: passthrough('KEGG_NODE_HEIGHT', 'double'),
    NODE_LABEL: passthrough('KEGG_NODE_LABEL_LIST_FIRST'),
    NODE_LABEL_COLOR: passthrough('KEGG_NODE_LABEL_COLOR'),
    NODE_BACKGROUND_COLOR: passthrough('KEGG_NODE_FILL_COLOR'),
    NODE_SHAPE: byType({
      ortholog: 'rectangle',
      gene: 'rectangle',
      map: 'round-rectangle',
      compound: 'ellipse',
      group: 'rectangle',
    }),
    NODE_LABEL_FONT_SIZE: byType({
      compound: 6,
      ortholog: 9,
      group: 9,
      map: isGlobal ? 14 : 9,
      gene: 9,
    }),
    NODE_LABEL_POSITION: byType({ compound: labelPosition(true) }),
    NODE_BACKGROUND_OPACITY: byType(
      isGlobal ? { group: 0, map: opacity(100) } : { group: 0 },
    ),
    // A group's box lies behind its members, so that they can be clicked.
    NODE_Z_LOCATION: byType({ group: -1 }),
    ...(isGlobal
      ? { NODE_LABEL_OPACITY: byType({ group: 0, map: opacity(240) }) }
      : { NODE_BORDER_WIDTH: byType({ compound: 2, ortholog: 1, group: 1 }) }),
  }
  const edgeMapping: Record<string, Mapping> = {
    EDGE_LABEL: passthrough('KEGG_EDGE_LABEL'),
    EDGE_LINE_COLOR: passthrough('KEGG_EDGE_COLOR'),
    EDGE_TARGET_ARROW_COLOR: passthrough('KEGG_EDGE_COLOR'),
    EDGE_LINE_STYLE: bySubtype({
      maplink: 'dashed',
      'state change': 'dotted',
      'binding/association': 'dashed',
      'indirect effect': 'dashed',
    }),
    EDGE_TARGET_ARROW_SHAPE: bySubtype({
      irreversible: 'triangle',
      activation: 'triangle',
      inhibition: 'tee',
      expression: 'triangle',
      repression: 'tee',
      'indirect effect': 'triangle',
    }),
  }

  return {
    default: {
      node,
      edge,
      network: { NETWORK_BACKGROUND_COLOR: '#FFFFFF' },
    },
    nodeMapping,
    edgeMapping,
  }
}

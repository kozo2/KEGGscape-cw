/**
 * KGML pathway -> nodes and edges with KEGGscape's columns.
 *
 * A port of KEGGscape's KGMLMapper.java. Column names and values are the same,
 * so that tables and tutorials made for the desktop app still apply. The
 * differences:
 *
 * - Position and size columns are numbers, not text: Cytoscape Web maps a
 *   column to a node's width only if it is numeric.
 * - Cytoscape Web has no groups. A KGML group is a box drawn around its
 *   members, and KEGG_GROUP_MEMBERS names them.
 * - A compound without a known name (a glycan, a new compound) is labelled with
 *   its ID instead of nothing.
 * - An edge to an entry that the file lacks is left out.
 * - A linked pathway is labelled with its whole name, commas included.
 * - Line style and arrow depend on all subtypes of a relation, not only the
 *   first, and have columns of their own.
 */
import type { KgmlEntry, KgmlPathway, KgmlRelation } from './parseKgml'

export type CompoundNames = Readonly<Record<string, string>>
export type Attributes = Record<string, string | number | string[]>

export interface MappedNode {
  id: number
  x: number
  y: number
  attributes: Attributes
}

export interface MappedEdge {
  id: number
  source: number
  target: number
  attributes: Attributes
}

export interface MappedPathway {
  /** Global maps draw reactions as thick colored lines, and need their style. */
  isGlobal: boolean
  attributes: Attributes
  nodes: MappedNode[]
  edges: MappedEdge[]
}

const MAP_COLOR = '#89B9CE'
const TITLE_COLOR = '#F5F5F5'
const TEXT_COLOR = '#000000'
const FILL_COLOR = '#FFFFFF'
// Colors for pathway names in global maps, for which KGML has "none".
const GLOBAL_MAP_LABEL_COLOR = '#333333'
const GLOBAL_MAP_FILL_COLOR = '#8FD1E0'

/** Relation subtypes that KEGG draws as text on the edge. */
const EDGE_LABELS: ReadonlyMap<string, string> = new Map([
  ['dissociation', '+'],
  ['missing interaction', '/'],
  ['phosphorylation', '+p'],
  ['dephosphorylation', '-p'],
  ['glycosylation', '+g'],
  ['ubiquitination', '+u'],
  ['methylation', '+m'],
  ['expression', 'e'],
])

const LINE_STYLES: ReadonlyMap<string, string> = new Map([
  ['maplink', 'dashed'],
  ['state change', 'dotted'],
  ['binding/association', 'dashed'],
  ['indirect effect', 'dashed'],
])

const ARROWS: ReadonlyMap<string, string> = new Map([
  ['irreversible', 'triangle'],
  ['activation', 'triangle'],
  ['inhibition', 'tee'],
  ['expression', 'triangle'],
  ['repression', 'tee'],
])

const firstMatch = (
  subtypes: string[],
  values: ReadonlyMap<string, string>,
): string | undefined => subtypes.flatMap((name) => values.get(name) ?? [])[0]

/** "indirect effect" has an arrow only if no other subtype gives one. */
const arrowOf = (subtypes: string[]): string | undefined =>
  firstMatch(subtypes, ARROWS) ??
  (subtypes.includes('indirect effect') ? 'triangle' : undefined)

const GLOBAL_MAPS: ReadonlySet<string> = new Set(['01100', '01110', '01120'])

const color = (value: string | undefined): string | undefined =>
  value === undefined || value === 'none' ? undefined : value

/** Drop the keys whose value is missing: CX2 has no null. */
const defined = (
  values: Record<string, string | number | string[] | undefined>,
): Attributes =>
  Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined),
  ) as Attributes

class PathwayMapper {
  readonly nodes: MappedNode[] = []
  readonly edges: MappedEdge[] = []
  private readonly nodeByEntry = new Map<string, MappedNode>()
  /** Pairs of connected nodes, in both directions. */
  private readonly connected = new Set<string>()

  constructor(
    private readonly pathway: KgmlPathway,
    private readonly compoundNames: CompoundNames,
  ) {}

  mapPathway(): void {
    for (const entry of this.pathway.entries) {
      if (entry.type === 'group') this.addGroup(entry)
      else this.addEntry(entry, this.colors(entry))
    }
    this.addReactions()
    this.addRelations()
    this.labelGroups()
  }

  mapGlobal(): void {
    const lines = new Map<string, KgmlEntry>()
    for (const entry of this.pathway.entries) {
      if (entry.type === 'compound' || entry.type === 'map') {
        const isMap = entry.type === 'map'
        this.addEntry(entry, {
          KEGG_NODE_LABEL_COLOR:
            color(entry.graphics?.fgcolor) ??
            (isMap ? GLOBAL_MAP_LABEL_COLOR : undefined),
          KEGG_NODE_FILL_COLOR:
            color(entry.graphics?.bgcolor) ??
            (isMap ? GLOBAL_MAP_FILL_COLOR : undefined),
        })
      } else {
        // The other entries are lines. A reaction has the ID of its line.
        lines.set(entry.id, entry)
      }
    }
    for (const reaction of this.pathway.reactions) {
      const line = lines.get(reaction.id)
      for (const substrate of reaction.substrates) {
        for (const product of reaction.products) {
          this.addEdge(substrate, product, {
            name: reaction.name,
            interaction: reaction.type,
            KEGG_REACTION_TYPE: reaction.type,
            KEGG_REACTION_GENE: line?.type === 'gene' ? line.name : undefined,
            KEGG_EDGE_COLOR: color(line?.graphics?.fgcolor),
            KEGG_EDGE_COLOR_BG: color(line?.graphics?.bgcolor),
          })
        }
      }
    }
  }

  private uniqueName(entry: KgmlEntry): string {
    return `${this.pathway.name}:${entry.id}`
  }

  private addNode(
    entry: KgmlEntry,
    x: number,
    y: number,
    attributes: Record<string, string | number | string[] | undefined>,
  ): void {
    const node: MappedNode = {
      id: this.nodes.length,
      x,
      y,
      attributes: defined({ KEGG_NODE_X: x, KEGG_NODE_Y: y, ...attributes }),
    }
    this.nodes.push(node)
    this.nodeByEntry.set(entry.id, node)
  }

  private addEntry(
    entry: KgmlEntry,
    extra: Record<string, string | undefined>,
  ): void {
    const { graphics } = entry
    const keggIds = entry.name.split(' ').filter((id) => id !== '')
    const labels = graphics?.name?.split(', ')
    const attributes = {
      name: this.uniqueName(entry),
      KEGG_ID: keggIds,
      KEGG_NODE_TYPE: entry.type,
      KEGG_NODE_REACTIONID: entry.reaction,
      KEGG_LINK: entry.link,
      KEGG_NODE_LABEL: graphics?.name,
      KEGG_NODE_LABEL_LIST: labels,
      KEGG_NODE_LABEL_LIST_FIRST:
        entry.type === 'compound'
          ? (this.compoundName(keggIds[0]) ?? labels?.[0])
          : // The commas of a gene separate aliases; those of a map do not.
            entry.type === 'map'
            ? graphics?.name
            : labels?.[0],
    }

    const coords = graphics?.coords
    if (graphics?.type === 'line' && coords !== undefined) {
      // A line outside a global map becomes a dot halfway between its ends.
      const middle = (first: number, last: number): number =>
        Math.trunc((first + last) / 2)
      this.addNode(
        entry,
        middle(coords[0], coords[coords.length - 2]),
        middle(coords[1], coords[coords.length - 1]),
        {
          ...attributes,
          KEGG_NODE_WIDTH: 1,
          KEGG_NODE_HEIGHT: 1,
          KEGG_NODE_SHAPE: 'circle',
          ...extra,
        },
      )
      return
    }
    this.addNode(entry, graphics?.x ?? 0, graphics?.y ?? 0, {
      ...attributes,
      KEGG_NODE_WIDTH: graphics?.width,
      KEGG_NODE_HEIGHT: graphics?.height,
      KEGG_NODE_SHAPE: graphics?.type,
      ...extra,
    })
  }

  private compoundName(keggId: string | undefined): string | undefined {
    const id = keggId?.replace(/^cpd:/, '')
    return id !== undefined && Object.hasOwn(this.compoundNames, id)
      ? this.compoundNames[id]
      : undefined
  }

  private colors(entry: KgmlEntry): Record<string, string | undefined> {
    const { graphics } = entry
    if (graphics === undefined) return {}
    let fill = color(graphics.bgcolor) ?? FILL_COLOR
    if (graphics.name?.startsWith('TITLE')) fill = TITLE_COLOR
    else if (entry.type === 'map') fill = MAP_COLOR
    return {
      KEGG_NODE_LABEL_COLOR: color(graphics.fgcolor) ?? TEXT_COLOR,
      KEGG_NODE_FILL_COLOR: fill,
    }
  }

  private addGroup(entry: KgmlEntry): void {
    const { graphics } = entry
    if (graphics === undefined) return
    this.addNode(entry, graphics.x ?? 0, graphics.y ?? 0, {
      name: this.uniqueName(entry),
      KEGG_NODE_TYPE: entry.type,
      // Two pixels larger, so that the box shows around its members.
      KEGG_NODE_WIDTH: (graphics.width ?? 0) + 2,
      KEGG_NODE_HEIGHT: (graphics.height ?? 0) + 2,
      KEGG_NODE_SHAPE: graphics.type,
      KEGG_NODE_FILL_COLOR: color(graphics.bgcolor) ?? FILL_COLOR,
    })
  }

  /** After all entries: a group may come before its members. */
  private labelGroups(): void {
    for (const entry of this.pathway.entries) {
      if (entry.type !== 'group') continue
      const group = this.nodeByEntry.get(entry.id)
      const members = entry.components.flatMap(
        (id) => this.nodeByEntry.get(id) ?? [],
      )
      if (group === undefined || members.length === 0) continue
      // Not in the label column: the members already show their names.
      group.attributes.KEGG_NODE_LABEL = members
        .map(({ attributes: a }) => a.KEGG_NODE_LABEL_LIST_FIRST ?? a.name)
        .join(', ')
      group.attributes.KEGG_GROUP_MEMBERS = members.map((member) =>
        String(member.attributes.name),
      )
    }
  }

  private addEdge(
    sourceEntry: string,
    targetEntry: string,
    attributes: Record<string, string | string[] | undefined>,
  ): void {
    const source = this.nodeByEntry.get(sourceEntry)
    const target = this.nodeByEntry.get(targetEntry)
    if (source === undefined || target === undefined) return
    const subtypes = attributes.KEGG_EDGE_SUBTYPES
    this.edges.push({
      id: this.edges.length,
      source: source.id,
      target: target.id,
      attributes: defined({
        ...attributes,
        ...(Array.isArray(subtypes) && {
          KEGG_EDGE_LINE_STYLE: firstMatch(subtypes, LINE_STYLES),
          KEGG_EDGE_ARROW: arrowOf(subtypes),
        }),
      }),
    })
    this.connected.add(`${sourceEntry} ${targetEntry}`)
    this.connected.add(`${targetEntry} ${sourceEntry}`)
  }

  private isConnected(entry1: string, entry2: string): boolean {
    return this.connected.has(`${entry1} ${entry2}`)
  }

  /** substrate -> enzyme -> product */
  private addReactions(): void {
    const lineColors = new Map<string, string>()
    for (const { reaction, graphics } of this.pathway.entries) {
      const lineColor = color(graphics?.fgcolor)
      if (graphics?.type === 'line' && reaction && lineColor) {
        lineColors.set(reaction, lineColor)
      }
    }
    for (const reaction of this.pathway.reactions) {
      const attributes = {
        name: reaction.name,
        interaction: reaction.type,
        KEGG_REACTION_TYPE: reaction.type,
        KEGG_EDGE_SUBTYPES: [reaction.type],
        KEGG_EDGE_COLOR: lineColors.get(reaction.name),
      }
      for (const substrate of reaction.substrates) {
        this.addEdge(substrate, reaction.id, attributes)
      }
      for (const product of reaction.products) {
        this.addEdge(reaction.id, product, attributes)
      }
    }
  }

  private addRelations(): void {
    for (const relation of this.pathway.relations) {
      if (relation.type === 'maplink') this.addMaplink(relation)
      else if (relation.type === 'ECrel') this.addEnzymeRelation(relation)
      else {
        this.addEdge(
          relation.entry1,
          relation.entry2,
          this.relationAttributes(relation),
        )
      }
    }
  }

  private relationAttributes(
    relation: KgmlRelation,
  ): Record<string, string | string[] | undefined> {
    const label = relation.subtypes
      .flatMap(({ name }) => EDGE_LABELS.get(name) ?? [])
      .join(' ')
    return {
      name: `${relation.entry1} (${relation.type}) ${relation.entry2}`,
      interaction: relation.type,
      KEGG_RELATION_TYPE: relation.type,
      KEGG_EDGE_SUBTYPES: relation.subtypes.map(({ name }) => name),
      KEGG_EDGE_LABEL: label === '' ? undefined : label,
    }
  }

  /** Two enzymes that share a compound: connect both to it, once. */
  private addEnzymeRelation(relation: KgmlRelation): void {
    const { entry1, entry2 } = relation
    if (!this.nodeByEntry.has(entry1) || !this.nodeByEntry.has(entry2)) return
    const attributes = this.relationAttributes(relation)
    for (const { name, value: compound } of relation.subtypes) {
      if (name !== 'compound') continue
      if (!this.isConnected(entry1, compound)) {
        this.addEdge(entry1, compound, attributes)
      }
      if (!this.isConnected(entry2, compound)) {
        this.addEdge(compound, entry2, attributes)
      }
    }
  }

  /** Connect the compound of a map link to the linked pathway, once. */
  private addMaplink(relation: KgmlRelation): void {
    const map = [relation.entry1, relation.entry2].find(
      (id) => this.nodeByEntry.get(id)?.attributes.KEGG_NODE_TYPE === 'map',
    )
    if (map === undefined) return
    for (const { value: compound } of relation.subtypes) {
      if (this.isConnected(compound, map)) continue
      this.addEdge(compound, map, {
        name: `${compound} (maplink) ${map}`,
        interaction: relation.type,
        KEGG_RELATION_TYPE: relation.type,
        KEGG_EDGE_SUBTYPES: [relation.type],
      })
    }
  }
}

export function mapPathway(
  pathway: KgmlPathway,
  compoundNames: CompoundNames,
): MappedPathway {
  const mapper = new PathwayMapper(pathway, compoundNames)
  const isGlobal = GLOBAL_MAPS.has(pathway.number)
  if (isGlobal) mapper.mapGlobal()
  else mapper.mapPathway()

  const id = `${pathway.org}${pathway.number}`
  return {
    isGlobal,
    attributes: defined({
      name: `${pathway.title ?? id} [${id}]`,
      KEGG_PATHWAY_ID: pathway.name,
      KEGG_PATHWAY_ORG: pathway.org,
      KEGG_PATHWAY_LINK: pathway.link,
      KEGG_PATHWAY_IMAGE: pathway.image,
    }),
    nodes: mapper.nodes,
    edges: mapper.edges,
  }
}

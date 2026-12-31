// @vitest-environment jsdom
import { readFileSync } from 'node:fs'

import type { AppContextApis } from 'cyweb/ApiTypes'
import { describe, expect, it, vi } from 'vitest'

import compoundNames from '../src/data/compoundNames.json'
import { keggPage } from '../src/contextMenus'
import { importKgml } from '../src/importKgml'
import { buildCx2 } from '../src/kgml/buildCx2'
import { kgmlUrl, normalizePathwayId, withKgml } from '../src/kgml/keggId'
import { mapPathway } from '../src/kgml/mapPathway'
import { parseKgml } from '../src/kgml/parseKgml'

// Not import.meta.url: under jsdom it is an http address.
const read = (file: string): string =>
  readFileSync(`${process.cwd()}/test/fixtures/${file}.xml`, 'utf8')
const load = (file: string) => mapPathway(parseKgml(read(file)), compoundNames)

const pathway = (body: string, number = '00001'): string =>
  `<pathway name="path:hsa${number}" org="hsa" number="${number}" title="Test">${body}</pathway>`
const entry = (id: number, type: string, inside = ''): string =>
  `<entry id="${id}" name="hsa:${id}" type="${type}"><graphics name="g${id}, alias" fgcolor="#000000" bgcolor="none" type="rectangle" x="${id}0" y="5" width="46" height="17"/>${inside}</entry>`
const map = (body: string, number?: string) =>
  mapPathway(parseKgml(pathway(body, number)), compoundNames)

describe('a metabolic pathway', () => {
  const tca = load('eco00020')

  it('names the network as KEGGscape does', () => {
    expect(tca.attributes.name).toBe('Citrate cycle (TCA cycle) [eco00020]')
    expect(tca.isGlobal).toBe(false)
  })

  it('keeps one node per entry, at KEGG positions and sizes', () => {
    expect(tca.nodes).toHaveLength(parseKgml(read('eco00020')).entries.length)
    expect(tca.nodes[0]).toMatchObject({
      x: 144,
      y: 530,
      attributes: {
        name: 'path:eco00020:1',
        KEGG_NODE_TYPE: 'gene',
        KEGG_NODE_WIDTH: 46,
        KEGG_NODE_HEIGHT: 17,
        KEGG_NODE_LABEL_LIST_FIRST: 'sdhC',
        KEGG_NODE_FILL_COLOR: '#BFFFBF',
        KEGG_NODE_REACTIONID: 'rn:R00412',
      },
    })
  })

  it('labels compounds with their names', () => {
    const label = (id: string) =>
      tca.nodes.find((n) => (n.attributes.KEGG_ID as string[]).includes(id))
        ?.attributes.KEGG_NODE_LABEL_LIST_FIRST
    expect(label('cpd:C00042')).toBe('Succinate')
    expect(label('cpd:C00122')).toBe('Fumarate')
  })

  it('labels linked pathways with their whole names', () => {
    const maps = tca.nodes.filter((n) => n.attributes.KEGG_NODE_TYPE === 'map')
    for (const { attributes } of maps) {
      expect(attributes.KEGG_NODE_LABEL_LIST_FIRST).toBe(
        attributes.KEGG_NODE_LABEL,
      )
    }
    expect(
      maps.some((n) => String(n.attributes.KEGG_NODE_LABEL).startsWith('Valine, ')),
    ).toBe(true)
  })

  it('draws a reaction as substrate -> enzyme -> product', () => {
    const reaction = tca.edges.filter((e) => e.attributes.name === 'rn:R00412')
    const enzyme = tca.nodes[0].id
    expect(reaction.some((e) => e.target === enzyme)).toBe(true)
    expect(reaction.some((e) => e.source === enzyme)).toBe(true)
  })

  it('links each compound to a map at most once', () => {
    const links = tca.edges
      .filter((e) => e.attributes.KEGG_RELATION_TYPE === 'maplink')
      .map((e) => `${e.source} ${e.target}`)
    expect(links.length).toBeGreaterThan(0)
    expect(new Set(links).size).toBe(links.length)
  })
})

describe('a signaling pathway', () => {
  it('draws a group as a box that names its members', () => {
    const { nodes } = load('hsa05010')
    const groups = nodes.filter((n) => n.attributes.KEGG_NODE_TYPE === 'group')
    expect(groups.length).toBeGreaterThan(0)
    expect(groups[0].attributes).toMatchObject({
      KEGG_NODE_WIDTH: 48,
      KEGG_NODE_HEIGHT: 36,
    })
    expect(groups[0].attributes.KEGG_GROUP_MEMBERS).toHaveLength(2)
    expect(groups[0].attributes).not.toHaveProperty('KEGG_NODE_LABEL_LIST_FIRST')
  })

  it('keeps every relation of the cancer pathway', () => {
    const { nodes, edges } = load('hsa05200')
    const source = parseKgml(read('hsa05200'))
    expect(nodes).toHaveLength(source.entries.length)
    const direct = source.relations.filter(
      (r) => r.type !== 'maplink' && r.type !== 'ECrel',
    )
    const drawn = edges.filter((e) =>
      ['PPrel', 'GErel', 'PCrel'].includes(
        String(e.attributes.KEGG_RELATION_TYPE),
      ),
    )
    expect(drawn).toHaveLength(direct.length)
  })

  it('writes relation subtypes as an edge label', () => {
    const { edges } = map(
      entry(1, 'gene') +
        entry(2, 'gene') +
        '<relation entry1="1" entry2="2" type="PPrel"><subtype name="activation" value="--&gt;"/><subtype name="phosphorylation" value="+p"/></relation>',
    )
    expect(edges[0].attributes).toMatchObject({
      name: '1 (PPrel) 2',
      KEGG_EDGE_SUBTYPES: ['activation', 'phosphorylation'],
      KEGG_EDGE_LABEL: '+p',
    })
  })
})

describe('line style and arrow', () => {
  it.each([
    [['activation'], undefined, 'triangle'],
    [['activation', 'indirect effect'], 'dashed', 'triangle'],
    [['inhibition', 'indirect effect'], 'dashed', 'tee'],
    [['indirect effect', 'inhibition'], 'dashed', 'tee'],
    [['indirect effect'], 'dashed', 'triangle'],
    [['phosphorylation'], undefined, undefined],
  ])('of %j', (subtypes, line, arrow) => {
    const inside = subtypes.map((s) => `<subtype name="${s}" value=""/>`).join('')
    const { edges } = map(
      entry(1, 'gene') +
        entry(2, 'gene') +
        `<relation entry1="1" entry2="2" type="PPrel">${inside}</relation>`,
    )
    expect(edges[0].attributes.KEGG_EDGE_LINE_STYLE).toBe(line)
    expect(edges[0].attributes.KEGG_EDGE_ARROW).toBe(arrow)
  })
})

// The assertions of KEGGscape's GlobalMapTest.
describe('a global map', () => {
  const global = load('ko01100')

  it('keeps the line colors', () => {
    const colors = global.edges.map((e) => e.attributes.KEGG_EDGE_COLOR)
    expect(colors).not.toContain(undefined)
    expect(new Set(colors).size).toBe(15)
  })

  it('keeps the whole pathway names, and gives each a color', () => {
    const maps = global.nodes.filter((n) => n.attributes.KEGG_NODE_TYPE === 'map')
    expect(maps).toHaveLength(146)
    for (const node of maps) {
      expect(node.attributes.KEGG_NODE_FILL_COLOR).toBeDefined()
    }
    expect(maps.map((n) => n.attributes.KEGG_NODE_LABEL_LIST_FIRST)).toContain(
      'Glycine, serine and threonine metabolism',
    )
  })
})

describe('unusual input', () => {
  it('leaves out edges to entries that the file lacks', () => {
    const { edges } = map(
      entry(1, 'gene') +
        '<relation entry1="1" entry2="9" type="PPrel"/>' +
        '<relation entry1="1" entry2="9" type="ECrel"><subtype name="compound" value="8"/></relation>' +
        '<reaction id="1" name="rn:R1" type="reversible"><substrate id="7"/><product id="1"/></reaction>',
    )
    expect(edges).toHaveLength(1)
  })

  it('accepts an entry without graphics', () => {
    const { nodes } = map('<entry id="1" name="hsa:1" type="gene"/>')
    expect(nodes[0]).toMatchObject({ x: 0, y: 0 })
  })

  it.each([
    ['not xml', 'not valid XML'],
    ['<html/>', 'not a KEGG pathway'],
    [pathway(''), 'no entries'],
  ])('rejects %s', async (xml, message) => {
    const createNetworkFromCx2 = vi.fn()
    const result = await importKgml(
      { network: { createNetworkFromCx2 } } as unknown as AppContextApis,
      xml,
    )
    expect(result.success).toBe(false)
    if (!result.success) expect(result.error.message).toContain(message)
    expect(createNetworkFromCx2).not.toHaveBeenCalled()
  })
})

describe('CX2', () => {
  // What the host rejects: undeclared or mistyped values, unknown endpoints.
  it.each(['eco00020', 'hsa05010', 'hsa05200', 'ko01100'])(
    'of %s is consistent',
    (file) => {
      const cx2 = buildCx2(load(file)) as unknown as Array<Record<string, any>>
      const aspect = (name: string) => cx2.find((a) => name in a)?.[name]
      const declared = aspect('attributeDeclarations')[0]
      const typeOf = (value: unknown): string =>
        Array.isArray(value)
          ? 'list_of_string'
          : typeof value === 'number'
            ? 'double'
            : 'string'
      const wrong: string[] = []
      for (const kind of ['nodes', 'edges']) {
        for (const { v } of aspect(kind)) {
          for (const [key, value] of Object.entries(v)) {
            if (declared[kind][key]?.d !== typeOf(value)) wrong.push(key)
          }
        }
      }
      expect(wrong).toEqual([])
      const ids = new Set(aspect('nodes').map((n: { id: number }) => n.id))
      for (const { s, t } of aspect('edges')) {
        expect(ids.has(s) && ids.has(t)).toBe(true)
      }
      const style = aspect('visualProperties')[0]
      for (const [mapping, kind] of [
        ['nodeMapping', 'nodes'],
        ['edgeMapping', 'edges'],
      ]) {
        for (const { definition } of Object.values<any>(style[mapping])) {
          expect(declared[kind][definition.attribute].d).toBe(definition.type)
        }
      }
    },
  )
})

describe('KEGG addresses', () => {
  it('reads pathway IDs as people write them', () => {
    expect(normalizePathwayId(' path:ECO00020 ')).toBe('eco00020')
    expect(normalizePathwayId('hsa:7157')).toBeUndefined()
    expect(normalizePathwayId('eco00020/../x')).toBeUndefined()
    expect(kgmlUrl(withKgml('map00010'))).toBe(
      'https://rest.kegg.jp/get/ko00010/kgml',
    )
  })

  it('opens web pages only', () => {
    const page = (link: string) => keggPage(encodeURIComponent(link))
    expect(page('http://www.kegg.jp/entry/K1')).toBe('https://www.kegg.jp/entry/K1')
    expect(page('javascript:alert(1)')).toBe('about:blank')
  })
})

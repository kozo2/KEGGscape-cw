/**
 * KGML text -> plain objects. Only the parts of KGML that KEGGscape uses.
 * Knows nothing about Cytoscape Web.
 */

export interface KgmlGraphics {
  name?: string
  fgcolor?: string
  bgcolor?: string
  type: string
  /** Center of the shape, in pixels of the KEGG map image. */
  x?: number
  y?: number
  width?: number
  height?: number
  /** Points of a `line`, as x1, y1, x2, y2, ... */
  coords?: number[]
}

export interface KgmlEntry {
  id: string
  name: string
  type: string
  reaction?: string
  link?: string
  graphics?: KgmlGraphics
  /** Member entry ids of a `group`. */
  components: string[]
}

export interface KgmlSubtype {
  name: string
  value: string
}

export interface KgmlRelation {
  entry1: string
  entry2: string
  type: string
  subtypes: KgmlSubtype[]
}

export interface KgmlReaction {
  id: string
  name: string
  type: string
  substrates: string[]
  products: string[]
}

export interface KgmlPathway {
  name: string
  org: string
  number: string
  title?: string
  image?: string
  link?: string
  entries: KgmlEntry[]
  relations: KgmlRelation[]
  reactions: KgmlReaction[]
}

/** The text is not a KGML pathway. The message is shown to the user. */
export class KgmlError extends Error {}

const text = (el: Element, name: string): string | undefined => {
  const value = el.getAttribute(name)?.trim()
  return value === undefined || value === '' ? undefined : value
}

const number = (el: Element, name: string): number | undefined => {
  const value = Number(text(el, name) ?? NaN)
  return Number.isFinite(value) ? value : undefined
}

const children = (el: Element, tag: string): Element[] =>
  Array.from(el.children).filter((child) => child.tagName === tag)

const ids = (el: Element, tag: string): string[] =>
  children(el, tag).flatMap((child) => text(child, 'id') ?? [])

const parseGraphics = (el: Element): KgmlGraphics => ({
  name: text(el, 'name'),
  fgcolor: text(el, 'fgcolor'),
  bgcolor: text(el, 'bgcolor'),
  type: text(el, 'type') ?? 'rectangle',
  x: number(el, 'x'),
  y: number(el, 'y'),
  width: number(el, 'width'),
  height: number(el, 'height'),
  coords: text(el, 'coords')?.split(',').map(Number),
})

const parseEntry = (el: Element): KgmlEntry => {
  // An entry may have several graphics. Like KEGGscape, use the first.
  const graphics = children(el, 'graphics')[0]
  return {
    id: text(el, 'id') ?? '',
    name: text(el, 'name') ?? '',
    type: text(el, 'type') ?? '',
    reaction: text(el, 'reaction'),
    link: text(el, 'link'),
    graphics: graphics === undefined ? undefined : parseGraphics(graphics),
    components: ids(el, 'component'),
  }
}

export function parseKgml(xml: string): KgmlPathway {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new KgmlError('This file is not valid XML.')
  }
  const root = doc.documentElement
  if (root.tagName !== 'pathway' || root.getAttribute('number') === null) {
    throw new KgmlError('This XML file is not a KEGG pathway (KGML).')
  }

  const entries = children(root, 'entry').map(parseEntry)
  if (entries.length === 0) {
    throw new KgmlError('This KGML file has no entries.')
  }

  return {
    name: text(root, 'name') ?? '',
    org: text(root, 'org') ?? '',
    number: text(root, 'number') ?? '',
    title: text(root, 'title'),
    image: text(root, 'image'),
    link: text(root, 'link'),
    entries,
    relations: children(root, 'relation').map((el) => ({
      entry1: text(el, 'entry1') ?? '',
      entry2: text(el, 'entry2') ?? '',
      type: text(el, 'type') ?? '',
      subtypes: children(el, 'subtype').map((sub) => ({
        name: text(sub, 'name') ?? '',
        value: text(sub, 'value') ?? '',
      })),
    })),
    reactions: children(root, 'reaction').map((el) => ({
      id: text(el, 'id') ?? '',
      name: text(el, 'name') ?? '',
      type: text(el, 'type') ?? '',
      substrates: ids(el, 'substrate'),
      products: ids(el, 'product'),
    })),
  }
}

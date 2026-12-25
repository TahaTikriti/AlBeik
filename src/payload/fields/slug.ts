import type { FieldHook, TextField } from 'payload'

import { slugify } from '@/lib/text'

/**
 * Autosave stores a new draft while its name is still being typed, so the
 * first slug can come from half a name ("lamb" for "Lamb Shank Plate"). Until
 * the document is first published, a slug that was generated from the name
 * keeps following it. One that was typed by hand, or that has been live,
 * never changes by itself.
 */
export function slugHook(source: string): FieldHook {
  return async ({ collection, data, operation, originalDoc, req, value }) => {
    const sourceText = data?.[source]
    const generated = typeof sourceText === 'string' ? slugify(sourceText) : ''
    const edited = typeof value === 'string' ? slugify(value) : ''
    if (!edited) return generated || value
    if (operation !== 'update' || !collection?.versions?.drafts || !originalDoc?.id) return edited

    const previous = originalDoc[source]
    const untouched =
      edited === originalDoc.slug && typeof previous === 'string' && edited === slugify(previous)
    if (!untouched || !generated || generated === edited) return edited

    // The main row keeps status "published" while newer drafts are being edited.
    const { totalDocs: live } = await req.payload.count({
      collection: collection.slug,
      where: { and: [{ id: { equals: originalDoc.id } }, { _status: { equals: 'published' } }] },
      req,
    })
    return live ? edited : generated
  }
}

/** URL slug, generated from `source` when left blank. Unique per collection. */
export function slugField(source = 'name'): TextField {
  return {
    name: 'slug',
    type: 'text',
    required: true,
    unique: true,
    index: true,
    admin: {
      position: 'sidebar',
      description: `Used in the page URL. Leave blank to generate it from the ${source}.`,
    },
    hooks: { beforeValidate: [slugHook(source)] },
  }
}

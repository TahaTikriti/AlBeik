'use client'
import { useFormFields } from '@payloadcms/ui'
type Props = {
  prefix: string
  title: string
  description: string
  url: string
  hiddenPage: boolean
}
export function SearchSnippet({ prefix, title, description, url, hiddenPage }: Props) {
  const heading =
    String(useFormFields(([fields]) => fields[prefix + '.title']?.value) ?? '').trim() || title
  const summary =
    String(useFormFields(([fields]) => fields[prefix + '.description']?.value) ?? '').trim() ||
    description
  return (
    <aside
      style={{
        padding: '1.2rem',
        border: '1px solid var(--theme-elevation-150)',
        borderRadius: 8,
        marginBottom: '1.5rem',
        overflowWrap: 'anywhere',
      }}
    >
      <strong>Search preview</strong>
      {hiddenPage && <p>Catering is hidden. Saving here keeps it hidden.</p>}
      <div style={{ marginTop: 12 }}>{url}</div>
      <div style={{ fontSize: '1.35rem', marginBlock: 4, color: 'var(--theme-text)' }}>
        {heading}
      </div>
      <div>{summary}</div>
      <div style={{ marginTop: 12, color: 'var(--theme-elevation-650)' }}>
        Title {heading.length} · Description {summary.length} characters. Search engines may change
        the wording.
      </div>
    </aside>
  )
}

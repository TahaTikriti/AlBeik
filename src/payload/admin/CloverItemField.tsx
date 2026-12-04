'use client'

import { FieldError, SelectInput, TextField, useField } from '@payloadcms/ui'
import { mergeFieldStyles } from '@payloadcms/ui/shared'
import type { TextFieldClientComponent } from 'payload'
import { useEffect, useState } from 'react'

type Item = { id: string; name: string; price: number }

// One request for every option row on the page.
let shopItems: Promise<Item[] | null> | null = null
function loadShopItems() {
  shopItems ??= fetch('/api/menu-items/clover-items', { credentials: 'include' })
    .then((response) => (response.ok ? response.json() : null))
    .then((body: { items?: Item[] | null } | null) => body?.items ?? null)
    .catch(() => null)
  return shopItems
}

const dollars = (cents: number) => '$' + (cents / 100).toFixed(2)

/**
 * A dish option's Clover item, picked from the live shop's items by name, so
 * the site and Clover can name a dish differently. Where the list isn't
 * available (a test copy, Clover not answering) the ID can still be typed.
 */
export const CloverItemField: TextFieldClientComponent = (props) => {
  const { path, field, readOnly } = props
  const { value, setValue, showError } = useField<string>({ path })
  const [items, setItems] = useState<Item[] | null | undefined>(undefined)

  useEffect(() => {
    let current = true
    void loadShopItems().then((list) => current && setItems(list))
    return () => {
      current = false
    }
  }, [])

  if (!items?.length) return <TextField {...props} />

  const options = items.map((item) => ({ label: `${item.name} · ${dollars(item.price)}`, value: item.id }))
  if (value && !items.some((item) => item.id === value))
    options.unshift({ label: `${value} (not on Clover, or sold per unit: pick another item)`, value })

  return (
    <SelectInput
      path={path}
      name={field.name}
      label="Clover item"
      required
      placeholder="Search the shop's Clover items"
      options={options}
      value={value ?? ''}
      onChange={(option) => setValue(option && !Array.isArray(option) ? option.value : '')}
      readOnly={readOnly}
      showError={showError}
      Error={<FieldError path={path} showError={showError} />}
      isClearable={false}
      style={mergeFieldStyles(field)}
    />
  )
}

import type { AppContextApis } from 'cyweb/ApiTypes'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Link,
  TextField,
  Typography,
} from '@mui/material'
import { useState } from 'react'

import { importKgml } from './importKgml'
import { kgmlUrl, normalizePathwayId, withKgml } from './kgml/keggId'

interface Props {
  apis: AppContextApis
  close: () => void
  initialPathwayId?: string
}

function ImportForm({ apis, close, initialPathwayId = '' }: Props) {
  const [pathwayId, setPathwayId] = useState(initialPathwayId)
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)

  const id = normalizePathwayId(pathwayId)
  const kgmlId = id === undefined ? undefined : withKgml(id)

  const importFiles = async (files: File[]): Promise<void> => {
    if (files.length === 0 || busy) return
    setBusy(true)
    const failed: string[] = []
    for (const file of files) {
      try {
        const result = await importKgml(apis, await file.text())
        if (!result.success) failed.push(`${file.name}: ${result.error.message}`)
      } catch (error) {
        failed.push(`${file.name}: ${String(error)}`)
      }
    }
    setBusy(false)
    setErrors(failed)
    if (failed.length === 0) close()
  }

  return (
    <Box
      data-testid="keggscape-import"
      sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}
    >
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
        <TextField
          label="KEGG pathway ID"
          placeholder="eco00020"
          size="small"
          fullWidth
          value={pathwayId}
          onChange={(event) => setPathwayId(event.target.value)}
          error={pathwayId.trim() !== '' && id === undefined}
          helperText={
            kgmlId !== undefined && kgmlId !== id
              ? `KEGG has no KGML for ${id}. The button opens ${kgmlId}.`
              : 'No file yet? Open it at KEGG, then save the page as an .xml file.'
          }
        />
        <Button
          variant="outlined"
          sx={{ whiteSpace: 'nowrap', flexShrink: 0, height: 40 }}
          disabled={kgmlId === undefined}
          href={kgmlId === undefined ? '' : kgmlUrl(kgmlId)}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open KGML
        </Button>
      </Box>

      <Box
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setDragging(false)
          void importFiles(Array.from(event.dataTransfer.files))
        }}
        sx={{
          border: '1px dashed',
          borderColor: dragging ? 'primary.main' : 'divider',
          bgcolor: dragging ? 'action.hover' : undefined,
          borderRadius: 1,
          p: 3,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 1.5,
        }}
      >
        <Typography color="text.secondary">
          Drop KGML files here (.xml or .kgml)
        </Typography>
        <Button
          component="label"
          variant="contained"
          disabled={busy}
          startIcon={busy ? <CircularProgress size={16} /> : undefined}
        >
          {busy ? 'Importing…' : 'Choose files'}
          <input
            type="file"
            hidden
            multiple
            accept=".xml,.kgml"
            onChange={(event) => {
              const files = Array.from(event.target.files ?? [])
              // So that choosing the same file again is a change.
              event.target.value = ''
              void importFiles(files)
            }}
          />
        </Button>
      </Box>

      {errors.map((message) => (
        <Alert key={message} severity="error">
          {message}
        </Alert>
      ))}

      <Typography variant="caption" color="text.secondary">
        The KEGG API is for academic use only. See{' '}
        <Link
          href="https://www.kegg.jp/kegg/legal.html"
          target="_blank"
          rel="noopener noreferrer"
        >
          its terms
        </Link>
        .
      </Typography>
    </Box>
  )
}

export function openImportDialog(
  apis: AppContextApis,
  initialPathwayId?: string,
): void {
  const opened = apis.dialog.open({
    id: 'keggscape-import',
    title: 'Import KEGG Pathway',
    maxWidth: 'sm',
    fullWidth: true,
    render: ({ close }) => (
      <ImportForm
        apis={apis}
        close={close}
        initialPathwayId={initialPathwayId}
      />
    ),
  })
  if (!opened.success) console.error('[KEGGscape]', opened.error.message)
}

export function openMessage(apis: AppContextApis, message: string): void {
  const opened = apis.dialog.open({
    id: 'keggscape-message',
    title: 'KEGGscape',
    maxWidth: 'xs',
    render: () => <Typography>{message}</Typography>,
  })
  if (!opened.success) console.error('[KEGGscape]', opened.error.message)
}

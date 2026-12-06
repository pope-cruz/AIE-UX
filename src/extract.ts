import type { UploadedFile } from './store'

export const ACCEPTED = '.docx,.txt,.md,.pdf'

/** Pull plain text out of an uploaded file in the browser. */
export async function extractFile(file: File): Promise<UploadedFile> {
  const name = file.name
  const ext = name.toLowerCase().split('.').pop() ?? ''
  try {
    if (ext === 'txt' || ext === 'md') {
      return { fileName: name, text: await file.text() }
    }
    if (ext === 'docx') {
      const mammoth = await import('mammoth')
      const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
      return { fileName: name, text: value }
    }
    if (ext === 'pdf') {
      return {
        fileName: name,
        text: '',
        extractError: 'PDF text extraction isn’t supported in this mock yet. Upload a .docx or .txt version.',
      }
    }
    return {
      fileName: name,
      text: '',
      extractError: `.${ext} files aren’t supported. Upload .docx, .txt or .md.`,
    }
  } catch {
    return { fileName: name, text: '', extractError: 'The file couldn’t be read. It may be corrupted.' }
  }
}

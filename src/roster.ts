/** Parse "Name" or "Name, Section" (comma or tab) per line. */
export function parseRoster(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, section] = line.split(/\t|,(?=[^,]*$)/).map((p) => p.trim())
      return { name, section: section || null }
    })
    .filter((r) => r.name)
}

/** Linear rewrites Markdown when it saves a description, so only the visible words are compared. */
function toWords(markdown: string) {
  return ` ${markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()} `;
}

export function hasNotes(description: string, notes: string) {
  return toWords(description).includes(toWords(notes));
}

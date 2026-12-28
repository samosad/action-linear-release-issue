/** Linear rewrites Markdown when it saves a description, so only the visible letters and digits are compared. */
function toPlainText(markdown: string) {
  return markdown.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[^\p{L}\p{N}]/gu, '');
}

export function hasNotes(description: string, notes: string) {
  return toPlainText(description).includes(toPlainText(notes));
}

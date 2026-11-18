
export function chunkText(
  text: string,
  chunkSize = 1000,
  overlap = 150,
): string[] {
  const cleanedText = text.trim();

  if (!cleanedText) {
    return [];
  }

  if (chunkSize <= 0 || overlap < 0 || overlap >= chunkSize) {
    throw new Error('Invalid chunk size or overlap.');
  }

  const chunks: string[] = [];
  let start = 0;

  while (start < cleanedText.length) {
    let end = Math.min(start + chunkSize, cleanedText.length);

    if (end < cleanedText.length) {
      const boundary = cleanedText.lastIndexOf(' ', end);

      if (boundary > start + overlap) {
        end = boundary;
        }
    }

    const chunk = cleanedText.slice(start, end).trim();

    if (chunk) {
      chunks.push(chunk);
    }

    if (end >= cleanedText.length) {
      break;
    }

    start = end - overlap;

    while (start < cleanedText.length && cleanedText[start] === ' ') {
      start++;
    }
  }

  return chunks;
}

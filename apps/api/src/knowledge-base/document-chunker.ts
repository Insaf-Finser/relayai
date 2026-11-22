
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
      const minimumBoundary = start + Math.floor(chunkSize * 0.5);

      const paragraphBoundary = cleanedText.lastIndexOf('\n\n', end);
      const sentenceBoundary = Math.max(
        cleanedText.lastIndexOf('. ', end),
        cleanedText.lastIndexOf('! ', end),
        cleanedText.lastIndexOf('? ', end),
      );
      const wordBoundary = cleanedText.lastIndexOf(' ', end);

      if (paragraphBoundary >= minimumBoundary) {
        end = paragraphBoundary;
      } else if (sentenceBoundary >= minimumBoundary) {
        end = sentenceBoundary + 1;
      } else if (wordBoundary > start) {
        end = wordBoundary;
      }
    }

    const chunk = cleanedText.slice(start, end).trim();

    if (chunk) {
      chunks.push(chunk);
    }

    if (end >= cleanedText.length) {
      break;
    }

    const overlapStart = Math.max(start, end - overlap);

    const sentenceBoundaries = [
      cleanedText.indexOf('. ', overlapStart),
      cleanedText.indexOf('! ', overlapStart),
      cleanedText.indexOf('? ', overlapStart),
    ].filter(
      (boundary) => boundary >= 0 && boundary + 2 < end,
    );

    const nextWordBoundary = cleanedText.indexOf(' ', overlapStart);

    if (sentenceBoundaries.length > 0) {
      start = Math.min(...sentenceBoundaries) + 2;
    } else if (nextWordBoundary > start && nextWordBoundary < end) {
      start = nextWordBoundary + 1;
    } else {
      start = end;
    }
    while (start < cleanedText.length && cleanedText[start] === ' ') {
      start++;
    }
  }

  return chunks;
}

/** Parse "1-3,5,8-10" against a page count. Returns the number of selected pages. */
export function parsePageSelection(input: string, pageCount: number): { count: number; error?: string } {
  const value = input.trim();
  if (!value || value.toLowerCase() === "all") return { count: pageCount };

  const parts = value.split(",").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return { count: pageCount };

  let count = 0;
  for (const part of parts) {
    if (/^\d+$/.test(part)) {
      const page = Number(part);
      if (page < 1 || page > pageCount) return { count: 0, error: `Page ${page} is outside 1–${pageCount}.` };
      count += 1;
      continue;
    }
    const match = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (!match) return { count: 0, error: `Could not read "${part}". Use 1-3,5.` };
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (start < 1 || end > pageCount || start > end) {
      return { count: 0, error: `Range ${part} is outside 1–${pageCount}.` };
    }
    count += end - start + 1;
  }
  if (count < 1) return { count: 0, error: "Select at least one page." };
  if (count > pageCount) return { count: 0, error: "Selection is larger than the document." };
  return { count };
}

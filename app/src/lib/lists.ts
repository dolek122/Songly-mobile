/** Dokleja elementy, których klucza jeszcze nie ma (strony mogą się nakładać, gdy przybyło nowych treści). */
export function plusDistinct<T>(items: T[], more: T[], keyOf: (item: T) => unknown): T[] {
  const seen = new Set(items.map(keyOf));
  return [
    ...items,
    ...more.filter((item) => {
      const key = keyOf(item);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  ];
}

export function initials(displayName: string): string {
  return (
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || '?'
  );
}

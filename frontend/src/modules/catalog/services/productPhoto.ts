/** Catalog photos have a sharper copy with the same name in `large/`; other image addresses do not. */
export function largePhoto(thumbnail?: string | null): string | null {
  const name = thumbnail?.match(/^\/images\/products\/([^/]+)$/)?.[1];
  return name ? `/images/products/large/${name}` : null;
}

export function Tags({ tags = [] }: { tags?: string[] }) {
  if (tags.length === 0) return null;
  return (
    <span className="mt-2 flex flex-wrap gap-1">
      <span className="sr-only">Tags: </span>
      {tags.map((tag) => (
        <span
          key={tag}
          className="rounded-full border border-stroke-secondary px-2 py-0.5 text-xs wrap-anywhere text-content-primary"
        >
          {tag}
        </span>
      ))}
    </span>
  );
}

/** Reads tags as typed, separated by commas. Someone may put the usual # before them. */
export const readTags = (text: string) =>
  text
    .split(',')
    .map((tag) => tag.trim().replace(/^#+/, '').trim())
    .filter(Boolean);

export const writeTags = (tags: string[]) => tags.join(', ');

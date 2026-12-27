import { useState } from "react";

import { SafeText } from "./SafeText";

const LONG_PARAGRAPH_LIMIT = 280;
const LONG_PARAGRAPH_PREVIEW = 240;

export function collapsedPostPreview(text: string): string | null {
  const paragraphBreak = text.match(/\n[ \t]*\n/);
  const firstParagraph = paragraphBreak ? text.slice(0, paragraphBreak.index) : text;
  const hasMoreParagraphs = Boolean(
    paragraphBreak && text.slice((paragraphBreak.index ?? 0) + paragraphBreak[0].length).trim(),
  );

  if (firstParagraph.length > LONG_PARAGRAPH_LIMIT) {
    const cut = firstParagraph.slice(0, LONG_PARAGRAPH_PREVIEW);
    const lastSpace = cut.lastIndexOf(" ");
    return (lastSpace > 120 ? cut.slice(0, lastSpace) : cut).trimEnd();
  }

  return hasMoreParagraphs ? firstParagraph : null;
}

/**
 * Facebook style post words. The first paragraph shows in the feed and
 * the rest stays wrapped behind see more. A very long first paragraph
 * is shortened too. Expanded words keep the exact text and spacing.
 */
export function PostBodyText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const preview = collapsedPostPreview(text);

  if (preview === null) return <SafeText text={text} />;

  return (
    <>
      <SafeText text={expanded ? text : preview} />{" "}
      <button
        type="button"
        aria-expanded={expanded}
        aria-label={expanded ? "See less of this post" : "See more of this post"}
        onClick={() => setExpanded((value) => !value)}
        className="font-semibold text-black/55 dark:text-white/60"
      >
        {expanded ? "See less" : "…see more"}
      </button>
    </>
  );
}

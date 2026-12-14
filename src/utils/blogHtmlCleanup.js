/**
 * Blog body HTML cleanup.
 *
 * The WYSIWYG editor leaves empty "spacer" paragraphs behind — `<p>&nbsp;</p>`,
 * `<p><br>&nbsp;</p>`, blank `<li>`/headings, etc. Every one of them renders as
 * a full blank line (plus paragraph margin), so editor-made runs of 10+ create
 * huge white gaps between a table and the following paragraph. This module
 * removes only blocks with zero visible content, plus stray `<br>` runs at the
 * edges of text blocks, and never touches media or text-bearing content.
 *
 * Keep this in sync with the public website's `stripSpacerBlocks` /
 * `trimBlockEdgeBreaks` in capital-knob-website
 * (src/modules/blogs/components/BlogDetailCard.tsx).
 */

const REMOVABLE_BLOCK_TAGS = 'p|li|h[1-6]|blockquote|div';
const EDGE_BLOCK_TAGS = 'p|li|td|th|h[1-6]';
const MEDIA_OR_STRUCTURE = /<(img|picture|video|iframe|table|ul|ol|svg)\b/i;

function blockRegex(tags) {
  return new RegExp(`<(${tags})(\\s[^>]*)?>([\\s\\S]*?)<\\/\\1>`, 'gi');
}

function hasNestedSameTag(tag, inner) {
  return new RegExp(`<${tag}\\b`, 'i').test(inner);
}

function isBlankInner(inner) {
  return (
    inner
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\u00a0/g, ' ')
      .trim() === ''
  );
}

/**
 * Removes blocks whose entire inner content is whitespace, `&nbsp;` (or a raw
 * NBSP) and/or `<br>` tags. Blocks containing media/table/list structure, or a
 * nested element with the same tag (where the regex closing tag could be the
 * wrong one), are always preserved.
 *
 * @param {string} html
 * @returns {string}
 */
export function stripSpacerBlocks(html) {
  if (!html) return html;

  return String(html).replace(blockRegex(REMOVABLE_BLOCK_TAGS), (match, tag, _attrs, inner) => {
    if (hasNestedSameTag(tag, inner)) return match;
    if (MEDIA_OR_STRUCTURE.test(inner)) return match;
    return isBlankInner(inner) ? '' : match;
  });
}

/**
 * Trims leading/trailing runs of whitespace, `&nbsp;` and `<br>` inside a text
 * block (e.g. `<p>text<br>&nbsp;</p>` or `<p><br>&nbsp;text</p>`). Only runs
 * that actually contain a `<br>` are touched, so `&nbsp;` separators used by
 * pseudo-table rows are left exactly as they are.
 *
 * @param {string} html
 * @returns {string}
 */
export function trimBlockEdgeBreaks(html) {
  if (!html) return html;

  return String(html).replace(blockRegex(EDGE_BLOCK_TAGS), (match, tag, attrs, inner) => {
    const attrsPart = attrs || '';
    let out = inner;

    const lead = out.match(/^(?:\s|&nbsp;|<br\s*\/?>)+/i);
    if (lead && /<br/i.test(lead[0]) && out.slice(lead[0].length).trim()) {
      out = out.slice(lead[0].length);
    }

    const trail = out.match(/(?:\s|&nbsp;|<br\s*\/?>)+$/i);
    if (trail && /<br/i.test(trail[0])) {
      out = out.slice(0, out.length - trail[0].length);
    }

    return out === inner ? match : `<${tag}${attrsPart}>${out}</${tag}>`;
  });
}

/**
 * Full cleanup used before a blog description is sent to the API (and by the
 * one-off cleanup script). Safe to call repeatedly; visible text, entities,
 * media and tables are preserved.
 *
 * @param {string|null|undefined} html
 * @returns {string|null|undefined}
 */
export function cleanBlogHtml(html) {
  if (html === null || html === undefined) return html;

  const source = String(html);
  if (!source.trim()) return source;

  return trimBlockEdgeBreaks(stripSpacerBlocks(source));
}

/**
 * Counts blocks that `stripSpacerBlocks` would remove. Used by the audit/cleanup
 * script so measurement and cleaning always share one definition.
 *
 * @param {string|null|undefined} html
 * @returns {number}
 */
export function countEmptySpacerBlocks(html) {
  if (!html) return 0;

  let count = 0;
  String(html).replace(blockRegex(REMOVABLE_BLOCK_TAGS), (match, tag, _attrs, inner) => {
    if (hasNestedSameTag(tag, inner)) return match;
    if (MEDIA_OR_STRUCTURE.test(inner)) return match;
    if (isBlankInner(inner)) count += 1;
    return match;
  });

  return count;
}

export default {
  cleanBlogHtml,
  stripSpacerBlocks,
  trimBlockEdgeBreaks,
  countEmptySpacerBlocks,
};

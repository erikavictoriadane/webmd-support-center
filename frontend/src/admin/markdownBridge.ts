import { Marked } from 'marked';
import TurndownService from 'turndown';
import { replaceStandaloneVideoLines } from '../utils/video';

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function preprocessVideoBlocksForEditor(markdown: string): string {
  return replaceStandaloneVideoLines(
    markdown,
    (url) => `\n<div data-sc-video="${escapeAttr(url)}"></div>\n`
  );
}

const editorMarked = new Marked({
  gfm: true,
  breaks: false,
});

/**
 * Convert stored GFM Markdown (including @[video](url)) into HTML for Tiptap.
 */
export function markdownToEditorHtml(markdown: string): string {
  const trimmed = markdown.trim();
  if (!trimmed) {
    return '<p></p>';
  }

  const preprocessed = preprocessVideoBlocksForEditor(markdown);
  const parsed = editorMarked.parse(preprocessed);
  return typeof parsed === 'string' && parsed.trim() ? parsed : '<p></p>';
}

function cleanCellText(cellEl: Element): string {
  const clone = cellEl.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('br').forEach((br) => br.replaceWith(' '));
  const raw = turndownService.turndown(clone.innerHTML);
  return raw
    .replace(/\r?\n+/g, ' ')
    .replace(/\|/g, '\\|')
    .trim();
}

const turndownService = new TurndownService({
  headingStyle: 'atx',
  hr: '---',
  bulletListMarker: '-',
  codeBlockStyle: 'fenced',
  emDelimiter: '*',
  strongDelimiter: '**',
});

turndownService.addRule('scVideoEmbed', {
  filter(node) {
    return (
      node.nodeName === 'DIV' &&
      node instanceof HTMLElement &&
      Boolean(node.getAttribute('data-sc-video'))
    );
  },
  replacement(_content, node) {
    if (!(node instanceof HTMLElement)) {
      return '';
    }
    const url = (node.getAttribute('data-sc-video') || '').trim();
    if (!url) {
      return '';
    }
    return `\n\n@[video](${url})\n\n`;
  },
});

turndownService.addRule('scStrikethrough', {
  filter: ['del', 's'],
  replacement(content) {
    return content ? `~~${content}~~` : '';
  },
});

turndownService.addRule('scGfmTable', {
  filter(node) {
    return node.nodeName === 'TABLE';
  },
  replacement(_content, node) {
    if (!(node instanceof HTMLTableElement)) {
      return '';
    }
    const rows = Array.from(node.querySelectorAll('tr'));
    if (rows.length === 0) {
      return '';
    }

    const matrix = rows.map((tr) =>
      Array.from(tr.children)
        .filter((el) => el.tagName === 'TH' || el.tagName === 'TD')
        .map((cell) => cleanCellText(cell))
    );

    const colCount = Math.max(...matrix.map((r) => r.length), 1);
    const padRow = (cells: string[]) => {
      const padded = [...cells];
      while (padded.length < colCount) {
        padded.push('');
      }
      return `| ${padded.join(' | ')} |`;
    };

    const headerCells = matrix[0];
    const separator = `| ${Array.from({ length: colCount }, () => ':---').join(' | ')} |`;
    const bodyRows = matrix.slice(1).map((r) => padRow(r));

    return `\n\n${[padRow(headerCells), separator, ...bodyRows].join('\n')}\n\n`;
  },
});

/**
 * Serialize Tiptap HTML back into clean GitHub-Flavored Markdown.
 */
export function editorHtmlToMarkdown(html: string): string {
  const md = turndownService.turndown(html);
  return md.replace(/\n{3,}/g, '\n\n').trim();
}

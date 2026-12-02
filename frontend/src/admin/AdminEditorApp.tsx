import { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import { TableKit } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import { editorHtmlToMarkdown, markdownToEditorHtml } from './markdownBridge';
import { VideoEmbedExtension } from './VideoEmbedExtension';
import {
  extractIframeVideoSrc,
  extractLinkedVideoThumbnailUrl,
  resolveVideoEmbed,
} from '../utils/video';

interface AdminEditorAppProps {
  textarea: HTMLTextAreaElement;
}

type EditorMode = 'visual' | 'markdown';
type ActivePopover = 'none' | 'link' | 'video';

interface WpMediaAttachment {
  url?: string;
  alt?: string;
  title?: string;
}

interface WpMediaFrame {
  on: (event: string, cb: () => void) => void;
  state: () => {
    get: (name: string) => {
      first: () => { toJSON: () => WpMediaAttachment } | undefined;
    };
  };
  open: () => void;
}

declare global {
  interface Window {
    wp?: {
      media?: (options: Record<string, unknown>) => WpMediaFrame;
    };
  }
}

export function AdminEditorApp({ textarea }: AdminEditorAppProps) {
  const [mode, setMode] = useState<EditorMode>('visual');
  const [markdownText, setMarkdownText] = useState<string>(() => textarea.value);
  const [popover, setPopover] = useState<ActivePopover>('none');
  const [linkInput, setLinkInput] = useState('');
  const [videoInput, setVideoInput] = useState('');
  const [popoverError, setPopoverError] = useState('');
  const [, setSelectionTick] = useState(0);

  const isDirtyRef = useRef(false);
  const mediaFrameRef = useRef<WpMediaFrame | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: {
          openOnClick: false,
          autolink: true,
        },
      }),
      Image.configure({
        inline: false,
      }),
      TableKit.configure({
        table: {
          resizable: false,
        },
      }),
      Placeholder.configure({
        placeholder:
          'Start writing your article… Type # or ## for headings, - for bullets, > for callouts, or use the toolbar above.',
      }),
      VideoEmbedExtension,
    ],
    content: markdownToEditorHtml(textarea.value),
    editorProps: {
      attributes: {
        class: 'sc-docs-prose',
      },
      handlePaste(view, event) {
        const pasted = event.clipboardData?.getData('text/plain')?.trim();
        if (!pasted) {
          return false;
        }

        const iframeSrc = extractIframeVideoSrc(pasted);
        const linkedVideoSrc = extractLinkedVideoThumbnailUrl(pasted);
        const directVideo = resolveVideoEmbed(pasted, 'Embedded video');
        const { $from } = view.state.selection;
        const isEmptyParagraph =
          $from.parent.type.name === 'paragraph' && $from.parent.content.size === 0;

        if (iframeSrc || linkedVideoSrc || (isEmptyParagraph && directVideo)) {
          const videoSrc = iframeSrc || linkedVideoSrc || pasted;
          event.preventDefault();
          const videoNode = view.state.schema.nodes.videoEmbed?.create({ src: videoSrc });
          if (videoNode) {
            const tr = view.state.tr.replaceSelectionWith(videoNode);
            view.dispatch(tr);
            return true;
          }
        }
        return false;
      },
    },
    onUpdate({ editor: instance }) {
      isDirtyRef.current = true;
      const md = editorHtmlToMarkdown(instance.getHTML());
      textarea.value = md;
      setMarkdownText(md);
    },
    onSelectionUpdate() {
      setSelectionTick((t) => t + 1);
    },
  });

  // Hide raw textarea progressively while keeping it in the form DOM for WP POST submission
  useEffect(() => {
    textarea.classList.add('sc-docs-hidden-textarea');
    const form = textarea.closest('form');
    if (!form) {
      return () => {
        textarea.classList.remove('sc-docs-hidden-textarea');
      };
    }

    const handleSubmit = () => {
      if (mode === 'visual' && editor && isDirtyRef.current) {
        textarea.value = editorHtmlToMarkdown(editor.getHTML());
      }
    };

    form.addEventListener('submit', handleSubmit);
    return () => {
      form.removeEventListener('submit', handleSubmit);
      textarea.classList.remove('sc-docs-hidden-textarea');
    };
  }, [editor, mode, textarea]);

  const switchMode = useCallback(
    (nextMode: EditorMode) => {
      if (nextMode === mode || !editor) {
        return;
      }

      setPopover('none');
      setPopoverError('');

      if (nextMode === 'markdown') {
        if (isDirtyRef.current) {
          const md = editorHtmlToMarkdown(editor.getHTML());
          textarea.value = md;
          setMarkdownText(md);
        } else {
          setMarkdownText(textarea.value);
        }
        setMode('markdown');
      } else {
        const html = markdownToEditorHtml(textarea.value);
        editor.commands.setContent(html, { emitUpdate: false });
        setMode('visual');
      }
    },
    [editor, mode, textarea]
  );

  const handleOpenMedia = useCallback(() => {
    if (!window.wp?.media || !editor) {
      return;
    }

    if (!mediaFrameRef.current) {
      const frame = window.wp.media({
        title: 'Insert Image into Article',
        button: { text: 'Insert Image' },
        library: { type: 'image' },
        multiple: false,
      });

      frame.on('select', () => {
        const selection = frame.state().get('selection').first();
        if (!selection) {
          return;
        }
        const att = selection.toJSON();
        if (!att.url) {
          return;
        }
        const alt = (att.alt || att.title || 'Screenshot').replace(/[\r\n\]]+/g, ' ').trim();
        editor.chain().focus().setImage({ src: att.url, alt }).run();
      });

      mediaFrameRef.current = frame;
    }

    mediaFrameRef.current.open();
  }, [editor]);

  const toggleLinkPopover = () => {
    if (!editor) return;
    if (popover === 'link') {
      setPopover('none');
      setPopoverError('');
      return;
    }
    const currentHref = (editor.getAttributes('link').href as string | undefined) || '';
    setLinkInput(currentHref);
    setPopoverError('');
    setPopover('link');
  };

  const applyLink = () => {
    if (!editor) return;
    const trimmed = linkInput.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      setPopover('none');
      setPopoverError('');
      return;
    }

    if (!/^(https?:\/\/|mailto:|tel:|\/|\?|#)/i.test(trimmed)) {
      setPopoverError('Enter a valid URL starting with https://, /, ?, #, mailto:, or tel:.');
      return;
    }

    editor.chain().focus().extendMarkRange('link').setLink({ href: trimmed }).run();
    setPopover('none');
    setPopoverError('');
  };

  const toggleVideoPopover = () => {
    if (popover === 'video') {
      setPopover('none');
      setPopoverError('');
      return;
    }
    setVideoInput('');
    setPopoverError('');
    setPopover('video');
  };

  const applyVideo = () => {
    if (!editor) return;
    const trimmed = videoInput.trim();
    const extracted = extractIframeVideoSrc(trimmed);
    const candidate = extracted || trimmed;

    if (!resolveVideoEmbed(candidate, 'Embedded video')) {
      setPopoverError(
        'Paste a valid YouTube, Vimeo, or MP4/WebM URL (or YouTube/Vimeo iframe embed code).'
      );
      return;
    }

    if (mode === 'markdown') {
      const next = `${textarea.value.trimEnd()}\n\n@[video](${candidate})\n`;
      textarea.value = next;
      setMarkdownText(next);
      isDirtyRef.current = true;
    } else {
      editor.chain().focus().setVideoEmbed({ src: candidate }).run();
    }

    setPopover('none');
    setPopoverError('');
  };

  const activeBlockValue = (() => {
    if (!editor) return 'p';
    if (editor.isActive('heading', { level: 2 })) return 'h2';
    if (editor.isActive('heading', { level: 3 })) return 'h3';
    if (editor.isActive('heading', { level: 4 })) return 'h4';
    return 'p';
  })();

  const handleHeadingChange = (val: string) => {
    if (!editor) return;
    const chain = editor.chain().focus();
    if (val === 'h2') chain.setHeading({ level: 2 }).run();
    else if (val === 'h3') chain.setHeading({ level: 3 }).run();
    else if (val === 'h4') chain.setHeading({ level: 4 }).run();
    else chain.setParagraph().run();
  };

  const inTable = Boolean(editor?.isActive('table'));

  return (
    <div className="sc-docs-editor">
      <div className="sc-docs-toolbar" role="toolbar" aria-label="Article formatting">
        <div className="sc-docs-toolbar-left">
          {mode === 'visual' && editor && (
            <>
              <div className="sc-docs-group">
                <button
                  type="button"
                  className="sc-docs-btn"
                  onClick={() => editor.chain().focus().undo().run()}
                  disabled={!editor.can().undo()}
                  title="Undo"
                >
                  Undo
                </button>
                <button
                  type="button"
                  className="sc-docs-btn"
                  onClick={() => editor.chain().focus().redo().run()}
                  disabled={!editor.can().redo()}
                  title="Redo"
                >
                  Redo
                </button>
              </div>

              <div className="sc-docs-group">
                <label className="screen-reader-text" htmlFor="sc-block-style-select">
                  Text style
                </label>
                <select
                  id="sc-block-style-select"
                  className="sc-docs-select"
                  value={activeBlockValue}
                  onChange={(e) => handleHeadingChange(e.target.value)}
                >
                  <option value="p">Normal text</option>
                  <option value="h2">Heading 2</option>
                  <option value="h3">Heading 3</option>
                  <option value="h4">Heading 4</option>
                </select>
              </div>

              <div className="sc-docs-group">
                <button
                  type="button"
                  className={`sc-docs-btn${editor.isActive('bold') ? ' is-active' : ''}`}
                  onClick={() => editor.chain().focus().toggleBold().run()}
                  aria-pressed={editor.isActive('bold')}
                  title="Bold (Cmd/Ctrl+B)"
                >
                  <strong>B</strong>
                </button>
                <button
                  type="button"
                  className={`sc-docs-btn${editor.isActive('italic') ? ' is-active' : ''}`}
                  onClick={() => editor.chain().focus().toggleItalic().run()}
                  aria-pressed={editor.isActive('italic')}
                  title="Italic (Cmd/Ctrl+I)"
                >
                  <em>I</em>
                </button>
                <button
                  type="button"
                  className={`sc-docs-btn${editor.isActive('strike') ? ' is-active' : ''}`}
                  onClick={() => editor.chain().focus().toggleStrike().run()}
                  aria-pressed={editor.isActive('strike')}
                  title="Strikethrough"
                >
                  <s>S</s>
                </button>
                <button
                  type="button"
                  className={`sc-docs-btn${editor.isActive('code') ? ' is-active' : ''}`}
                  onClick={() => editor.chain().focus().toggleCode().run()}
                  aria-pressed={editor.isActive('code')}
                  title="Inline code"
                >
                  <code>&lt;/&gt;</code>
                </button>
              </div>

              <div className="sc-docs-group">
                <button
                  type="button"
                  className={`sc-docs-btn${editor.isActive('bulletList') ? ' is-active' : ''}`}
                  onClick={() => editor.chain().focus().toggleBulletList().run()}
                  aria-pressed={editor.isActive('bulletList')}
                  title="Bulleted list"
                >
                  • List
                </button>
                <button
                  type="button"
                  className={`sc-docs-btn${editor.isActive('orderedList') ? ' is-active' : ''}`}
                  onClick={() => editor.chain().focus().toggleOrderedList().run()}
                  aria-pressed={editor.isActive('orderedList')}
                  title="Numbered list"
                >
                  1. List
                </button>
                <button
                  type="button"
                  className={`sc-docs-btn${editor.isActive('blockquote') ? ' is-active' : ''}`}
                  onClick={() => editor.chain().focus().toggleBlockquote().run()}
                  aria-pressed={editor.isActive('blockquote')}
                  title="Callout / Quote"
                >
                  Quote
                </button>
                <button
                  type="button"
                  className={`sc-docs-btn${editor.isActive('codeBlock') ? ' is-active' : ''}`}
                  onClick={() => editor.chain().focus().toggleCodeBlock().run()}
                  aria-pressed={editor.isActive('codeBlock')}
                  title="Code block"
                >
                  Code Block
                </button>
                <button
                  type="button"
                  className="sc-docs-btn"
                  onClick={() => editor.chain().focus().setHorizontalRule().run()}
                  title="Divider line"
                >
                  Divider
                </button>
              </div>

              <div className="sc-docs-group">
                <button
                  type="button"
                  className={`sc-docs-btn${editor.isActive('link') || popover === 'link' ? ' is-active' : ''}`}
                  onClick={toggleLinkPopover}
                >
                  Link
                </button>
                <button
                  type="button"
                  className="sc-docs-btn"
                  onClick={handleOpenMedia}
                >
                  Insert Image
                </button>
                <button
                  type="button"
                  className={`sc-docs-btn${popover === 'video' ? ' is-active' : ''}`}
                  onClick={toggleVideoPopover}
                >
                  Insert Video
                </button>
                <button
                  type="button"
                  className="sc-docs-btn"
                  onClick={() =>
                    editor
                      .chain()
                      .focus()
                      .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                      .run()
                  }
                >
                  Insert Table
                </button>
              </div>
            </>
          )}
        </div>

        <div className="sc-docs-mode-switch" role="tablist" aria-label="Editor mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'visual'}
            className={`sc-docs-mode-btn${mode === 'visual' ? ' is-active' : ''}`}
            onClick={() => switchMode('visual')}
          >
            Visual
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'markdown'}
            className={`sc-docs-mode-btn${mode === 'markdown' ? ' is-active' : ''}`}
            onClick={() => switchMode('markdown')}
          >
            Markdown
          </button>
        </div>
      </div>

      {mode === 'visual' && inTable && editor && (
        <div className="sc-docs-subbar" aria-label="Table controls">
          <span className="sc-docs-subbar-label">Table:</span>
          <button
            type="button"
            className="sc-docs-btn"
            onClick={() => editor.chain().focus().addRowAfter().run()}
          >
            + Row
          </button>
          <button
            type="button"
            className="sc-docs-btn"
            onClick={() => editor.chain().focus().deleteRow().run()}
          >
            - Row
          </button>
          <button
            type="button"
            className="sc-docs-btn"
            onClick={() => editor.chain().focus().addColumnAfter().run()}
          >
            + Column
          </button>
          <button
            type="button"
            className="sc-docs-btn"
            onClick={() => editor.chain().focus().deleteColumn().run()}
          >
            - Column
          </button>
          <button
            type="button"
            className="sc-docs-btn sc-docs-btn-danger"
            onClick={() => editor.chain().focus().deleteTable().run()}
          >
            Delete Table
          </button>
        </div>
      )}

      {popover === 'link' && (
        <div className="sc-docs-popover-bar">
          <label htmlFor="sc-docs-link-url" className="sc-docs-popover-label">
            Link URL:
          </label>
          <input
            id="sc-docs-link-url"
            type="text"
            className="regular-text sc-docs-popover-input"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyLink();
              } else if (e.key === 'Escape') {
                setPopover('none');
              }
            }}
            placeholder="https://... or ?article=article-slug"
          />
          <button type="button" className="button button-primary button-small" onClick={applyLink}>
            Apply
          </button>
          {editor?.isActive('link') && (
            <button
              type="button"
              className="button button-small"
              onClick={() => {
                editor.chain().focus().extendMarkRange('link').unsetLink().run();
                setPopover('none');
              }}
            >
              Remove Link
            </button>
          )}
          <button
            type="button"
            className="button button-small"
            onClick={() => setPopover('none')}
          >
            Cancel
          </button>
          {popoverError && <span className="sc-docs-popover-error">{popoverError}</span>}
        </div>
      )}

      {popover === 'video' && (
        <div className="sc-docs-popover-bar">
          <label htmlFor="sc-docs-video-url" className="sc-docs-popover-label">
            Video URL or Embed:
          </label>
          <input
            id="sc-docs-video-url"
            type="text"
            className="regular-text sc-docs-popover-input"
            value={videoInput}
            onChange={(e) => setVideoInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyVideo();
              } else if (e.key === 'Escape') {
                setPopover('none');
              }
            }}
            placeholder="https://www.youtube.com/watch?v=... or Vimeo URL"
          />
          <button type="button" className="button button-primary button-small" onClick={applyVideo}>
            Embed Video
          </button>
          <button
            type="button"
            className="button button-small"
            onClick={() => setPopover('none')}
          >
            Cancel
          </button>
          {popoverError && <span className="sc-docs-popover-error">{popoverError}</span>}
        </div>
      )}

      {mode === 'visual' ? (
        <div className="sc-docs-canvas-wrap">
          <div className="sc-docs-paper">
            <EditorContent editor={editor} />
          </div>
          <p className="sc-docs-footer-hint">
            Tip: Type Markdown shortcuts directly (like <code>## Heading</code>, <code>- List</code>,{' '}
            <code>&gt; Callout</code>, <code>**bold**</code>) or paste a YouTube/Vimeo link on a new line—saved cleanly as Markdown behind the scenes.
          </p>
        </div>
      ) : (
        <div className="sc-docs-raw-wrap">
          <textarea
            className="sc-docs-raw-textarea"
            rows={20}
            value={markdownText}
            onChange={(e) => {
              const val = e.target.value;
              isDirtyRef.current = true;
              setMarkdownText(val);
              textarea.value = val;
            }}
            placeholder="# Heading&#10;&#10;Write GitHub-Flavored Markdown here..."
          />
          <p className="sc-docs-footer-hint">
            Raw GitHub-Flavored Markdown stored losslessly in <code>_sc_markdown_body</code>. Use{' '}
            <code>@[video](https://youtube.com/watch?v=...)</code> for inline video embeds.
          </p>
        </div>
      )}
    </div>
  );
}

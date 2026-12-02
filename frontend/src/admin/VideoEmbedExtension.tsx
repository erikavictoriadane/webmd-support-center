import { mergeAttributes, Node } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { resolveVideoEmbed } from '../utils/video';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    videoEmbed: {
      setVideoEmbed: (options: { src: string }) => ReturnType;
    };
  }
}

function VideoEmbedView({ node, deleteNode, selected }: NodeViewProps) {
  const src = String(node.attrs.src || '');
  const resolved = resolveVideoEmbed(src, 'Embedded video preview');

  return (
    <NodeViewWrapper
      className={`sc-doc-video-card${selected ? ' is-selected' : ''}`}
      data-drag-handle=""
      contentEditable={false}
    >
      <div className="sc-doc-video-bar">
        <span className="sc-doc-video-badge">Embedded Video</span>
        <span className="sc-doc-video-url" title={src}>
          {src}
        </span>
        <button
          type="button"
          className="sc-doc-video-remove"
          onClick={() => deleteNode()}
        >
          Remove
        </button>
      </div>

      {resolved ? (
        <div className="sc-doc-video-frame-wrap">
          {resolved.kind === 'iframe' ? (
            <iframe
              src={resolved.src}
              title={resolved.title}
              className="sc-doc-video-frame"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          ) : (
            <video controls className="sc-doc-video-frame" preload="metadata">
              <source src={resolved.src} />
            </video>
          )}
        </div>
      ) : (
        <div className="sc-doc-video-invalid">
          Unsupported video URL: <code>{src}</code>
        </div>
      )}
    </NodeViewWrapper>
  );
}

export const VideoEmbedExtension = Node.create({
  name: 'videoEmbed',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-sc-video') || '',
        renderHTML: (attributes) => ({
          'data-sc-video': String(attributes.src || ''),
        }),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-sc-video]',
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(VideoEmbedView);
  },

  addCommands() {
    return {
      setVideoEmbed:
        (options) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: { src: options.src },
          });
        },
    };
  },
});

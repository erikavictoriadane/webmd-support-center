import { useEffect, useRef } from 'react';

export interface LightboxImage {
  src: string;
  alt: string;
}

interface ImageLightboxProps {
  image: LightboxImage | null;
  onClose: () => void;
}

export function ImageLightbox({ image, onClose }: ImageLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (image) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [image]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    const handleClose = () => {
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    // Mandatory fallback for browsers without native closedby="any" support (e.g. Safari)
    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target !== dialog) {
        return;
      }
      const rect = dialog.getBoundingClientRect();
      const isInsideContent =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;

      if (!isInsideContent) {
        dialog.close();
      }
    };

    if (!supportsClosedBy) {
      dialog.addEventListener('click', handleBackdropClick);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener('click', handleBackdropClick);
      }
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      className="sc-lightbox"
      aria-label={image?.alt || 'Screenshot preview'}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      {image && (
        <div className="sc-lightbox-inner">
          <div className="sc-lightbox-header">
            <span className="sc-lightbox-label">Image Preview</span>
            <button
              type="button"
              className="sc-lightbox-close"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close image preview"
            >
              Close ×
            </button>
          </div>
          <figure className="sc-lightbox-figure">
            <img src={image.src} alt={image.alt} className="sc-lightbox-img" />
            {image.alt && <figcaption className="sc-lightbox-caption">{image.alt}</figcaption>}
          </figure>
        </div>
      )}
    </dialog>
  );
}

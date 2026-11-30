'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

// Click an image in the article body to see it larger in a modal. Uses a native <dialog> so Esc,
// focus trapping and the backdrop come from the browser. Images inside links keep the link behaviour.
// Without JavaScript the images just render inline as before.
export default function ImageLightbox({ containerId }: { containerId: string }) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [image, setImage] = useState<{ src: string; alt: string } | null>(null);
    // The alt text is shown only as a fallback when the large image fails to load.
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const container = document.getElementById(containerId);
        if (!container) return;
        const zoomable = (target: EventTarget | null) =>
            target instanceof HTMLImageElement && container.contains(target) && !target.closest('a') ? target : null;
        // Mark images so CSS can show the zoom-in cursor, and make them reachable by keyboard.
        container.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
            if (!zoomable(img)) return;
            img.classList.add('blog-zoomable');
            img.tabIndex = 0;
            img.setAttribute('role', 'button');
            img.setAttribute('aria-label', `View larger: ${img.alt || 'image'}`);
        });
        const open = (img: HTMLImageElement) => { setFailed(false); setImage({ src: img.currentSrc || img.src, alt: img.alt }); };
        const onClick = (event: MouseEvent) => { const img = zoomable(event.target); if (img) open(img); };
        const onKey = (event: KeyboardEvent) => {
            const img = zoomable(event.target);
            if (img && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); open(img); }
        };
        container.addEventListener('click', onClick);
        container.addEventListener('keydown', onKey);
        return () => { container.removeEventListener('click', onClick); container.removeEventListener('keydown', onKey); };
    }, [containerId]);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (image && dialog && !dialog.open) dialog.showModal();
    }, [image]);

    const close = () => dialogRef.current?.close();

    return (
        <dialog
            ref={dialogRef} className="blog-lightbox" aria-label={image?.alt || 'Image preview'}
            onClose={() => setImage(null)}
            // A click on the dark backdrop (the dialog itself, not the image) closes it.
            onClick={(event) => { if (event.target === event.currentTarget) close(); }}
        >
            {image && (
                <>
                    {failed ? (
                        <p className="blog-lightbox-fallback">{image.alt || 'This image could not be loaded.'}</p>
                    ) : (
                        // eslint-disable-next-line @next/next/no-img-element -- same source as the inline article image
                        <img src={image.src} alt={image.alt} onClick={close} onError={() => setFailed(true)} />
                    )}
                    <button type="button" className="blog-lightbox-close" onClick={close} aria-label="Close image"><X size={20} aria-hidden="true" /></button>
                </>
            )}
        </dialog>
    );
}

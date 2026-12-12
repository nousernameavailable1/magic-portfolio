"use client";

import { gallery } from "@/resources";
import { MasonryGrid, Media } from "@once-ui-system/core";
import { useRef, useState } from "react";
import { HiArrowUpRight, HiOutlineSquares2X2, HiOutlineViewColumns } from "react-icons/hi2";
import styles from "./gallery.module.scss";

export default function GalleryView() {
  const [selected, setSelected] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const image = gallery.images[selected];
  const [layout, setLayout] = useState("editorial");
  return (
    <div className={styles.collection} data-layout={layout}>
      <div className={styles.toolbar}>
        <div className={styles.collectionInfo}>
          <span>{String(gallery.images.length).padStart(2, "0")} photographs</span>
          <span>Select a frame to explore</span>
        </div>
        <fieldset className={styles.viewControls} aria-label="Gallery layout">
          <button
            type="button"
            aria-pressed={layout === "editorial"}
            onClick={() => setLayout("editorial")}
          >
            <HiOutlineViewColumns aria-hidden="true" /> Editorial
          </button>
          <button
            type="button"
            aria-pressed={layout === "contact"}
            onClick={() => setLayout("contact")}
          >
            <HiOutlineSquares2X2 aria-hidden="true" /> Contact sheet
          </button>
        </fieldset>
      </div>
      <MasonryGrid className={styles.grid} columns={2} s={{ columns: 2 }}>
        {gallery.images.map((image, index) => (
          <div className={styles.frame} key={image.src}>
            <button
              type="button"
              className={styles.open}
              aria-label={`Enlarge ${image.alt}`}
              aria-haspopup="dialog"
              onClick={(event) => {
                opener.current = event.currentTarget;
                setSelected(index);
                dialog.current?.showModal();
              }}
            >
              <Media
                className={styles.image}
                priority={index === 0}
                unoptimized
                radius="m"
                aspectRatio={`${image.width} / ${image.height}`}
                src={image.src}
                alt={image.alt}
              />
            </button>
            <div className={styles.caption}>
              <span className={styles.frameNumber}>{String(index + 1).padStart(2, "0")}</span>
              <span>{image.alt}</span>
              <HiArrowUpRight aria-hidden="true" />
            </div>
          </div>
        ))}
      </MasonryGrid>
      <dialog
        className={styles.viewer}
        ref={dialog}
        aria-label="Enlarged photograph"
        onClose={() => opener.current?.focus()}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            setSelected(
              (n) =>
                (n + (event.key === "ArrowLeft" ? -1 : 1) + gallery.images.length) %
                gallery.images.length,
            );
          }
        }}
      >
        <form method="dialog">
          <button type="submit">Close</button>
        </form>
        <img src={image.src} alt={image.alt} width={image.width} height={image.height} />
        <footer>
          <button
            type="button"
            onClick={() =>
              setSelected((n) => (n + gallery.images.length - 1) % gallery.images.length)
            }
          >
            Previous
          </button>
          <span aria-live="polite">
            {selected + 1} / {gallery.images.length} · {image.alt}
          </span>
          <button type="button" onClick={() => setSelected((n) => (n + 1) % gallery.images.length)}>
            Next
          </button>
        </footer>
      </dialog>
    </div>
  );
}

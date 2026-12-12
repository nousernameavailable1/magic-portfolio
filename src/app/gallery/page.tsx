import GalleryView from "@/components/gallery/GalleryView";
import styles from "@/components/gallery/gallery.module.scss";
import { getSiteText } from "@/lib/site-text";
import { baseURL, gallery, person } from "@/resources";
import { Flex, Meta, Schema } from "@once-ui-system/core";

export async function generateMetadata() {
  return Meta.generate({
    title: gallery.title,
    description: gallery.description,
    baseURL: baseURL,
    image: `/api/og/generate?title=${encodeURIComponent(gallery.title)}`,
    path: gallery.path,
  });
}

export default async function Gallery() {
  const text = await getSiteText("gallery");
  return (
    <Flex className={styles.page} maxWidth="l" data-desktop-gallery>
      <Schema
        as="webPage"
        baseURL={baseURL}
        title={gallery.title}
        description={gallery.description}
        path={gallery.path}
        image={`/api/og/generate?title=${encodeURIComponent(gallery.title)}`}
        author={{
          name: person.name,
          url: `${baseURL}${gallery.path}`,
          image: `${baseURL}${person.avatar}`,
        }}
      />
      <header className={styles.desktopIntro}>
        <div>
          <p className={styles.desktopEyebrow}>
            <span /> VISUAL ARCHIVE
          </p>
          <h1>
            Gallery<span>.</span>
          </h1>
        </div>
        <p className={styles.desktopDescription} style={{ whiteSpace: "pre-line" }}>
          {text["gallery.description"]}
        </p>
      </header>
      <GalleryView />
    </Flex>
  );
}

import { randomUUID } from "node:crypto";
import wall from "@/components/wall/DesktopWall.module.scss";
import { database } from "@/lib/database";
import { getSiteText } from "@/lib/site-text";
import { RIDE_REVIEWS_PER_PAGE, getRideReviews } from "@/lib/wall";
import { baseURL, person } from "@/resources";
import { Meta } from "@once-ui-system/core";
import Image from "next/image";
import Link from "next/link";
import { HistoryRefresh } from "./history-refresh";
import { RideRating } from "./ride-rating";
import styles from "./uber.module.scss";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  return Meta.generate({
    title: "Rate your Uber",
    description: "Caught a lift with Talal? Leave your driver a star rating.",
    path: "/uber",
    baseURL,
  });
}

async function getDriverRating() {
  const db = await database();
  const result = await db.query<{ average: string | null; count: number }>(
    "SELECT ROUND(AVG(stars), 1) AS average, COUNT(*)::int AS count FROM ride_reviews WHERE status = 'approved'",
  );
  return result.rows[0];
}

export default async function RidePage({ searchParams }: PageProps<"/uber">) {
  const requestedPage = Number((await searchParams).page);
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 2147483647
      ? requestedPage
      : 1;
  const [rating, text, reviews] = await Promise.all([
    getDriverRating().catch(() => null),
    getSiteText("uber"),
    getRideReviews({ page }).catch(() => null),
  ]);
  return (
    <main className={styles.page} data-public-site="">
      <div className={wall.wall}>
        <article className={styles.receipt} aria-labelledby="ride-title">
          <h1 id="ride-title">{text["uber.heading"]}</h1>
          <div className={styles.driver}>
            <Image src={person.avatar} alt="" width={48} height={48} className={styles.avatar} />
            <div>
              <span className={styles.caption}>Your driver</span>
              <strong>{person.name}</strong>
            </div>
          </div>
          <RideRating receipt={randomUUID()} />
        </article>
        <div className={wall.feed}>
          <section className={styles.summary} aria-labelledby="average-rating">
            <h2 id="average-rating">Average rating</h2>
            {rating?.average ? (
              <div className={styles.scoreLine}>
                <strong className={styles.score}>
                  <span aria-hidden="true">★</span> {rating.average} <small>/ 5</small>
                </strong>
                <span>
                  {rating.count} {rating.count === 1 ? "review" : "reviews"}
                </span>
              </div>
            ) : (
              <p>{rating ? "No ratings yet." : "Rating temporarily unavailable."}</p>
            )}
          </section>
          <section aria-labelledby="review-history">
            <div className={wall.feedHeading}>
              <h2 id="review-history">Review history</h2>
            </div>
            <div className={wall.toolbar}>
              <HistoryRefresh />
            </div>
            {reviews === null ? (
              <p className={wall.error}>Reviews are temporarily unavailable. Try refreshing.</p>
            ) : (
              reviews.length === 0 && (
                <p className={wall.empty}>
                  {page === 1
                    ? "Approved Uber reviews will appear here."
                    : "No reviews on this page."}
                </p>
              )
            )}
            <div className={wall.messages}>
              {reviews?.map((review) => (
                <article className={wall.message} key={review.id}>
                  <header className={wall.messageHeader}>
                    <strong className={wall.sender}>{review.reviewerName || "Anonymous"}</strong>
                    <span className={wall.messageNumber}>
                      {review.pinned ? "Pinned" : `#${review.id}`}
                    </span>
                  </header>
                  <p className={styles.reviewStars} aria-label={`${review.stars} out of 5 stars`}>
                    {"★".repeat(review.stars)}
                    {"☆".repeat(5 - review.stars)}
                  </p>
                  {review.body && <p className={wall.messageBody}>{review.body}</p>}
                  {review.comment && (
                    <div className={wall.reply}>
                      <span className={wall.replyLabel}>
                        {person.name} <span>replied</span>
                      </span>
                      <p>{review.comment}</p>
                    </div>
                  )}
                  <footer className={wall.messageFooter}>
                    <time dateTime={review.createdAt}>
                      {new Intl.DateTimeFormat("en", {
                        dateStyle: "medium",
                        timeZone: person.location,
                      }).format(new Date(review.createdAt))}
                    </time>
                  </footer>
                </article>
              ))}
            </div>
            {(page > 1 || (rating && page * RIDE_REVIEWS_PER_PAGE < rating.count)) && (
              <nav className={wall.toolbar} aria-label="Review pages">
                {page > 1 && (
                  <Link href={`/uber?page=${page - 1}#review-history`}>Newer reviews</Link>
                )}
                {rating && page * RIDE_REVIEWS_PER_PAGE < rating.count && (
                  <Link href={`/uber?page=${page + 1}#review-history`}>Older reviews</Link>
                )}
              </nav>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

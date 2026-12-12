"use client";

import { useActionState, useState } from "react";
import { submitRideReview } from "./actions";
import styles from "./uber.module.scss";

export function RideRating({ receipt }: { receipt: string }) {
  const [result, action, pending] = useActionState(submitRideReview, null, "/uber");
  const [selected, setSelected] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [review, setReview] = useState("");
  return (
    <div className={styles.stub}>
      {result && "saved" in result ? (
        <>
          <output className={styles.thanks}>
            <strong>Thanks for riding!</strong>
            <span>
              {result.published
                ? "Your review is published."
                : "Your review is in the moderation queue."}
            </span>
          </output>
          {result.invoiceToken && (
            <nav className={styles.invoiceLinks} aria-label="Uber invoice">
              <a href={`/uber/invoice/${result.invoiceToken}`}>View invoice</a>
              <a href={`/uber/invoice/${result.invoiceToken}/pdf`}>Download PDF</a>
            </nav>
          )}
        </>
      ) : (
        <form action={action}>
          <input type="hidden" name="receipt" value={receipt} />
          <fieldset disabled={pending} className={styles.rating}>
            <legend>Your rating</legend>
            <div className={styles.stars}>
              {[1, 2, 3, 4, 5].map((stars) => (
                <label key={stars}>
                  <input
                    type="radio"
                    name="stars"
                    value={stars}
                    checked={selected === stars}
                    onChange={() => setSelected(stars)}
                    aria-label={`${stars} ${stars === 1 ? "star" : "stars"}`}
                    required
                  />
                  <span aria-hidden="true">★</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className={styles.field}>
            Your name (optional)
            <input
              name="name"
              autoComplete="given-name"
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className={styles.field}>
            Your review (optional)
            <textarea
              name="review"
              rows={4}
              maxLength={2000}
              value={review}
              onChange={(event) => setReview(event.target.value)}
            />
          </label>
          {result && "error" in result && (
            <p role="alert" className={styles.error}>
              {result.error}
            </p>
          )}
          <button type="submit" disabled={pending} className={styles.submit}>
            {pending ? "Sending…" : "Send review"}
          </button>
        </form>
      )}
    </div>
  );
}

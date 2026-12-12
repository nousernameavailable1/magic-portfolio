"use client";

import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import adminStyles from "@/components/admin/admin.module.scss";
import Link from "next/link";

import type { ModerationBoard, RideReview, WallStatus, WallSubmission } from "@/lib/wall";
import { person } from "@/resources";
import {
  Avatar,
  Button,
  Column,
  IconButton,
  Input,
  Row,
  Text,
  Textarea,
  useToast,
} from "@once-ui-system/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { FiSearch } from "react-icons/fi";
import { WallBypassSettings } from "./WallBypassSettings";
import styles from "./wall.module.scss";

const statuses: Array<{ value: WallStatus; label: string }> = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

type ModerationAction = "approve" | "reject" | "pin" | "move-to-pending" | "clear-likes" | "delete";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}

type ModerationItem = WallSubmission & Partial<Pick<RideReview, "stars" | "reviewerName">>;

export function WallModeration({ board = "wall" }: { board?: ModerationBoard }) {
  const uber = board === "uber";
  const endpoint = `/api/admin/${board}`;
  const [search, setSearch] = useState("");
  const [pages, setPages] = useState<number[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<WallStatus>("pending");
  const [submissions, setSubmissions] = useState<ModerationItem[]>([]);
  const [approvalComments, setApprovalComments] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<{
    id: number;
    action: ModerationAction;
  } | null>(null);
  const { addToast } = useToast();
  const addToastRef = useRef(addToast);
  const requestNumber = useRef(0);
  addToastRef.current = addToast;

  const loadSubmissions = useCallback(
    async (nextStatus = status) => {
      const currentRequest = ++requestNumber.current;
      setLoading(true);
      setSubmissions([]);
      setLoadError(null);
      try {
        const response = await fetch(
          `${endpoint}?status=${nextStatus}&q=${encodeURIComponent(search)}&before=${pages.at(-1) ?? ""}`,
          { cache: "no-store" },
        );
        const data = (await response.json()) as {
          submissions?: ModerationItem[];
          total: number;
          next: number | null;
          error?: string;
        };
        if (currentRequest !== requestNumber.current) return;
        if (!response.ok) throw new Error(data.error);
        setSubmissions(data.submissions ?? []);
        setTotal(data.total);
        setNext(data.next);
      } catch (error) {
        if (currentRequest !== requestNumber.current) return;
        setLoadError(error instanceof Error ? error.message : "Could not load submissions.");
        addToastRef.current({
          variant: "danger",
          message: error instanceof Error ? error.message : "Could not load submissions.",
        });
      } finally {
        if (currentRequest === requestNumber.current) setLoading(false);
      }
    },
    [status, endpoint, search, pages],
  );

  useEffect(() => {
    const timer = setTimeout(() => void loadSubmissions(), 160);
    return () => {
      requestNumber.current++;
      clearTimeout(timer);
    };
  }, [loadSubmissions]);

  const changeStatus = async (
    submission: WallSubmission,
    nextStatus: WallStatus,
    action: ModerationAction,
    comment?: string,
  ) => {
    setBusyAction({ id: submission.id, action });
    try {
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: submission.id,
          status: nextStatus,
          pinned: submission.pinned,
          comment: nextStatus === "approved" ? comment : undefined,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error);
      setApprovalComments((current) => {
        const next = { ...current };
        delete next[submission.id];
        return next;
      });
      await loadSubmissions();
    } catch (error) {
      addToastRef.current({
        variant: "danger",
        message: error instanceof Error ? error.message : "Could not update this submission.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const togglePin = async (submission: WallSubmission) => {
    setBusyAction({ id: submission.id, action: "pin" });
    try {
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: submission.id,
          status: submission.status,
          pinned: !submission.pinned,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error);
      await loadSubmissions();
    } catch (error) {
      addToastRef.current({
        variant: "danger",
        message: error instanceof Error ? error.message : "Could not update this submission.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const remove = async (submission: WallSubmission) => {
    if (!window.confirm("Permanently delete this submission?")) return;
    setBusyAction({ id: submission.id, action: "delete" });
    try {
      const response = await fetch(`${endpoint}?id=${submission.id}`, { method: "DELETE" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error);
      await loadSubmissions();
    } catch (error) {
      addToastRef.current({
        variant: "danger",
        message: error instanceof Error ? error.message : "Could not delete this submission.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const clearLikes = async (submission: WallSubmission) => {
    if (!window.confirm("Remove every reaction to this message?")) return;
    setBusyAction({ id: submission.id, action: "clear-likes" });
    try {
      const response = await fetch(`/api/admin/wall/reactions?id=${submission.id}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as { cleared?: number; error?: string };
      if (!response.ok) throw new Error(data.error);
      await loadSubmissions();
      addToastRef.current({
        variant: "success",
        message: data.cleared ? "Likes cleared." : "This message has no likes.",
      });
    } catch (error) {
      addToastRef.current({
        variant: "danger",
        message: error instanceof Error ? error.message : "Could not clear likes.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const selectStatus = (nextStatus: WallStatus) => {
    setPages([]);
    setStatus(nextStatus);
  };

  return (
    <Column className={styles.moderationPage} fillWidth gap="xl" paddingY="24">
      <AdminPageHeader
        eyebrow="Content / Community"
        title={uber ? "Uber moderation" : "Wall moderation"}
        description={
          uber
            ? "Review passenger ratings, publish reviews, and reply as the driver."
            : "Keep the conversation thoughtful. Review messages and curate what appears on your wall."
        }
        actions={
          <>
            {uber && (
              <Link className={adminStyles.quickLink} href="/admin/uber/invoices">
                Automatic invoicing <span aria-hidden="true">→</span>
              </Link>
            )}
            <Link className={adminStyles.quickLink} href={`/${board}`} target="_blank">
              {uber ? "View reviews" : "View wall"} <span aria-hidden="true">↗</span>
            </Link>
          </>
        }
      />
      <div className={styles.moderationToolbar}>
        <Row className={styles.moderationFilters} gap="8" wrap>
          {statuses.map((item) => (
            <Button
              key={item.value}
              aria-pressed={status === item.value}
              disabled={busyAction !== null}
              variant={status === item.value ? "primary" : "secondary"}
              size="s"
              onClick={() => selectStatus(item.value)}
            >
              {item.label}
            </Button>
          ))}
          <span aria-hidden="true" className={styles.filterDivider} />
          <Button
            className={styles.moderationRefresh}
            size="s"
            variant="secondary"
            style={{
              background: "var(--brand-alpha-medium)",
              borderColor: "var(--brand-border-medium)",
              color: "var(--brand-on-background-strong)",
            }}
            loading={loading}
            onClick={() => void loadSubmissions()}
          >
            Refresh
          </Button>
        </Row>
        <div className={styles.moderationSearch}>
          <Input
            id={`${board}-search`}
            className={styles.searchInput}
            height="xs"
            hasPrefix={<FiSearch aria-hidden="true" />}
            aria-label="Search submissions"
            type="search"
            placeholder="Search submissions"
            value={search}
            onChange={(e) => {
              setPages([]);
              setSearch(e.target.value);
            }}
          />
          <Text variant="label-default-s" onBackground="neutral-weak" aria-live="polite">
            {loading ? "Loading…" : `${total} ${total === 1 ? "result" : "results"}`}
          </Text>
          <nav aria-label="Submission pages" className={styles.searchPages}>
            <IconButton
              aria-label="Previous page"
              icon="chevronLeft"
              size="s"
              variant="secondary"
              disabled={loading || !!busyAction || !pages.length}
              onClick={() => setPages((p) => p.slice(0, -1))}
            />
            <IconButton
              aria-label="Next page"
              icon="chevronRight"
              size="s"
              variant="secondary"
              disabled={loading || !!busyAction || !next}
              onClick={() => next && setPages((p) => [...p, next])}
            />
          </nav>
        </div>
        <WallBypassSettings board={board} />
      </div>
      {loadError && (
        <div className={styles.moderationEmpty} role="alert">
          <h2>{uber ? "Could not load the reviews." : "Could not load the wall."}</h2>
          <p>{loadError}</p>
          <Button variant="secondary" onClick={() => void loadSubmissions()}>
            Try again
          </Button>
        </div>
      )}
      {!loading && !loadError && submissions.length === 0 && (
        <div className={styles.moderationEmpty}>
          <span className={styles.emptyMark} aria-hidden="true">
            ✓
          </span>
          <h2>
            {status === "pending"
              ? "You’re all caught up."
              : `No ${status} ${uber ? "reviews" : "messages"}.`}
          </h2>
          <p>
            {status === "pending"
              ? "New submissions will appear here, ready for your review."
              : `${uber ? "Reviews" : "Messages"} you move to this category will appear here.`}
          </p>
        </div>
      )}
      <Column fillWidth gap="12">
        {submissions.map((submission) => {
          const busy = busyAction?.id === submission.id;
          const isBusy = (action: ModerationAction) =>
            busyAction?.id === submission.id && busyAction.action === action;
          const approvalComment = approvalComments[submission.id] ?? submission.comment ?? "";
          return (
            <Column
              key={submission.id}
              className={styles.submissionCard}
              fillWidth
              gap="16"
              padding="20"
              background="surface"
              border="neutral-alpha-weak"
              radius="l"
            >
              <Column gap="8">
                {uber && (
                  <Text variant="label-strong-s">
                    {submission.reviewerName || "Anonymous"} · {submission.stars}/5 stars
                  </Text>
                )}
                <Text className={styles.message} variant="body-default-l">
                  {submission.body || "Star rating only"}
                </Text>
                <Text variant="body-default-s" onBackground="neutral-weak">
                  Submitted {formatDate(submission.createdAt)}
                </Text>
              </Column>
              {(submission.status === "pending" || (uber && submission.status === "approved")) && (
                <Column className={styles.commentComposer} gap="8">
                  <Textarea
                    id={`approval-comment-${submission.id}`}
                    label={
                      uber
                        ? "Public driver reply (optional)"
                        : "Comment for the published wall (optional)"
                    }
                    placeholder="Add a comment..."
                    value={approvalComment}
                    onChange={(event) =>
                      setApprovalComments((current) => ({
                        ...current,
                        [submission.id]: event.target.value,
                      }))
                    }
                    maxLength={1000}
                    lines={3}
                    characterCount
                    resize="vertical"
                  />
                  {uber && submission.status === "approved" && (
                    <Button
                      size="s"
                      disabled={busy || approvalComment === (submission.comment ?? "")}
                      onClick={() =>
                        void changeStatus(submission, "approved", "approve", approvalComment)
                      }
                    >
                      Save reply
                    </Button>
                  )}
                </Column>
              )}
              {status === "approved" && submission.comment && (
                <Column
                  className={styles.moderationComment}
                  gap="8"
                  padding="12"
                  background="brand-alpha-weak"
                  borderLeft="brand-alpha-medium"
                  radius="s"
                >
                  <Row className={styles.commentHeader} gap="8" vertical="center">
                    <Avatar
                      aria-label={`Comment by ${person.name}`}
                      size="s"
                      src={person.avatar}
                      unoptimized
                    />
                    <Text className={styles.commentLabel} variant="label-default-s">
                      Comment
                    </Text>
                  </Row>
                  <Text className={styles.comment} variant="body-default-m">
                    {submission.comment}
                  </Text>
                </Column>
              )}
              <Row
                className={styles.moderationActions}
                fillWidth
                horizontal="between"
                vertical="center"
                gap="8"
              >
                <Row className={styles.moderationActionGroup} gap="8" wrap>
                  {submission.status !== "approved" && (
                    <Button
                      size="s"
                      variant="success"
                      loading={isBusy("approve")}
                      disabled={busy}
                      onClick={() =>
                        void changeStatus(submission, "approved", "approve", approvalComment)
                      }
                    >
                      Approve
                    </Button>
                  )}
                  {submission.status === "pending" && (
                    <Button
                      size="s"
                      variant="danger"
                      loading={isBusy("reject")}
                      disabled={busy}
                      onClick={() => void changeStatus(submission, "rejected", "reject")}
                    >
                      Reject
                    </Button>
                  )}
                  {submission.status === "approved" && (
                    <Button
                      size="s"
                      variant="secondary"
                      loading={isBusy("pin")}
                      disabled={busy}
                      onClick={() => void togglePin(submission)}
                    >
                      {submission.pinned ? "Unpin" : "Pin"}
                    </Button>
                  )}
                  {submission.status !== "pending" && (
                    <Button
                      size="s"
                      variant="secondary"
                      loading={isBusy("move-to-pending")}
                      disabled={busy}
                      onClick={() => void changeStatus(submission, "pending", "move-to-pending")}
                    >
                      Move to pending
                    </Button>
                  )}
                  {!uber && submission.status === "approved" && (
                    <Text className={styles.moderationLikeCount} variant="label-default-s">
                      <span className={styles.heart}>♥</span>
                      <span className={styles.reactionCount}>{submission.reactionCount}</span>
                    </Text>
                  )}
                  {!uber && submission.status === "approved" && (
                    <Button
                      size="s"
                      variant="secondary"
                      loading={isBusy("clear-likes")}
                      disabled={busy || submission.reactionCount === 0}
                      onClick={() => void clearLikes(submission)}
                    >
                      Clear likes
                    </Button>
                  )}
                </Row>
                {submission.status !== "pending" && (
                  <Button
                    className={styles.moderationDelete}
                    size="s"
                    variant="danger"
                    loading={isBusy("delete")}
                    disabled={busy}
                    onClick={() => void remove(submission)}
                  >
                    Delete
                  </Button>
                )}
              </Row>
            </Column>
          );
        })}
      </Column>
    </Column>
  );
}

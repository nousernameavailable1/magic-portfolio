"use client";

import { DesktopPageHeading } from "@/components/public/DesktopPageHeading";

import type { WallSubmission } from "@/lib/wall";
import { Column, useToast } from "@once-ui-system/core";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { DesktopWall } from "./DesktopWall";
import styles from "./wall.module.scss";

const defaultText = {
  heading: "Say it anonymously.",
  description:
    "A feedback, request, opinion, thought, insult, compliment or literally anything else",
};

export function WallBoard() {
  const [body, setBody] = useState("");
  const [website, setWebsite] = useState("");
  const [submissions, setSubmissions] = useState<WallSubmission[]>([]);
  const [text, setText] = useState(defaultText);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [reacting, setReacting] = useState<Set<number>>(new Set());
  const [sort, setSort] = useState<"recent" | "loved">("recent");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const requestNumber = useRef(0);
  const pending = useRef(new Set<number>());
  const [feedError, setFeedError] = useState<string | null>(null);
  const { addToast } = useToast();
  const addToastRef = useRef(addToast);
  addToastRef.current = addToast;

  const loadSubmissions = useCallback(async () => {
    const seq = ++requestNumber.current;
    setLoading(true);
    try {
      const response = await fetch(`/api/wall?page=${page}&sort=${sort}`, { cache: "no-store" });
      const data = (await response.json()) as {
        submissions?: WallSubmission[];
        total: number;
        text?: typeof defaultText;
        error?: string;
      };
      if (!response.ok) throw new Error(data.error);
      if (seq !== requestNumber.current) return;
      setTotal(data.total);
      setSubmissions(data.submissions ?? []);
      if (data.text) setText(data.text);
      setFeedError(null);
    } catch (error) {
      if (seq !== requestNumber.current) return;
      setFeedError(error instanceof Error ? error.message : "Could not load the feed.");
      addToastRef.current({
        variant: "danger",
        message: error instanceof Error ? error.message : "Could not load the feed.",
      });
    } finally {
      if (seq === requestNumber.current) setLoading(false);
    }
  }, [page, sort]);

  useEffect(() => {
    void loadSubmissions();
  }, [loadSubmissions]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!body.trim()) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/wall", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, website }),
      });
      const data = (await response.json()) as { error?: string; published?: boolean };
      if (!response.ok) throw new Error(data.error);
      setBody("");
      setWebsite("");
      if (data.published && !pending.current.size) await loadSubmissions();
      addToastRef.current({
        variant: "success",
        message: data.published ? "Published." : "Sent. It will appear here after review.",
      });
    } catch (error) {
      addToastRef.current({
        variant: "danger",
        message: error instanceof Error ? error.message : "Could not send your submission.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleReaction = async (submission: WallSubmission) => {
    if (loading || pending.current.has(submission.id)) return;
    pending.current.add(submission.id);
    setReacting(new Set(pending.current));
    try {
      const response = await fetch(`/api/wall/${submission.id}/reaction`, { method: "POST" });
      const data = (await response.json()) as {
        reaction?: { count: number; reacted: boolean };
        error?: string;
      };
      const reaction = data.reaction;
      if (!response.ok || !reaction) throw new Error(data.error);
      setSubmissions((current) =>
        current.map((item) =>
          item.id === submission.id
            ? { ...item, reactionCount: reaction.count, reacted: reaction.reacted }
            : item,
        ),
      );
    } catch (error) {
      addToastRef.current({
        variant: "danger",
        message: error instanceof Error ? error.message : "Could not update the reaction.",
      });
    } finally {
      pending.current.delete(submission.id);
      setReacting(new Set(pending.current));
      if (!pending.current.size && sort === "loved") void loadSubmissions();
    }
  };

  return (
    <Column className={styles.board} maxWidth="100%" fillWidth gap="24" paddingY="16">
      <DesktopPageHeading
        eyebrow="THE MESSAGE WALL"
        title={text.heading}
        description={text.description}
      />
      <DesktopWall
        body={body}
        setBody={setBody}
        website={website}
        setWebsite={setWebsite}
        submissions={submissions}
        loading={loading}
        submitting={submitting}
        reacting={reacting}
        page={page}
        setPage={setPage}
        sort={sort}
        setSort={(v) => {
          setPage(1);
          setSort(v);
        }}
        total={total}
        error={feedError}
        onSubmit={submit}
        onRefresh={loadSubmissions}
        onReact={toggleReaction}
      />
    </Column>
  );
}

"use client";

import wall from "@/components/wall/DesktopWall.module.scss";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { HiArrowPath } from "react-icons/hi2";

export function HistoryRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      className={wall.refresh}
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      <HiArrowPath aria-hidden="true" />
      {pending ? "Refreshing…" : "Refresh"}
    </button>
  );
}

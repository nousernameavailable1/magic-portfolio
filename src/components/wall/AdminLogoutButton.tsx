"use client";

import { Button, IconButton } from "@once-ui-system/core";

export function AdminLogoutButton({ compact = false }: { compact?: boolean }) {
  const logout = async () => {
    try {
      const response = await fetch("/api/admin/session", { method: "DELETE" });
      if (!response.ok) throw new Error();
      window.location.assign("/admin/login");
    } catch {
      window.alert("Could not sign out. Check your connection and try again.");
    }
  };

  if (compact) {
    return (
      <IconButton
        aria-label="Sign out"
        icon="enter"
        tooltip="Sign out"
        variant="secondary"
        onClick={() => void logout()}
      />
    );
  }

  return (
    <Button variant="secondary" onClick={() => void logout()}>
      Sign out
    </Button>
  );
}

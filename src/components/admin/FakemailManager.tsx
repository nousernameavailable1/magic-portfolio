"use client";
import { useAdminList } from "./ListPager";

import { maxLocalPartLength, validAlias } from "@/lib/alias-name";
import { formatDubaiDateTime } from "@/utils/formatDate";
import {
  Button,
  Column,
  Input,
  Row,
  SegmentedControl,
  Select,
  Text,
  useToast,
} from "@once-ui-system/core";
import { type FormEvent, useRef, useState } from "react";
import styles from "./fakemail-manager.module.scss";

type FakemailAlias = {
  id: string;
  email: string;
  expiresAt: string | null;
  createdAt: string;
};

type FakemailSettings = {
  backlog: number;
  aliases: FakemailAlias[];
  configured: boolean;
  domain: string;
};

type AliasMode = "custom" | "random";
type Expiration = "1h" | "1d" | "1w" | "never";

const expirationOptions = [
  { value: "1h", label: "1 hour" },
  { value: "1d", label: "1 day" },
  { value: "1w", label: "1 week" },
  { value: "never", label: "Never" },
];

export function FakemailManager() {
  const [search, setSearch] = useState("");
  const {
    data: settings,
    error: loadError,
    loading,
    refresh: loadAliases,
    pager,
  } = useAdminList<FakemailSettings>("/api/admin/fakemail", { q: search });
  const [mode, setMode] = useState<AliasMode>("random");
  const [localPart, setLocalPart] = useState("");
  const [expiresIn, setExpiresIn] = useState<Expiration>("1d");
  const [busyAction, setBusyAction] = useState<"create" | string | null>(null);
  const { addToast } = useToast();
  const addToastRef = useRef(addToast);
  addToastRef.current = addToast;

  const createAlias = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canCreate) return;
    setBusyAction("create");
    try {
      const response = await fetch("/api/admin/fakemail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expiresIn, localPart, mode }),
      });
      const data = (await response.json()) as { alias?: FakemailAlias; error?: string };
      const alias = data.alias;
      if (!response.ok || !alias) throw new Error(data.error);

      loadAliases();
      setLocalPart("");
      addToastRef.current({ variant: "success", message: `${alias.email} is ready.` });
    } catch (error) {
      addToastRef.current({
        variant: "danger",
        message: error instanceof Error ? error.message : "Could not create the fakemail alias.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const deleteAlias = async (alias: FakemailAlias) => {
    if (!window.confirm(`Delete ${alias.email} and stop forwarding its mail?`)) return;
    setBusyAction(alias.id);
    try {
      const response = await fetch(`/api/admin/fakemail?id=${encodeURIComponent(alias.id)}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error);

      loadAliases();
      addToastRef.current({ variant: "success", message: `${alias.email} deleted.` });
    } catch (error) {
      addToastRef.current({
        variant: "danger",
        message: error instanceof Error ? error.message : "Could not delete the fakemail alias.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const domain = settings?.domain ?? "temp.kadli.org";
  const isBusy = busyAction !== null;
  const canCreate =
    settings?.configured && !isBusy && (mode === "random" || validAlias(localPart, domain));

  return (
    <Column className={styles.manager} fillWidth gap="24">
      <form onSubmit={createAlias}>
        <Column
          className={styles.createCard}
          fillWidth
          gap="16"
          padding="20"
          background="surface"
          border="neutral-alpha-weak"
          radius="l"
        >
          <Column gap="4">
            <Text variant="heading-strong-l">Create alias</Text>
            <Text onBackground="neutral-weak">
              New aliases use @{domain} and forward to your verified inbox.
            </Text>
          </Column>
          {!loading && settings && !settings.configured && (
            <Text className={styles.configurationError} variant="body-default-s">
              Add the Fakemail environment variables before creating aliases.
            </Text>
          )}
          <div className={styles.modeControl}>
            <SegmentedControl
              buttons={[
                { value: "random", label: "Random alias", type: "button" },
                { value: "custom", label: "Custom alias", type: "button" },
              ]}
              fillWidth
              onToggle={(value) => setMode(value === "custom" ? "custom" : "random")}
              selected={mode}
            />
          </div>
          {mode === "custom" && (
            <Input
              id="fakemail-local-part"
              label="Alias name"
              hasSuffix={<span className={styles.domain}>@{domain}</span>}
              maxLength={maxLocalPartLength(domain)}
              onChange={(event) => setLocalPart(event.target.value)}
              placeholder="product-update"
              value={localPart}
            />
          )}
          <Select
            id="fakemail-expiry"
            label="Auto-delete"
            onSelect={(value) => {
              if (!Array.isArray(value) && ["1h", "1d", "1w", "never"].includes(value)) {
                setExpiresIn(value as Expiration);
              }
            }}
            options={expirationOptions}
            value={expiresIn}
          />
          <Row className={styles.formActions} gap="8" vertical="center" wrap>
            <Button
              className={styles.createButton}
              disabled={!canCreate}
              loading={busyAction === "create"}
              size="s"
              type="submit"
            >
              {mode === "random" ? "Create random alias" : "Create alias"}
            </Button>
            <Text variant="body-default-s" onBackground="neutral-weak">
              Expired aliases may still forward mail until cleanup succeeds.{" "}
              {settings?.backlog ? `${settings.backlog} awaiting cleanup or verification.` : ""}
            </Text>
          </Row>
        </Column>
      </form>

      <Column fillWidth gap="12">
        <Row
          className={styles.listHeader}
          fillWidth
          horizontal="between"
          vertical="center"
          gap="12"
          wrap
        >
          <Text variant="heading-strong-l">Saved aliases</Text>
          <Button
            disabled={loading || isBusy}
            loading={loading}
            onClick={() => void loadAliases()}
            size="s"
            variant="secondary"
          >
            Refresh
          </Button>
        </Row>
        <Input
          id="search-aliases"
          label="Search aliases"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {pager}
        {loadError && (
          <div className={styles.emptyState} role="alert">
            <strong>Aliases are unavailable.</strong>
            <p>{loadError} Use Refresh to try again.</p>
          </div>
        )}
        {!loading && !loadError && settings?.aliases.length === 0 && (
          <div className={styles.emptyState}>
            <strong>Your inbox, with a little privacy.</strong>
            <p>Create an alias to start forwarding mail to your verified address.</p>
          </div>
        )}
        {settings?.aliases.map((alias) => (
          <Row
            key={alias.id}
            className={styles.alias}
            fillWidth
            gap="16"
            horizontal="between"
            padding="16"
            vertical="center"
            wrap
          >
            <Column gap="4">
              <code className={styles.address}>{alias.email}</code>
              {!alias.email.toLowerCase().endsWith(`@${domain}`) && (
                <Text variant="body-default-s" onBackground="neutral-weak">
                  Previous domain — this address has not been migrated. Create a replacement using @
                  {domain}. Deleting this entry does not change delivery through iCloud.
                </Text>
              )}
              <Text variant="body-default-s" onBackground="neutral-weak">
                Created {formatDubaiDateTime(alias.createdAt)} ·{" "}
                {alias.expiresAt
                  ? `Expires ${formatDubaiDateTime(alias.expiresAt)}`
                  : "Never expires"}
              </Text>
            </Column>
            <Button
              className={styles.deleteButton}
              disabled={isBusy}
              loading={busyAction === alias.id}
              onClick={() => void deleteAlias(alias)}
              size="s"
              variant="danger"
            >
              Delete
            </Button>
          </Row>
        ))}
      </Column>
    </Column>
  );
}

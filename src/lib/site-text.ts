import "server-only";

import { connection } from "next/server";
import { cache } from "react";
import { database } from "./database";

export const siteTextDefinitions = [
  {
    key: "home.headline",
    label: "Home headline",
    description: "The large line at the top of the home page.",
    defaultValue: "Doomscrolling reddit...",
    maxLength: 120,
    lines: 2,
  },
  {
    key: "home.subline",
    label: "Home description",
    description: "The introductory text below the home headline.",
    defaultValue:
      "This site still contains the original template content. Most of the descriptions and text are pregenerated and irrelevant.",
    maxLength: 500,
    lines: 4,
  },
  {
    key: "home.afterHoursHeadline",
    label: "After-hours home headline",
    description: "Shown on the home page from 1:00 AM to 5:59 AM (Asia/Dubai).",
    parentKey: "home.headline",
    defaultValue: "It’s after 1 AM.",
    maxLength: 120,
    lines: 2,
  },
  {
    key: "home.afterHoursDescription",
    label: "After-hours home description",
    description: "Shown below the after-hours home headline.",
    parentKey: "home.subline",
    defaultValue: "The site will still be here tomorrow. Get some sleep.",
    maxLength: 500,
    lines: 4,
  },
  {
    key: "home.directoryHeading",
    label: "Directory heading",
    description: "The heading above the directory of public pages on the home page.",
    defaultValue: "A few places to start.",
    maxLength: 120,
    lines: 2,
  },
  {
    key: "home.directoryDescription",
    label: "Directory description",
    description: "The short note beside the directory heading on the home page.",
    defaultValue: "Pick a direction. Have a look around.",
    maxLength: 300,
    lines: 3,
  },
  {
    key: "home.featuredDescription",
    label: "Featured project description",
    description: "The description displayed in the featured-project card on the home page.",
    defaultValue:
      "The website you’re exploring. A personal space for projects, writing, and experiments.",
    maxLength: 400,
    lines: 4,
  },
  {
    key: "projects.description",
    label: "Projects description",
    description: "The introductory description beside the Projects page title.",
    defaultValue: "A closer look at the things I build, how they work, and what goes into them.",
    maxLength: 400,
    lines: 4,
  },
  {
    key: "projects.magicPortfolio.summary",
    label: "Magic Portfolio summary",
    description:
      "The descriptive summary shown for the Magic Portfolio project. Its title and URL stay fixed.",
    defaultValue:
      "A containerized Next.js portfolio with MDX content, route controls, an admin area, and services deployed to an OCI virtual machine.",
    maxLength: 600,
    lines: 5,
  },
  {
    key: "projects.selfHostedVpn.summary",
    label: "Self hosted VPN summary",
    description:
      "The descriptive summary shown for the Self hosted VPN project. Its title and URL stay fixed.",
    defaultValue:
      "A self hosted VPN on OCI: OpenVPN with a DCO-capable UDP path and TCP fallback, WireGuard for speed, and strongSwan IKEv2 for native device setup.",
    maxLength: 600,
    lines: 5,
  },
  {
    key: "blog.description",
    label: "Blog description",
    description: "The introductory description beside the Blog page title.",
    defaultValue: "Ideas, notes on building, and things learned along the way.",
    maxLength: 400,
    lines: 4,
  },
  {
    key: "notes.description",
    label: "Notes description",
    description: "The introductory description beside the Notes page title.",
    defaultValue: "Short ideas, observations, and things worth keeping.",
    maxLength: 400,
    lines: 4,
  },
  {
    key: "notes.emptyDescription",
    label: "Empty notes message",
    description: "The message shown when there are no public notes.",
    defaultValue: "No public notes yet.",
    maxLength: 240,
    lines: 3,
  },
  {
    key: "gallery.description",
    label: "Gallery description",
    description: "The descriptive copy beside the Gallery page title.",
    defaultValue: "Places, textures, and passing moments.\nA few things worth looking at twice.",
    maxLength: 400,
    lines: 4,
  },
  {
    key: "terminal.description",
    label: "Terminal description",
    description: "The introductory description beside the Terminal page title.",
    defaultValue:
      "A familiar prompt. A few unexpected turns. Try a command and see where it takes you.",
    maxLength: 400,
    lines: 4,
  },
  {
    key: "statistics.description",
    label: "Statistics description",
    description: "The introductory description beside the Statistics page title.",
    defaultValue: "The running process, the source it serves, and how the pieces add up.",
    maxLength: 400,
    lines: 4,
  },
  {
    key: "notFound.description",
    label: "Not-found description",
    description: "The explanatory text on the public 404 page.",
    defaultValue: "The page you are looking for does not exist.",
    maxLength: 240,
    lines: 3,
  },
  {
    key: "uber.heading",
    label: "Uber rating heading",
    description: "The question above the star rating on /uber.",
    defaultValue: "How was your Uber?",
    maxLength: 120,
    lines: 2,
  },
  {
    key: "wall.heading",
    label: "Wall heading",
    description: "The main heading at the top of the Wall.",
    defaultValue: "Say it anonymously.",
    maxLength: 120,
    lines: 2,
  },
  {
    key: "wall.description",
    label: "Wall description",
    description: "The sentence beneath the Wall heading.",
    defaultValue:
      "A feedback, request, opinion, thought, insult, compliment or literally anything else",
    maxLength: 300,
    lines: 3,
  },
  {
    key: "access.headline",
    label: "Access headline",
    description: "The large heading on the left side of the Access page.",
    defaultValue: "This page is for invited eyes only.",
    maxLength: 120,
    lines: 2,
  },
  {
    key: "access.description",
    label: "Access description",
    description: "The sentence beneath the main Access page heading.",
    defaultValue: "Don't have access? Womp womp.",
    maxLength: 300,
    lines: 3,
  },
  {
    key: "access.formHeading",
    label: "Access form heading",
    description: "The heading above the password field on the Access page.",
    defaultValue: "This page is intentionally restricted",
    maxLength: 120,
    lines: 2,
  },
  {
    key: "about.currentlyDoing",
    label: "Currently doing",
    description: "The current status shown on the back of the profile card.",
    defaultValue: "Currently busy with something new.",
    maxLength: 280,
    lines: 3,
  },
  {
    key: "about.introduction",
    label: "About introduction",
    description: "The introductory paragraph beneath the profile details on the About page.",
    defaultValue: "Talal is a Dubai-based student with a passion for being bored.",
    maxLength: 500,
    lines: 4,
  },
  {
    key: "about.financeVisible",
    label: "Financial details visibility",
    description: "Whether the Finance and Crypto wallets sections appear on the About page.",
    defaultValue: "true",
    maxLength: 5,
    lines: 1,
  },
  {
    key: "about.finance",
    label: "Finance details",
    description:
      "Update the card and banking details shown in the Finance section on the About page.",
    defaultValue: "Finance",
    maxLength: 20,
    lines: 1,
  },
  {
    key: "about.finance.bankName",
    label: "Bank name",
    description: "The bank name at the top of the card.",
    parentKey: "about.finance",
    defaultValue: "HSBC",
    maxLength: 40,
    lines: 1,
  },
  {
    key: "about.finance.cardNumber",
    label: "Card number",
    description: "The formatted number displayed on the card.",
    parentKey: "about.finance",
    defaultValue: "3635 9255 7328 2369",
    maxLength: 24,
    lines: 1,
  },
  {
    key: "about.finance.cardholder",
    label: "Cardholder",
    description: "The name shown on the card.",
    parentKey: "about.finance",
    defaultValue: "TALAL KADLI",
    maxLength: 80,
    lines: 1,
  },
  {
    key: "about.finance.cvv",
    label: "CVV",
    description: "The CVV field shown on the card.",
    parentKey: "about.finance",
    defaultValue: "418",
    maxLength: 4,
    lines: 1,
  },
  {
    key: "about.finance.validThru",
    label: "Valid thru",
    description: "The expiry value shown on the card.",
    parentKey: "about.finance",
    defaultValue: "09/30",
    maxLength: 8,
    lines: 1,
  },
  {
    key: "about.finance.account",
    label: "Account",
    description: "The account value shown beside the card.",
    parentKey: "about.finance",
    defaultValue: "042 918 375",
    maxLength: 40,
    lines: 1,
  },
  {
    key: "about.finance.iban",
    label: "IBAN",
    description: "The IBAN value shown beside the card.",
    parentKey: "about.finance",
    defaultValue: "AE45 0742 4693 1962 5396 205",
    maxLength: 48,
    lines: 1,
  },
  {
    key: "about.finance.swift",
    label: "SWIFT",
    description: "The SWIFT value shown beside the card.",
    parentKey: "about.finance",
    defaultValue: "HSBCAE74",
    maxLength: 20,
    lines: 1,
  },
  {
    key: "about.crypto",
    label: "Crypto wallets",
    description:
      "Update the fake wallet addresses shown in the Crypto wallets section on the About page.",
    defaultValue: "Crypto wallets",
    maxLength: 20,
    lines: 1,
  },
  {
    key: "about.crypto.bitcoin",
    label: "Bitcoin (BTC)",
    description: "The fake Bitcoin wallet address shown on the About page.",
    parentKey: "about.crypto",
    defaultValue: "bc1qexample7x9m3k2v8n5p4t6r0s1w2y3z4a5b6c7d8e",
    maxLength: 120,
    lines: 2,
  },
  {
    key: "about.crypto.ethereum",
    label: "Ethereum (ETH)",
    description: "The fake Ethereum wallet address shown on the About page.",
    parentKey: "about.crypto",
    defaultValue: "0x7A1aF9C4D2E8B6F013579BDF2468Ace13579BDF0",
    maxLength: 120,
    lines: 2,
  },
  {
    key: "about.crypto.solana",
    label: "Solana (SOL)",
    description: "The fake Solana wallet address shown on the About page.",
    parentKey: "about.crypto",
    defaultValue: "DemoSo1ana7YkT4mQ2vN8pL3xR6cW9zH5sD1fG8jK2",
    maxLength: 120,
    lines: 2,
  },
  {
    key: "about.crypto.tether",
    label: "Tether (USDT, TRC20)",
    description: "The fake TRC20 Tether wallet address shown on the About page.",
    parentKey: "about.crypto",
    defaultValue: "TDemoWa11et8m4N2p7Kx9V5c3R6w1Yz8H4fJ2dL",
    maxLength: 120,
    lines: 2,
  },
] as const;

export type SiteTextKey = (typeof siteTextDefinitions)[number]["key"];
export type SiteTextValues = Record<SiteTextKey, string>;
export type SiteTextState = {
  defaults: SiteTextValues;
  values: SiteTextValues;
};

const definitionByKey = new Map(
  siteTextDefinitions.map((definition) => [definition.key, definition]),
);

export function isSiteTextKey(value: string): value is SiteTextKey {
  return siteTextDefinitions.some((definition) => definition.key === value);
}

export function getSiteTextDefinition(key: SiteTextKey) {
  const definition = definitionByKey.get(key);
  if (!definition) throw new Error("Unknown text field.");
  return definition;
}

type Scope = SiteTextKey extends `${infer Prefix}.${string}` ? Prefix : never;
function defaultSiteText(scope?: Scope): SiteTextValues {
  return Object.fromEntries(
    siteTextDefinitions
      .filter(
        (definition) =>
          !scope ||
          definition.key.startsWith(`${scope}.`) ||
          (scope === "projects" && ["home.headline", "home.subline"].includes(definition.key)),
      )
      .map((definition) => [definition.key, definition.defaultValue]),
  ) as SiteTextValues;
}

export const getSiteTextState = cache(async (scope?: Scope): Promise<SiteTextState> => {
  // Read runtime data only after a request arrives: Docker builds have no database.
  // Keep this outside the fallback catch so Next.js can stop prerendering.
  await connection();

  const defaults = defaultSiteText(scope);
  const keys = Object.keys(defaults);
  const values = { ...defaults };

  try {
    const db = await database();
    const [defaultResult, valueResult] = await Promise.all([
      db.query<{ key: string; value: string }>(
        "SELECT key, value FROM site_text_defaults WHERE key=ANY($1::text[])",
        [keys],
      ),
      db.query<{ key: string; value: string }>(
        "SELECT key, value FROM site_text WHERE key=ANY($1::text[])",
        [keys],
      ),
    ]);

    for (const row of defaultResult.rows) {
      if (isSiteTextKey(row.key) && row.value.trim()) {
        defaults[row.key] = row.value;
        values[row.key] = row.value;
      }
    }
    for (const row of valueResult.rows) {
      if (isSiteTextKey(row.key) && row.value.trim()) {
        values[row.key] = row.value;
      }
    }
  } catch {
    // Public pages retain their built-in copy if the optional text store is unavailable.
  }

  return { defaults, values };
});

export const getSiteText = cache(async (scope: Scope): Promise<SiteTextValues> => {
  return (await getSiteTextState(scope)).values;
});

export async function getFinanceVisibility() {
  return (await getSiteText("about"))["about.financeVisible"] !== "false";
}

export async function getFinanceDetails() {
  const text = await getSiteText("about");
  return {
    account: text["about.finance.account"],
    bankName: text["about.finance.bankName"],
    cardholder: text["about.finance.cardholder"],
    cardNumber: text["about.finance.cardNumber"],
    cvv: text["about.finance.cvv"],
    iban: text["about.finance.iban"],
    swift: text["about.finance.swift"],
    validThru: text["about.finance.validThru"],
  };
}

export async function getCryptoDetails() {
  const text = await getSiteText("about");
  return {
    bitcoin: text["about.crypto.bitcoin"],
    ethereum: text["about.crypto.ethereum"],
    solana: text["about.crypto.solana"],
    tether: text["about.crypto.tether"],
  };
}

const projectSummaryKeys = {
  "magic-portfolio": "projects.magicPortfolio.summary",
  "self-hosted-vpn": "projects.selfHostedVpn.summary",
} as const;

export function getProjectSummary(text: SiteTextValues, slug: string, fallback: string) {
  const key = projectSummaryKeys[slug as keyof typeof projectSummaryKeys];
  return key ? text[key] : fallback;
}

export async function saveSiteText(key: SiteTextKey, value: string) {
  const definition = getSiteTextDefinition(key);
  const normalized = value.trim();
  if (!normalized || normalized.length > definition.maxLength) {
    throw new Error("Invalid text value.");
  }

  const db = await database();
  await db.query(
    `
      INSERT INTO site_text (key, value)
      VALUES ($1, $2)
      ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_at = NOW()
    `,
    [key, normalized],
  );
}

export async function resetSiteText(key: SiteTextKey) {
  const db = await database();
  await db.query("DELETE FROM site_text WHERE key = $1", [key]);
}

export async function setSiteTextDefault(key: SiteTextKey, value: string) {
  const definition = getSiteTextDefinition(key);
  const normalized = value.trim();
  if (!normalized || normalized.length > definition.maxLength) {
    throw new Error("Invalid text value.");
  }

  const db = await database();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `
        INSERT INTO site_text_defaults (key, value)
        VALUES ($1, $2)
        ON CONFLICT (key) DO UPDATE
        SET value = EXCLUDED.value, updated_at = NOW()
      `,
      [key, normalized],
    );
    await client.query("DELETE FROM site_text WHERE key = $1", [key]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

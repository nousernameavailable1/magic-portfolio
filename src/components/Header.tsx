"use client";
import { useMobileMenu } from "@/components/useMobileMenu";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Fade, Flex, Icon, Line, Row, ToggleButton } from "@once-ui-system/core";
import { FaChartColumn } from "react-icons/fa6";
import { HiEllipsisHorizontal, HiOutlineCommandLine, HiXMark } from "react-icons/hi2";

import { publicRoutes } from "@/lib/route-registry";
import { display, person, routes } from "@/resources";
import styles from "./Header.module.scss";
import { ThemeToggle } from "./ThemeToggle";

type TimeDisplayProps = {
  timeZone: string;
  locale?: string; // Optionally allow locale, defaulting to 'en-GB'
};

const TimeDisplay: React.FC<TimeDisplayProps> = ({ timeZone, locale = "en-GB" }) => {
  const [currentTime, setCurrentTime] = useState("");

  useEffect(() => {
    const clock = new Intl.DateTimeFormat(locale, {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const updateTime = () => setCurrentTime(clock.format(new Date()));
    updateTime();
    const intervalId = setInterval(updateTime, 1000);

    return () => clearInterval(intervalId);
  }, [timeZone, locale]);

  return <>{currentTime}</>;
};

export default TimeDisplay;

export const Header = () => {
  const pathname = usePathname() ?? "";
  const {
    mobileMenuOpen,
    setMobileMenuOpen,
    mobileMenuRef,
    mobileMenuCloseRef,
    mobileMenuTriggerRef,
  } = useMobileMenu(pathname);
  const isAdminRoute = pathname.startsWith("/admin");
  const enabled = publicRoutes.filter((r) => r.enabled && r.navigation);
  const primary = enabled.filter((r) => r.navigation === "primary");
  const more = enabled.filter((r) => r.navigation !== "primary");
  const selected = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const overflowRouteSelected = more.some((route) => selected(route.path));
  const icons: Record<string, string> = {
    "/": "home",
    "/about": "person",
    "/projects": "grid",
    "/blog": "book",
    "/gallery": "gallery",
    "/notes": "stickyNote",
    "/wall": "stickyNote",
  };

  if (isAdminRoute) return null;

  return (
    <>
      <Fade s={{ hide: true }} fillWidth position="fixed" height="80" zIndex={9} />
      {!isAdminRoute && (
        <Fade
          className={styles.mobileBottomFade}
          hide
          s={{ hide: false }}
          fillWidth
          position="fixed"
          bottom="0"
          to="top"
          height={7.5}
          zIndex={9}
        />
      )}
      <Row
        fitHeight
        className={`${styles.position} ${!pathname.startsWith("/admin") ? styles.desktopHomeHeader : ""}`}
        position="sticky"
        as="header"
        data-public-site={!isAdminRoute ? "" : undefined}
        zIndex={9}
        fillWidth
        padding="8"
        horizontal="center"
        data-border="rounded"
        s={{ hide: true }}
      >
        <Row paddingLeft="12" fillWidth vertical="center" textVariant="body-default-s">
          {display.location && <Row s={{ hide: true }}>{person.location}</Row>}
        </Row>
        <Row fillWidth horizontal="center">
          <Row
            className={styles.navigationBar}
            background="page"
            border="neutral-alpha-weak"
            radius="m-4"
            shadow="l"
            padding="4"
            horizontal="center"
            zIndex={1}
          >
            <Row gap="4" vertical="center" textVariant="body-default-s" suppressHydrationWarning>
              {routes["/"] && (
                <ToggleButton
                  prefixIcon="home"
                  href="/"
                  aria-label="Home"
                  selected={pathname === "/"}
                />
              )}
              <Line background="neutral-alpha-medium" vert maxHeight="24" />
              {enabled
                .filter((route) => route.path !== "/" && route.navigation !== "more")
                .map(({ path, label }) => (
                  <ToggleButton
                    key={path}
                    prefixIcon={icons[path]}
                    href={path}
                    label={label}
                    selected={selected(path)}
                  />
                ))}
              {display.themeSwitcher && (
                <>
                  <Line background="neutral-alpha-medium" vert maxHeight="24" />
                  <ThemeToggle />
                </>
              )}
            </Row>
          </Row>
        </Row>
        <Flex fillWidth horizontal="end" vertical="center">
          <Flex
            paddingRight="12"
            horizontal="end"
            vertical="center"
            textVariant="body-default-s"
            gap="20"
          >
            <Flex s={{ hide: true }}>
              {display.time && <TimeDisplay timeZone={person.location} />}
            </Flex>
          </Flex>
        </Flex>
      </Row>

      {!isAdminRoute && (
        <>
          <button
            aria-label="Close navigation menu"
            className={`${styles.mobileMenuBackdrop} ${
              mobileMenuOpen ? styles.mobileMenuBackdropVisible : ""
            }`}
            onClick={() => setMobileMenuOpen(false)}
            tabIndex={-1}
            type="button"
          />
          <dialog
            aria-hidden={!mobileMenuOpen}
            aria-label="More destinations"
            aria-modal={mobileMenuOpen || undefined}
            className={`${styles.mobileMenuSheet} ${
              mobileMenuOpen ? styles.mobileMenuSheetOpen : ""
            }`}
            id="mobile-site-menu"
            open={mobileMenuOpen}
            ref={mobileMenuRef}
          >
            <div className={styles.mobileMenuHeading}>
              <div>
                <span>Navigate</span>
                <strong>More to explore</strong>
              </div>
              <button
                aria-label="Close navigation menu"
                className={styles.mobileMenuClose}
                onClick={() => setMobileMenuOpen(false)}
                ref={mobileMenuCloseRef}
                type="button"
              >
                <HiXMark aria-hidden="true" />
              </button>
            </div>
            <nav className={styles.mobileMenuGrid} aria-label="Secondary navigation">
              {more.map(({ path, label }) => (
                <Link
                  key={path}
                  className={`${styles.mobileMenuLink} ${selected(path) ? styles.mobileMenuLinkSelected : ""}`}
                  aria-current={selected(path) ? "page" : undefined}
                  href={path}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {path === "/terminal" ? (
                    <HiOutlineCommandLine aria-hidden="true" />
                  ) : path === "/statistics" ? (
                    <FaChartColumn aria-hidden="true" />
                  ) : (
                    <Icon decorative name={icons[path]} size="m" />
                  )}
                  <span>{label}</span>
                </Link>
              ))}
            </nav>
            {display.themeSwitcher && (
              <div className={styles.mobileThemeRow}>
                <div>
                  <span>Appearance</span>
                  <strong>Switch color theme</strong>
                </div>
                <ThemeToggle />
              </div>
            )}
          </dialog>

          <nav className={styles.mobileNavigation} aria-label="Primary navigation">
            {primary.map(({ path, label }) => (
              <Link
                key={path}
                className={`${styles.mobileNavItem} ${selected(path) ? styles.mobileNavItemSelected : ""}`}
                href={path}
                aria-current={selected(path) ? "page" : undefined}
              >
                <Icon decorative name={icons[path]} size="m" />
                <span>{label}</span>
              </Link>
            ))}
            <button
              aria-controls="mobile-site-menu"
              aria-expanded={mobileMenuOpen}
              aria-haspopup="dialog"
              className={`${styles.mobileNavItem} ${
                mobileMenuOpen || overflowRouteSelected ? styles.mobileNavItemSelected : ""
              }`}
              onClick={() => setMobileMenuOpen((open) => !open)}
              ref={mobileMenuTriggerRef}
              type="button"
            >
              <HiEllipsisHorizontal aria-hidden="true" />
              <span>More</span>
            </button>
          </nav>
        </>
      )}
    </>
  );
};

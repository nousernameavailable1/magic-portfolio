"use client";
import { useEffect, useRef, useState } from "react";
export function useMobileMenu(pathname: string) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDialogElement>(null);
  const mobileMenuCloseRef = useRef<HTMLButtonElement>(null);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (pathname) setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    const desktopMedia = window.matchMedia("(min-width: 48.001rem)");
    const menu = mobileMenuRef.current;
    const focusableSelector =
      'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusableItems = () =>
      Array.from(menu?.querySelectorAll<HTMLElement>(focusableSelector) ?? []);
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileMenuOpen(false);
    };
    const handleMenuKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        return;
      }

      if (event.key !== "Tab") return;
      const items = focusableItems();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }

      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(
      () => mobileMenuCloseRef.current?.focus({ preventScroll: true }),
      0,
    );
    desktopMedia.addEventListener("change", closeOnDesktop);
    window.addEventListener("keydown", handleMenuKeys);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
      desktopMedia.removeEventListener("change", closeOnDesktop);
      window.removeEventListener("keydown", handleMenuKeys);
      if (menu?.contains(document.activeElement)) mobileMenuTriggerRef.current?.focus();
    };
  }, [mobileMenuOpen]);

  return {
    mobileMenuOpen,
    setMobileMenuOpen,
    mobileMenuRef,
    mobileMenuCloseRef,
    mobileMenuTriggerRef,
  };
}

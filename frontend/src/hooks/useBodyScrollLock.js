import { useEffect } from "react";

/**
 * Safely locks body scrolling while a modal is open and always restores it on close or unmount.
 */
export const useBodyScrollLock = (locked) => {
  useEffect(() => {
    if (!locked) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow || "auto";
    };
  }, [locked]);
};

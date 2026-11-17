import { useState, type ImgHTMLAttributes } from "react";

export const PLACEHOLDER_SRC = "/apartments/placeholder.svg";

/**
 * <img> with a reliable fallback: a missing source, or one that fails to load, shows the neutral placeholder.
 * The fallback is tied to the failing source, so a later, different source is tried normally.
 */
export function SafeImage({
  src,
  alt,
  ...rest
}: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const current = !src || failedSrc === src ? PLACEHOLDER_SRC : src;
  return (
    <img
      {...rest}
      src={current}
      alt={alt ?? ""}
      onError={() => {
        if (src && current !== PLACEHOLDER_SRC) setFailedSrc(src);
      }}
    />
  );
}

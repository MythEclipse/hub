import { cn } from "#/lib/cn";

/**
 * Primary 16-bit pixelated Signal Room crest (`AH`).
 *
 * Rendered with nearest-neighbor scaling (`.pixel-art`) so the pixel grid
 * stays razor-sharp at every DPI.
 */
export function BrandLogo({
  size = 36,
  className,
  alt = "",
}: {
  size?: number;
  className?: string;
  alt?: string;
}) {
  return (
    <img
      src="/brand/logo-mark.png"
      width={size}
      height={size}
      alt={alt}
      aria-hidden={alt === "" ? true : undefined}
      className={cn("pixel-art shrink-0 select-none", className)}
    />
  );
}

/**
 * 16-bit pixel-art mini CRT oscilloscope + server rack blade sprite.
 */
export function BrandConsoleBadge({
  width = 64,
  height = 45,
  className,
}: {
  width?: number;
  height?: number;
  className?: string;
}) {
  return (
    <img
      src="/brand/console-badge.png"
      width={width}
      height={height}
      alt=""
      aria-hidden="true"
      className={cn("pixel-art shrink-0 select-none", className)}
    />
  );
}

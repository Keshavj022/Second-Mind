/** Join class names, dropping falsy values. Tiny clsx. */
export function cn(...parts) {
  return parts.filter(Boolean).join(" ");
}

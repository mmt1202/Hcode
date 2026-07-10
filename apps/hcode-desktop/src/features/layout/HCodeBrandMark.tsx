export function HCodeBrandMark({
  className,
  decorative = false,
}: {
  className?: string;
  decorative?: boolean;
}) {
  return (
    <img
      alt={decorative ? "" : "HCode"}
      aria-hidden={decorative || undefined}
      className={className}
      src="./hcode-mark.png"
    />
  );
}

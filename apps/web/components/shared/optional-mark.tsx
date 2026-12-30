/** Follows the label of a field that can be left empty. All others are required. */
export function OptionalMark() {
  return (
    <span className="font-normal normal-case tracking-normal text-muted-foreground">
      (optional)
    </span>
  );
}

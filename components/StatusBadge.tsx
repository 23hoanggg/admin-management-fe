const colors: Record<string, string> = {
  PROCESSING: "text-warning",
  COMPLETED: "text-success",
  FAILED: "text-destructive",
  ACTIVE: "text-success",
  BANNED: "text-destructive",
};

interface StatusBadgeProps {
  status: string;
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const color = colors[status] ?? "text-muted-foreground";

  return (
    <span className={`text-xs font-medium capitalize ${color}`}>
      {status.toLowerCase()}
    </span>
  );
}

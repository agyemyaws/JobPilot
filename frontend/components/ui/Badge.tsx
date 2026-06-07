import { cn } from "@/lib/cn";

const statusStyles: Record<string, string> = {
  saved: "bg-gray-100 text-gray-700",
  applied: "bg-blue-50 text-blue-700",
  responded: "bg-sky-50 text-sky-700",
  interview: "bg-amber-50 text-amber-800",
  assessment: "bg-violet-50 text-violet-700",
  offer: "bg-emerald-50 text-emerald-700",
  rejected: "bg-red-50 text-red-700",
  withdrawn: "bg-gray-100 text-gray-500",
  pending: "bg-gray-100 text-gray-600",
  processing: "bg-amber-50 text-amber-700",
  parsed: "bg-emerald-50 text-emerald-700",
  failed: "bg-red-50 text-red-700",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const label = status.replace(/_/g, " ");
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize",
        statusStyles[status.toLowerCase()] ?? statusStyles.saved,
        className
      )}
    >
      {label}
    </span>
  );
}

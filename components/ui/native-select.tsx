import * as React from "react";
import { cn } from "@/lib/utils";

/** The browser's own select, for short fixed lists such as filters. */
export function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      className={cn("h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground shadow-xs", className)}
      {...props}
    />
  );
}

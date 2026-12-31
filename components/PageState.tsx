import { Loader2 } from "lucide-react";

export const Loading = () => (
  <div className="flex items-center justify-center gap-2 p-12 text-sm text-muted-foreground" role="status">
    <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading
  </div>
);

export const ErrorMessage = ({ children }: { children: React.ReactNode }) => (
  <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
    {children}
  </p>
);

import { AlertCircle } from "lucide-react";
import { Button } from "../ui/Button";
import { AbdmError } from "../../../lib/abdm";

export interface AbdmProblem {
  message: string;
  requestId?: string;
}

export function toProblem(error: unknown): AbdmProblem {
  if (error instanceof AbdmError) return { message: error.message, requestId: error.requestId };
  return { message: "Something went wrong. Try again, or continue without ABHA." };
}

/** The one place ABDM messages are shown. The message is displayed as received. */
export default function AbdmNotice({
  problem,
  onRetry,
  onContinue,
}: {
  problem: AbdmProblem | null;
  onRetry?: () => void;
  onContinue?: () => void;
}) {
  if (!problem) return null;
  return (
    <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 space-y-2">
      <div className="flex items-start gap-2">
        <AlertCircle className="w-4 h-4 shrink-0 text-destructive mt-0.5" aria-hidden="true" />
        <div className="min-w-0 text-xs">
          <p className="font-medium text-foreground">{problem.message}</p>
          {problem.requestId && <p className="text-muted-foreground mt-0.5 break-all">Reference: {problem.requestId}</p>}
        </div>
      </div>
      {(onRetry || onContinue) && (
        <div className="flex flex-wrap gap-2">
          {onRetry && (
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              Try again
            </Button>
          )}
          {onContinue && (
            <Button type="button" variant="outline" size="sm" onClick={onContinue}>
              Continue without ABHA
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

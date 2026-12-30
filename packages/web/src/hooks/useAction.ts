import { useState } from "react";

type ActionOptions<TResult> = {
  onSuccess?: (result: TResult) => void | Promise<unknown>;
  onError?: (error: unknown) => void | Promise<void>;
};

export function useAction<TArgs extends unknown[], TResult>(
  action: (...args: TArgs) => Promise<TResult>,
  { onSuccess, onError }: ActionOptions<TResult> = {},
) {
  const [pendingCount, setPendingCount] = useState(0);
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);

  if (failure) {
    throw failure.error;
  }

  async function run(...args: TArgs) {
    setPendingCount((count) => count + 1);
    try {
      const result = await action(...args);
      await onSuccess?.(result);
    } catch (error) {
      if (!onError) {
        setFailure({ error });
      } else {
        try {
          await onError(error);
        } catch (unhandledError) {
          setFailure({ error: unhandledError });
        }
      }
    } finally {
      setPendingCount((count) => count - 1);
    }
  }

  return { run, isPending: pendingCount > 0 };
}
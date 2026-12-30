import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useAction } from "./useAction";

afterEach(cleanup);

const failure = new Error("Action failed");
const fail = async () => {
  throw failure;
};

function ActionButton({
  action,
  onError,
  onSuccess,
}: {
  action: () => Promise<number>;
  onError?: (error: unknown) => void | Promise<void>;
  onSuccess?: (result: number) => void | Promise<void>;
}) {
  const { run, isPending } = useAction(action, { onError, onSuccess });
  return (
    <button disabled={isPending} onClick={() => void run()} type="button">
      {isPending ? "Running" : "Run"}
    </button>
  );
}

it("shows the error screen by default and can retry", async () => {
  const caught: unknown[] = [];
  render(
    <ErrorBoundary>
      <ActionButton action={fail} />
    </ErrorBoundary>,
    { onCaughtError: (error) => caught.push(error) },
  );

  fireEvent.click(screen.getByRole("button", { name: "Run" }));
  expect((await screen.findByRole("alert")).textContent).toBe("Something went wrong.");
  expect(caught).toEqual([failure]);

  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(screen.getByRole("button", { name: "Run" })).toBeDefined();
});

it("leaves errors to onError when it resolves", async () => {
  const handled: unknown[] = [];
  render(
    <ErrorBoundary>
      <ActionButton
        action={fail}
        onError={async (error) => {
          handled.push(error);
        }}
      />
    </ErrorBoundary>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Run" }));
  expect(await screen.findByRole("button", { name: "Run" })).toBeDefined();
  expect(handled).toEqual([failure]);
  expect(screen.queryByRole("alert")).toBeNull();
});

it("forwards a rejection from onError to the boundary", async () => {
  const forwarded = new Error("Not handled");
  const caught: unknown[] = [];
  render(
    <ErrorBoundary>
      <ActionButton
        action={fail}
        onError={async () => {
          throw forwarded;
        }}
      />
    </ErrorBoundary>,
    { onCaughtError: (error) => caught.push(error) },
  );

  fireEvent.click(screen.getByRole("button", { name: "Run" }));
  expect(await screen.findByRole("alert")).toBeDefined();
  expect(caught).toEqual([forwarded]);
});

it("passes the result to onSuccess and stays pending until it finishes", async () => {
  const received: number[] = [];
  let finish: (() => void) | undefined;
  const continuation = new Promise<void>((resolve) => {
    finish = resolve;
  });
  render(
    <ActionButton
      action={async () => 42}
      onSuccess={(result) => {
        received.push(result);
        return continuation;
      }}
    />,
  );

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Run" }));
  });
  expect(screen.getByRole("button", { name: "Running" })).toBeDefined();
  expect(received).toEqual([42]);
  finish?.();
  expect(await screen.findByRole("button", { name: "Run" })).toBeDefined();
});
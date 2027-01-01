import "@/global.css";
import { type Todo, type TodoBulletpoint, type UserDetails } from "@the_application_name/common";
import { StrictMode, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { type Middleware, SWRConfig, type SWRConfiguration } from "swr";
import { ValiqlError } from "valiql/common";
import { Link, Route, Router, Switch, useLocation } from "wouter";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useAction } from "@/hooks/useAction";
import { useLoading } from "@/hooks/useLoading";
import { apiClient } from "@/lib/apis";

const signInDestinationKey = "sign-in-destination";

function isUnauthorized(error: unknown) {
  return error instanceof ValiqlError && error.status === 401;
}

const throwQueryErrors: Middleware = (useSWRNext) => (key, fetcher, config) => {
  const result = useSWRNext(key, fetcher, config);
  if (result.error !== undefined) {
    throw result.error;
  }
  return result;
};

const swrConfig = {
  suspense: true,
  provider: () => new Map(),
  use: [throwQueryErrors],
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  revalidateIfStale: false,
  shouldRetryOnError: false,
} satisfies SWRConfiguration;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary renderError={(error) => (isUnauthorized(error) ? <SignIn /> : null)}>
      <SWRConfig value={swrConfig}>
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Router>
            <RequireSignIn />
          </Router>
        </Suspense>
      </SWRConfig>
    </ErrorBoundary>
  </StrictMode>,
);

function SignIn() {
  return (
    <main className="grid min-h-screen place-items-center bg-stone-50 p-6 text-stone-900">
      <div className="max-w-sm text-center">
        <h1 className="text-3xl font-semibold">My todos</h1>
        <p className="mt-3 text-stone-600">Sign in to see your private tasks and notes.</p>
        <a
          className="mt-6 inline-block rounded bg-slate-800 px-5 py-2 font-medium text-white hover:bg-slate-700"
          href="/api/auth/oidc/login"
          onClick={() => sessionStorage.setItem(signInDestinationKey, window.location.href)}
        >
          Sign in
        </a>
      </div>
    </main>
  );
}

function RequireSignIn() {
  const [, navigate] = useLocation();
  const { data: user } = useLoading("me", async () => {
    try {
      return await apiClient.query.me({});
    } catch (error) {
      if (isUnauthorized(error)) return null;
      throw error;
    }
  });
  useEffect(() => {
    if (!user) return;

    const destination = sessionStorage.getItem(signInDestinationKey);
    if (!destination) return;
    sessionStorage.removeItem(signInDestinationKey);

    const url = new URL(destination, window.location.origin);
    if (url.origin === window.location.origin && !url.pathname.startsWith("//")) {
      navigate(`${url.pathname}${url.search}${url.hash}`, { replace: true });
    }
  }, [user, navigate]);

  if (!user) return <SignIn />;

  return (
    <Switch>
      <Route path="/todos/:id">
        {(params: { id: string }) => <App user={user} selectedTodoId={params.id} />}
      </Route>
      <Route>
        <App user={user} selectedTodoId={null} />
      </Route>
    </Switch>
  );
}

function App({ user, selectedTodoId }: { user: UserDetails; selectedTodoId: string | null }) {
  const { data: todos, reload } = useLoading(["todos", user.id], () =>
    apiClient.query.todos({ edges: { bulletPoints: {} } }),
  );
  const [title, setTitle] = useState("");
  const [togglingId, setTogglingId] = useState<Todo["id"]>();
  const signOut = useAction(async () => {
    const response = await fetch("/api/auth/oidc/logout", { method: "DELETE" });
    if (!response.ok) throw new Error("Could not sign out");
    window.location.replace("/");
  });
  const create = useAction((content: string) => apiClient.mutation.todo.add({ content }), {
    onSuccess: () => {
      setTitle("");
      return reload();
    },
  });
  const toggle = useAction(
    ({ id: todoId, completed }: Todo) => {
      setTogglingId(todoId);
      return completed
        ? apiClient.mutation.todo.setUncomplete({ todoId })
        : apiClient.mutation.todo.setComplete({ todoId });
    },
    { onSuccess: reload },
  );

  const onCreate = (event: React.FormEvent) => {
    event.preventDefault();
    if (create.isPending || !title.trim()) {
      return;
    }
    void create.run(title);
  };

  const groups = [
    { title: "To do", items: todos.filter((todo) => !todo.completed) },
    { title: "Done", items: todos.filter((todo) => todo.completed) },
  ];

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <main className="mx-auto w-full max-w-2xl p-6">
        <header className="mb-8 flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-3xl font-semibold">My todos</h1>
          <div className="flex items-baseline gap-3 text-sm text-stone-600">
            <span>{user.displayName}</span>
            <button
              className="text-slate-700 underline"
              disabled={signOut.isPending}
              onClick={() => void signOut.run()}
              type="button"
            >
              {signOut.isPending ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </header>

        <form className="mb-6 flex gap-2" onSubmit={onCreate}>
          <input
            aria-label="New todo"
            className="min-w-0 flex-1 rounded border border-stone-300 bg-white px-3 py-2"
            placeholder="What needs to be done?"
            value={title}
            disabled={create.isPending}
            required
            minLength={2}
            maxLength={1024}
            onChange={(event) => setTitle(event.target.value)}
          />
          <button
            className="rounded bg-slate-800 px-4 py-2 font-medium text-white hover:bg-slate-700"
            aria-busy={create.isPending}
            disabled={create.isPending}
            type="submit"
          >
            {create.isPending ? "Adding…" : "Add"}
          </button>
        </form>

        {selectedTodoId && !todos.some((todo) => todo.id === selectedTodoId) && (
          <p className="mb-4 rounded bg-yellow-50 p-3 text-sm text-yellow-700">
            Selected todo does not exist.
          </p>
        )}

        {todos.length === 0 && <p className="text-sm text-stone-600">No todos yet.</p>}
        {groups
          .filter(({ items }) => items.length > 0)
          .map(({ title, items }) => (
            <section className="mb-6" key={title}>
              <h2 className="mb-2 text-sm font-semibold text-stone-600">{title}</h2>
              <ul className="divide-y divide-stone-200 border-y border-stone-200">
                {items.map((todo) => {
                  const isSelected = selectedTodoId === todo.id;
                  return (
                    <li key={todo.id}>
                      <div className="flex items-center gap-3 py-3">
                        <input
                          aria-busy={toggle.isPending && togglingId === todo.id}
                          aria-label={`Mark ${todo.content} ${todo.completed ? "to do" : "done"}`}
                          checked={todo.completed}
                          className="size-4 shrink-0 accent-slate-700"
                          disabled={toggle.isPending}
                          onChange={() => void toggle.run(todo)}
                          type="checkbox"
                        />
                        <Link
                          className="flex min-w-0 flex-1 items-baseline justify-between gap-3"
                          href={isSelected ? "/" : `/todos/${todo.id}`}
                        >
                          <span
                            className={`break-words hover:underline ${todo.completed ? "text-stone-600 line-through" : ""}`}
                          >
                            {todo.content}
                          </span>
                          <span className="shrink-0 text-xs text-stone-600">
                            {todo.bulletPoints.length}{" "}
                            {todo.bulletPoints.length === 1 ? "note" : "notes"}
                          </span>
                        </Link>
                      </div>
                      {isSelected && <TodoDetails todo={todo} reload={reload} />}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
      </main>
    </div>
  );
}

function TodoDetails({
  todo,
  reload,
}: {
  todo: Todo & { bulletPoints: readonly TodoBulletpoint[] };
  reload: () => Promise<unknown>;
}) {
  const [note, setNote] = useState("");
  const [removingId, setRemovingId] = useState<TodoBulletpoint["id"]>();
  const add = useAction(
    (note: string) => apiClient.mutation.todo.addBullet({ todoId: todo.id, note }),
    {
      onSuccess: () => {
        setNote("");
        return reload();
      },
    },
  );
  const remove = useAction(
    (todoBulletId: TodoBulletpoint["id"]) => {
      setRemovingId(todoBulletId);
      return apiClient.mutation.todo.delBullet({ todoBulletId });
    },
    { onSuccess: reload },
  );

  return (
    <section
      aria-label={`Notes for ${todo.content}`}
      className="mb-3 space-y-3 rounded bg-stone-100 p-3 text-sm text-stone-700"
    >
      {todo.bulletPoints.length === 0 ? (
        <p>No bullet points yet.</p>
      ) : (
        <ul className="list-disc space-y-1 pl-5">
          {todo.bulletPoints.map((bullet) => {
            const isRemoving = remove.isPending && removingId === bullet.id;
            return (
              <li key={bullet.id}>
                {bullet.note}{" "}
                <button
                  aria-busy={isRemoving}
                  aria-label={`${isRemoving ? "Removing" : "Remove"} bullet point: ${bullet.note}`}
                  className="underline"
                  disabled={remove.isPending}
                  onClick={() => void remove.run(bullet.id)}
                  type="button"
                >
                  {isRemoving ? "Removing…" : "Remove"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!add.isPending && note.trim()) void add.run(note);
        }}
      >
        <input
          aria-label="Bullet point"
          className="w-full rounded border border-gray-300 px-3 py-2"
          placeholder="Add a bullet point"
          disabled={add.isPending}
          required
          minLength={2}
          maxLength={1024}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <button
          className="rounded border border-gray-300 px-3 py-1"
          aria-busy={add.isPending}
          disabled={add.isPending}
          type="submit"
        >
          {add.isPending ? "Adding…" : "Add bullet"}
        </button>
      </form>
    </section>
  );
}

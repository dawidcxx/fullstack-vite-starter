import "@/global.css";
import { uuidFromString } from "@the_application_name/common";
import { StrictMode, Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import { type Middleware, SWRConfig, type SWRConfiguration } from "swr";
import { Route, Router, Switch, useLocation } from "wouter";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useAction } from "@/hooks/useAction";
import { useLoading } from "@/hooks/useLoading";
import { backendApi } from "@/lib/apis";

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
    <ErrorBoundary>
      <SWRConfig value={swrConfig}>
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Router>
            <AppRouter />
          </Router>
        </Suspense>
      </SWRConfig>
    </ErrorBoundary>
  </StrictMode>,
);

function AppRouter() {
  return (
    <Switch>
      <Route path="/:id">{(params: { id: string }) => <App selectedTodoId={params.id} />}</Route>
      <Route path="/">
        <App selectedTodoId={null} />
      </Route>
      <Route>
        <App selectedTodoId={null} />
      </Route>
    </Switch>
  );
}

function App({ selectedTodoId }: { selectedTodoId: string | null }) {
  const {
    data: { todos },
    reload,
  } = useLoading("todos", () => backendApi.todos.list());
  const [title, setTitle] = useState("");
  const [, navigate] = useLocation();

  const create = useAction((content: string) => backendApi.todos.create({ body: { content } }), {
    onSuccess: () => {
      setTitle("");
      return reload();
    },
  });
  const toggle = useAction(
    (id: string) => backendApi.todos.toggle({ params: { id: uuidFromString(id) } }),
    { onSuccess: reload },
  );

  const onCreate = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      return;
    }
    void create.run(title);
  };

  const onSelect = (id: string) => {
    const nextPath = selectedTodoId === id ? "/" : `/${id}`;
    navigate(nextPath);
  };

  const selectedTodo =
    selectedTodoId === null ? null : (todos.find((todo) => todo.id === selectedTodoId) ?? null);

  return (
    <div className="mx-auto min-h-screen w-full max-w-2xl p-6">
      <h1 className="mb-6 text-3xl font-bold">Todo Demo</h1>

      <form className="mb-6 flex gap-2" onSubmit={onCreate}>
        <input
          className="w-full rounded border border-gray-300 px-3 py-2"
          placeholder="What needs to be done?"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <button
          className="rounded bg-black px-4 py-2 font-medium text-white"
          disabled={create.isPending}
          type="submit"
        >
          Add
        </button>
      </form>

      {selectedTodo && (
        <p className="mb-4 rounded bg-gray-100 p-3 text-sm text-gray-700">
          Selected todo: {selectedTodo.content}
        </p>
      )}

      {selectedTodoId && !selectedTodo && (
        <p className="mb-4 rounded bg-yellow-50 p-3 text-sm text-yellow-700">
          Selected todo does not exist.
        </p>
      )}

      <ul className="space-y-2">
        {todos.map((todo) => (
          <li
            key={todo.id}
            className={`flex items-center justify-between rounded border p-3 ${
              selectedTodoId === todo.id ? "border-black bg-gray-50" : "border-gray-200"
            }`}
          >
            <button className="text-left" onClick={() => onSelect(todo.id)} type="button">
              <p className={todo.completed ? "text-gray-400 line-through" : "text-gray-900"}>
                {todo.content}
              </p>
              <p className="text-xs text-gray-500">{new Date(todo.createdAt).toLocaleString()}</p>
            </button>
            <button
              className="rounded border border-gray-300 px-3 py-1 text-sm"
              disabled={toggle.isPending}
              onClick={() => void toggle.run(todo.id)}
              type="button"
            >
              {todo.completed ? "Undo" : "Done"}
            </button>
          </li>
        ))}
        {todos.length === 0 && <li className="text-sm text-gray-500">No todos yet.</li>}
      </ul>
    </div>
  );
}
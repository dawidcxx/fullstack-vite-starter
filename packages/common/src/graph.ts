import { object } from "valibot";
import { graph, list, mutation, node, single } from "valiql/common";
import { Todo, UserDetails } from "./domain";
import { TodoAdd } from "./domain/todo/mutation/TodoAdd";
import { TodoAddBullet } from "./domain/todo/mutation/TodoAddBullet";
import { TodoDelBullet } from "./domain/todo/mutation/TodoDelBullet";
import { TodoSetComplete } from "./domain/todo/mutation/TodoSetComplete";
import { TodoSetUncomplete } from "./domain/todo/mutation/TodoSetUncomplete";
import { TodoBulletpoint } from "./domain/todo/TodoBulletpoint";

export const theApplicationNameGraph = graph({
  nodes: {
    todo: node(Todo, {
      edges: {
        bulletPoints: list("bulletPoint"),
      },
    }),
    bulletPoint: node(TodoBulletpoint),
    user: node(UserDetails),
  },
  query: {
    me: single("user"),
    todos: list("todo"),
  },
  mutation: {
    todo: {
      add: mutation({ input: TodoAdd, output: Todo }),
      setComplete: mutation({ input: TodoSetComplete, output: Todo }),
      setUncomplete: mutation({ input: TodoSetUncomplete, output: Todo }),
      addBullet: mutation({ input: TodoAddBullet, output: TodoBulletpoint }),
      delBullet: mutation({ input: TodoDelBullet, output: object({}) }),
    },
  },
});

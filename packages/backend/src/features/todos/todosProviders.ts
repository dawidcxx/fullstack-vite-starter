import { defineProviders } from "@needle-di/core";
import { TodosService } from "./TodosService";

export const todosProviders = defineProviders([{ provide: TodosService, useClass: TodosService }]);
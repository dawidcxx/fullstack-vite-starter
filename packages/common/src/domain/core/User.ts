import { array, InferOutput, object, picklist, string } from "valibot";
import { Email } from "./Email";
import { JsDate } from "./JsDate";
import { Uuid, uuidFromStringUnchecked } from "./Uuid";

export const UserDetails = object({
  id: Uuid,
  email: Email,
  displayName: string(),
  createdAt: JsDate,
  updatedAt: JsDate,
  roles: array(picklist(["ROLE_ADMIN", "ROLE_USER"])),
});

export type UserDetails = InferOutput<typeof UserDetails>;

export const GHOST_USER: UserDetails = {
  email: "ghost@the_application_name" as Email,
  displayName: "Ghost user",
  id: uuidFromStringUnchecked("c6ce0869-872a-461b-9fbe-d0a489e7718e"),
  createdAt: new Date("21-07-1995"),
  updatedAt: new Date("21-07-1995"),
  roles: ["ROLE_USER"],
};
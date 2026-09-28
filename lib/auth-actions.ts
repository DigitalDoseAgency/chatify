"use server";

import { redirect } from "next/navigation";
import { clearSessionCookie } from "./session";

export async function logoutUser() {
  await clearSessionCookie();
  redirect("/login");
}

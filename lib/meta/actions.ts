"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth";
import { isSecureConnection } from "@/lib/session";
import { generateFacebookAuthUrl } from "./oauth";
import {
  getBusinessCredentialsByUserId,
  disconnectBusinessCredentials,
  deleteBusinessCredentials,
} from "@/lib/db/queries/business-credentials";

/**
 * Server Action to initiate Facebook OAuth for WhatsApp Business.
 * Sets the CSRF state cookie and redirects the user directly to Facebook.
 */
export async function connectWhatsAppWithFacebookAction() {
  const user = await requireAuth();

  // Subscription Plan Gate: WhatsApp access requires an active plan
  if (!user.hasActivePlan) {
    redirect(
      "/plans?error=" +
        encodeURIComponent(
          "A subscription plan is required to connect WhatsApp. Please subscribe to a plan to continue."
        )
    );
  }

  const { authUrl, stateToken } = generateFacebookAuthUrl({
    userId: user.id,
  });

  const secure = await isSecureConnection();
  const cookieStore = await cookies();
  cookieStore.set("fb_oauth_state", stateToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    maxAge: 15 * 60, // 15 minutes
    path: "/",
  });

  redirect(authUrl);
}

/**
 * Server Action to disconnect WhatsApp Business credentials temporarily without deleting records.
 */
export async function disconnectWhatsAppAction(permanent: boolean = false) {
  const user = await requireAuth();
  const credential = await getBusinessCredentialsByUserId(user.id);
  if (credential) {
    if (permanent) {
      await deleteBusinessCredentials(credential.id);
    } else {
      await disconnectBusinessCredentials(user.id);
    }
  }
  revalidatePath("/");
  revalidatePath("/profile");
  revalidatePath("/whatsapp/profile");
  revalidatePath("/ads");
  revalidatePath("/dashboard");
  return { success: true };
}

/**
 * Server Action to get the Facebook OAuth URL as a string
 */
export async function getFacebookAuthUrlAction() {
  const user = await requireAuth();

  // Subscription Plan Gate: WhatsApp access requires an active plan
  if (!user.hasActivePlan) {
    throw new Error(
      "A subscription plan is required to connect WhatsApp. Please subscribe to a plan first."
    );
  }

  const { authUrl, stateToken } = generateFacebookAuthUrl({
    userId: user.id,
  });

  const secure = await isSecureConnection();
  const cookieStore = await cookies();
  cookieStore.set("fb_oauth_state", stateToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    maxAge: 15 * 60,
    path: "/",
  });

  return { authUrl, stateToken };
}

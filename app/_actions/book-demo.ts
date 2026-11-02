"use server";

import { db } from "@/lib/db";
import { tickets, ticketMessages, users } from "@/lib/db/schema";
import { generateTicketNumber } from "@/lib/db/queries/tickets";
import { sendEmail } from "@/lib/email/mailer";
import { eq, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";

export interface BookDemoInput {
  name: string;
  email: string;
  phoneNumber: string;
  companyName?: string;
  teamSize?: string;
  primaryGoal?: string;
  notes?: string;
}

export interface BookDemoResult {
  success: boolean;
  error?: string;
  message?: string;
  ticketNumber?: string;
}

export async function bookDemoAction(input: BookDemoInput): Promise<BookDemoResult> {
  try {
    const name = input.name?.trim();
    const email = input.email?.trim();
    const phoneNumber = input.phoneNumber?.trim();
    const companyName = input.companyName?.trim() || "Not specified";
    const teamSize = input.teamSize?.trim();
    const primaryGoal = input.primaryGoal?.trim();
    const notes = input.notes?.trim() || "";

    if (!name || name.length < 2) {
      return { success: false, error: "Please enter your full name." };
    }

    if (!email || !email.includes("@")) {
      return { success: false, error: "Please enter a valid work email address." };
    }

    if (!phoneNumber || phoneNumber.length < 6) {
      return { success: false, error: "Please enter a valid WhatsApp phone number." };
    }

    // 1. Resolve or create user ID for the ticket
    let ticketUserId: string | null = null;
    const normalizedEmail = email.toLowerCase();

    try {
      // Check if user already exists with this email
      const existingUser = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(sql`lower(${users.email})`, normalizedEmail))
        .limit(1);

      if (existingUser.length > 0) {
        ticketUserId = existingUser[0].id;
      } else {
        // Create a lead user record so the ticket has a real requester profile
        const randomPassword = await bcrypt.hash(crypto.randomUUID(), 10);
        const [newUser] = await db
          .insert(users)
          .values({
            username: name,
            email: normalizedEmail,
            phoneNumber: phoneNumber,
            password: randomPassword,
            role: "user",
            status: "active",
          })
          .returning({ id: users.id });

        if (newUser) {
          ticketUserId = newUser.id;
        }
      }
    } catch (userErr) {
      console.warn("[Book Demo] User lookup/creation warning, falling back to system admin:", userErr);
    }

    // Fallback: If no user could be resolved, associate with an admin or first system user
    if (!ticketUserId) {
      const adminFallback = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.role, "admin"))
        .limit(1);

      if (adminFallback.length > 0) {
        ticketUserId = adminFallback[0].id;
      } else {
        const anyUser = await db.select({ id: users.id }).from(users).limit(1);
        if (anyUser.length > 0) {
          ticketUserId = anyUser[0].id;
        }
      }
    }

    if (!ticketUserId) {
      return {
        success: false,
        error: "Unable to process demo request at this moment. Please reach out to our team directly on WhatsApp.",
      };
    }

    // 2. Generate unique ticket number and ticket details
    const ticketNumber = generateTicketNumber();
    const ticketSubject = `Book Demo: ${companyName !== "Not specified" ? `${companyName} (${name})` : name}`;

    const descriptionLines = [
      `New Product Demo Request`,
      ``,
      `Contact Details:`,
      `• Name: ${name}`,
      `• Work Email: ${email}`,
      `• WhatsApp Phone: ${phoneNumber}`,
      `• Company: ${companyName}`,
    ];

    if (teamSize) descriptionLines.push(`• Team Size: ${teamSize}`);
    if (primaryGoal) descriptionLines.push(`• Primary Goal: ${primaryGoal}`);
    if (notes) {
      descriptionLines.push(``);
      descriptionLines.push(`Message / Requirements:`);
      descriptionLines.push(notes);
    }
    descriptionLines.push(``);
    descriptionLines.push(`Tag: book demo`);
    descriptionLines.push(`Source: Landing Page Book Demo form`);

    const ticketDescription = descriptionLines.join("\n");

    // 3. Store ticket in the tickets table with tag set to "book demo"
    const [createdTicket] = await db
      .insert(tickets)
      .values({
        ticketNumber,
        userId: ticketUserId,
        subject: ticketSubject,
        description: ticketDescription,
        category: "general",
        priority: "high",
        status: "open",
        tag: "book demo",
        metadata: {
          tag: "book demo",
          tags: ["book demo"],
          source: "landing_book_demo_modal",
          name,
          email,
          phoneNumber,
          companyName,
          teamSize: teamSize || null,
          primaryGoal: primaryGoal || null,
          notes: notes || null,
          submittedAt: new Date().toISOString(),
        },
        attachments: [],
      })
      .returning();

    // 4. Create initial conversation thread message in ticketMessages
    if (createdTicket) {
      await db.insert(ticketMessages).values({
        ticketId: createdTicket.id,
        senderId: ticketUserId,
        senderRole: "user",
        message: ticketDescription,
        isInternalNote: false,
        attachments: [],
      });
    }

    // 5. Safely attempt to send an email notification if mailer is configured
    try {
      const recipient = process.env.GMAIL_USER || process.env.ADMIN_EMAIL || email;
      await sendEmail({
        to: recipient,
        subject: `New WhatsApp Product Demo Request: ${name} (${companyName}) [${ticketNumber}]`,
        text: `New Demo Request Details [Ticket: ${ticketNumber}]:\n\nName: ${name}\nEmail: ${email}\nPhone: ${phoneNumber}\nCompany: ${companyName}${teamSize ? `\nTeam Size: ${teamSize}` : ""}${primaryGoal ? `\nGoal: ${primaryGoal}` : ""}\nNotes: ${notes}\nTag: book demo\n`,
        html: `
          <div style="font-family: sans-serif; padding: 24px; color: #1e293b; max-width: 600px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <div style="display: inline-block; padding: 4px 10px; background-color: #dcfce7; color: #166534; font-size: 11px; font-weight: bold; border-radius: 9999px; text-transform: uppercase; margin-bottom: 8px;">
              Tag: book demo
            </div>
            <h2 style="color: #075e54; margin-top: 4px; margin-bottom: 4px;">New WhatsApp Product Demo Request</h2>
            <p style="font-size: 13px; color: #64748b; margin-top: 0;">Ticket #${ticketNumber} has been logged in the support &amp; sales queue.</p>
            <table style="width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px;">
              <tr>
                <td style="padding: 8px 0; font-weight: bold; width: 140px;">Ticket Code:</td>
                <td style="padding: 8px 0; font-family: monospace; font-weight: bold; color: #0f172a;">${ticketNumber}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; font-weight: bold;">Name:</td>
                <td style="padding: 8px 0;">${name}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; font-weight: bold;">Work Email:</td>
                <td style="padding: 8px 0;"><a href="mailto:${email}" style="color: #075e54;">${email}</a></td>
              </tr>
              <tr>
                <td style="padding: 8px 0; font-weight: bold;">WhatsApp Phone:</td>
                <td style="padding: 8px 0;"><a href="https://wa.me/${phoneNumber.replace(/[^0-9]/g, "")}" style="color: #25d366; font-weight: bold;">${phoneNumber} (Open Chat)</a></td>
              </tr>
              <tr>
                <td style="padding: 8px 0; font-weight: bold;">Company:</td>
                <td style="padding: 8px 0;">${companyName}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; font-weight: bold;">Tag:</td>
                <td style="padding: 8px 0;"><span style="background-color: #f0fdf4; border: 1px solid #bbf7d0; color: #15803d; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: bold;">book demo</span></td>
              </tr>
              ${teamSize ? `<tr><td style="padding: 8px 0; font-weight: bold;">Team Size:</td><td style="padding: 8px 0;">${teamSize}</td></tr>` : ""}
              ${primaryGoal ? `<tr><td style="padding: 8px 0; font-weight: bold;">Primary Goal:</td><td style="padding: 8px 0;">${primaryGoal}</td></tr>` : ""}
              ${
                notes
                  ? `<tr><td style="padding: 8px 0; font-weight: bold;">Notes:</td><td style="padding: 8px 0;">${notes}</td></tr>`
                  : ""
              }
            </table>
          </div>
        `,
        category: "system",
      });
    } catch (mailErr) {
      console.warn("[Book Demo] Email notification could not be sent:", mailErr);
    }

    return {
      success: true,
      ticketNumber,
      message: "Thank you! Your demo request has been received. Our team will contact you shortly on WhatsApp.",
    };
  } catch (err: unknown) {
    console.error("[bookDemoAction Error]:", err);
    return {
      success: false,
      error: "An unexpected error occurred while booking your demo. Please try again or reach out on WhatsApp.",
    };
  }
}

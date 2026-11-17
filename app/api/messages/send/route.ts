import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import {
  getConversationById,
  getBusinessCredentialsByUserId,
  createMessage,
  updateConversationLastMessage,
  getLastInboundMessage,
  getMessageByMetaId,
} from "@/lib/db/queries";
import {
  sendWhatsAppTextMessage,
  sendWhatsAppTemplateMessage,
  sendWhatsAppMediaMessage,
  sendWhatsAppInteractiveMessage,
  sendWhatsAppLocationMessage,
  sendWhatsAppContactsMessage,
  sendWhatsAppReactionMessage,
  uploadMediaToMeta,
  isCustomerServiceWindowActive,
  normalizeMetaMimeType,
} from "@/lib/meta/whatsapp-messaging";
import { readMediaFile, saveMediaFile } from "@/lib/media-storage";
import { convertToWhatsAppVoiceNote, WHATSAPP_VOICE_SPEC } from "@/lib/audio/voice-converter";
import { emitNewMessage, emitConversationUpdated } from "@/lib/socket/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
        { status: 401 }
      );
    }

    const body = await req.json();
    let {
      conversationId,
      message,
      templateData,
      mediaUrl,
      mediaId,
      mediaType,
      mediaMimeType,
      filename,
      duration,
      interactiveData,
      replyToMessageId,
      locationData,
      contactsData,
      reactionData,
      previewUrl,
      isVoiceNote,
      voice,
    } = body;

    const convId = parseInt(conversationId, 10);
    if (isNaN(convId)) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_CONVERSATION", message: "Invalid conversation ID" } },
        { status: 400 }
      );
    }

    if (
      (!message || !message.trim()) &&
      !templateData?.templateName &&
      !mediaUrl &&
      !mediaId &&
      !interactiveData &&
      !locationData &&
      !contactsData &&
      !reactionData
    ) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "EMPTY_MESSAGE",
            message: "Message content, template, media attachment, location, contacts, reaction, or interactive data is required.",
          },
        },
        { status: 400 }
      );
    }

    const businessUserId = getEffectiveUserId(user);

    // 1. Verify conversation ownership
    const conversation = await getConversationById(convId, businessUserId);
    if (!conversation) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Conversation not found or unauthorized." } },
        { status: 404 }
      );
    }

    // 2. Fetch business credentials
    const credential = await getBusinessCredentialsByUserId(businessUserId);
    if (!credential || !credential.phoneNumberId || !credential.accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "NO_CREDENTIALS",
            message: "WhatsApp Business Account is not connected. Please connect credentials in settings.",
          },
        },
        { status: 400 }
      );
    }

    const isTemplate = Boolean(templateData?.templateName);

    // 3. Customer Service Window Enforcement for Non-Template Messages
    if (!isTemplate) {
      // Check if 72-hour Click to WhatsApp (CTWA) ad free conversation window is active
      const isFreeWindowValid = Boolean(
        conversation.isFreeWindowActive &&
          conversation.freeWindowExpiresAt &&
          new Date(conversation.freeWindowExpiresAt).getTime() > Date.now()
      );

      if (!isFreeWindowValid) {
        const lastInbound = await getLastInboundMessage(convId);
        const windowStatus = isCustomerServiceWindowActive(lastInbound?.createdAt);

        if (!windowStatus.isActive) {
          return NextResponse.json(
            {
              success: false,
              error: {
                code: "WINDOW_EXPIRED",
                message:
                  "The 24-hour customer service window has expired. WhatsApp requires an approved Message Template to contact this customer.",
                customerServiceWindow: windowStatus,
              },
            },
            { status: 400 }
          );
        }
      }
    }

    const cleanPhone = conversation.customerPhoneNumber.replace(/\D/g, "");
    if (!cleanPhone || cleanPhone.length < 7) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_PHONE",
            message: `Invalid customer phone number: "${conversation.customerPhoneNumber}".`,
          },
        },
        { status: 400 }
      );
    }

    // 4. Dispatch through Meta Cloud API
    let metaResult;
    let messageContent = "";
    let messageType = "text";
    let metaMediaId: string | undefined = undefined;
    // Resolve Quoted Message Context for Outbound Contextual Reply
    let outboundReplyContext: any = null;
    if (replyToMessageId && !isTemplate && !reactionData) {
      try {
        const parentMsg = await getMessageByMetaId(replyToMessageId);
        if (parentMsg) {
          outboundReplyContext = {
            metaMessageId: replyToMessageId,
            dbMessageId: parentMsg.id,
            senderName: parentMsg.direction === "outbound" ? "You" : (conversation.contactName || "Customer"),
            snippet: parentMsg.content?.slice(0, 140) || `[${parentMsg.messageType || "Message"}]`,
            messageType: parentMsg.messageType || "text",
            mediaUrl: parentMsg.mediaUrl || null,
          };
        } else {
          outboundReplyContext = {
            metaMessageId: replyToMessageId,
            senderName: conversation.contactName || "Customer",
            snippet: "Quoted message",
            messageType: "text",
          };
        }
      } catch (lookupErr) {
        console.warn("[POST /api/messages/send]: Could not lookup parent quoted message:", lookupErr);
        outboundReplyContext = {
          metaMessageId: replyToMessageId,
          senderName: conversation.contactName || "Customer",
          snippet: "Quoted message",
          messageType: "text",
        };
      }
    } else if (isTemplate || reactionData) {
      // Meta strictly forbids context on template and reaction messages
      replyToMessageId = undefined;
    }

    if (isTemplate) {
      messageType = "template";
      messageContent =
        templateData.resolvedText?.trim() ||
        `[Template: ${templateData.templateName}]`;
      metaResult = await sendWhatsAppTemplateMessage({
        phoneNumberId: credential.phoneNumberId,
        accessToken: credential.accessToken,
        to: cleanPhone,
        templateName: templateData.templateName,
        languageCode: templateData.languageCode || "en_US",
        components: templateData.components,
      });
    } else if (reactionData) {
      messageType = "reaction";
      messageContent = reactionData.emoji || "";
      metaResult = await sendWhatsAppReactionMessage({
        phoneNumberId: credential.phoneNumberId,
        accessToken: credential.accessToken,
        to: cleanPhone,
        messageId: reactionData.messageId,
        emoji: reactionData.emoji ?? "",
      });
    } else if (locationData) {
      messageType = "location";
      const placeName = locationData.name || locationData.address;
      messageContent = placeName
        ? `📍 ${placeName}`
        : `📍 Location (${locationData.latitude}, ${locationData.longitude})`;
      metaResult = await sendWhatsAppLocationMessage({
        phoneNumberId: credential.phoneNumberId,
        accessToken: credential.accessToken,
        to: cleanPhone,
        latitude: locationData.latitude,
        longitude: locationData.longitude,
        name: locationData.name,
        address: locationData.address,
        replyToMessageId,
      });
    } else if (contactsData) {
      messageType = "contacts";
      const contactList = Array.isArray(contactsData) ? contactsData : [contactsData];
      const first = contactList[0];
      const cName = first?.name?.formatted_name || first?.name?.first_name || "Shared Contact";
      const cPhone = first?.phones?.[0]?.phone || "";
      messageContent = `👤 Contact: ${cName}${cPhone ? ` (${cPhone})` : ""}`;
      metaResult = await sendWhatsAppContactsMessage({
        phoneNumberId: credential.phoneNumberId,
        accessToken: credential.accessToken,
        to: cleanPhone,
        contacts: contactList,
        replyToMessageId,
      });
    } else if (mediaUrl || mediaId) {
      const originalExt = (filename || mediaUrl || "").split("?")[0].split(".").pop()?.toLowerCase() || "";
      let resolvedMediaType = (mediaType || "image") as "image" | "video" | "audio" | "document" | "sticker";

      // If mediaType was default or missing, infer accurately from file extension
      if (!mediaType || mediaType === "image") {
        if (["mp3", "m4a", "aac", "amr", "ogg", "opus", "wav"].includes(originalExt)) {
          resolvedMediaType = "audio";
        } else if (["mp4", "3gp"].includes(originalExt)) {
          resolvedMediaType = mediaType === "audio" ? "audio" : "video";
        }
      }

      // Distinguish voice notes (PTT) from standard audio files:
      // WhatsApp voice notes (PTT) show waveform/mic and MUST be audio/ogg; codecs=opus.
      // Standard audio files (.mp3, .m4a, etc.) are played with an audio player bar and MUST have voice: false.
      const explicitVoiceNote = typeof isVoiceNote === "boolean" ? isVoiceNote : (typeof voice === "boolean" ? voice : undefined);
      const isRecordedVoice = (filename || "").toLowerCase().startsWith("voice-note-");
      const isVoice = resolvedMediaType === "audio" && (explicitVoiceNote !== undefined ? explicitVoiceNote : isRecordedVoice);

      messageType = resolvedMediaType;
      messageContent = message?.trim() || (isVoice ? "Voice Note" : `[${resolvedMediaType.toUpperCase()}]`);

      if (mediaId) {
        metaMediaId = mediaId;
      } else if (mediaUrl && mediaUrl.startsWith("/api/medias/")) {
        const localFilename = mediaUrl.replace("/api/medias/", "").split("?")[0];
        const fileData = await readMediaFile(localFilename);
        if (fileData) {
          let uploadBuffer = fileData.data;
          let uploadFilename = filename || localFilename;
          let uploadMimeType = normalizeMetaMimeType(mediaMimeType, uploadFilename, resolvedMediaType);

          // Only transcode to Ogg Opus mono if it is explicitly a voice note recording (PTT)
          if (isVoice) {
            try {
              const converted = await convertToWhatsAppVoiceNote(fileData.data, uploadFilename);
              await saveMediaFile(converted.buffer, converted.filename);

              uploadBuffer = converted.buffer;
              uploadMimeType = WHATSAPP_VOICE_SPEC.MIME_TYPE;
              uploadFilename = converted.filename;
              mediaUrl = `/api/medias/${converted.filename}`;
              mediaMimeType = WHATSAPP_VOICE_SPEC.MIME_TYPE;
            } catch (convErr) {
              console.error("[POST /api/messages/send] Voice conversion error:", convErr);
            }
          }

          const uploadRes = await uploadMediaToMeta({
            phoneNumberId: credential.phoneNumberId,
            accessToken: credential.accessToken,
            fileBuffer: uploadBuffer,
            mimeType: uploadMimeType,
            filename: uploadFilename,
            mediaType: resolvedMediaType,
          });

          if (uploadRes.success && uploadRes.mediaId) {
            metaMediaId = uploadRes.mediaId;
          } else {
            console.warn(`[POST /api/messages/send] Meta media upload failed: ${uploadRes.error}. Using URL fallback.`);
          }
        }
      }

      // Meta limits: captions only allowed on image, video, document. For audio & sticker, caption must be undefined.
      const supportsCaption = resolvedMediaType === "image" || resolvedMediaType === "video" || resolvedMediaType === "document";
      const captionText = (supportsCaption && message?.trim()) ? message.trim() : undefined;

      metaResult = await sendWhatsAppMediaMessage({
        phoneNumberId: credential.phoneNumberId,
        accessToken: credential.accessToken,
        to: cleanPhone,
        type: resolvedMediaType,
        mediaUrl: metaMediaId ? undefined : mediaUrl,
        mediaId: metaMediaId,
        voice: isVoice,
        caption: captionText,
        filename,
        replyToMessageId,
      });
    } else if (interactiveData) {
      messageType = "interactive";
      messageContent = message?.trim() || "[Interactive Message]";
      metaResult = await sendWhatsAppInteractiveMessage({
        phoneNumberId: credential.phoneNumberId,
        accessToken: credential.accessToken,
        to: cleanPhone,
        interactive: interactiveData,
        replyToMessageId,
      });
    } else {
      messageType = "text";
      messageContent = message.trim();
      metaResult = await sendWhatsAppTextMessage({
        phoneNumberId: credential.phoneNumberId,
        accessToken: credential.accessToken,
        to: cleanPhone,
        text: messageContent,
        replyToMessageId,
        previewUrl: typeof previewUrl === "boolean" ? previewUrl : undefined,
      });
    }

    const messageStatus = metaResult.success ? "sent" : "failed";

    if (!metaResult.success) {
      console.error(`[POST /api/messages/send] Meta Cloud API Failed: Code ${metaResult.errorCode} - ${metaResult.error}`);
    }

    // Assemble composite metadata preserving reply context, audio duration, and interactive payloads
    const audioDurationVal = duration ? parseInt(String(duration), 10) : null;
    const messageMetadata: Record<string, unknown> = {};
    if (isTemplate) messageMetadata.template = templateData;
    if (interactiveData) messageMetadata.interactive = interactiveData;
    if (locationData) messageMetadata.location = locationData;
    if (contactsData) messageMetadata.contacts = contactsData;
    if (reactionData) messageMetadata.reaction = reactionData;
    if (messageType === "audio" || (mediaType === "audio")) {
      messageMetadata.duration = audioDurationVal;
      messageMetadata.voice = true;
    }
    if (outboundReplyContext) {
      messageMetadata.replyTo = outboundReplyContext;
      messageMetadata.context = { repliedToMetaId: replyToMessageId };
    }

    const savedMessage = await createMessage({
      conversationId: convId,
      contactId: conversation.contactId || null,
      businessId: businessUserId,
      direction: "outbound",
      messageType,
      content: messageContent,
      mediaUrl: mediaUrl || null,
      mediaMimeType: mediaMimeType || null,
      metaMessageId: metaResult.metaMessageId || null,
      metaMediaId: metaMediaId || null,
      duration: isNaN(Number(audioDurationVal)) ? null : audioDurationVal,
      status: messageStatus,
      errorCode: metaResult.errorCode ? String(metaResult.errorCode) : null,
      errorMessage: metaResult.error || null,
      metadata: Object.keys(messageMetadata).length > 0 ? messageMetadata : undefined,
    });

    // 6. Update conversation last message timestamp & snippet
    const updatedConv = await updateConversationLastMessage(
      convId,
      messageContent,
      false,
      messageType,
      metaResult.metaMessageId
    );

    // 7. Emit real-time Socket.IO & Redis Pub/Sub events
    emitNewMessage(businessUserId, convId, savedMessage);
    if (updatedConv) {
      emitConversationUpdated(businessUserId, {
        ...updatedConv,
        contactName: conversation.contactName,
      });
    }

    // 8. Handle dispatch result response
    if (!metaResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: metaResult.errorCode ? String(metaResult.errorCode) : "SEND_FAILED",
            message: metaResult.error || "Failed to deliver WhatsApp message.",
          },
          data: savedMessage,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: savedMessage,
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Internal error sending message.";
    console.error("[POST /api/messages/send] Fatal error:", err);
    return NextResponse.json(
      {
        success: false,
        error: { code: "INTERNAL_ERROR", message: errorMsg },
      },
      { status: 500 }
    );
  }
}

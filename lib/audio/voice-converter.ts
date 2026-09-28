import fs from "fs";
import path from "path";
import os from "os";
import ffmpeg from "fluent-ffmpeg";

/**
 * Meta WhatsApp Cloud API Voice Note (PTT) Audio Specifications
 */
export const WHATSAPP_VOICE_SPEC = {
  CODEC: "libopus",
  CHANNELS: 1, // Mono
  SAMPLE_RATE: 48000, // 48 kHz
  BITRATE: "16k", // 16 kbps
  CONTAINER: "ogg",
  MIME_TYPE: "audio/ogg",
  APPLICATION: "voip",
} as const;

/**
 * Resolves the absolute path to the bundled ffmpeg binary
 */
function resolveFFmpegPath(): string {
  const localExe = path.join(
    process.cwd(),
    "node_modules",
    "ffmpeg-static",
    process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"
  );
  if (fs.existsSync(localExe)) {
    return localExe;
  }
  try {
    const staticPkg = require("ffmpeg-static");
    if (typeof staticPkg === "string" && fs.existsSync(staticPkg)) {
      return staticPkg;
    }
  } catch {}
  return "ffmpeg";
}

export interface VoiceConversionResult {
  buffer: Buffer;
  mimeType: string;
  filename: string;
}

/**
 * Converts any browser audio format (WebM from Chrome/Edge, MP4 from Safari, etc.)
 * into an official WhatsApp-compliant Ogg Opus voice note with mono channel.
 */
export async function convertToWhatsAppVoiceNote(
  inputBuffer: Buffer,
  originalFilename?: string
): Promise<VoiceConversionResult> {
  const ffmpegPath = resolveFFmpegPath();
  ffmpeg.setFfmpegPath(ffmpegPath);

  const tempId = `voice_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const ext = originalFilename ? path.extname(originalFilename) : ".webm";
  const tempInput = path.join(os.tmpdir(), `${tempId}${ext}`);
  const tempOutput = path.join(os.tmpdir(), `${tempId}.ogg`);

  try {
    await fs.promises.writeFile(tempInput, inputBuffer);

    await new Promise<void>((resolve, reject) => {
      ffmpeg(tempInput)
        .noVideo()
        .audioCodec(WHATSAPP_VOICE_SPEC.CODEC)
        .audioChannels(WHATSAPP_VOICE_SPEC.CHANNELS)
        .audioFrequency(WHATSAPP_VOICE_SPEC.SAMPLE_RATE)
        .audioBitrate(WHATSAPP_VOICE_SPEC.BITRATE)
        .format(WHATSAPP_VOICE_SPEC.CONTAINER)
        .outputOptions([
          "-application",
          WHATSAPP_VOICE_SPEC.APPLICATION,
          "-af",
          "asetpts=N/SR/TB", // Reset presentation timestamps to 0.000000
          "-map_metadata",
          "-1", // Strip foreign container metadata
        ])
        .output(tempOutput)
        .on("end", () => resolve())
        .on("error", (err: Error) => {
          console.error("[convertToWhatsAppVoiceNote] FFmpeg conversion failed:", err);
          reject(err);
        })
        .run();
    });

    const oggBuffer = await fs.promises.readFile(tempOutput);
    return {
      buffer: oggBuffer,
      mimeType: WHATSAPP_VOICE_SPEC.MIME_TYPE,
      filename: `voice-note-${Date.now()}.ogg`,
    };
  } finally {
    try {
      if (fs.existsSync(tempInput)) await fs.promises.unlink(tempInput);
      if (fs.existsSync(tempOutput)) await fs.promises.unlink(tempOutput);
    } catch {}
  }
}

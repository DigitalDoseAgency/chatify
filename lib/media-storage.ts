import { writeFile, readFile, unlink, mkdir, stat } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import os from "os";

export const PROJECT_NAME = "whatsapp-portal";

/**
 * Storage candidate paths in order of priority:
 * 1. Environment override (if specified)
 * 2. Primary: /etc/<project-name>/assets
 * 3. Fallback 1: ~/.<project-name>/assets (User home directory - persistent across rebuilds)
 * 4. Fallback 2: <cwd>/media-storage/assets (Project root persistent directory)
 */
export const CANDIDATE_STORAGE_DIRS = [
  process.env.MEDIA_STORAGE_PATH,
  path.resolve(`/etc/${PROJECT_NAME}/assets`),
  path.join(os.homedir(), `.${PROJECT_NAME}`, "assets"),
  path.join(process.cwd(), "media-storage", "assets"),
  path.join(process.cwd(), "public", "uploads"),
].filter(Boolean) as string[];

/**
 * Checks if a directory path can be created and written to
 */
async function isWritable(dirPath: string): Promise<boolean> {
  try {
    await mkdir(dirPath, { recursive: true });
    const testFile = path.join(/*turbopackIgnore: true*/ dirPath, `.write_test_${Date.now()}`);
    await writeFile(testFile, "ok");
    await unlink(testFile).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolves the primary active writable directory
 */
export async function getActiveStorageDir(): Promise<string> {
  for (const dir of CANDIDATE_STORAGE_DIRS) {
    if (await isWritable(dir)) {
      return dir;
    }
  }
  // Absolute fallback to local media-storage
  const fallback = path.join(process.cwd(), "media-storage", "assets");
  await mkdir(fallback, { recursive: true });
  return fallback;
}

/**
 * Saves a file buffer into the safe storage location
 */
export async function saveMediaFile(
  buffer: Buffer,
  filename: string
): Promise<{ path: string; storageDir: string }> {
  const targetDir = await getActiveStorageDir();
  const filePath = path.join(/*turbopackIgnore: true*/ targetDir, filename);
  await writeFile(filePath, buffer);
  return { path: filePath, storageDir: targetDir };
}

/**
 * Locates an existing file across all candidate storage directories
 */
export async function findMediaFile(
  filename: string
): Promise<{ filePath: string; size: number } | null> {
  // Prevent path traversal
  const safeFilename = path.basename(filename);

  for (const dir of CANDIDATE_STORAGE_DIRS) {
    const candidate = path.join(/*turbopackIgnore: true*/ dir, safeFilename);
    if (existsSync(candidate)) {
      try {
        const fileStat = await stat(candidate);
        if (fileStat.isFile()) {
          return { filePath: candidate, size: fileStat.size };
        }
      } catch {
        continue;
      }
    }
  }

  return null;
}

/**
 * Reads a media file buffer by filename
 */
export async function readMediaFile(
  filename: string
): Promise<{ data: Buffer; size: number; filePath: string } | null> {
  const fileInfo = await findMediaFile(filename);
  if (!fileInfo) return null;

  const data = await readFile(fileInfo.filePath);
  return { data, size: fileInfo.size, filePath: fileInfo.filePath };
}

/**
 * Deletes a media file across all candidate directories
 */
export async function deleteMediaFile(filename: string): Promise<boolean> {
  const safeFilename = path.basename(filename);
  let deleted = false;

  for (const dir of CANDIDATE_STORAGE_DIRS) {
    const candidate = path.join(dir, safeFilename);
    if (existsSync(candidate)) {
      try {
        await unlink(candidate);
        deleted = true;
      } catch {
        // Continue trying other candidates
      }
    }
  }

  return deleted;
}

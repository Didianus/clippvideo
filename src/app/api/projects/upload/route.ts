import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { mkdir, unlink, stat, rename } from "fs/promises";
import { createWriteStream } from "fs";
import { join } from "path";
import { randomUUID } from "crypto";
import { exec } from "child_process";
import { promisify } from "util";
import { Readable } from "stream";
import Busboy from "busboy";

const execAsync = promisify(exec);

// Route segment config
export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  console.log("[UPLOAD] Starting upload request...");
  console.log("[UPLOAD] Content-Type:", request.headers.get("content-type"));
  console.log(
    "[UPLOAD] Content-Length:",
    request.headers.get("content-length"),
  );

  try {
    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Content-Type must be multipart/form-data" },
        { status: 400 },
      );
    }

    const contentLength = parseInt(
      request.headers.get("content-length") || "0",
      10,
    );

    // Pre-validate: reject obviously too-large uploads before processing
    if (contentLength > 500 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Ukuran file terlalu besar. Maksimum 500MB." },
        { status: 400 },
      );
    }

    const uploadsDir = join(process.cwd(), "uploads");
    await mkdir(uploadsDir, { recursive: true });

    const fileId = randomUUID();
    const tempFileName = `${fileId}_temp_upload`;
    const tempFilePath = join(uploadsDir, tempFileName);

    // ========== STREAMING UPLOAD WITH BUSBOY ==========
    // This streams the file directly to disk without loading it entirely into memory.
    // Supports files of any size (up to 500MB limit) regardless of Next.js body size limits.

    let uploadedFileName = "";
    let uploadedFileType = "";
    let uploadedFileSize = 0;

    const uploadResult = await new Promise<{
      fileName: string;
      fileType: string;
      fileSize: number;
    }>((resolve, reject) => {
      const busboy = Busboy({
        headers: { "content-type": contentType },
        limits: {
          fileSize: 500 * 1024 * 1024, // 500MB per file
          fieldSize: 10 * 1024 * 1024, // 10MB per field
        },
      });

      let fileWriteStream: ReturnType<typeof createWriteStream> | null = null;
      let fileRejected = false;

      busboy.on(
        "file",
        (
          fieldname: string,
          file: Readable,
          info: { filename: string; encoding: string; mimeType: string },
        ) => {
          const { filename, mimeType } = info;
          console.log(
            "[UPLOAD] File field:",
            fieldname,
            "Name:",
            filename,
            "MIME:",
            mimeType,
          );

          if (fieldname !== "video") {
            file.resume(); // Skip non-video fields
            return;
          }

          uploadedFileName = filename;
          uploadedFileType = mimeType;

          fileWriteStream = createWriteStream(tempFilePath);

          file.on("data", (data: Buffer) => {
            uploadedFileSize += data.length;
          });

          file.on("limit", () => {
            console.log(
              "[UPLOAD] File size exceeded 500MB limit during stream",
            );
            fileRejected = true;
            fileWriteStream?.destroy();
            reject(new Error("Ukuran file terlalu besar. Maksimum 500MB."));
          });

          file.on("error", (err: Error) => {
            console.error("[UPLOAD] File stream error:", err.message);
            fileWriteStream?.destroy();
            reject(err);
          });

          file.pipe(fileWriteStream);

          fileWriteStream.on("error", (err: Error) => {
            console.error("[UPLOAD] Write stream error:", err.message);
            file.destroy();
            reject(err);
          });
        },
      );

      busboy.on("finish", () => {
        console.log(
          "[UPLOAD] Busboy parsing finished. File size:",
          uploadedFileSize,
        );
        if (fileRejected) return; // Already rejected via limit event
        if (!uploadedFileName) {
          reject(new Error("Tidak ada file video yang dipilih"));
          return;
        }
        resolve({
          fileName: uploadedFileName,
          fileType: uploadedFileType,
          fileSize: uploadedFileSize,
        });
      });

      busboy.on("error", (err: Error) => {
        console.error("[UPLOAD] Busboy parse error:", err.message);
        reject(err);
      });

      // Convert Web ReadableStream to Node.js stream and pipe to Busboy
      if (request.body) {
        try {
          const nodeStream = Readable.fromWeb(request.body as any);
          nodeStream.on("error", (err: Error) => {
            console.error("[UPLOAD] Request body stream error:", err.message);
            busboy.destroy();
            reject(err);
          });
          nodeStream.pipe(busboy);
        } catch (streamErr: any) {
          console.error("[UPLOAD] Failed to create stream:", streamErr.message);
          reject(new Error("Gagal membaca data upload. Coba lagi."));
        }
      } else {
        reject(new Error("No request body"));
      }
    }).catch(async (error: Error) => {
      // Clean up temp file on any error
      try {
        await unlink(tempFilePath);
      } catch {}
      throw error;
    });

    const { fileName, fileType, fileSize } = uploadResult;

    // Validate file type
    const ext = fileName.split(".").pop()?.toLowerCase() || "";
    const validTypes = [
      "video/mp4",
      "video/webm",
      "video/quicktime",
      "video/x-msvideo",
      "video/x-matroska",
      "video/avi",
      "video/3gpp",
      "video/3gpp2",
      "video/x-flv",
      "video/x-ms-wmv",
      "video/mp2t",
      "video/ogg",
      "application/octet-stream",
      "binary/octet-stream",
    ];
    const validExts = [
      "mp4",
      "webm",
      "mov",
      "avi",
      "mkv",
      "3gp",
      "flv",
      "wmv",
      "ts",
      "m4v",
      "ogv",
    ];

    const isTypeValid =
      validTypes.includes(fileType) || fileType.startsWith("video/");
    const isExtValid = validExts.includes(ext);

    if (!isTypeValid && !isExtValid) {
      try {
        await unlink(tempFilePath);
      } catch {}
      return NextResponse.json(
        {
          error: `Format file tidak didukung (${fileType || ext}). Gunakan MP4, WebM, MOV, AVI, atau MKV.`,
        },
        { status: 400 },
      );
    }

    if (fileSize === 0) {
      try {
        await unlink(tempFilePath);
      } catch {}
      return NextResponse.json(
        { error: "File kosong, silakan pilih file video yang valid." },
        { status: 400 },
      );
    }

    // Rename temp file to final file name
    const fileExt = ext || "mp4";
    const finalFileName = `${fileId}.${fileExt}`;
    const finalFilePath = join(uploadsDir, finalFileName);

    try {
      await rename(tempFilePath, finalFilePath);
      console.log("[UPLOAD] File saved:", finalFileName, "Size:", fileSize);
    } catch (renameErr: any) {
      console.error("[UPLOAD] Rename error:", renameErr.message);
      // Try copy fallback
      try {
        await unlink(tempFilePath);
      } catch {}
      return NextResponse.json(
        { error: "Gagal menyimpan file ke server." },
        { status: 500 },
      );
    }

    // Get video metadata using FFmpeg
    let duration = 0;
    let width = 0;
    let height = 0;
    let thumbnailName = "";

    try {
      try {
        const { stdout: durOut } = await execAsync(
          `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${finalFilePath}"`,
          { timeout: 30000 },
        );
        duration = parseFloat(durOut.trim()) || 0;
      } catch (e: any) {
        console.log(
          "[UPLOAD] FFprobe duration error:",
          e.message?.substring(0, 100),
        );
      }

      try {
        const { stdout: dimOut } = await execAsync(
          `ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "${finalFilePath}"`,
          { timeout: 30000 },
        );
        const dims = dimOut.trim().split("\n")[0].split("x");
        if (dims.length === 2) {
          width = parseInt(dims[0]) || 0;
          height = parseInt(dims[1]) || 0;
        }
      } catch (e: any) {
        console.log(
          "[UPLOAD] FFprobe dimensions error:",
          e.message?.substring(0, 100),
        );
      }

      const thumbFileName = `${fileId}_thumb.jpg`;
      const thumbnailPath = join(uploadsDir, thumbFileName);
      try {
        await execAsync(
          `ffmpeg -y -i "${finalFilePath}" -ss 00:00:01 -vframes 1 -q:v 2 -vf "scale=320:-1" "${thumbnailPath}"`,
          { timeout: 30000 },
        );
        thumbnailName = thumbFileName;
      } catch (e: any) {
        console.log("[UPLOAD] Thumbnail error:", e.message?.substring(0, 100));
      }
    } catch (error: any) {
      console.error(
        "[UPLOAD] FFprobe error:",
        error.message?.substring(0, 200),
      );
    }

    // Second attempt for metadata if first failed
    if (duration === 0 && width === 0 && height === 0) {
      try {
        const { stdout } = await execAsync(
          `ffprobe -v quiet -print_format json -show_format -show_streams "${finalFilePath}"`,
          { timeout: 30000 },
        );
        const probeData = JSON.parse(stdout);
        if (probeData.format?.duration)
          duration = parseFloat(probeData.format.duration) || 0;
        const videoStream = probeData.streams?.find(
          (s: any) => s.codec_type === "video",
        );
        if (videoStream) {
          width = videoStream.width || 0;
          height = videoStream.height || 0;
        }
      } catch (e: any) {
        console.log(
          "[UPLOAD] Second probe also failed:",
          e.message?.substring(0, 100),
        );
      }
    }

    // Accept with defaults if file has content
    if (duration === 0 && width === 0 && height === 0) {
      const fileStat = await stat(finalFilePath);
      if (fileStat.size < 1000) {
        try {
          await unlink(finalFilePath);
        } catch {}
        try {
          if (thumbnailName) await unlink(join(uploadsDir, thumbnailName));
        } catch {}
        return NextResponse.json(
          {
            error:
              "File video tidak valid atau rusak. Pastikan file video dapat diputar dan coba unggah ulang.",
          },
          { status: 400 },
        );
      }
      width = width || 1920;
      height = height || 1080;
    }

    console.log(
      "[UPLOAD] Duration:",
      duration,
      "Dimensions:",
      width,
      "x",
      height,
    );

    // Save to database
    let project;
    try {
      project = await db.project.create({
        data: {
          name: fileName.replace(/\.[^/.]+$/, ""),
          fileName: fileName,
          filePath: finalFileName,
          fileSize: fileSize,
          duration,
          width,
          height,
          thumbnail: thumbnailName || null,
          status: "ready",
        },
      });
      console.log("[UPLOAD] Project saved to DB:", project.id);
    } catch (dbError: any) {
      console.error("[UPLOAD] Database error:", dbError.message);
      try {
        await unlink(finalFilePath);
      } catch {}
      return NextResponse.json(
        { error: "Gagal menyimpan data proyek: " + dbError.message },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      project: {
        id: project.id,
        name: project.name,
        fileName: project.fileName,
        filePath: project.filePath,
        fileSize: project.fileSize,
        duration: project.duration,
        width: project.width,
        height: project.height,
        thumbnail: project.thumbnail,
        status: project.status,
      },
    });
  } catch (error: any) {
    console.error("[UPLOAD] Unexpected error:", error);
    const message =
      error instanceof Error ? error.message : "Kesalahan tidak diketahui";

    // Return 400 for client errors (validation), 500 for server errors
    const isClientError =
      message.includes("terlalu besar") ||
      message.includes("tidak didukung") ||
      message.includes("kosong") ||
      message.includes("tidak ada file") ||
      message.includes("tidak valid");

    return NextResponse.json(
      {
        error: isClientError ? message : "Gagal mengunggah video: " + message,
      },
      { status: isClientError ? 400 : 500 },
    );
  }
}

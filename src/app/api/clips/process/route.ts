import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { exec } from "child_process";
import { promisify } from "util";
import { join } from "path";
import { mkdir, stat, unlink } from "fs/promises";
import { randomUUID } from "crypto";

const execAsync = promisify(exec);

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { projectId, clips, format, addSubtitles } = body;

    if (!projectId || !clips || clips.length === 0) {
      return NextResponse.json(
        { error: "Data tidak lengkap. Project ID dan klip diperlukan." },
        { status: 400 },
      );
    }

    const project = await db.project.findUnique({ where: { id: projectId } });
    if (!project) {
      return NextResponse.json(
        { error: "Proyek tidak ditemukan." },
        { status: 404 },
      );
    }

    const inputPath = join(process.cwd(), "uploads", project.filePath);

    // Verify input file exists and is valid
    try {
      const inputStat = await stat(inputPath);
      if (inputStat.size === 0) {
        return NextResponse.json(
          {
            error:
              "File video sumber kosong atau rusak. Silakan unggah ulang video.",
          },
          { status: 400 },
        );
      }
      console.log("[PROCESS] Input file size:", inputStat.size, "bytes");
    } catch {
      return NextResponse.json(
        {
          error:
            "File video sumber tidak ditemukan di server. Silakan unggah ulang.",
        },
        { status: 404 },
      );
    }

    // Validate the video file is readable by FFmpeg
    try {
      const ffprobePath =
        process.platform === "win32" ? "ffprobe.exe" : "ffprobe";

      const { stdout } = await execAsync(
        `"${ffprobePath}" -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${inputPath}"`,
        { timeout: 15000 },
      );
      console.log("[PROCESS] Source video duration:", stdout.trim());
    } catch (probeError: any) {
      console.error(
        "[PROCESS] FFprobe validation failed:",
        probeError.message?.substring(0, 200),
      );
      return NextResponse.json(
        {
          error:
            "File video tidak dapat dibaca. Kemungkinan file rusak. Silakan unggah ulang video.",
        },
        { status: 400 },
      );
    }

    const outputsDir = join(process.cwd(), "outputs");
    await mkdir(outputsDir, { recursive: true });

    const results: Array<any> = [];

    for (const clipData of clips) {
      const clipId = clipData.id || randomUUID();
      const outputFileName = `${randomUUID()}.mp4`;
      const outputPath = join(outputsDir, outputFileName);

      const startTime = Math.max(0, Number(clipData.startTime) || 0);
      const endTime = Math.max(
        startTime + 0.1,
        Number(clipData.endTime) || startTime + 10,
      );
      const clipDuration = Math.max(0.1, endTime - startTime);

      try {
        console.log(
          `[PROCESS] Processing clip: ${clipData.name}, start: ${startTime}, duration: ${clipDuration}, format: ${format}`,
        );

        let success = false;
        let ffmpegError: string | null = null;

        // Try with format conversion first
        const vfFilter = getVideoFilter(format);
        const ffmpegCmd = `ffmpeg -y -ss ${startTime} -i "${inputPath}" -t ${clipDuration} ${vfFilter} -c:v libx264 -preset fast -crf 23 -c:a aac -b:a 128k -movflags +faststart "${outputPath}"`;

        try {
          const { stderr } = await execAsync(ffmpegCmd, {
            timeout: 300000,
            maxBuffer: 10 * 1024 * 1024,
          });

          // Log FFmpeg warnings
          if (stderr && stderr.length > 0) {
            const errorLines = stderr
              .split("\n")
              .filter((l) => l.includes("Error") || l.includes("error"));
            if (errorLines.length > 0) {
              console.warn(
                "[PROCESS] FFmpeg warnings:",
                errorLines.join("; ").substring(0, 300),
              );
            }
          }

          // Verify output
          const outputStat = await stat(outputPath);
          if (outputStat.size > 0) {
            success = true;
            console.log(
              `[PROCESS] Clip "${clipData.name}" processed successfully, size: ${outputStat.size}`,
            );
          } else {
            throw new Error("Output file is empty");
          }
        } catch (firstError: any) {
          console.warn(
            `[PROCESS] First attempt failed for "${clipData.name}": ${firstError.message?.substring(0, 200)}`,
          );
          ffmpegError = firstError.message;

          // Clean up failed output
          try {
            await unlink(outputPath);
          } catch {}

          // Fallback: simple trim without format conversion
          if (vfFilter) {
            console.log(
              `[PROCESS] Retrying "${clipData.name}" without format conversion...`,
            );
            const fallbackCmd = `ffmpeg -y -ss ${startTime} -i "${inputPath}" -t ${clipDuration} -c:v libx264 -preset fast -crf 23 -c:a aac -b:a 128k -movflags +faststart "${outputPath}"`;

            try {
              await execAsync(fallbackCmd, {
                timeout: 300000,
                maxBuffer: 10 * 1024 * 1024,
              });

              const outputStat = await stat(outputPath);
              if (outputStat.size > 0) {
                success = true;
                console.log(
                  `[PROCESS] Clip "${clipData.name}" processed (fallback, no conversion), size: ${outputStat.size}`,
                );
              } else {
                throw new Error("Fallback output file is empty");
              }
            } catch (fallbackError: any) {
              console.error(
                `[PROCESS] Fallback also failed for "${clipData.name}": ${fallbackError.message?.substring(0, 200)}`,
              );
              ffmpegError = fallbackError.message;
              try {
                await unlink(outputPath);
              } catch {}
            }
          }
        }

        // Last resort: ultra-simple copy (no re-encode, just trim)
        if (!success) {
          console.log(
            `[PROCESS] Last resort for "${clipData.name}": stream copy...`,
          );
          const copyCmd = `ffmpeg -y -ss ${startTime} -i "${inputPath}" -t ${clipDuration} -c copy -avoid_negative_ts make_zero "${outputPath}"`;
          try {
            await execAsync(copyCmd, {
              timeout: 300000,
              maxBuffer: 10 * 1024 * 1024,
            });
            const outputStat = await stat(outputPath);
            if (outputStat.size > 0) {
              success = true;
              console.log(
                `[PROCESS] Clip "${clipData.name}" processed (stream copy), size: ${outputStat.size}`,
              );
            }
          } catch (copyError: any) {
            console.error(
              `[PROCESS] Stream copy also failed: ${copyError.message?.substring(0, 200)}`,
            );
            ffmpegError = copyError.message;
            try {
              await unlink(outputPath);
            } catch {}
          }
        }

        if (!success) {
          throw new Error(ffmpegError || "Gagal memproses video");
        }

        // Save to database
        let clip;
        try {
          const existingClip = await db.clip.findUnique({
            where: { id: clipId },
          });
          if (existingClip) {
            if (
              existingClip.outputPath &&
              existingClip.outputPath !== outputFileName
            ) {
              try {
                await unlink(join(outputsDir, existingClip.outputPath));
              } catch {}
            }
            clip = await db.clip.update({
              where: { id: clipId },
              data: {
                outputPath: outputFileName,
                format: format || "vertical",
                hasSubtitle: addSubtitles || false,
                status: "ready",
              },
            });
          } else {
            clip = await db.clip.create({
              data: {
                id: clipId,
                projectId,
                name: clipData.name || `Klip ${results.length + 1}`,
                startTime,
                endTime,
                duration: clipDuration,
                outputPath: outputFileName,
                format: format || "vertical",
                hasSubtitle: addSubtitles || false,
                status: "ready",
                aiSuggested: clipData.aiSuggested || false,
                aiReason: clipData.aiReason,
              },
            });
          }
        } catch (dbError: any) {
          console.error("[PROCESS] DB error:", dbError.message);
          clip = {
            id: clipId,
            name: clipData.name,
            outputPath: outputFileName,
          };
        }

        results.push({
          id: clip.id || clipId,
          name: clip.name || clipData.name,
          outputPath: outputFileName,
          duration: clipDuration,
          format,
          hasSubtitle: addSubtitles || false,
          status: "ready",
        });
      } catch (error: any) {
        console.error(
          `[PROCESS] Error for clip "${clipData.name}":`,
          error.message?.substring(0, 300),
        );

        // Clean up failed output file
        try {
          await unlink(outputPath);
        } catch {}

        // Save error status to DB
        try {
          const existingClip = await db.clip.findUnique({
            where: { id: clipId },
          });
          if (existingClip) {
            await db.clip.update({
              where: { id: clipId },
              data: { status: "error" },
            });
          } else {
            await db.clip.create({
              data: {
                id: clipId,
                projectId,
                name: clipData.name || `Klip ${results.length + 1}`,
                startTime,
                endTime,
                duration: clipDuration,
                outputPath: "",
                format: format || "vertical",
                hasSubtitle: false,
                status: "error",
                aiSuggested: clipData.aiSuggested || false,
              },
            });
          }
        } catch (dbErr) {
          console.error("[PROCESS] DB error on failed clip:", dbErr);
        }

        const errorMsg = getErrorMessage(error.message);
        results.push({
          id: clipId,
          name: clipData.name,
          status: "error",
          error: errorMsg,
        });
      }
    }

    const successCount = results.filter((r) => r.status === "ready").length;
    const errorCount = results.filter((r) => r.status === "error").length;

    return NextResponse.json({
      success: true,
      clips: results,
      summary: {
        total: results.length,
        success: successCount,
        errors: errorCount,
      },
    });
  } catch (error: any) {
    console.error("[PROCESS] Unexpected error:", error);
    return NextResponse.json(
      {
        error:
          "Gagal memproses klip: " +
          (error instanceof Error
            ? error.message.substring(0, 200)
            : "Kesalahan tidak diketahui"),
      },
      { status: 500 },
    );
  }
}

function getVideoFilter(format: string): string {
  if (format === "vertical") {
    return `-vf "scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black"`;
  } else if (format === "square") {
    return `-vf "scale=1080:1080:force_original_aspect_ratio=decrease,pad=1080:1080:(ow-iw)/2:(oh-ih)/2:black"`;
  } else if (format === "horizontal") {
    return `-vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:black"`;
  }
  // No format conversion
  return "";
}

function getErrorMessage(message: string): string {
  if (!message) return "Kesalahan tidak diketahui";
  if (message.includes("Invalid data"))
    return "Format video tidak didukung atau file rusak";
  if (message.includes("No such file"))
    return "File video sumber tidak ditemukan";
  if (message.includes("Permission denied"))
    return "Izin file tidak mencukupi di server";
  if (message.includes("SIGTERM") || message.includes("timeout"))
    return "Proses terlalu lama, video mungkin terlalu besar";
  if (message.includes("Output file is empty") || message.includes("empty"))
    return "File output kosong, format video mungkin tidak kompatibel";
  return `Gagal memproses klip: ${message.substring(0, 100)}`;
}

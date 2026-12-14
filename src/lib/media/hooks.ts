import * as Upchunk from "@mux/upchunk"
import { useMutation } from "@tanstack/react-query"
import { useCallback, useState } from "react"
import { toast } from "sonner"

import { media } from "~/lib/media"

/**
 * The upload lifecycle as one value: "idle", the upload percent while the
 * file goes to Mux, or "processing" while Mux prepares the asset.
 */
export type VideoUploadStatus = "idle" | number | "processing"

type VideoUploadOptions = {
  onSuccess?: (data: { assetId: string; playbackId: string }) => void
  onError?: (error: unknown) => void
  onStatusChange?: (status: VideoUploadStatus) => void
}

const CHUNK_SIZE = 5120
const MAX_VIDEO_FILE_SIZE_MB = 50
export const MAX_VIDEO_FILE_SIZE_BYTES = MAX_VIDEO_FILE_SIZE_MB * 1024 * 1024
const VIDEO_INVALID_TYPE_MESSAGE =
  "invalid file type. please upload a video file."
const VIDEO_TOO_LARGE_MESSAGE = `file too large. maximum size is ${MAX_VIDEO_FILE_SIZE_MB}MB.`
const ALLOWED_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-msvideo",
  "video/x-matroska",
])

type FileRejectionLike = {
  errors: ReadonlyArray<{ code: string }>
}

export function getVideoFileRejectionMessage(
  fileRejections: ReadonlyArray<FileRejectionLike>,
) {
  const codes = new Set(
    fileRejections
      .flatMap((rejection) => rejection.errors)
      .map((error) => error.code),
  )

  if (codes.has("file-too-large")) {
    return VIDEO_TOO_LARGE_MESSAGE
  }

  if (codes.has("file-invalid-type")) {
    return VIDEO_INVALID_TYPE_MESSAGE
  }

  return "upload failed. please try another file."
}

export function useVideoUpload(options: VideoUploadOptions = {}) {
  const { onSuccess, onError, onStatusChange } = options

  const [status, setStatus] = useState<VideoUploadStatus>("idle")

  const transition = useCallback(
    (next: VideoUploadStatus) => {
      setStatus(next)
      onStatusChange?.(next)
    },
    [onStatusChange],
  )

  const { mutateAsync: pollMuxVideoUploadStatus } = useMutation({
    mutationFn: media.pollMuxVideoUploadStatus.fn,
  })

  const createPresignedMuxUrl = useMutation({
    mutationFn: media.createPresignedMuxUrl.fn,
  })

  const uploadVideo = useCallback(
    async (file: File) => {
      if (!ALLOWED_VIDEO_TYPES.has(file.type)) {
        toast.error(VIDEO_INVALID_TYPE_MESSAGE)
        onError?.(new Error("Invalid file type"))
        return
      }

      if (file.size > MAX_VIDEO_FILE_SIZE_BYTES) {
        toast.error(VIDEO_TOO_LARGE_MESSAGE)
        onError?.(new Error("File too large"))
        return
      }

      transition(0)

      try {
        const presignedMuxUrl = await createPresignedMuxUrl.mutateAsync({})
        const { id: uploadId, url: presignedUrl } = presignedMuxUrl

        const upload = Upchunk.createUpload({
          chunkSize: CHUNK_SIZE,
          endpoint: presignedUrl,
          file,
        })

        // Once the file is on Mux, a late progress event must not move the
        // status back from "processing" to a percent.
        let isProcessing = false

        // react-doctor-disable-next-line react-doctor/effect-needs-cleanup -- handlers belong to this one-shot upload and die with it
        upload.on("error", (error) => {
          console.error("mux upload error", error.detail)
          const errorMessage =
            "upload failed. please try again and contact colby@jrnxf.co if the problem persists."
          toast.error(errorMessage)
          onError?.(error)
          transition("idle")
        })

        upload.on("progress", (progress) => {
          if (isProcessing) return
          transition(Math.trunc(progress.detail))
        })

        upload.on("success", async () => {
          isProcessing = true
          transition("processing")

          try {
            const data = await pollMuxVideoUploadStatus({
              data: { uploadId },
            })
            onSuccess?.(data)
          } catch (error) {
            console.error("Processing error:", error)
            toast.error("video processing failed")
            onError?.(error)
          } finally {
            transition("idle")
          }
        })
      } catch (error) {
        console.error("Upload setup error:", error)
        toast.error("upload setup failed")
        onError?.(error)
        transition("idle")
      }
    },
    [
      createPresignedMuxUrl,
      pollMuxVideoUploadStatus,
      onSuccess,
      onError,
      transition,
    ],
  )

  const reset = useCallback(() => {
    transition("idle")
  }, [transition])

  return {
    uploadVideo,
    isBusy: status !== "idle",
    reset,
  }
}

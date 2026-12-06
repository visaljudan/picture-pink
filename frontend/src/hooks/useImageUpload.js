import { useCallback, useState } from "react";
import {
  getDownloadURL,
  getStorage,
  ref,
  uploadBytesResumable,
} from "firebase/storage";
import { app } from "../firebase";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2MB

/**
 * Reusable Firebase Storage image uploader with client-side type and size validation.
 */
export const useImageUpload = (folder = "posts") => {
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState("");
  const [uploading, setUploading] = useState(false);

  const resetUploadState = useCallback(() => {
    setUploadProgress(0);
    setUploadError("");
    setUploading(false);
  }, []);

  const uploadImage = useCallback(
    (file, onSuccess) => {
      if (!file) return;

      if (!file.type || !file.type.startsWith("image/")) {
        setUploadError("Please select a valid image file.");
        return;
      }

      if (file.size > MAX_IMAGE_BYTES) {
        setUploadError("Image must be less than 2MB.");
        return;
      }

      setUploadError("");
      setUploading(true);
      setUploadProgress(0);

      const storage = getStorage(app);
      const safeFileName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const storageRef = ref(storage, `${folder}/${safeFileName}`);
      const uploadTask = uploadBytesResumable(storageRef, file);

      uploadTask.on(
        "state_changed",
        (snapshot) => {
          const progress =
            snapshot.totalBytes > 0
              ? (snapshot.bytesTransferred / snapshot.totalBytes) * 100
              : 0;
          setUploadProgress(Math.ceil(progress));
        },
        () => {
          setUploading(false);
          setUploadError("Error uploading image (image must be less than 2MB).");
        },
        async () => {
          try {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            setUploading(false);
            setUploadProgress(100);
            onSuccess?.(downloadURL);
          } catch {
            setUploading(false);
            setUploadError("Failed to retrieve uploaded image URL.");
          }
        }
      );
    },
    [folder]
  );

  return {
    uploadImage,
    uploadProgress,
    uploadError,
    uploading,
    resetUploadState,
  };
};

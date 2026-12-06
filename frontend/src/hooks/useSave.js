import { useCallback, useEffect, useRef, useState } from "react";
import axios, { getApiErrorMessage } from "../api/axios";
import socket from "../api/socket";
import {
  applyPostUpdateToSaves,
  removeById,
  removeSavesByPostId,
  updateById,
  upsertById,
} from "../utils/filters";

export const useSavesHook = () => {
  const [saves, setSaves] = useState([]);
  const [userSaves, setUserSaves] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const activeUserIdRef = useRef(null);

  const fetchSavesByUserID = useCallback(async (userOrId) => {
    const targetUserId =
      typeof userOrId === "string" ? userOrId : userOrId?._id;
    if (!targetUserId) {
      setUserSaves([]);
      return;
    }

    activeUserIdRef.current = targetUserId;
    setLoading(true);
    setError("");
    try {
      const response = await axios.get(`/saves/user/${targetUserId}`);
      const data = response.data?.data;
      setUserSaves(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load saved posts."));
      setUserSaves([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const matchesActiveUser = (save) => {
      const ownerId =
        typeof save?.user_id === "object" ? save.user_id?._id : save?.user_id;
      return Boolean(
        activeUserIdRef.current && ownerId === activeUserIdRef.current
      );
    };

    const handleSaveCreated = (newSave) => {
      setSaves((prev) => upsertById(prev, newSave));
      if (matchesActiveUser(newSave)) {
        setUserSaves((prev) => upsertById(prev, newSave));
      }
    };

    const handleSaveUpdated = (updatedSave) => {
      setSaves((prev) => updateById(prev, updatedSave));
      setUserSaves((prev) => updateById(prev, updatedSave));
    };

    const handleSaveDeleted = (deletedSaveId) => {
      setSaves((prev) => removeById(prev, deletedSaveId));
      setUserSaves((prev) => removeById(prev, deletedSaveId));
    };

    const handlePostUpdated = (updatedPost) => {
      setSaves((prev) => applyPostUpdateToSaves(prev, updatedPost));
      setUserSaves((prev) => applyPostUpdateToSaves(prev, updatedPost));
    };

    const handlePostDeleted = (deletedPostId) => {
      setSaves((prev) => removeSavesByPostId(prev, deletedPostId));
      setUserSaves((prev) => removeSavesByPostId(prev, deletedPostId));
    };

    socket.on("saveCreated", handleSaveCreated);
    socket.on("saveUpdated", handleSaveUpdated);
    socket.on("saveDeleted", handleSaveDeleted);
    socket.on("postUpdated", handlePostUpdated);
    socket.on("postDeleted", handlePostDeleted);

    return () => {
      socket.off("saveCreated", handleSaveCreated);
      socket.off("saveUpdated", handleSaveUpdated);
      socket.off("saveDeleted", handleSaveDeleted);
      socket.off("postUpdated", handlePostUpdated);
      socket.off("postDeleted", handlePostDeleted);
    };
  }, []);

  return {
    saves,
    loading,
    error,
    fetchSavesByUserID,
    userSaves,
    setUserSaves,
  };
};

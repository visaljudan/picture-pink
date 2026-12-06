import { useCallback, useEffect, useRef, useState } from "react";
import axios, { getApiErrorMessage } from "../api/axios";
import socket from "../api/socket";
import { removeById, updateById, upsertById } from "../utils/filters";

export const usePostsHook = ({ autoFetch = true } = {}) => {
  const [posts, setPosts] = useState([]);
  const [userPosts, setUserPosts] = useState([]);
  const [loading, setLoading] = useState(autoFetch);
  const [error, setError] = useState("");
  const activeUserIdRef = useRef(null);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await axios.get("/posts");
      const data = response.data?.data;
      setPosts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load posts."));
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPostsByUserID = useCallback(async (userOrId) => {
    const targetUserId =
      typeof userOrId === "string" ? userOrId : userOrId?._id;
    if (!targetUserId) return;

    activeUserIdRef.current = targetUserId;
    setLoading(true);
    setError("");
    try {
      const response = await axios.get(`/posts/user/${targetUserId}`);
      const data = response.data?.data;
      setUserPosts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load user posts."));
      setUserPosts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (autoFetch) {
      fetchPosts();
    }
  }, [autoFetch, fetchPosts]);

  useEffect(() => {
    const matchesActiveUser = (post) => {
      const ownerId =
        typeof post?.user_id === "object" ? post.user_id?._id : post?.user_id;
      return Boolean(
        activeUserIdRef.current && ownerId === activeUserIdRef.current
      );
    };

    const handlePostCreated = (newPost) => {
      setPosts((prev) => upsertById(prev, newPost));
      if (matchesActiveUser(newPost)) {
        setUserPosts((prev) => upsertById(prev, newPost));
      }
    };

    const handlePostUpdated = (updatedPost) => {
      setPosts((prev) => updateById(prev, updatedPost));
      setUserPosts((prev) => updateById(prev, updatedPost));
    };

    const handlePostDeleted = (deletedPostId) => {
      setPosts((prev) => removeById(prev, deletedPostId));
      setUserPosts((prev) => removeById(prev, deletedPostId));
    };

    socket.on("postCreated", handlePostCreated);
    socket.on("postUpdated", handlePostUpdated);
    socket.on("postDeleted", handlePostDeleted);

    return () => {
      socket.off("postCreated", handlePostCreated);
      socket.off("postUpdated", handlePostUpdated);
      socket.off("postDeleted", handlePostDeleted);
    };
  }, []);

  return {
    posts,
    loading,
    error,
    fetchPosts,
    fetchPostsByUserID,
    userPosts,
  };
};

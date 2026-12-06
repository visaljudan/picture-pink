import { useCallback, useEffect, useRef, useState } from "react";
import axios, { getApiErrorMessage } from "../api/axios";
import socket from "../api/socket";
import {
  applyPostUpdate,
  isPublicPost,
  removeById,
  upsertById,
} from "../utils/filters";

const mergeUniquePosts = (existing, incoming) => {
  const seen = new Set(existing.map((p) => p?._id));
  const merged = [...existing];
  for (const post of incoming) {
    if (post?._id && !seen.has(post._id)) {
      seen.add(post._id);
      merged.push(post);
    }
  }
  return merged;
};

export const usePostsHook = ({
  autoFetch = true,
  publicOnly = false,
  limit = null,
} = {}) => {
  const [posts, setPosts] = useState([]);
  const [userPosts, setUserPosts] = useState([]);
  const [loading, setLoading] = useState(autoFetch);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [meta, setMeta] = useState(null);

  const activeUserIdRef = useRef(null);
  const activeUserPublicOnlyRef = useRef(false);
  const publicOnlyRef = useRef(publicOnly);
  const queryRef = useRef({});

  useEffect(() => {
    publicOnlyRef.current = publicOnly;
  }, [publicOnly]);

  const fetchPosts = useCallback(
    async ({ page = 1, append = false, query = {} } = {}) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError("");
      queryRef.current = query;

      try {
        const params = { ...query };
        if (limit) {
          params.page = page;
          params.limit = limit;
        } else if (page > 1) {
          params.page = page;
        }

        const response = await axios.get("/posts", {
          params: Object.keys(params).length > 0 ? params : undefined,
        });
        const data = response.data?.data;
        const list = Array.isArray(data) ? data : [];
        setMeta(response.data?.meta || null);
        setPosts((prev) => (append ? mergeUniquePosts(prev, list) : list));
      } catch (err) {
        setError(getApiErrorMessage(err, "Failed to load posts."));
        if (!append) {
          setPosts([]);
        }
      } finally {
        if (append) {
          setLoadingMore(false);
        } else {
          setLoading(false);
        }
      }
    },
    [limit]
  );

  const loadMore = useCallback(async () => {
    if (!meta?.hasMore || loadingMore || loading) return;
    await fetchPosts({
      page: (meta.page || 1) + 1,
      append: true,
      query: queryRef.current,
    });
  }, [meta, loadingMore, loading, fetchPosts]);

  const fetchPostsByUserID = useCallback(
    async (userOrId, { publicOnly: userPublicOnly = false, query = {} } = {}) => {
      const targetUserId =
        typeof userOrId === "string" ? userOrId : userOrId?._id;
      if (!targetUserId) return;

      activeUserIdRef.current = targetUserId;
      activeUserPublicOnlyRef.current = userPublicOnly;
      setLoading(true);
      setError("");
      try {
        const response = await axios.get(`/posts/user/${targetUserId}`, {
          params: Object.keys(query).length > 0 ? query : undefined,
        });
        const data = response.data?.data;
        setMeta(response.data?.meta || null);
        setUserPosts(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(getApiErrorMessage(err, "Failed to load user posts."));
        setUserPosts([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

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
      if (!publicOnlyRef.current || isPublicPost(newPost)) {
        setPosts((prev) => upsertById(prev, newPost));
      }
      if (
        matchesActiveUser(newPost) &&
        (!activeUserPublicOnlyRef.current || isPublicPost(newPost))
      ) {
        setUserPosts((prev) => upsertById(prev, newPost));
      }
    };

    const handlePostUpdated = (updatedPost) => {
      setPosts((prev) =>
        applyPostUpdate(prev, updatedPost, { onlyPublic: publicOnlyRef.current })
      );
      if (matchesActiveUser(updatedPost)) {
        setUserPosts((prev) =>
          applyPostUpdate(prev, updatedPost, {
            onlyPublic: activeUserPublicOnlyRef.current,
          })
        );
      }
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
    loadingMore,
    error,
    meta,
    hasMore: Boolean(meta?.hasMore),
    fetchPosts,
    loadMore,
    fetchPostsByUserID,
    userPosts,
  };
};

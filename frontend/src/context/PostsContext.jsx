import { Outlet } from "react-router-dom";
import { PostsContext } from "./posts";
import { usePostsHook } from "../hooks/usePosts";

/**
 * Provides a single shared posts feed & Socket.IO subscription across AdminLayout
 * and all nested admin pages, avoiding duplicate GET /api/posts calls per route.
 */
export const AdminPostsProvider = ({ children }) => {
  const postsState = usePostsHook({ autoFetch: true, publicOnly: false });

  return (
    <PostsContext.Provider value={postsState}>
      {children || <Outlet />}
    </PostsContext.Provider>
  );
};

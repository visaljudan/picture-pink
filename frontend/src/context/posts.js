import { createContext, useContext } from "react";

export const PostsContext = createContext(null);

export const useSharedPosts = () => useContext(PostsContext);

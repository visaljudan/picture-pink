import axios from "./axios.js";
import { signOutStart, signOutSuccess } from "../app/user/userSlice.js";

/**
 * Revokes the server-side JWT session (best-effort) and clears local Redux auth state.
 */
export const performSignOut = async (dispatch, navigate) => {
  dispatch(signOutStart());
  try {
    await axios.post("/auth/signout");
  } catch {
    // Always clear client session even if token is already expired or server is unreachable
  } finally {
    dispatch(signOutSuccess());
    if (navigate) {
      navigate("/");
    }
  }
};

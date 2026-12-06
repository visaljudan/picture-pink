import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { usePostsHook } from "../hooks/usePosts";
import axios, { getApiErrorMessage } from "../api/axios";
import MainLayout from "../layouts/MainLayout";
import ImageGrid from "../components/ImageGrid";

const ProfilePage = () => {
  const { id } = useParams();
  const [profileUser, setProfileUser] = useState(null);
  const { fetchPostsByUserID, userPosts } = usePostsHook({ autoFetch: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchUserByID = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await axios.get(`/users/${id}`);
        if (active) {
          setProfileUser(response.data?.data || null);
        }
      } catch (err) {
        if (active) {
          setError(getApiErrorMessage(err, "Failed to load profile."));
          setProfileUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    if (id) {
      fetchUserByID();
      fetchPostsByUserID(id);
    }

    return () => {
      active = false;
    };
  }, [id, fetchPostsByUserID]);

  return (
    <MainLayout>
      {loading ? (
        <div className="py-16 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Loading profile...
        </div>
      ) : error ? (
        <div className="py-16 text-center text-sm text-rose-600 dark:text-rose-400">
          {error}
        </div>
      ) : (
        <div className="space-y-8">
          <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] p-8 flex flex-col items-center text-center gap-3">
            <img
              src={profileUser?.profile_image}
              alt={profileUser?.name || "Profile"}
              className="rounded-full w-24 h-24 object-cover ring-4 ring-pink-500/15"
            />
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                {profileUser?.name}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {userPosts.length} published {userPosts.length === 1 ? "photo" : "photos"}
              </p>
            </div>
          </div>

          <ImageGrid posts={userPosts} />
        </div>
      )}
    </MainLayout>
  );
};

export default ProfilePage;

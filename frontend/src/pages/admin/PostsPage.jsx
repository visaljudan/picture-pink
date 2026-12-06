import AdminPostsTable from "../../components/AdminPostsTable";

const PostsPage = () => (
  <AdminPostsTable
    page="posts"
    title="Approved Posts"
    approveFilter="approved"
    allowedOptions={[
      { value: "approved", label: "Approved" },
      { value: "unapproved", label: "Unapproved" },
    ]}
  />
);

export default PostsPage;

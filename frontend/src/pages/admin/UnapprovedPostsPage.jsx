import AdminPostsTable from "../../components/AdminPostsTable";

const UnapprovedPostsPage = () => (
  <AdminPostsTable
    page="unapproved-posts"
    title="Unapproved Posts"
    approveFilter="unapproved"
    allowedOptions={[
      { value: "approved", label: "Approved" },
      { value: "unapproved", label: "Unapproved" },
    ]}
  />
);

export default UnapprovedPostsPage;

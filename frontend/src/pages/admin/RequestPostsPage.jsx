import AdminPostsTable from "../../components/AdminPostsTable";

const RequestPostsPage = () => (
  <AdminPostsTable
    page="request-posts"
    title="Pending Post Requests"
    approveFilter="pending"
    allowedOptions={[
      { value: "approved", label: "Approved" },
      { value: "pending", label: "Pending" },
      { value: "unapproved", label: "Unapproved" },
    ]}
  />
);

export default RequestPostsPage;

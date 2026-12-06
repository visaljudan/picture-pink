import { useSelector } from "react-redux";
import { Outlet, Navigate } from "react-router-dom";

export const PrivateRoute = () => {
  const { currentUser } = useSelector((state) => state.user);
  const user = currentUser?.data;

  return user ? <Outlet /> : <Navigate to="/signin" replace />;
};

export const PrivateAdminRoute = () => {
  const { currentUser } = useSelector((state) => state.user);
  const user = currentUser?.data;

  if (!user) {
    return <Navigate to="/signin" replace />;
  }

  return user.role === "Admin" ? <Outlet /> : <Navigate to="/" replace />;
};

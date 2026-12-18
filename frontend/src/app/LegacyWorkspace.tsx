import { Navigate, useParams } from "react-router-dom";

export function LegacyWorkspace() {
  const { role = "admin", "*": path = "" } = useParams();
  return (
    <Navigate
      to={
        (role === "employee" ? "/employee" : "/admin") +
        (path ? "/" + path : "")
      }
      replace
    />
  );
}

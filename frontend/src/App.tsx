import { BrowserRouter } from "react-router-dom";
import { ApplicationRoutes } from "./app/routes";
import { AuthProvider } from "./shared/auth/AuthProvider";
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ApplicationRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

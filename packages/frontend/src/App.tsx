import { MantineProvider } from "@mantine/core";
import { Navigate, Route, Routes } from "react-router";
import BookingPage from "./pages/BookingPage";
import WelcomePage from "./pages/WelcomePage";

export default function App() {
  return (
    <MantineProvider>
      <Routes>
        <Route path="/" element={<WelcomePage />} />
        <Route path="/booking" element={<BookingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </MantineProvider>
  );
}

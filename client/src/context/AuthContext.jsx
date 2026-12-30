
import { useState } from "react";
import api from "../services/api";
import { AuthContext } from "./authContextStore";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("docguard_user");
      const parsed = saved ? JSON.parse(saved) : null;
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  });

  const login = async (email, password) => {
    const response = await api.post("/auth/login", {
      email,
      password
    });

    localStorage.setItem("docguard_token", response.data.token);
    localStorage.setItem("docguard_user", JSON.stringify(response.data.user));

    setUser(response.data.user);
    return response.data;
  };

  const register = async (name, email, password) => {
    const response = await api.post("/auth/register", {
      name,
      email,
      password
    });

    localStorage.setItem("docguard_token", response.data.token);
    localStorage.setItem("docguard_user", JSON.stringify(response.data.user));

    setUser(response.data.user);
    return response.data;
  };

  const logout = () => {
    localStorage.removeItem("docguard_token");
    localStorage.removeItem("docguard_user");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

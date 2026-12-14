import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import api from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const latestAccountCheck = useRef(0);

  const checkAuth = useCallback(async () => {
    const accountCheck = ++latestAccountCheck.current;

    try {
      const res = await api.get("/auth/me");
      if (accountCheck === latestAccountCheck.current) {
        setUser(res.data.user);
      }
    } catch (error) {
      const status = error.response?.status;
      if (
        accountCheck === latestAccountCheck.current &&
        [401, 403, 404].includes(status)
      ) {
        setUser(null);
      }
    } finally {
      if (accountCheck === latestAccountCheck.current) {
        setLoading(false);
      }
    }
  }, []);

  const login = async (form) => {
    const res = await api.post("/auth/login", form);
    latestAccountCheck.current++;
    setUser(res.data.user);
    setLoading(false);
    return res.data.user;
  };

  const register = async (form) => {
    const res = await api.post("/auth/register", form);
    return res.data;
  };

  const logout = async () => {
    await api.post("/auth/logout");
    latestAccountCheck.current++;
    setUser(null);
    setLoading(false);
  };

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        checkAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

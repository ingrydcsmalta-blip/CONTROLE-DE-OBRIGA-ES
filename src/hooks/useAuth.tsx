import { useState, useEffect, createContext, useContext } from "react";

interface AuthContextType {
  userName: string | null;
  setUserName: (name: string) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [userName, setUserNameState] = useState<string | null>(() => {
    return localStorage.getItem("taxcontrol_username");
  });

  const setUserName = (name: string) => {
    localStorage.setItem("taxcontrol_username", name);
    setUserNameState(name);
  };

  const signOut = () => {
    localStorage.removeItem("taxcontrol_username");
    setUserNameState(null);
  };

  return (
    <AuthContext.Provider value={{ userName, setUserName, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}

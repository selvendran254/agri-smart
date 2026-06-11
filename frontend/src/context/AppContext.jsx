import React, { createContext, useContext, useState, useEffect } from "react";
import { sampleFarms, sampleSensors, sampleAlerts, sampleIrrigationZones, sampleUsers } from "../data/sampleData";

const AppContext = createContext();

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used within AppProvider");
  return context;
};

export const AppProvider = ({ children }) => {
  const [darkMode, setDarkMode] = useState(true);
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [farms, setFarms] = useState(sampleFarms);
  const [sensors, setSensors] = useState(sampleSensors);
  const [alerts, setAlerts] = useState(sampleAlerts);
  const [irrigationZones, setIrrigationZones] = useState(sampleIrrigationZones);
  const [users, setUsers] = useState(sampleUsers);
  const [toasts, setToasts] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [currentPage, setCurrentPage] = useState("home");
  const [loading, setLoading] = useState(false);

  // Simulate real-time sensor updates
  useEffect(() => {
    const interval = setInterval(() => {
      setSensors((prev) =>
        prev.map((s) => ({
          ...s,
          value: s.type === "temperature"
            ? parseFloat((s.value + (Math.random() - 0.5) * 0.4).toFixed(1))
            : s.type === "ph"
            ? parseFloat((s.value + (Math.random() - 0.5) * 0.05).toFixed(2))
            : s.type === "light"
            ? Math.floor(s.value + (Math.random() - 0.5) * 200)
            : Math.floor(Math.max(0, Math.min(100, s.value + (Math.random() - 0.5) * 2))),
          lastUpdate: new Date(),
        }))
      );
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const addToast = (message, type = "info", duration = 3000) => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), duration);
  };

  const login = (email, password) => {
    setLoading(true);
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        setLoading(false);
        if (email && password) {
          const foundUser = sampleUsers.find((u) => u.email === email) || {
            id: "U001", name: "Admin User", email, role: "admin", status: "active", farms: 3,
          };
          setUser(foundUser);
          setIsAuthenticated(true);
          setCurrentPage("dashboard");
          addToast(`Welcome back, ${foundUser.name}!`, "success");
          resolve(foundUser);
        } else {
          reject(new Error("Invalid credentials"));
        }
      }, 1200);
    });
  };

  const logout = () => {
    setUser(null);
    setIsAuthenticated(false);
    setCurrentPage("home");
    addToast("Logged out successfully", "info");
  };

  const register = (data) => {
    setLoading(true);
    return new Promise((resolve) => {
      setTimeout(() => {
        setLoading(false);
        const newUser = { id: `U${Date.now()}`, ...data, role: "farmer", status: "active", farms: 0, lastLogin: new Date(), createdAt: new Date().toISOString().split("T")[0] };
        setUsers((prev) => [...prev, newUser]);
        setUser(newUser);
        setIsAuthenticated(true);
        setCurrentPage("dashboard");
        addToast("Account created successfully! Welcome aboard.", "success");
        resolve(newUser);
      }, 1500);
    });
  };

  const addFarm = (farmData) => {
    const newFarm = { id: `farm-${Date.now()}`, ...farmData, status: "active", sensors: 0, moisture: 0, createdAt: new Date().toISOString().split("T")[0] };
    setFarms((prev) => [...prev, newFarm]);
    addToast(`Farm "${farmData.name}" added successfully`, "success");
    return newFarm;
  };

  const updateFarm = (id, data) => {
    setFarms((prev) => prev.map((f) => (f.id === id ? { ...f, ...data } : f)));
    addToast("Farm updated successfully", "success");
  };

  const deleteFarm = (id) => {
    const farm = farms.find((f) => f.id === id);
    setFarms((prev) => prev.filter((f) => f.id !== id));
    addToast(`Farm "${farm?.name}" deleted`, "warning");
  };

  const toggleIrrigation = (zoneId) => {
    setIrrigationZones((prev) =>
      prev.map((z) => z.id === zoneId
        ? { ...z, status: z.status === "active" ? "idle" : "active" }
        : z
      )
    );
    const zone = irrigationZones.find((z) => z.id === zoneId);
    addToast(`Irrigation ${zone?.status === "active" ? "stopped" : "started"} for ${zone?.name}`, "info");
  };

  const markAlertRead = (alertId) => {
    setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, read: true } : a)));
  };

  const unreadAlerts = alerts.filter((a) => !a.read).length;

  const navigate = (page) => {
    setCurrentPage(page);
    window.scrollTo(0, 0);
  };

  return (
    <AppContext.Provider value={{
      darkMode, setDarkMode,
      user, isAuthenticated,
      farms, sensors, alerts, irrigationZones, users,
      toasts, sidebarOpen, setSidebarOpen,
      currentPage, navigate,
      loading, unreadAlerts,
      login, logout, register,
      addFarm, updateFarm, deleteFarm,
      toggleIrrigation, markAlertRead,
      addToast,
    }}>
      {children}
    </AppContext.Provider>
  );
};

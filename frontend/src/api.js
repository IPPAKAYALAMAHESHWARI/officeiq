const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const apiFetch = (endpoint, options = {}) => {
    const token = localStorage.getItem("token");

    return fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers,
            Authorization: `Bearer ${token}`
        }
    });
};

export default apiFetch;

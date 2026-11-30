export const API_BASE_URL =
    import.meta.env.VITE_API_URL || 'https://autograder-backend-v2.onrender.com';

export const SIGNALR_HUB_URL = `${API_BASE_URL}/gradingHub`;

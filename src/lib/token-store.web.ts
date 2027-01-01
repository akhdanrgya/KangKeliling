const KEY = 'kangkeliling.token';
export const tokenStore = {
  get: async () => localStorage.getItem(KEY),
  set: async (token: string) => localStorage.setItem(KEY, token),
  clear: async () => localStorage.removeItem(KEY),
};

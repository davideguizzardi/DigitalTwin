import { api } from './api.js';

export const llmService = {
  /**
   * PUT /log
   * @param {string} message
   */
  sendMessage: (message) => api.post('/llm/chat', { message }),

  /** GET /llm/messages */
  getMessages: () => api.get('/llm/messages'),
};

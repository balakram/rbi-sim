import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';
import { local } from './local.js';
import { supa } from './supabase.js';

export const api = SUPABASE_URL && SUPABASE_ANON_KEY ? supa : local;

// Shared, cached state used by views
export const state = {
  user: null, profile: null, questions: [], qById: {}, settings: { exam_config: {}, ai_config: {} },
  async refreshQuestions() {
    this.questions = await api.questions();
    this.qById = Object.fromEntries(this.questions.map((q) => [q.id, q]));
  },
  get isAdmin() { return this.profile?.role === 'admin'; },
};

import { supabase, getAuthClient } from '../config/db.js';

export const ExampleModel = {
  findById: async (id, token) => {
    // If using Row Level Security (RLS)
    const client = token ? getAuthClient(token) : supabase;

    const { data, error } = await client
      .from('examples')
      .select('id, name, created_at')
      .eq('id', id)
      .single();

    // NEVER swallow errors. Always throw to let the service layer handle them.
    if (error) throw error;
    
    return data;
  },

  create: async (payload) => {
    const { data, error } = await supabase
      .from('examples')
      .insert([payload])
      .select()
      .single();

    if (error) throw error;
    return data;
  }
};

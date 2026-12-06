import { createClient } from '@supabase/supabase-js';
import { LRUCache } from 'lru-cache';
import { env } from './env.js';

// 1. Singleton Shared Clients
export const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);
export const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

// 2. LRU Cache for User-Scoped Clients
const userClientCache = new LRUCache({
    max: 500, // Maximum active user clients in memory
    ttl: 1000 * 60 * 60, // 1 hour (evict when tokens naturally expire)
});

export const getAuthClient = (token) => {
    if (!token || token === 'null' || token === 'undefined') {
        return supabase;
    }

    // Return cached client if it exists
    if (userClientCache.has(token)) {
        return userClientCache.get(token);
    }

    const client = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
        global: {
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    });

    userClientCache.set(token, client);
    return client;
};

// 3. Real Health Check
export const connectDB = async () => {
    try {
        const { error } = await supabaseAdmin.from('profiles').select('id').limit(1);
        if (error) throw error;
        
        const host = new URL(env.SUPABASE_URL).host;
        console.log(`✅ Supabase Connected: ${host}`);
    } catch (err) {
        console.error(`❌ Fatal: Could not connect to Supabase database.`, err.message);
        process.exit(1);
    }
};

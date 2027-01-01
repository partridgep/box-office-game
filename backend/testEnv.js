require('dotenv').config({ path: require('path').resolve(__dirname, '.env') });

console.log('SUPABASE_URL set:', Boolean(process.env.SUPABASE_URL));
console.log('SUPABASE_DATABASE_URL set:', Boolean(process.env.SUPABASE_DATABASE_URL));
console.log('TMDB_API_KEY set:', Boolean(process.env.TMDB_API_KEY));
console.log('JWT_SECRET set:', Boolean(process.env.JWT_SECRET));
